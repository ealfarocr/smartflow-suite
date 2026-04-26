// SmartFlow WhatsApp Connector - Background Service Worker

const FIREBASE_API_KEY = "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs";

// Refresh Firebase ID Token using Refresh Token
async function refreshIdToken() {
    const stored = await chrome.storage.local.get(['smartflow_user']);
    const user = stored.smartflow_user;

    if (!user || !user.refreshToken) {
        console.log('❌ [SmartFlow] No refresh token available');
        return null;
    }

    console.log('🔄 [SmartFlow] Refreshing ID token...');

    const url = `https://securetoken.googleapis.com/v1/token?key=${FIREBASE_API_KEY}`;

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `grant_type=refresh_token&refresh_token=${user.refreshToken}`
        });

        const data = await response.json();

        if (data.error) {
            console.error('❌ [SmartFlow] Token refresh failed:', data.error);
            return null;
        }

        // Update stored user with new tokens
        user.idToken = data.id_token;
        user.refreshToken = data.refresh_token;
        await chrome.storage.local.set({ smartflow_user: user });

        console.log('✅ [SmartFlow] Token refreshed successfully');
        return user;
    } catch (error) {
        console.error('❌ [SmartFlow] Token refresh error:', error);
        return null;
    }
}

// Get authenticated user (with token refresh)
async function getAuthenticatedUser() {
    const stored = await chrome.storage.local.get(['smartflow_user']);
    let user = stored.smartflow_user;

    if (!user) {
        return null;
    }

    // Always refresh token to ensure it's valid (tokens expire after 1 hour)
    const refreshedUser = await refreshIdToken();
    return refreshedUser || user;
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_USER') {
        chrome.storage.local.get(['smartflow_user'], (result) => {
            sendResponse({ user: result.smartflow_user || null });
        });
        return true; // Keep channel open for async response
    }

    if (message.type === 'ADD_LEAD') {
        addLeadToFirestore(message.lead)
            .then(result => sendResponse({ success: true, result }))
            .catch(error => {
                console.error('❌ [SmartFlow] ADD_LEAD failed:', error);
                sendResponse({ success: false, error: error.message });
            });
        return true;
    }

    if (message.type === 'INCREMENT_STATS') {
        chrome.storage.local.get(['smartflow_user'], async (result) => {
            if (result.smartflow_user) {
                const user = result.smartflow_user;
                user.leadsToday = (user.leadsToday || 0) + 1;
                user.leadsTotal = (user.leadsTotal || 0) + 1;
                await chrome.storage.local.set({ smartflow_user: user });
                sendResponse({ success: true });
            }
        });
        return true;
    }
    if (message.type === 'GET_COMPANIES') {
        fetchCompanies()
            .then(companies => sendResponse({ success: true, companies }))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true;
    }

    if (message.type === 'SYNC_AUTH') {
        console.log('💾 [SmartFlow] Saving synced user:', message.user?.email);
        if (message.user) {
            chrome.storage.local.set({ smartflow_user: message.user }, () => {
                sendResponse({ success: true });
                // Also notify popup/content if needed
            });
        } else {
            // Handle logout sync if needed
            chrome.storage.local.remove(['smartflow_user'], () => {
                sendResponse({ success: true });
            });
        }
        return true;
    }
});

// Fetch companies from Firestore
async function fetchCompanies() {
    const stored = await chrome.storage.local.get(['smartflow_user']);
    const user = stored.smartflow_user;

    if (!user || !user.idToken) {
        throw new Error('No authenticated');
    }

    const projectId = 'smartflow-saas';
    // List documents in 'companies' collection
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/companies?pageSize=50`;

    const response = await fetch(url, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${user.idToken}`
        }
    });

    if (!response.ok) {
        throw new Error('Failed to fetch companies');
    }

    const data = await response.json();

    // Transform Firestore documents to simple objects
    return (data.documents || []).map(doc => {
        const fields = doc.fields || {};
        const pathParts = doc.name.split('/');
        const id = pathParts[pathParts.length - 1];

        // Try to find a display name field (name, nombre, businessName, etc.)
        const name = fields.name?.stringValue ||
            fields.nombre?.stringValue ||
            fields.businessName?.stringValue ||
            fields.companyName?.stringValue ||
            id; // Fallback to ID

        return { id, name };
    });
}

