/**
 * useLicenses - Custom hook for license management
 * Handles fetching, filtering, grouping and metrics calculation
 * 
 * UPDATED: Now also fetches from 'licenses' collection to show
 * Hotmart purchases immediately without waiting for user login
 */
import { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import { useFirebase } from '../../../context/FirebaseContext';
import {
    PRICING,
    PLAN_PRIORITY,
    LEGACY_ID_NORMALIZE_MAP,
    COMPANY_NAME_MAP,
    getPlanDisplayName
} from '../../../config/masterAdminConfig';

const useLicenses = () => {
    const { isConnected, fetchUsers, lastFetchError, user } = useFirebase(); // GET USER & ERROR
    const [licenses, setLicenses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isInitialized, setIsInitialized] = useState(false);
    const [recentActivations, setRecentActivations] = useState([]); // NEW: Track recent activations
    const [retryCount, setRetryCount] = useState(0); // Track retries
    const [debugStats, setDebugStats] = useState({ usersFetched: 0, hotmartFetched: 0, mappedTotal: 0 }); // NEW DEBUG
    const [metrics, setMetrics] = useState({
        mrr: 0,
        totalUsers: 0,
        activeSubs: 0,
        churnRate: 0,
        topPlan: 'Ninguno',
        topPlanPercentage: 0,
        totalSuscribableUsers: 0
    });

    /**
     * Determines if a user is a client
     */
    const determineIsClient = (u) => {
        // SRE Official ID or Name Match
        if (u.spreadsheetId === '181sV7piunwM2nHfKBrTxX4WT30UeWLObRXBHFgwz4x4' ||
            (u.companyName || '').toLowerCase().includes('signature real estate') ||
            (u.email || '').includes('publicidadynegociosenlinea')) {
            return true;
        }

        // Exclude Master Admin
        if ((u.name || '').toLowerCase().includes('eduardo alfaro') ||
            (u.email || '').includes('ealogistica')) {
            return false;
        }

        return u.isClient !== undefined ? u.isClient : ['owner', 'pro', 'teams', 'socios', 'trial'].includes(u.plan);
    };

    /**
     * Filters out system users - RELAXED FOR DEBUGGING
     */
    const filterSystemUsers = (u) => {
        // Basic sanity check
        if (!u.email) return false;
        // Exclude system accounts if necessary
        if ((u.name || '').toLowerCase().includes('admin system')) return false;
        return true;
    };

    /**
     * Groups licenses by company
     */
    const groupLicenses = (data) => {
        const groups = {};
        data.forEach(l => {
            let sid = (l.spreadsheetId || l.companyId || l.id || 'NO_ID').toString().trim().toLowerCase();

            // ABSOLUTE ATOMIC ISOLATION: Separate all prospects/campaign users into unique cards
            const isGenericId = !sid || sid === 'global' || sid === '0' || sid === 'null' || sid === 'undefined' || sid === 'smartflow' || sid === 'no_id';
            if (isGenericId) {
                // Generar un ID único basado en el correo, nombre o un timestamp si todo falla
                sid = 'ATOMIC_USER:' + (l.email || l.name || l.id || ('temp_'+Math.random())).toLowerCase();
            }

            if (LEGACY_ID_NORMALIZE_MAP[sid]) sid = LEGACY_ID_NORMALIZE_MAP[sid];

            // Apply name override
            if (COMPANY_NAME_MAP[sid]) {
                l.companyName = COMPANY_NAME_MAP[sid];
                l.owner = COMPANY_NAME_MAP[sid];
            }

            if (!groups[sid]) groups[sid] = [];
            groups[sid].push(l);
        });

        // Final Merge Pass
        const mergedGroups = {};
        Object.entries(groups).forEach(([sid, members]) => {
            const u = members[0];
            const companyName = (u.companyName || '').trim().toLowerCase();

            let mergeKey = sid;
            if (!u.spreadsheetId && companyName && companyName.length > 3 && companyName !== 'smartflow suite') {
                mergeKey = 'NAME:' + companyName;
            }

            if (!mergedGroups[mergeKey]) mergedGroups[mergeKey] = [];
            mergedGroups[mergeKey] = [...mergedGroups[mergeKey], ...members];
        });

        // Build final license list
        return Object.values(mergedGroups).map(group => {
            const owner = group.find(m => m.role === 'owner') || group.find(m => m.isClient) || group[0];
            const ownerName = owner.name || owner.owner || owner.email || 'Usuario Sin Nombre';
            const bestCompanyName = group.find(m => m.companyName && m.companyName.length > 2)?.companyName || owner.companyName || ownerName;

            const validMembers = group.filter(u => {
                const name = (u.owner || u.name || '').toLowerCase();
                const email = (u.email || '').toLowerCase();
                if (name.includes('eduardo alfaro') || email.includes('publicidadynegociosenlinea') || email.includes('ealogistica')) return false;
                return true;
            });

            // Determine best plan
            const PLAN_PRIORITY_SCORE = { 'owner': 5, 'socios': 4, 'teams': 3, 'pro': 2, 'basic': 1, 'trial': 1 };
            let bestPlan = 'basic';
            let maxScore = 0;
            group.forEach(m => {
                const score = PLAN_PRIORITY_SCORE[m.plan?.toLowerCase()] || 0;
                if (score > maxScore) { maxScore = score; bestPlan = m.plan; }
            });

            const finalObject = {
                ...owner,
                companyName: bestCompanyName,
                plan: bestPlan,
                isClient: group.some(m => m.isClient),
                memberCount: validMembers.length,
                members: validMembers,
                isPrimaryDisplay: true
            };
            
            return finalObject;
        }).filter(l => {
            const name = (l.companyName || l.owner || l.email || '').toLowerCase();
            if (name.includes('smartflow suite') || (!name && !l.email)) return false;

            // Strict Filter: Only show Owners, explicit Clients OR Trial/Basic users
            const role = (l.role || '').toLowerCase();
            const plan = (l.plan || '').toLowerCase();
            const isTargetPlan = plan === 'trial' || plan === 'basic' || plan === 'prospecto';
            
            const passes = (role === 'owner' || l.isClient || isTargetPlan);
            
            if (!passes) return false;

            return true;
        });
    };

    /**
     * Calculates dashboard metrics
     */
    const calculateMetrics = (mappedLicenses) => {
        const clientUsers = mappedLicenses.filter(l => l.isClient);
        // Include both active and pending_activation (purchased but not yet used)
        const activeOrPendingClients = clientUsers.filter(l =>
            l.status === 'active' || l.status === 'pending_activation'
        );

        // Count Hotmart purchases (real revenue) - includes pending activation!
        const paidUsers = activeOrPendingClients.filter(l => {
            const hasPaidPlan = (PRICING[l.plan] || 0) > 0;
            // Relaxed source check: If they have a paid plan, count it as revenue for dashboard purposes
            // This ensures manual sales or missing metadata sales still show $$
            return hasPaidPlan;
        });

        const mrr = paidUsers.reduce((acc, curr) => acc + (PRICING[curr.plan] || 0), 0);

        // Calculate top plan
        const planCounts = {};
        paidUsers.forEach(sub => {
            const p = getPlanDisplayName(sub.plan);
            planCounts[p] = (planCounts[p] || 0) + 1;
        });

        let topPlan = 'Ninguno';
        let topCount = 0;
        Object.entries(planCounts).forEach(([plan, count]) => {
            if (count > topCount) {
                topCount = count;
                topPlan = plan;
            }
        });

        const topPlanPercentage = paidUsers.length > 0 ? ((topCount / paidUsers.length) * 100).toFixed(0) : 0;

        return {
            mrr,
            totalUsers: mappedLicenses.length,
            totalSuscribableUsers: clientUsers.length,
            activeSubs: paidUsers.length,
            churnRate: clientUsers.length > 0 ? ((clientUsers.length - activeOrPendingClients.length) / clientUsers.length * 100).toFixed(1) : 0,
            topPlan,
            topPlanPercentage
        };
    };

    useEffect(() => {
        let initTimeout;

        if (!isConnected) {
            initTimeout = setTimeout(() => {
                if (!isInitialized) {
                    console.log("useLicenses: Timeout (30s) - marking as initialized despite no connection");
                    setLoading(false);
                    setError('No se pudo conectar a Firebase. Verifique su internet y haga clic en "Reintentar".');
                    setIsInitialized(true);
                }
            }, 30000); // Extended to 30s
            return () => clearTimeout(initTimeout);
        }

        // Skip context wipe if navigating away
        if (!window.location.hash.includes('master-admin') && window.location.hash !== '#/' && window.location.hash !== '') {
            setIsInitialized(true);
            return;
        }

        const fetchAndCalculate = async () => {
            let users = []; // Declare outside try so it's accessible in finally
            try {
                setLoading(true);
                setError(null);

                // 1. Fetch users from users collection (existing logic)
                users = await fetchUsers(true);
            console.log(`🕵️ Master Admin: Fetched ${users.length} raw users from Firestore.`);
            if (users.length > 0) {
                console.log("🕵️ First user sample:", { email: users[0].email, plan: users[0].plan, role: users[0].role });
            } // Force Global View

                // 2. NEW: Fetch licenses from licenses collection (Hotmart purchases)
                let hotmartLicenses = [];
                try {
                    const licensesSnap = await getDocs(collection(db, 'licenses'));
                    hotmartLicenses = licensesSnap.docs.map(doc => ({
                        id: doc.id,
                        ...doc.data()
                    }));
                    console.log(`📦 Fetched ${hotmartLicenses.length} licenses from 'licenses' collection`);
                } catch (licErr) {
                    console.warn('Could not fetch licenses collection:', licErr);
                }

                // 3. NEW STRATEGY: Merge License Data into Users + Add Valid Orphans
                const licenseMap = {};
                hotmartLicenses.forEach(lic => {
                    if (lic.ownerEmail) licenseMap[lic.ownerEmail.toLowerCase()] = lic;
                });

                // Map users and ENRICH with license data if available
                const mappedUsers = users.map(u => {
                    const email = (u.email || '').toLowerCase();
                    const linkedLicense = licenseMap[email];

                    // If user has a license, they are DEFINITELY a client with a specific plan
                    const isClient = linkedLicense ? true : determineIsClient(u);
                    const plan = linkedLicense ? (linkedLicense.plan || 'pro').toLowerCase() : (u.plan || 'basic');
                    const status = linkedLicense && linkedLicense.status === 'ACTIVE' ? 'pending_activation' : (u.status || 'active');

                    return {
                        id: u.id,
                        email: u.email || '',
                        name: u.name || '',
                        owner: u.name || u.email,
                        status: status,
                        plan: plan,
                        role: u.role || 'user',
                        created: u.created || new Date().toISOString(),
                        spreadsheetId: u.spreadsheetId || u.companyId,
                        isClient: isClient, // Force true if license exists
                        companyName: u.companyName || '',
                        source: linkedLicense ? 'hotmart' : (u.source || 'manual'),
                        hasLicense: !!linkedLicense
                    };
                }).filter(u => filterSystemUsers(u));

                // Add ORPHAN licenses (purchased but no user account yet)
                const existingEmails = new Set(mappedUsers.map(u => (u.email || '').toLowerCase()));

                const orphanLicenses = hotmartLicenses
                    .filter(lic => {
                        const licEmail = (lic.ownerEmail || '').toLowerCase();
                        if (lic.status === 'REVOKED') return false;
                        return licEmail && !existingEmails.has(licEmail);
                    })
                    .map(lic => ({
                        id: lic.id || lic.licenseKey,
                        email: lic.ownerEmail || '',
                        name: lic.ownerName || '',
                        owner: lic.ownerName || lic.ownerEmail || 'Cliente Hotmart',
                        status: lic.status === 'ACTIVE' ? 'pending_activation' : 'active',
                        plan: (lic.plan || 'pro').toLowerCase(),
                        role: 'owner',
                        created: lic.createdAt || new Date().toISOString(),
                        spreadsheetId: `biz_${(lic.licenseKey || lic.id || '').replace(/-/g, '_')}`,
                        isClient: true,
                        companyName: lic.ownerName || 'Nuevo Cliente',
                        source: 'hotmart',
                        licenseKey: lic.licenseKey || lic.id,
                        isPendingActivation: lic.status === 'ACTIVE',
                        hotmartTransactionId: lic.hotmartTransactionId || lic.id
                    }));

                // Combine sources
                const allMappedLicenses = [...mappedUsers, ...orphanLicenses];

                console.log(`📦 useLicenses: Mapped ${allMappedLicenses.length} total licenses (Users + Hotmart)`);
                console.table(allMappedLicenses.map(l => ({ email: l.email, plan: l.plan, role: l.role })));

                // DEBUG STATS
                setDebugStats({
                    usersFetched: users.length,
                    hotmartFetched: hotmartLicenses.length,
                    mappedTotal: allMappedLicenses.length,
                    lastError: lastFetchError, // PASS ERROR
                    projectId: 'smartflow-saas', // HARDCODED FOR VISIBILITY
                    authUid: user?.uid || 'NOT_AUTH'
                });

                console.log(`📦 useLicenses: Mapped ${allMappedLicenses.length} total licenses (Users + Hotmart)`);


                // Formateamos las licencias para validación básica
                const cleanLicenses = allMappedLicenses.filter(l => {
                    const company = (l.companyName || '').toUpperCase();
                    
                    // Filter the specific "SIGNATURE REAL ESTATE" duplicate if it has $0 and basic plan
                    if (company.includes('SIGNATURE REAL ESTATE') && l.plan === 'basic' && (!l.source || l.source === 'manual')) return false;
                    
                    return true;
                });
                console.log(`✅ useLicenses: ${cleanLicenses.length} licenses passed the Clean Filter.`);
                console.table(cleanLicenses.map(l => ({ email: l.email, plan: l.plan, role: l.role })));

                // Group licenses by company
                console.log(`🕵️ Master Admin: ${cleanLicenses.length} valid licenses after basic filtering.`);
                
                // --- SPECIAL DEBUG FOR MOTOS ---
                const motosMatch = allMappedLicenses.find(l => (l.email || '').includes('motos') || (l.owner || '').includes('motos'));
                if (motosMatch) {
                    console.warn("🎯 MOTOS ACCOUNT FOUND IN RAW DATA:", {
                        email: motosMatch.email,
                        plan: motosMatch.plan,
                        role: motosMatch.role,
                        companyId: motosMatch.companyId,
                        isClient: motosMatch.isClient,
                        includedInClean: cleanLicenses.some(c => c.email === motosMatch.email)
                    });
                } else {
                    console.error("❌ MOTOS ACCOUNT TOTALLY MISSING FROM RAW DATA. Check Firestore structure.");
                }

                const finalLicenses = groupLicenses(cleanLicenses);
                console.log(`🕵️ Master Admin: ${finalLicenses.length} unique business groups formed.`);
                
                // FINAL BUG HUNT - Print FULL final array if motos is there
                console.warn("🚨 FULL FINAL LICENSES (Length: " + finalLicenses.length + "):", finalLicenses.map(l => l.email || l.companyName));
                
                // Add to groups
                setLicenses(finalLicenses);

                // Calculate metrics (EXCLUDE TEST USERS)
                const calculatedMetrics = calculateMetrics(cleanLicenses);
                setMetrics(calculatedMetrics);

                // NEW: Detect recent activations (last 48 hours)
                const now = new Date();
                const hours48ago = new Date(now.getTime() - 48 * 60 * 60 * 1000);

                const recentlyActivated = hotmartLicenses
                    .filter(lic => {
                        if (lic.status !== 'USED' || !lic.activatedAt) return false;
                        const activatedDate = new Date(lic.activatedAt);
                        return activatedDate > hours48ago;
                    })
                    .map(lic => ({
                        id: lic.id,
                        name: lic.ownerName || 'Cliente',
                        email: lic.ownerEmail,
                        plan: lic.plan,
                        activatedAt: lic.activatedAt,
                        licenseKey: lic.licenseKey || lic.id
                    }));

                setRecentActivations(recentlyActivated);
                if (recentlyActivated.length > 0) {
                    console.log(`🔔 ${recentlyActivated.length} activation(s) in last 48h:`, recentlyActivated);
                }

            } catch (error) {
                console.error("Error fetching data:", error);
                setError(error.message || "Error desconocido al cargar licencias.");
            } finally {
                // FAILURE CHECK: If we have no users but we DO have a lastFetchError from context, show it!
                // validUsers check:
                if (lastFetchError && (!users || users.length === 0)) {
                    console.error("⚠️ useLicenses: Caught Context Error ->", lastFetchError);
                    const debugMsg = `(User: ${user?.email || 'Unknown'})`;
                    setError(`${lastFetchError} ${debugMsg}`);
                }

                setLoading(false);
                setIsInitialized(true);
            }
        };

        fetchAndCalculate();
    }, [isConnected, retryCount]); // Added retryCount to trigger re-fetch on retry

    /**
     * Filters and sorts licenses based on search and display options
     */
    const getFilteredLicenses = (searchTerm, showTeamMembers) => {
        const lowerSearch = (searchTerm || '').toLowerCase();

        return licenses.filter(l =>
            // 1. Search Logic
            ((l.owner || '').toLowerCase().includes(lowerSearch) ||
                (l.email || '').toLowerCase().includes(lowerSearch) ||
                (l.companyName || '').toLowerCase().includes(lowerSearch)) &&
            // 2. Team Member Logic (Show if toggled OR if it's a primary display item like Owner)
            (showTeamMembers || l.isPrimaryDisplay || l.isClient)
        ).sort((a, b) => {
            // Sort by Plan Priority then Date
            const priorityA = PLAN_PRIORITY[a.plan?.toLowerCase()] ?? 99;
            const priorityB = PLAN_PRIORITY[b.plan?.toLowerCase()] ?? 99;
            if (priorityA !== priorityB) return priorityA - priorityB;

            const dateA = new Date(a.created).getTime() || 0;
            const dateB = new Date(b.created).getTime() || 0;
            return dateB - dateA;
        });
    };

    // Manual retry function
    const retryLoad = () => {
        console.log('🔄 Manual retry triggered');
        setRetryCount(prev => prev + 1);
        setIsInitialized(false);
        setLoading(true);
        setError(null);
    };

    return {
        licenses,
        setLicenses,
        loading,
        error,
        isInitialized,
        metrics,
        getFilteredLicenses,
        recentActivations, // NEW: Export recent activations
        retryLoad, // NEW: Manual retry function
        retryCount, // NEW: Track retry attempts
        debugStats // NEW: Export debug stats
    };
};

export default useLicenses;
