import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { db, auth } from '../firebase/config';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { isMasterAdmin, MASTER_ADMIN_EMAILS } from '../config/masterAdminConfig';

const LicenseContext = createContext();

export const useLicense = () => useContext(LicenseContext);

export const LicenseProvider = ({ children }) => {
    const [licenseKey, setLicenseKey] = useState(localStorage.getItem('smartflow_license_key') || '');
    const [licenseStatus, setLicenseStatus] = useState('checking'); // checking, valid, invalid, none, used
    const [licenseData, setLicenseData] = useState(null);
    const [loading, setLoading] = useState(true);

    // --- TRIAL STATE ---
    const [trialActive, setTrialActive] = useState(false);
    const [trialDaysLeft, setTrialDaysLeft] = useState(0);
    const [trialExpired, setTrialExpired] = useState(false);
    const [isTrialUser, setIsTrialUser] = useState(false);
    const [showUpgradeModal, setShowUpgradeModal] = useState(false);

    useEffect(() => {
        // 1. Initial Local Check
        checkLicense();

        // 2. Auth Listener for Auto-Discovery + Trial
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                // Check for Master Admin first — skip trial logic
                if (isMasterAdmin(user.email)) return;

                const storedKey = localStorage.getItem('smartflow_license_key');
                if (!storedKey) {
                    console.log("🕵️ LicenseContext: User detected, checking for auto-discovery...", user.email);
                    const found = await findLicenseByEmail(user.email);
                    // If no license found, check/create trial
                    if (!found) {
                        await checkOrCreateTrial(user);
                    }
                } else {
                    // Has a stored key — check if it was a trial key
                    if (storedKey === 'TRIAL_ACCESS') {
                        await checkOrCreateTrial(user);
                    }
                }
            }
        });

        return () => unsubscribe();
    }, []);

    // --- TRIAL LOGIC ---
    const checkOrCreateTrial = async (user) => {
        try {
            const trialRef = doc(db, 'trials', user.uid);
            const trialSnap = await getDoc(trialRef);

            if (trialSnap.exists()) {
                // Existing trial — calculate status
                const trialData = trialSnap.data();
                const endDate = new Date(trialData.trial_end_date);
                const now = new Date();
                const daysLeft = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

                setIsTrialUser(true);

                // RESTORE BUSINESS CONTEXT for returning trial users
                if (trialData.company_id) {
                    localStorage.setItem('crm_spreadsheet_id', trialData.company_id);
                    localStorage.setItem('companyName', trialData.company_name || 'Mi Negocio');
                    console.log('🔄 Trial context restored:', trialData.company_id);
                }

                if (daysLeft > 0) {
                    // Trial still active
                    setTrialActive(true);
                    setTrialDaysLeft(daysLeft);
                    setTrialExpired(false);
                    setLicenseStatus('trial');
                    setLicenseData({ plan: 'pro', status: 'trial', daysLeft });
                    localStorage.setItem('smartflow_license_key', 'TRIAL_ACCESS');
                    console.log(`✅ Trial active: ${daysLeft} days left`);
                } else {
                    // Trial expired
                    setTrialActive(false);
                    setTrialDaysLeft(0);
                    setTrialExpired(true);
                    setLicenseStatus('trial_expired');
                    setLicenseData({ plan: 'pro', status: 'trial_expired' });
                    console.log('⏰ Trial expired');
                }
            } else {
                // No trial exists — create one with ISOLATED business context
                const now = new Date();
                const endDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // 7 days

                // Generate unique company ID for this trial user
                const trialCompanyId = `trial_${user.uid}_${Date.now()}`;
                const trialCompanyName = user.displayName 
                    ? `${user.displayName.split(' ')[0]}'s Business` 
                    : 'Mi Negocio';

                // 1. Create trial document with company context
                await setDoc(trialRef, {
                    user_email: user.email,
                    user_uid: user.uid,
                    user_name: user.displayName || '',
                    trial_start_date: now.toISOString(),
                    trial_end_date: endDate.toISOString(),
                    trial_active: true,
                    current_plan: 'trial',
                    company_id: trialCompanyId,
                    company_name: trialCompanyName,
                    created_at: now.toISOString()
                });

                // 2. Create user profile in Firestore with ALL fields for Master Admin visibility
                const userProfileRef = doc(db, 'users', user.uid);
                await setDoc(userProfileRef, {
                    id: user.uid,
                    email: user.email,
                    name: user.displayName || user.email.split('@')[0],
                    photoURL: user.photoURL || '',
                    role: 'owner', // Shows in Master Admin as company owner
                    isClient: true, // Ensures visibility in Gestión de Clientes
                    companyId: trialCompanyId,
                    companyName: trialCompanyName,
                    spreadsheetId: trialCompanyId, // Required by useLicenses mapping
                    plan: 'trial',
                    status: 'active',
                    source: 'trial_signup',
                    created: now.toISOString(),
                    lastLogin: now.toISOString(),
                    createdAt: now.toISOString()
                }, { merge: true });

                // 3. Set localStorage business context (clean!)
                localStorage.setItem('crm_spreadsheet_id', trialCompanyId);
                localStorage.setItem('companyName', trialCompanyName);
                localStorage.setItem('smartflow_license_key', 'TRIAL_ACCESS');

                setIsTrialUser(true);
                setTrialActive(true);
                setTrialDaysLeft(7);
                setTrialExpired(false);
                setLicenseStatus('trial');
                setLicenseData({ plan: 'pro', status: 'trial', daysLeft: 7 });
                console.log('🎉 New 7-day trial created for:', user.email, '| companyId:', trialCompanyId);
            }
        } catch (error) {
            console.error('Trial check/create error:', error);
            // Fallback: allow access as trial to avoid blocking
            setTrialActive(true);
            setTrialDaysLeft(7);
            setLicenseStatus('trial');
            setLicenseData({ plan: 'pro', status: 'trial', daysLeft: 7 });
            localStorage.setItem('smartflow_license_key', 'TRIAL_ACCESS');
        } finally {
            setLoading(false);
        }
    };

    const findLicenseByEmail = async (email) => {
        setLoading(true);
        try {
            const q = query(
                collection(db, 'licenses'), 
                where("ownerEmail", "==", email.toLowerCase()),
                where("status", "==", "ACTIVE"),
                limit(1)
            );
            const qSnap = await getDocs(q);
            
            if (!qSnap.empty) {
                const licenseDoc = qSnap.docs[0].data();
                const key = qSnap.docs[0].id;
                console.log("🎯 Auto-Discovered License:", licenseDoc.plan, "ID:", key);
                
                // Validate/Activate it (using silent mode)
                await validateLicense(key, email, false);
            } else {
                console.log("ℹ️ No unactivated license found for this email.");
            }
        } catch (error) {
            console.error("Error auto-discovering license:", error);
        } finally {
            setLoading(false);
        }
    };

    const checkLicense = async () => {
        const storedKey = localStorage.getItem('smartflow_license_key');
        if (!storedKey) {
            setLicenseStatus('none');
            setLoading(false);
            return;
        }

        await validateLicense(storedKey, null, true); // Silent mode for stored keys
    };

    // Validate and activate license
    // userEmail: email of user activating (for binding)
    // isRecheck: true if just rechecking stored license vs first-time activation
    const validateLicense = async (key, userEmail = null, isRecheck = false) => {
        setLoading(true);
        const normalizedKey = key.replace(/\s+/g, '').toUpperCase();
        console.log("🔑 Validating License:", normalizedKey);

        // ===========================================
        // BYPASS KEYS (Development & Master Access)
        // ===========================================
        const bypassKeys = [
            'CUENTAMAESTRA',
            'USERCOMP2',
            'SRE-2024',
            'SRE-TEAM',
            'SIGNATURE2024',
            'SMARTFLOW-PRO',
            'DEMO-PRO',
            'TEAM-MEMBER-AUTO',
            'HP2304087126' // IMMEDIATE ACCESS FOR DAMIAN (Case #HP2304087126)
        ];

        const isBypass = import.meta.env.DEV ||
            key.startsWith('DEV-') ||
            key.startsWith('SRE-') ||
            bypassKeys.includes(normalizedKey);

        if (isBypass) {
            console.log("✅ Bypass key detected");

            // CRITICAL: If the bypass is the Master Admin key, clear business-specific context
            // to ensure direct access to the Master Admin dashboard without being redirected to a sub-business.
            // 🛡️ MODIFIED: DO NOT clear if we are currently simulating a client business
            if (normalizedKey === 'CUENTAMAESTRA' && localStorage.getItem('isMasterSimulating') !== 'true') {
                localStorage.removeItem('crm_spreadsheet_id');
                localStorage.setItem('companyName', 'SmartFlow Suite');
                // Use current user email or fallback to primary if entering special key
                const adminEmail = auth.currentUser?.email || MASTER_ADMIN_EMAILS[0];
                localStorage.setItem('smartflow_owner_email', adminEmail);
                // Trigger event for UI to update (ThemeContext etc)
                window.dispatchEvent(new Event('companyNameUpdated'));
            }

            const mockData = {
                status: 'active',
                plan: normalizedKey.includes('TEAM') ? 'team' : 'pro',
                owner: normalizedKey === 'CUENTAMAESTRA' ? 'Master Admin' : 'Development/Demo',
                maxUsers: normalizedKey.includes('TEAM') ? -1 : 1,
                products: ['pdf-creator', 'reports-pro'] // Dev bypass has everything
            };

            setLicenseKey(key);
            setLicenseStatus('valid');
            setLicenseData(mockData);
            localStorage.setItem('smartflow_license_key', key);
            setLoading(false);
            return { success: true, data: mockData };
        }

        // ===========================================
        // FIREBASE LICENSE VALIDATION
        // ===========================================
        try {
            // 1. Look up license in Firebase
            let licenseRef = doc(db, 'licenses', normalizedKey);
            const licenseSnap = await getDoc(licenseRef);
            let licenseDoc = null;

            if (!licenseSnap.exists()) {
                console.log("🔍 License Document not found by ID. Searching by field...");
                const q = query(collection(db, 'licenses'), where("licenseKey", "==", normalizedKey));
                const qSnap = await getDocs(q);

                if (qSnap.empty) {
                    console.log("❌ License not found in Firebase (even by field search)");
                    setLicenseStatus('invalid');
                    setLoading(false);
                    return {
                        success: false,
                        message: "Licencia no encontrada. Verifica el código o contacta soporte."
                    };
                }

                // If found by field, use the first match
                const docFound = qSnap.docs[0];
                licenseDoc = docFound.data();
                licenseRef = doc(db, 'licenses', docFound.id);
                console.log("✅ License found by field search:", licenseDoc, "ID:", docFound.id);
            } else {
                licenseDoc = licenseSnap.data();
                console.log("📄 License found by direct ID:", licenseDoc);
            }

            // 2. Check if license is already activated by someone else
            if (licenseDoc.status === 'USED' && licenseDoc.activatedBy) {
                // If it's a recheck and the stored email matches, allow
                const storedEmail = localStorage.getItem('smartflow_owner_email');

                if (isRecheck && storedEmail &&
                    storedEmail.toLowerCase() === licenseDoc.activatedBy.toLowerCase()) {
                    // Same owner, allow access
                    console.log("✅ License owner verified");

                    setLicenseKey(key);
                    setLicenseStatus('valid');
                    setLicenseData({
                        ...licenseDoc,
                        plan: licenseDoc.plan?.toLowerCase() || 'pro',
                        maxUsers: licenseDoc.maxUsers || (licenseDoc.plan === 'TEAM' ? -1 : 1)
                    });
                    localStorage.setItem('smartflow_license_key', key);
                    setLoading(false);
                    return { success: true, data: licenseDoc };
                }

                // Different user trying to use already-activated license
                console.log("⚠️ License already activated by:", licenseDoc.activatedBy);
                setLicenseStatus('used');
                setLoading(false);
                return {
                    success: false,
                    message: `Esta licencia ya fue activada por otra cuenta (${licenseDoc.activatedBy.substring(0, 3)}***). Contacta soporte si crees que es un error.`,
                    code: 'ALREADY_ACTIVATED'
                };
            }

            // 3. Check if license is revoked
            if (licenseDoc.status === 'REVOKED') {
                setLicenseStatus('invalid');
                setLoading(false);
                return {
                    success: false,
                    message: "Esta licencia ha sido revocada. Contacta soporte.",
                    code: 'REVOKED'
                };
            }

            // 4. License is ACTIVE and not yet used - ACTIVATE IT
            if (licenseDoc.status === 'ACTIVE' && !isRecheck) {
                const currentEmail = userEmail || localStorage.getItem('googleUserEmail') || 'unknown';

                console.log("🔐 Activating license for:", currentEmail);

                // Bind license to this account
                await updateDoc(licenseRef, {
                    status: 'USED',
                    activatedAt: new Date().toISOString(),
                    activatedBy: currentEmail,
                    lastAccessAt: new Date().toISOString()
                });

                // Store owner email locally for future rechecks
                localStorage.setItem('smartflow_owner_email', currentEmail);

                // Create company/business ID from license
                const companyId = `biz_${normalizedKey.replace(/-/g, '_')}`;
                localStorage.setItem('crm_spreadsheet_id', companyId);
                localStorage.setItem('companyName', licenseDoc.ownerName || 'Mi Negocio');

                console.log("✅ License activated successfully");
            }

            // 5. Success - set state
            const finalData = {
                ...licenseDoc,
                plan: licenseDoc.plan?.toLowerCase() || 'pro',
                maxUsers: licenseDoc.maxUsers || (licenseDoc.plan === 'TEAM' ? -1 : 1),
                products: licenseDoc.products || [] // Add-ons list
            };

            setLicenseKey(key);
            setLicenseStatus('valid');
            setLicenseData(finalData);
            localStorage.setItem('smartflow_license_key', key);
            setLoading(false);

            return { success: true, data: finalData };

        } catch (error) {
            console.error("License validation error:", error);

            // If Firebase fails but we have a stored valid key, allow access (offline mode)
            const storedKey = localStorage.getItem('smartflow_license_key');
            if (storedKey && isRecheck) {
                console.log("⚡ Offline mode - allowing cached license");
                setLicenseStatus('valid');
                setLicenseData({ plan: 'pro', status: 'cached' });
                setLoading(false);
                return { success: true, data: { plan: 'pro', cached: true } };
            }

            setLicenseStatus('error');
            setLoading(false);
            return {
                success: false,
                message: `Error de conexión: ${error.message}. Intenta nuevamente.`
            };
        }
    };

    const logoutLicense = () => {
        setLicenseKey('');
        setLicenseStatus('none');
        setLicenseData(null);
        localStorage.removeItem('smartflow_license_key');
        localStorage.removeItem('smartflow_owner_email');
    };

    // --- PLAN RESTRICTION HELPERS ---
    const getMaxUsers = () => {
        // PRIORITY: Check if we're in Client View Mode (Master Admin viewing a client's business)
        const clientBusinessPlan = localStorage.getItem('client_business_plan');
        const plan = (clientBusinessPlan || licenseData?.plan || 'pro').toLowerCase();

        if (['teams', 'team', 'socios', 'multi'].includes(plan)) {
            return -1; // Unlimited
        }
        return 1; // PRO = only owner
    };

    const isTeamPlan = () => getMaxUsers() === -1;

    // Check if user can add more team members
    const canAddUser = (currentUserCount) => {
        const max = getMaxUsers();
        if (max === -1) return true; // Unlimited
        return currentUserCount < max;
    };

    // --- PRODUCT ACCESS HELPERS ---
    const hasProduct = (productId) => {
        // 1. MASTER ADMIN & SOCIO GLOBAL BYPASS
        const storedUser = localStorage.getItem('activeUser');
        if (storedUser) {
            try {
                const user = JSON.parse(storedUser);
                // Master Admin always has everything
                if (isMasterAdmin(user.email)) return true;

                // SOCIO Plan always has everything (full updates, order bumps included)
                const currentPlan = (localStorage.getItem('client_business_plan') || licenseData?.plan || '').toLowerCase();
                if (currentPlan === 'socio' || currentPlan === 'socios') return true;
            } catch (e) { /* ignore */ }
        }

        // 2. BYPASS KEYS (Dev & Special Access)
        if (licenseKey) {
            const bypassKeys = ['CUENTAMAESTRA', 'HP2304087126', 'SRE-2024', 'SRE-TEAM', 'SIGNATURE2024'];
            if (bypassKeys.includes(licenseKey.toUpperCase()) || licenseKey.startsWith('DEV-')) return true;
        }

        // 3. EXPLICIT PRODUCT LICENSES (For PRO and TEAMS)
        return licenseData?.products?.includes(productId) || false;
    };

    return (
        <LicenseContext.Provider value={{
            licenseKey,
            licenseStatus,
            licenseData,
            loading,
            validateLicense,
            logoutLicense,
            getMaxUsers,
            isTeamPlan,
            canAddUser,
            hasProduct,
            currentPlan: (localStorage.getItem('client_business_plan') || licenseData?.plan || 'pro').toLowerCase(),
            // Trial state
            trialActive,
            trialDaysLeft,
            trialExpired,
            isTrialUser,
            showUpgradeModal,
            setShowUpgradeModal
        }}>
            {children}
        </LicenseContext.Provider>
    );
};