// Fetch full user profile from Firestore to ensure companyId is fresh
async function fetchUserProfile(idToken, uid) {
    console.log('🔄 [SmartFlow] Fetching fresh user profile for:', uid);
    const projectId = 'smartflow-saas';
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`;

    try {
        const response = await fetch(url, {
            headers: { 'Authorization': `Bearer ${idToken}` }
        });

        if (!response.ok) {
            console.warn('⚠️ [SmartFlow] Failed to fetch profile:', response.status);
            return null;
        }

        const data = await response.json();
        const fields = data.fields || {};

        return {
            companyId: fields.companyId?.stringValue,
            companyName: fields.companyName?.stringValue || fields.businessName?.stringValue
        };
    } catch (e) {
        console.error('❌ [SmartFlow] Profile fetch error:', e);
        return null;
    }
}

// Add lead to Firestore
async function addLeadToFirestore(leadData) {
    console.log('🔥 [SmartFlow] addLeadToFirestore called with:', leadData);

    // Get authenticated user with refreshed token
    let user = await getAuthenticatedUser();

    if (!user || !user.idToken) {
        console.error('❌ [SmartFlow] No authenticated user or missing idToken');
        throw new Error('No authenticated - Please login again in the extension popup');
    }

    // --- CRITICAL FIX: FORCE REFRESH PROFILE DATA ---
    // This ensures we have the latest companyId if it changed in the CRM (CRM Auto-Healing)
    const freshProfile = await fetchUserProfile(user.idToken, user.uid);
    if (freshProfile && freshProfile.companyId) {
        console.log(`✅ [SmartFlow] Fresh Profile Loaded. Updating CompanyID: ${user.companyId} -> ${freshProfile.companyId}`);

        // Update local object
        user.companyId = freshProfile.companyId;
        user.companyName = freshProfile.companyName || user.companyName;

        // Persist updates to storage for next time
        await chrome.storage.local.set({ smartflow_user: user });
    }
    // ------------------------------------------------

    const projectId = 'smartflow-saas';

    // DETAILED LOGGING for debugging
    console.log('📦 [SmartFlow] leadData received:', JSON.stringify(leadData, null, 2));
    console.log('👤 [SmartFlow] user object:', JSON.stringify(user, null, 2));
    console.log('🔍 [SmartFlow] leadData.targetCompanyId:', leadData.targetCompanyId);
    console.log('🔍 [SmartFlow] user.companyId:', user.companyId);
    console.log('🔍 [SmartFlow] user.uid:', user.uid);

    // Use target company if specified (for admins), otherwise user's company
    const companyId = leadData.targetCompanyId || user.companyId || user.uid;

    // VALIDATION: Warn if we're falling back to uid
    if (!leadData.targetCompanyId && !user.companyId) {
        console.warn('⚠️ [SmartFlow] WARNING: Using user.uid as companyId fallback! Lead may not appear in correct business.');
    }

    // Generate unique lead ID
    const leadId = `whatsapp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    console.log('✅ [SmartFlow] FINAL companyId to use:', companyId);
    console.log('✅ [SmartFlow] Generated leadId:', leadId);

    // CRITICAL FIX: Write to /leads collection (NOT /companies/{id}/leads)
    // The SmartFlow app reads from /leads and filters by companyId field
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/leads?documentId=${leadId}`;

    console.log('🌐 [SmartFlow] Firestore URL:', url);

    const firestoreDoc = {
        fields: {
            // CRITICAL: companyId field for filtering in the app
            companyId: { stringValue: companyId },
            nombre: { stringValue: leadData.name || '' },
            telefono: { stringValue: leadData.phone || '' },
            email: { stringValue: leadData.email || '' },
            observaciones: { stringValue: leadData.message || '' },
            estado: { stringValue: 'NUEVO' },
            fuente: { stringValue: 'WhatsApp Web' },
            propiedad: { stringValue: '' },
            propertyId: { stringValue: '' },
            fechaCreacion: { stringValue: new Date().toISOString() },
            createdBy: { stringValue: user.uid },
            createdByEmail: { stringValue: user.email },
            importedVia: { stringValue: 'SmartFlow WhatsApp Connector' }
        }
    };

    console.log('📄 [SmartFlow] Document to send:', JSON.stringify(firestoreDoc, null, 2));

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${user.idToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(firestoreDoc)
    });

    console.log('📬 [SmartFlow] Response status:', response.status, response.statusText);

    if (!response.ok) {
        const error = await response.json();
        console.error('❌ [SmartFlow] Firestore error:', error);
        throw new Error(error.error?.message || 'Failed to create lead');
    }

    const result = await response.json();
    console.log('✅ [SmartFlow] Lead created successfully:', result.name);
    return result;
}

// Handle extension install/update
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('SmartFlow WhatsApp Connector installed!');
    }
});
