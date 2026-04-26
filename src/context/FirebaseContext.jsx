import React, { createContext, useContext, useState, useEffect } from 'react';
import { db, auth } from '../firebase/config';
import {
    collection,
    getDocs,
    getDoc,
    doc,
    setDoc,
    deleteDoc,
    onSnapshot,
    query,
    orderBy,
    where,
    writeBatch
} from 'firebase/firestore';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup
} from 'firebase/auth';
import { retryWithBackoff, debounce } from '../utils/rateLimiter';
import { isMasterAdmin } from '../config/masterAdminConfig';
import { sendEmail, getApiKey } from '../services/emailService';

const FirebaseContext = createContext();

export const useFirebase = () => useContext(FirebaseContext);

export const FirebaseProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [isConnected, setIsConnected] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Auth Listener
    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
            setUser(currentUser);
            setIsConnected(!!currentUser);

            if (currentUser) {
                console.log("🔥 Firebase Connected as:", currentUser.email);

                // --- SMARTFLOW EXTENSION SYNC ---
                const syncExtension = async () => {
                    try {
                        if (!currentUser) return;
                        const token = await currentUser.getIdToken(true); // Force refresh
                        const refreshToken = currentUser.refreshToken;

                        const extensionUser = {
                            uid: currentUser.uid,
                            email: currentUser.email,
                            idToken: token,
                            refreshToken: refreshToken,
                            companyId: localStorage.getItem('crm_spreadsheet_id') || 'global',
                            companyName: localStorage.getItem('companyName') || ''
                        };

                        console.log("🚀 Broadcasting Auth to Extension...", extensionUser.email);
                        window.postMessage({ type: 'SMARTFLOW_AUTH_SYNC', user: extensionUser }, '*');
                    } catch (e) {
                        console.error("Extension Sync Error:", e);
                    }
                };

                // 1. Initial Sync
                syncExtension();

                // 2. Retry Sync (Race Condition Fix) - Broadcast 3 times
                setTimeout(syncExtension, 1000);
                setTimeout(syncExtension, 3000);
                setTimeout(syncExtension, 5000);

                // Expose specific sync function for manual trigger
                window.syncExtension = syncExtension;
                // --------------------------------

                // AUTO-RESTORE CONTEXT
                // If localStorage is empty, try to get it from Firestore Profile immediately
                // SAFEGUARD: Do NOT restore if we are the Master Admin. Master Admin should rely on 'handleAccess' to set context.
                // Restoring from profile forces "Mexico" ID onto every empty client view.
                const isMaster = isMasterAdmin(currentUser.email);

                if (!localStorage.getItem('crm_spreadsheet_id') && !isMaster) {
                    console.log("🔄 Context: Attempting to restore Company ID from Profile...");
                    const docRef = doc(db, 'users', currentUser.uid);
                    try {
                        const snap = await getDoc(docRef);
                        if (snap.exists() && snap.data().companyId) {
                            const restoredId = snap.data().companyId;
                            console.log("✅ Context: Restored ID ->", restoredId);
                            localStorage.setItem('crm_spreadsheet_id', restoredId);

                            // Re-sync with updated context
                            window.postMessage({
                                type: 'SMARTFLOW_AUTH_SYNC',
                                user: {
                                    uid: currentUser.uid,
                                    email: currentUser.email,
                                    idToken: await currentUser.getIdToken(),
                                    refreshToken: currentUser.refreshToken,
                                    companyId: restoredId
                                }
                            }, '*');

                        }
                    } catch (e) {
                        console.warn("⚠️ Context Restore Failed:", e);
                    }
                }
            } else {
                // Logout Sync
                window.postMessage({ type: 'SMARTFLOW_AUTH_SYNC', user: null }, '*');
            }

            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    // --- GENERIC HELPERS ---
    const [lastFetchError, setLastFetchError] = useState(null); // NEW: Track last error

    const getCollectionData = async (collectionName) => {
        try {
            const querySnapshot = await getDocs(collection(db, collectionName));
            return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        } catch (e) {
            console.error(`Error fetching ${collectionName}:`, e);
            setLastFetchError(`Error en ${collectionName}: ${e.message}`);
            return [];
        }
    };

    const syncDocument = async (collectionName, docId, data) => {
        // Wrap in retry with exponential backoff for resilience
        return retryWithBackoff(async () => {
            try {
                const id = docId || data.id || doc(collection(db, collectionName)).id;
                await setDoc(doc(db, collectionName, String(id)), data, { merge: true });
                return id;
            } catch (e) {
                console.error(`Error syncing ${collectionName}/${docId}:`, e);
                throw e;
            }
        }, 3, 500); // 3 retries, starting at 500ms delay
    };

    const deleteDocument = async (collectionName, docId) => {
        try {
            await deleteDoc(doc(db, collectionName, String(docId)));
        } catch (e) {
            console.error(`Error deleting ${collectionName}/${docId}:`, e);
            throw e; // Propagate error to caller
        }
    };

    // --- AUTHENTICATION ---
    const login = async (email, password) => {
        try {
            await signInWithEmailAndPassword(auth, email, password);
            return { success: true };
        } catch (e) {
            return { success: false, error: e.message };
        }
    };

    const signInWithGoogle = async () => {
        try {
            const provider = new GoogleAuthProvider();
            const result = await signInWithPopup(auth, provider);

            // CRITICAL FIX: Check if user already has a profile with companyId
            // This prevents overwriting team members' companyId with 'global'
            let existingProfile = null;
            let existingCompanyId = null;
            let existingCompanyName = null;

            try {
                // 1. Try UID match first
                const docRef = doc(db, 'users', result.user.uid);
                const snap = await getDoc(docRef);
                if (snap.exists()) {
                    existingProfile = snap.data();
                    existingCompanyId = existingProfile.companyId;
                    existingCompanyName = existingProfile.companyName;
                    console.log("✅ Found existing profile by UID:", { existingCompanyId, existingCompanyName });
                } else {
                    // 2. Try email match (for pre-created users)
                    const q = query(collection(db, 'users'), where('email', '==', result.user.email));
                    const querySnap = await getDocs(q);
                    if (!querySnap.empty) {
                        existingProfile = querySnap.docs[0].data();
                        existingCompanyId = existingProfile.companyId;
                        existingCompanyName = existingProfile.companyName;
                        console.log("✅ Found existing profile by Email:", { existingCompanyId, existingCompanyName });
                    }
                }
            } catch (e) {
                console.warn("⚠️ Error checking existing profile:", e);
            }

            // Build user profile, PRESERVING existing companyId if found
            const userProfile = {
                id: result.user.uid,
                email: result.user.email,
                name: result.user.displayName || existingProfile?.name,
                photoURL: result.user.photoURL,
                role: isMasterAdmin(result.user.email) ? 'admin' : (existingProfile?.role || 'user'),
                lastLogin: new Date().toISOString(),
                // CRITICAL: Preserve companyId from existing profile
                ...(existingCompanyId && { companyId: existingCompanyId }),
                ...(existingCompanyName && { companyName: existingCompanyName })
            };

            console.log("📝 Syncing user profile:", userProfile);
            await syncUser(userProfile);

            // AUTO-SET CONTEXT: If user has a companyId, set it in localStorage
            if (existingCompanyId && existingCompanyId !== 'global') {
                console.log("🔄 Auto-restoring context for returning team member:", existingCompanyId);
                localStorage.setItem('crm_spreadsheet_id', existingCompanyId);
                if (existingCompanyName) {
                    localStorage.setItem('companyName', existingCompanyName);
                }
            } else {
                // NEW TRIAL USER: Fire Meta Pixel Event
                if (!existingProfile) {
                    if (typeof fbq === 'function') {
                        console.log("🎯 Meta Pixel: Tracking CompleteRegistration (Trial Start)");
                        fbq('track', 'CompleteRegistration', { content_name: 'Trial Signup - Google' });
                        // Also track StartTrial as a backup standard event if needed
                        fbq('track', 'StartTrial', { value: 0, currency: 'USD' });
                    }

                    // Admin Notification for New Trial
                    try {
                        console.log("📧 Enviando notificación de nuevo registro a admin...");
                        await sendEmail({
                            to: 'publicidadynegociosenlinea@gmail.com',
                            subject: '🎉 Nuevo Registro (Prueba 7 Días) - SmartFlow Suite',
                            html: `
                                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
                                    <div style="background-color: #C5A059; padding: 20px; text-align: center;">
                                        <h1 style="color: #ffffff; margin: 0; font-size: 24px;">🎉 Nuevo Lead SaaS (Trial)</h1>
                                    </div>
                                    <div style="padding: 24px; background-color: #ffffff;">
                                        <p style="font-size: 16px; color: #333;">Se ha registrado un nuevo usuario para la prueba gratuita de 7 días.</p>
                                        <div style="background-color: #f9f9f9; border-left: 4px solid #C5A059; padding: 16px; margin: 24px 0;">
                                            <p style="margin: 8px 0;"><strong>Usuario:</strong> ${result.user.displayName || result.user.email}</p>
                                            <p style="margin: 8px 0;"><strong>Email:</strong> ${result.user.email}</p>
                                            <p style="margin: 8px 0;"><strong>Método:</strong> Google</p>
                                            <p style="margin: 8px 0;"><strong>Fecha:</strong> ${new Date().toLocaleString('es-ES')}</p>
                                        </div>
                                    </div>
                                    <div style="background-color: #f4f4f4; padding: 10px; text-align: center;">
                                        <p style="color: #666; font-size: 12px; margin: 0;">Enviado automáticamente por SmartFlow Suite</p>
                                    </div>
                                </div>
                            `
                        }, getApiKey());
                    } catch (e) {
                        console.warn("⚠️ Error enviando notificación de prueba (Google):", e);
                    }
                }
            }

            return { success: true, user: result.user };
        } catch (error) {
            console.error("Google Sign In Error:", error);
            return { success: false, error: error.message };
        }
    };

    const createUser = async (email, password, additionalData) => {
        try {
            let result;
            let uid;

            try {
                result = await createUserWithEmailAndPassword(auth, email, password);
                uid = result.user.uid;
            } catch (authError) {
                // FALLBACK: If Email/Pass auth is disabled (demoware mode) or other auth error
                if (authError.code === 'auth/operation-not-allowed' || authError.code === 'auth/email-already-in-use') {
                    console.warn(`Auth Warning (${authError.code}). Creating Database-Only User.`);
                    // Generate a consistent ID based on email if possible, or random
                    uid = additionalData?.id || `user_${Date.now()}`;
                    // proceed to save profile...
                } else {
                    throw authError; // Rethrow other critical errors
                }
            }

            // Sync user to Firestore 'users' collection with Company Scoping
            const companyId = localStorage.getItem('crm_spreadsheet_id');
            const companyName = localStorage.getItem('companyName');

            // VALIDATION: Ensure we have a valid company context
            if (!companyId || companyId === 'global') {
                console.error("❌ Cannot create user without valid companyId!", { companyId });
                return { success: false, error: "No se puede crear usuario sin contexto de negocio. Recargue la página e intente de nuevo." };
            }

            console.log("📝 Creating user with context:", { companyId, companyName, email });

            const userProfile = {
                id: uid,
                email: email,
                name: additionalData?.name || email.split('@')[0],
                role: additionalData?.role || 'user',
                plan: additionalData?.plan || 'trial', // Default to trial for new users
                companyId: companyId, // CRITICAL: Scoping
                companyName: companyName, // Persist Display Name
                lastLogin: new Date().toISOString(),
                createdAt: new Date().toISOString(),
                isDbOnly: !result, // Flag to indicate no Auth attached
                ...additionalData
            };
            await syncUser(userProfile);

            // NEW TRIAL USER: Fire Meta Pixel Event (Email/Pass)
            if (typeof fbq === 'function') {
                console.log("🎯 Meta Pixel: Tracking CompleteRegistration (Trial Start - Email)");
                fbq('track', 'CompleteRegistration', { content_name: 'Trial Signup - Email' });
                fbq('track', 'StartTrial', { value: 0, currency: 'USD' });
            }

            // Admin Notification for New Trial
            try {
                console.log("📧 Enviando notificación de nuevo registro a admin...");
                await sendEmail({
                    to: 'publicidadynegociosenlinea@gmail.com',
                    subject: '🎉 Nuevo Registro (Prueba 7 Días) - SmartFlow Suite',
                    html: `
                        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
                            <div style="background-color: #C5A059; padding: 20px; text-align: center;">
                                <h1 style="color: #ffffff; margin: 0; font-size: 24px;">🎉 Nuevo Lead SaaS (Trial)</h1>
                            </div>
                            <div style="padding: 24px; background-color: #ffffff;">
                                <p style="font-size: 16px; color: #333;">Se ha registrado un nuevo usuario para la prueba gratuita de 7 días.</p>
                                <div style="background-color: #f9f9f9; border-left: 4px solid #C5A059; padding: 16px; margin: 24px 0;">
                                    <p style="margin: 8px 0;"><strong>Usuario:</strong> ${userProfile.name}</p>
                                    <p style="margin: 8px 0;"><strong>Email:</strong> ${userProfile.email}</p>
                                    <p style="margin: 8px 0;"><strong>Método:</strong> Correo/Contraseña</p>
                                    <p style="margin: 8px 0;"><strong>Fecha:</strong> ${new Date().toLocaleString('es-ES')}</p>
                                </div>
                            </div>
                            <div style="background-color: #f4f4f4; padding: 10px; text-align: center;">
                                <p style="color: #666; font-size: 12px; margin: 0;">Enviado automáticamente por SmartFlow Suite</p>
                            </div>
                        </div>
                    `
                }, getApiKey());
            } catch (e) {
                console.warn("⚠️ Error enviando notificación de prueba (Email):", e);
            }

            return { success: true, user: { uid, email, ...userProfile } };
        } catch (e) {
            console.error("Create User Error:", e);
            return { success: false, error: e.message };
        }
    };

    const logout = async () => {
        try {
            await signOut(auth);
            // NEW: Clear persistent branding on logout to avoid "poisoning" the next session
            // This ensures that after logout, the login page and future sessions start clean.
            localStorage.removeItem('companyLogo');
            localStorage.removeItem('brandColors');
            localStorage.removeItem('sre_brand_colors');
            localStorage.removeItem('companyName');
            localStorage.removeItem('crm_spreadsheet_id');
            localStorage.removeItem('isMasterSimulating');
            console.log("🧹 Context cleared on logout.");
        } catch (e) {
            console.error("Logout error:", e);
        }
    };

    // --- LEADS ---
    // --- LEADS ---
    const fetchLeads = async (overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id');
        const currentContext = localStorage.getItem('companyName');
        const isMasterContext = !currentContext || currentContext === 'SmartFlow Suite';

        console.log(`🔥 Fetching Leads | ID: '${companyId}' | Context: '${currentContext}'`);

        // 🛡️ SECURITY FAIL-SAFE: Prevent Global Leak
        // If we are NOT in Master Context, but have NO Company ID, block access.
        if (!isMasterContext && !companyId) {
            console.error("⛔ SECURITY BLOCK: Client Context detected but ID is missing. Returning empty to prevent leak.");
            return [];
        }

        const all = await getCollectionData('leads');

        if (companyId && companyId !== '0') {
            // Robust Filtering: Handle potential whitespace or type mismatches
            const targetId = String(companyId).trim();
            const filtered = all.filter(i => {
                const itemCompanyId = i.companyId ? String(i.companyId).trim() : 'global';
                // STRICT MATCHING for Data Integrity
                return itemCompanyId === targetId;
            });
            console.log(`🔥 Leads Filter: Found ${filtered.length} matches for ID '${targetId}'`);
            return filtered;
        }

        // If we are here, it means we are in Master Context OR ID is '0' (Explicit Global).
        // Return ALL leads (Global View for Master Admin)
        return all;
    };

    const syncLead = async (item, overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const cleanId = String(companyId).trim();
        await syncDocument('leads', item.id, { ...item, companyId: cleanId });
    };

    const deleteLead = async (id) => deleteDocument('leads', id);

    const bulkUpdateLeads = async (items, overrideCompanyId) => {
        console.log("🔥 Bulk Update Leads...");
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const batchSize = 400;
        for (let i = 0; i < items.length; i += batchSize) {
            const chunk = items.slice(i, i + batchSize);
            await Promise.all(chunk.map(item => syncLead({ ...item }, companyId)));
        }
    };

    // --- PROPERTIES ---
    const fetchProperties = async (overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id');
        const currentContext = localStorage.getItem('companyName');
        const isMasterContext = !currentContext || currentContext === 'SmartFlow Suite';

        // 🛡️ SECURITY FAIL-SAFE
        if (!isMasterContext && !companyId) { // Client View but No ID
            console.error("⛔ SECURITY BLOCK: Preveting Properties Leak.");
            return [];
        }

        const all = await getCollectionData('properties');
        if (companyId && companyId !== '0') {
            const targetId = String(companyId).trim();
            return all.filter(i => {
                const itemCompanyId = i.companyId ? String(i.companyId).trim() : 'global';
                return itemCompanyId === targetId;
            });
        }
        return all;
    };

    const syncProperty = async (item, overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const cleanId = String(companyId).trim();
        await syncDocument('properties', item.id, { ...item, companyId: cleanId });
    };

    const deleteProperty = async (id) => deleteDocument('properties', id);

    const bulkUpdateProperties = async (items, overrideCompanyId) => {
        console.log("🔥 Bulk Update Properties...");
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const batchSize = 400;
        for (let i = 0; i < items.length; i += batchSize) {
            const chunk = items.slice(i, i + batchSize);
            await Promise.all(chunk.map(item => syncProperty({ ...item }, companyId)));
        }
    };

    // --- APPOINTMENTS (Agenda) ---
    const fetchAppointments = async (overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id');
        const currentContext = localStorage.getItem('companyName');
        const isMasterContext = !currentContext || currentContext === 'SmartFlow Suite';

        console.log(`📅 [fetchAppointments] ID: '${companyId}' | Context: '${currentContext}' | isMaster: ${isMasterContext}`);

        // 🛡️ SECURITY FAIL-SAFE
        if (!isMasterContext && !companyId) {
            console.error("⛔ SECURITY BLOCK: Preventing Appointments Leak.");
            return [];
        }

        const all = await getCollectionData('appointments');
        console.log(`📅 [fetchAppointments] Total en DB: ${all.length}`);

        // CASE 1: Client Mode (Specific Company)
        if (companyId && companyId !== '0') {
            const targetId = String(companyId).trim();
            const filtered = all.filter(i => {
                const itemCompanyId = i.companyId ? String(i.companyId).trim() : 'global';
                return itemCompanyId === targetId;
            });
            console.log(`📅 [fetchAppointments] Filtradas para '${targetId}': ${filtered.length}`);
            return filtered;
        }

        // CASE 2: Master Admin Mode (No Company ID or '0')
        return all.filter(i => i.companyId === 'global' || !i.companyId || companyId === '0');
    };
    const syncAppointment = async (item, overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const cleanId = String(companyId).trim();
        console.log(`📅 [syncAppointment] Guardando cita ID: ${item.id} con companyId: '${cleanId}'`);
        await syncDocument('appointments', item.id, { ...item, companyId: cleanId });
    };
    const deleteAppointment = async (id) => deleteDocument('appointments', id);
    const bulkUpdateAppointments = async (items, overrideCompanyId) => {
        console.log("🔥 Bulk Update Appointments...");
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const batchSize = 400;
        for (let i = 0; i < items.length; i += batchSize) {
            const chunk = items.slice(i, i + batchSize);
            await Promise.all(chunk.map(item => syncAppointment({ ...item }, companyId)));
        }
    };

    // --- USERS ---
    const fetchUsers = async (forceGlobal = false, overrideCompanyId) => {
        // Implementing Filter by Company ID to isolate environments
        let currentCompanyId = localStorage.getItem('crm_spreadsheet_id');
        const currentUserEmail = user?.email || auth.currentUser?.email;

        // CASE 1: Master Admin - Access Everything
        const isAdmin = isMasterAdmin(currentUserEmail);
        if (!currentCompanyId && auth.currentUser && !forceGlobal) {
            try {
                // 1. Try Direct UID Match (Native Users)
                const userDocRef = doc(db, 'users', auth.currentUser.uid);
                const userSnapshot = await getDoc(userDocRef);

                if (userSnapshot.exists()) {
                    const userData = userSnapshot.data();
                    if (userData.companyId) {
                        console.log("🔒 Security: Context Restored from Profile (UID) ->", userData.companyId);
                        localStorage.setItem('crm_spreadsheet_id', userData.companyId);
                        currentCompanyId = userData.companyId;
                    }
                } else {
                    // 2. Try Email Match (Imported Users / Collaborators)
                    console.log("⚠️ No user profile found for UID. Trying Email Lookup:", auth.currentUser.email);
                    const q = query(collection(db, 'users'), where('email', '==', auth.currentUser.email));
                    const querySnapshot = await getDocs(q);

                    if (!querySnapshot.empty) {
                        const userData = querySnapshot.docs[0].data();
                        if (userData.companyId) {
                            console.log("🔒 Security: Context Restored from Profile (Email) ->", userData.companyId);
                            localStorage.setItem('crm_spreadsheet_id', userData.companyId);
                            currentCompanyId = userData.companyId;
                        }
                    } else {
                        console.warn("❌ No profile found for this user via UID OR Email.");
                    }
                }
            } catch (e) {
                console.warn("Could not restore context automatically:", e);
            }
        }

/* 
        // 🚨 REMOVED Conflicting logic - This was forcing KVS context even when Master Admin wanted to be in Neutral state
        if (!currentCompanyId && isMasterAdmin(auth.currentUser?.email)) {
            const SRE_ID = '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh';
            // console.log("🚑 EMERGENCY FIX: Forcing Context for KVS ->", SRE_ID);
            // localStorage.setItem('crm_spreadsheet_id', SRE_ID);
            // localStorage.setItem('companyName', 'Signature Real Estate');
            // currentCompanyId = SRE_ID;
        }
        */

        const allUsers = await getCollectionData('users');


        // CASE 1: Master Admin - Access Everything
        if (isAdmin) {
            console.log(`🔓 GLOBAL ACCESS GRANTED to: ${currentUserEmail}`);
            // Check if Master entered a specific view (impersonation)
            if (currentCompanyId && !forceGlobal) {
                return allUsers.filter(u => u.companyId === currentCompanyId);
            }
            return allUsers; // Global View
        }

        // CASE 2: Standard User - MUST have a Company ID
        if (currentCompanyId) {
            console.log(`🔒 fetchUsers: Filtering for Company ID: ${currentCompanyId}`);
            const filtered = allUsers.filter(u => u.companyId === currentCompanyId);
            console.log(`🔒 fetchUsers: Filtered ${filtered.length} users out of ${allUsers.length}`);
            return filtered;
        }

        // CASE 3: Data Leak Prevention
        // If we are here, it's a Standard User with NO Company ID found.
        // DO NOT return allUsers. Return ONLY themselves or empty.
        console.warn("⛔ SECURITY BLOCK: Preventing Global Data Leak for user without context.");
        return allUsers.filter(u => u.email === currentUserEmail);
    };

    // Helper to get raw profile for Login Context Restoration
    const getUserProfile = async (uid, email) => {
        try {
            // 1. Try UID
            if (uid) {
                const docRef = doc(db, 'users', uid);
                const snap = await getDoc(docRef);
                if (snap.exists()) return snap.data();
            }
            // 2. Try Email
            if (email) {
                const q = query(collection(db, 'users'), where('email', '==', email));
                const snap = await getDocs(q);
                if (!snap.empty) return snap.docs[0].data();
            }
        } catch (e) {
            console.error("Error getting user profile:", e);
        }
        return null;
    };

    const deleteFirestoreUser = async (id) => {
        return deleteDocument('users', id);
    };

    // SECURITY: Check if user still has valid access to the company
    // Used for Option A: Verify access on every navigation
    const checkUserAccess = async (email, companyId) => {
        if (!email || !companyId || companyId === 'global') {
            console.log("🔒 checkUserAccess: No email or companyId, skipping check");
            return { valid: true };
        }

        try {
            // Query users collection for this email within this company
            const q = query(
                collection(db, 'users'),
                where('email', '==', email),
                where('companyId', '==', companyId)
            );
            const snap = await getDocs(q);

            if (snap.empty) {
                console.log(`⛔ ACCESS DENIED: ${email} not found in company ${companyId}`);
                return { valid: false, reason: 'USER_NOT_FOUND' };
            }

            const userData = snap.docs[0].data();

            // Check if user is deactivated
            if (userData.deactivated === true || userData.status === 'inactive') {
                console.log(`⛔ ACCESS DENIED: ${email} is deactivated`);
                return { valid: false, reason: 'USER_DEACTIVATED' };
            }

            console.log(`✅ ACCESS GRANTED: ${email} has valid access to ${companyId}`);
            return { valid: true, user: userData };
        } catch (e) {
            console.error("Error checking user access:", e);
            // On error, fail open to avoid blocking legitimate users
            return { valid: true, error: e.message };
        }
    };

    // Note: Creating authentication users is separate from storing user profile data in 'users' collection.
    // For this context, we just sync the profile data.
    const syncUser = async (user) => {
        // Auto-tag with company ID if not present
        if (!user.companyId) {
            user.companyId = localStorage.getItem('crm_spreadsheet_id') || 'global';
        }
        await syncDocument('users', user.id, user);
    };

    const bulkUpdateUsers = async (items) => {
        console.log("🔥 Bulk Update Users...");
        const companyId = localStorage.getItem('crm_spreadsheet_id') || 'global';
        const batchSize = 400;
        for (let i = 0; i < items.length; i += batchSize) {
            const chunk = items.slice(i, i + batchSize);
            await Promise.all(chunk.map(item => syncUser({ ...item, companyId })));
        }
    };

    // --- SETTINGS ---
    const fetchSettings = async () => {
        const companyId = localStorage.getItem('crm_spreadsheet_id') || 'global';
        try {
            // Using standard getDoc (already imported)
            const docRef = doc(db, 'settings', companyId);
            const docSnap = await getDoc(docRef);

            if (docSnap.exists()) {
                console.log(`☁️ Fetched Settings for Company ID: ${companyId}`, docSnap.data());
                return docSnap.data();
            }
            console.warn(`☁️ NO Settings found for Company ID: ${companyId}`);
            return {};
        } catch (e) {
            console.error("Error fetching settings:", e);
            return {};
        }
    };

    const saveSetting = async (key, value) => {
        const companyId = localStorage.getItem('crm_spreadsheet_id') || 'global';
        console.log(`💾 Saving Setting [${key}] to Firestore for Company ID: ${companyId}`, value);
        // Save as a field within the company's settings document
        await syncDocument('settings', companyId, { [key]: value });
    };

    // --- CAMPAIGNS (Marketing) ---
    const fetchCampaigns = async (overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id');
        const currentContext = localStorage.getItem('companyName');
        const isMasterContext = !currentContext || currentContext === 'SmartFlow Suite';

        console.log(`📊 [fetchCampaigns] ID: '${companyId}' | Context: '${currentContext}'`);

        // 🛡️ SECURITY FAIL-SAFE
        if (!isMasterContext && !companyId) {
            console.error("⛔ SECURITY BLOCK: Preventing Campaigns Leak.");
            return [];
        }

        const all = await getCollectionData('campaigns');

        if (companyId) {
            const targetId = String(companyId).trim();
            const filtered = all.filter(i => {
                const itemCompanyId = i.companyId ? String(i.companyId).trim() : 'global';
                return itemCompanyId === targetId;
            });
            console.log(`📊 [fetchCampaigns] Filtered: ${filtered.length} of ${all.length} for '${targetId}'`);
            return filtered;
        }
        return all;
    };

    const syncCampaign = async (item, overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id') || 'global';
        const cleanId = String(companyId).trim();
        console.log(`📊 [syncCampaign] Saving campaign '${item.name || item.id}' with companyId: '${cleanId}'`);
        await syncDocument('campaigns', item.id, { ...item, companyId: cleanId });
    };

    const deleteCampaign = async (id) => deleteDocument('campaigns', id);

    // --- ACTIVITY LOG ---
    const fetchActivity = async () => getCollectionData('activityLog');
    const syncActivity = async (item) => {
        const companyId = localStorage.getItem('crm_spreadsheet_id') || 'global';
        await syncDocument('activityLog', item.id, { ...item, companyId });
    };

    // Comaptibility Aliases for DataContext
    // DataContext calls: addUserToSheet, updateUserInSheet...
    const addUserToSheet = syncUser;
    const updateUserInSheet = syncUser;

    // --- REAL-TIME LISTENERS ---
    const subscribeToCollection = (collectionName, callback, overrideCompanyId) => {
        const companyId = overrideCompanyId || localStorage.getItem('crm_spreadsheet_id');
        const currentContext = localStorage.getItem('companyName');
        const isMasterContext = !currentContext || currentContext === 'SmartFlow Suite';

        try {
            let q;
            const collectionRef = collection(db, collectionName);

            // 1. MASTER ADMIN (Global View)
            if (isMasterContext || companyId === '0') {
                console.log(`🔌 Subscribing to GLOBAL ${collectionName}`);
                q = query(collectionRef);
            }
            // 2. CLIENT VIEW (Filtered by ID)
            else if (companyId) {
                console.log(`🔌 Subscribing to ${collectionName} for Company: ${companyId}`);
                q = query(collectionRef, where('companyId', '==', String(companyId).trim()));
            }
            // 3. FALLBACK (Prevents Leak)
            else {
                console.warn(`⚠️ Subscribe: No ID found for ${collectionName}. Returning empty.`);
                callback([]);
                return () => { }; // No-op unsubscribe
            }

            const unsubscribe = onSnapshot(q, (snapshot) => {
                const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                // console.log(`🔥 Real-time update for ${collectionName}: ${items.length} items`);
                callback(items);
            }, (error) => {
                console.error(`❌ Real-time Error (${collectionName}):`, error);
                setLastFetchError(error.message);
            });

            return unsubscribe;
        } catch (e) {
            console.error(`Error setting up listener for ${collectionName}:`, e);
            return () => { };
        }
    };

    // --- NUCLEAR OPTION (Wipe Data) ---
    const nukeSystem = async () => {
        console.warn("☢️ NUCLEAR LAUNCH DETECTED");
        const collections = [
            'leads',
            'properties',
            'appointments',
            'users',
            'campaigns',
            'clients',
            'orders',
            'settings',
            'activityLog' // Assuming this might exist or be added
        ];

        try {
            for (const colName of collections) {
                console.log(`🗑️ Deleting collection: ${colName}...`);
                const q = query(collection(db, colName));
                const snapshot = await getDocs(q);

                if (snapshot.empty) continue;

                // Batch delete (limit 500 per batch)
                const batchSize = 400;
                let batch = writeBatch(db);
                let count = 0;

                for (const doc of snapshot.docs) {
                    batch.delete(doc.ref);
                    count++;

                    if (count >= batchSize) {
                        await batch.commit();
                        batch = writeBatch(db);
                        count = 0;
                    }
                }
                if (count > 0) {
                    await batch.commit();
                }
            }

            // Wipe Local Storage
            console.log("🧹 Wiping Local Storage...");
            localStorage.clear();

            // Explicitly clear known keys just in case (redundant but safe)
            const keysToRemove = [
                'sre_data_v3',
                'sre_properties',
                'sre_theme',
                'brandColors',
                'companyName',
                'companyLogo',
                'activeUser',
                'users',
                'crm_spreadsheet_id'
            ];
            keysToRemove.forEach(k => localStorage.removeItem(k));

            console.log("💀 SYSTEM DEAD. RELOADING...");
            window.location.reload();
            return { success: true };

        } catch (error) {
            console.error("NUCLEAR FAILURE:", error);
            return { success: false, error: error.message };
        }
    };

    // --- DIAGNOSTICS ---
    // --- DIAGNOSTICS ---
    const getRawStats = async () => {
        try {
            console.log("📊 Fetching Raw Stats & Distribution...");
            const leadSnap = await getDocs(collection(db, 'leads'));
            const userSnap = await getDocs(collection(db, 'users'));

            // Analyze Company IDs
            const distribution = {};
            leadSnap.docs.forEach(doc => {
                const d = doc.data();
                const cid = d.companyId || 'MISSING_ID';
                distribution[cid] = (distribution[cid] || 0) + 1;
            });

            // Sort distribution by count desc
            const sortedDistribution = Object.entries(distribution)
                .sort(([, a], [, b]) => b - a)
                .reduce((r, [k, v]) => ({ ...r, [k]: v }), {});

            console.log(`📊 Raw Stats: Leads=${leadSnap.size}`, sortedDistribution);

            return {
                totalLeads: leadSnap.size,
                totalUsers: userSnap.size,
                totalLicenses: 0, // Placeholder
                sampleIds: [],
                allLeadsRaw: leadSnap.docs.map(d => d.data()),
                lostLeadMsg: "Check distribution for MISSING_ID",
                distribution: sortedDistribution // Return sorted breakdown
            };
        } catch (e) {
            console.error(e);
            return { totalLeads: -1, totalUsers: -1, error: e.message };
        }
    };

    return (
        <FirebaseContext.Provider value={{
            isConnected,
            user,
            loading,
            login,
            signInWithGoogle,
            createUser,
            logout,
            fetchLeads, syncLead, deleteLead, bulkUpdateLeads, getUserProfile,
            fetchProperties, syncProperty, deleteProperty, bulkUpdateProperties, // Added
            fetchAppointments, syncAppointment, deleteAppointment, bulkUpdateAppointments, // Added
            fetchUsers, syncUser, bulkUpdateUsers, addUserToSheet, updateUserInSheet, deleteFirestoreUser, checkUserAccess,
            fetchSettings, saveSetting,
            fetchCampaigns, syncCampaign, deleteCampaign,
            fetchActivity, syncActivity,
            syncExtension: () => window.syncExtension && window.syncExtension(),
            subscribeToCollection, // EXPOSED Real-Time Listener
            wipeCloudData: nukeSystem, nukeSystem, // EXPOSED nukeSystem
            getRawStats, // EXPOSED DIAGNOSTIC TOOL
            // getDatabaseStats removed (undefined)
            lastFetchError, // NEW: Export error
            // Legacy/Unused props to prevent crash during transition
            spreadsheetId: 'firebase',
            sheetName: 'leads',
            ensureSystemTabs: async () => true, // No-op, Firestore is schemaless
            isInitialized: true,
        }}>
            {children}
        </FirebaseContext.Provider>
    );
};

export default FirebaseProvider;
