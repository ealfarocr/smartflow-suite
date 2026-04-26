import React, { createContext, useContext, useState, useEffect } from 'react';
import { useFirebase } from './FirebaseContext';
import { useUser } from './UserContext';
import { useNotification } from './NotificationContext';
import { safeLower, safeTrim } from '../utils/safeString';
import { BROKEN_SPREADSHEET_IDS, CORRECT_FALLBACK_ID } from '../config/systemConfig';

const DataContext = createContext();

export const useData = () => useContext(DataContext);

const INITIAL_DATA = {
    clients: [],
    leads: [],
    products: [],
    orders: [],
    activityLog: [],
    whatsappSettings: {
        phoneNumber: '',
        defaultTemplate: 'Hola {{nombre}}, te contacto desde Signature Real Estate sobre la propiedad {{propiedad}}. Estado: {{estado}}. Precio: ${{precio}}.'
    },
    currency: 'USD',
    exchangeRate: 1
};

// --- HELPERS (Module Scope) ---
const normalizeHeader = (header) => {
    if (!header) return '';
    return String(header)
        .toUpperCase()
        .trim()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // Remove accents
};

const normalizeDate = (dateStr) => {
    if (!dateStr) return '';
    const cleanDateStr = String(dateStr).split(' ')[0];
    if (/^\d{4}-\d{2}-\d{2}$/.test(cleanDateStr)) return cleanDateStr;
    const parts = cleanDateStr.split(/[/-]/);
    if (parts.length === 3) {
        if (parts[2].length === 4) return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        if (parts[0].length === 4) return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
    return cleanDateStr;
};

const cleanPrice = (priceStr) => {
    if (!priceStr) return 0;
    const cleaned = String(priceStr).replace(/[^0-9]+/g, "");
    return Number(cleaned) || 0;
};

import { useGoogle } from './GoogleContext'; // Import GoogleContext

export const DataProvider = ({ children }) => {
    const { currentUser } = useUser();
    const {
        fetchLeads, syncLead, deleteLead, isConnected,
        fetchProperties, syncProperty, deleteProperty,
        fetchAppointments, syncAppointment, deleteAppointment,
        subscribeToCollection, // IMPORTED Real-Time Listener
        fetchClients, syncClient, deleteClient,
        fetchOrders, syncOrder, deleteOrder,
        fetchActivity, syncActivity,
        fetchCampaigns, syncCampaign, deleteCampaign,
        fetchSettings, // Added fetchSettings
        saveSetting, // Added saveSetting for persistence
        bulkUpdateLeads, // Need this for Sheet Sync
        bulkUpdateProperties,
        bulkUpdateAppointments
    } = useFirebase();

    // Use Google Context for Sheet Operations
    const {
        fetchLeads: fetchSheetLeads,
        fetchProperties: fetchSheetProperties,
        fetchCampaigns: fetchSheetCampaigns,
        syncCampaign: syncSheetCampaign,
        deleteCampaign: deleteSheetCampaign,
        isConnected: isGoogleConnected
    } = useGoogle();

    // Use Notifications for Toast feedback
    const { success: notifySuccess, error: notifyError } = useNotification();

    // SELF-HEALING: Recover ID from User Profile if missing
    useEffect(() => {
        if (currentUser && currentUser.spreadsheetId) {
            const localId = localStorage.getItem('crm_spreadsheet_id');
            // FIX: Only auto-heal if ID is MISSING. Do not overwrite if different, 
            // because Master Admin might be viewing a client (which sets a different localId).
            if (!localId) {
                console.log("🩹 DataContext: Auto-Healing Missing ID from User Profile", currentUser.spreadsheetId);
                localStorage.setItem('crm_spreadsheet_id', currentUser.spreadsheetId);
                // Force a reload if it was missing to ensure data fetches
                window.location.reload();
            }
        }
    }, [currentUser]);

    // REAL-TIME UPDATES (Auto-Fetch)
    useEffect(() => {
        console.log("📊 DataContext useEffect Check | isConnected:", isConnected, "| currentUser:", currentUser?.email, currentUser?.role);

        // CLOUD-FIRST ARCHITECTURE:
        // We do NOT rely on localStorage connection. We rely on the AUTHENTICATED USER'S PROFILE.
        // If currentUser has a spreadsheetId, we use it directly.
        if (isConnected && currentUser) {
            // FIX: For Master Admin/Owner, we MUST prefer localStorage/Masquerade ID over their profile ID.
            // Otherwise, they will always see their own data (SRE) even when viewing a client.
            const isAdmin = currentUser.role === 'admin' || currentUser.role === 'owner';
            let cloudId;

            if (isAdmin) {
                cloudId = localStorage.getItem('crm_spreadsheet_id') || currentUser.spreadsheetId;
                // Log Masquerade Mode
                if (cloudId !== currentUser.spreadsheetId) {
                    console.log(`🎭 Masquerade Mode Active. Viewing ID: ${cloudId}`);
                }
            } else {
                cloudId = currentUser.spreadsheetId || localStorage.getItem('crm_spreadsheet_id');
            }

            // --- FIREWALL: BLOCK TRULY BROKEN IDS ---
            // Blocks: 1P0... (Old Broken), 1_uEZ... (Excel Error)
            // REMOVED '181sV...' (Viva Guanacaste) from this list as it is VALID.
            // --- FIREWALL: BLOCK TRULY BROKEN IDS ---
            // Blocks: 1P0... (Old Broken), 1_uEZ... (Excel Error)
            // Centralized in systemConfig.js
            const BROKEN_IDS = BROKEN_SPREADSHEET_IDS;
            const CORRECT_ID = CORRECT_FALLBACK_ID;

            // 1. Sanitize: Remove /edit or other URL junk
            if (cloudId && cloudId.includes('/')) {
                cloudId = cloudId.split('/')[0].trim();
            }

            // 2. Block: Check if it matches any broken/deprecated ID
            const isBlocked = BROKEN_IDS.some(badId => cloudId && cloudId.includes(badId));

            if (isBlocked) {
                console.warn("🔥 DataContext Firewall: Intercepted Deprecated/Broken ID. Forcing New Master ID.");
                cloudId = CORRECT_ID;
            }
            // ----------------------------------
            // ----------------------------------

            // 1. Sync LocalStorage for consistency (Cache)
            // CRITICAL FIX: EXEMPT 'admin' ROLE from this check.
            // Why? Because Master Admin uses localStorage to "Masquerade" (Enter) other businesses.
            // If we enforce Cloud Profile ID here, we overwrite the "Masquerade" ID on every reload.
            const currentStored = localStorage.getItem('crm_spreadsheet_id');

            // Use the 'isAdmin' variable declared at the start of this useEffect
            if (!isAdmin && currentUser.spreadsheetId && currentUser.spreadsheetId !== currentStored) {
                // Check if the User Profile has a "Bad" ID
                const profileHasBadId = BROKEN_IDS.some(badId => currentUser.spreadsheetId.includes(badId));

                if (profileHasBadId) {
                    console.warn("🔥 DataContext Firewall: Preventing LocalStorage Pollution with Deprecated ID.");
                    localStorage.setItem('crm_spreadsheet_id', CORRECT_ID);
                } else {
                    console.log("☁️ CLOUD SYNC: Applying ID from User Profile:", currentUser.spreadsheetId);
                    localStorage.setItem('crm_spreadsheet_id', currentUser.spreadsheetId);
                }
            }

            // 2. Pass ID Explicitly to Fetchers (Bypassing LocalStorage Read inside Fetcher if possible, though Fetcher defaults to LS)
            // We pass it to ensure the Fetcher uses the correct scope.

            console.log("🚀 DataContext: LISTENING to Data Streams for ID:", cloudId, "| isAdmin:", isAdmin, "| currentUser:", currentUser?.email);

            // REAL-TIME LISTENERS (Replaces One-Time Fetch)
            // 1. LEADS
            const unsubLeads = subscribeToCollection('leads', (newLeads) => {
                setLeads(newLeads);
            }, cloudId);

            // 2. PROPERTIES (Smart Sync Wrapper)
            const unsubProps = subscribeToCollection('properties', (p) => {
                setProperties(prev => {
                    // We still use smartSync to protect local unsaved edits if any, 
                    // though usually real-time means we trust cloud 100%. 
                    // For safety, we just overwrite for now to ensure sync is perfect.
                    // Actually, let's keep smartSync logic but apply it to the incoming stream
                    const merged = smartSync(prev, p);
                    localStorage.setItem("sre_properties", JSON.stringify(merged));
                    return merged;
                });
            }, cloudId);

            // 3. APPOINTMENTS
            const unsubAppointments = subscribeToCollection('appointments', (apps) => {
                setAppointments(apps);
            }, cloudId);


            // fetchAppointments(cloudId).then(setAppointments); // Replaced by Listener

            // STATICS (Keep these as one-time fetch for now or convert if needed)
            fetchCampaigns().then(setCampaigns);

            // Fetch Settings and Apply Branding AND CURRENCY
            fetchSettings().then(settings => {
                const isMasterMode = !localStorage.getItem('crm_spreadsheet_id');
                const safeSettings = settings || {};

                // 1. COMPANY NAME
                // Priority: 1. Cloud Settings | 2. Existing Local Storage (from Master Admin) | 3. Default
                const finalName = safeSettings.companyName || localStorage.getItem('companyName') || (isMasterMode ? 'SmartFlow Suite' : 'Signature Real Estate');
                localStorage.setItem('companyName', finalName);
                window.dispatchEvent(new Event('companyNameUpdated'));

                // 2. COMPANY LOGO
                if (safeSettings.companyLogo) {
                    localStorage.setItem('companyLogo', safeSettings.companyLogo);
                } else {
                    localStorage.removeItem('companyLogo'); // CLEAR old logo (Crucial fix)
                }
                window.dispatchEvent(new Event('logoUpdated'));

                // 3. BRAND COLORS
                if (safeSettings.brandColors) {
                    try {
                        const parsedColors = typeof safeSettings.brandColors === 'string' ? JSON.parse(safeSettings.brandColors) : safeSettings.brandColors;
                        localStorage.setItem('sre_brand_colors', JSON.stringify(parsedColors));
                        localStorage.setItem('brandColors', JSON.stringify(parsedColors)); // Legacy
                        window.dispatchEvent(new Event('brandColorsUpdated'));
                    } catch (e) {
                        console.error("Error parsing brand colors:", e);
                    }
                }

                // 4. THEME MODE (Light/Dark) - Sync from Cloud
                if (safeSettings.themeMode) {
                    const currentLocal = localStorage.getItem('sre_theme');
                    if (currentLocal !== safeSettings.themeMode) {
                        console.log(`☁️ Syncing Theme from Cloud: ${safeSettings.themeMode}`);
                        localStorage.setItem('sre_theme', safeSettings.themeMode);
                        // Ideally we'd trigger a context update, but a reload ensures clean state for now if mismatch
                        // Or we can let the user's local override momentarily until next refresh.
                        // Let's force a DOM update to be sure? No, ThemeContext controls DOM.
                        // We will rely on eventual consistency or next reload, 
                        // BUT to be thorough, let's dispatch an event.
                        window.dispatchEvent(new CustomEvent('cloudThemeSync', { detail: safeSettings.themeMode }));
                    }
                }
                // (Logic continued from above for Theme Mode)

                // 4. WHATSAPP SETTINGS
                if (safeSettings.whatsappSettings) {
                    setData(prev => ({
                        ...prev,
                        whatsappSettings: safeSettings.whatsappSettings
                    }));
                }

                // 5. CURRENCY
                // Priority: 1. Cloud | 2. Default (USD)
                const finalCurrency = safeSettings.currency || 'USD';
                const finalRate = safeSettings.exchangeRate || 1;

                // 6. RESEND API KEY (Critical for Mobile)
                // Priority: 1. Cloud | 2. LocalStorage (Legacy)
                const cloudKey = safeSettings.resend_api_key;
                if (cloudKey) {
                    localStorage.setItem('resend_api_key', cloudKey); // Sync to local for unmodified services
                }

                setData(prev => ({
                    ...prev,
                    currency: finalCurrency,
                    exchangeRate: finalRate,
                    whatsappSettings: safeSettings.whatsappSettings || prev.whatsappSettings,
                    resend_api_key: cloudKey || localStorage.getItem('resend_api_key')
                }));

                localStorage.setItem('app_currency', finalCurrency);
                localStorage.setItem('app_exchange_rate', finalRate);
                window.dispatchEvent(new Event('currencyUpdated'));
            });

            // CLEANUP LISTENERS
            return () => {
                console.log("🔌 Unsubscribing from Data Streams...");
                if (unsubLeads) unsubLeads();
                if (unsubProps) unsubProps();
                if (unsubAppointments) unsubAppointments();
            };
        }
    }, [isConnected, currentUser, fetchLeads, fetchProperties, fetchAppointments, fetchCampaigns, fetchSettings, subscribeToCollection]);

    // 1. Explicit Leads State (Persistence: Local + Cloud)
    const [leads, setLeads] = useState(() => {
        try {
            const saved = localStorage.getItem("sre_leads");
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            console.error("Error parsing leads:", e);
            return [];
        }
    });

    useEffect(() => {
        localStorage.setItem("sre_leads", JSON.stringify(leads));
    }, [leads]);

    // 2. Other Data State (Preserving legacy local persistence for non-critical data like settings)
    const [data, setData] = useState(() => {
        try {
            const saved = localStorage.getItem("sre_data_v3");
            const parsedData = saved ? JSON.parse(saved) : INITIAL_DATA;
            if (!parsedData.whatsappSettings) parsedData.whatsappSettings = INITIAL_DATA.whatsappSettings;
            return {
                ...INITIAL_DATA,
                ...parsedData,
                leads: [],
                clients: Array.isArray(parsedData.clients) ? parsedData.clients : [],
                products: Array.isArray(parsedData.products) ? parsedData.products : [],
                orders: Array.isArray(parsedData.orders) ? parsedData.orders : [],
                activityLog: Array.isArray(parsedData.activityLog) ? parsedData.activityLog : [],
                currency: (typeof parsedData.currency === 'string' ? parsedData.currency : 'USD') || 'USD',
                exchangeRate: parsedData.exchangeRate || 1
            };
        } catch (e) {
            console.error("Error parsing general data:", e);
            return INITIAL_DATA;
        }
    });

    // 3. Properties State (Restored Persistence)
    const [properties, setProperties] = useState(() => {
        try {
            const saved = localStorage.getItem("sre_properties");
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            console.error("Error parsing properties:", e);
            return [];
        }
    });

    // Validates if a synced/imported item is real data or ghost row
    const isValidItem = (item) => {
        // Must have an ID and at least (Name OR Price OR Description)
        // Adjust logic to be as strict as needed to avoid "False Properties"
        if (!item.id) return false;
        const hasContent = item.name || item.price || item.description || item.location;
        return !!hasContent;
    };

    // 4. Campaigns State (Direct Mode)
    const [campaigns, setCampaigns] = useState([]);

    // 5. Appointments State (Direct Mode)
    const [appointments, setAppointments] = useState([]);


    // --- Actions ---

    const logActivity = (activity) => {
        const newActivity = {
            ...activity,
            id: Date.now(),
            timestamp: new Date().toISOString()
        };
        setData(prev => {
            const updatedLog = [newActivity, ...prev.activityLog].slice(0, 100);
            const updatedData = { ...prev, activityLog: updatedLog };
            localStorage.setItem("sre_data_v3", JSON.stringify(updatedData));
            return updatedData;
        });

        if (isConnected) {
            syncActivity(newActivity);
        }
    };

    const addItem = async (collection, item) => {
        const newItem = { ...item, id: Date.now(), createdAt: new Date().toISOString() };

        // OPTIMISTIC UPDATE (Update UI first)
        // We keep this to make the app feel fast, BUT we explicitly handle the rollback/error if cloud fails.

        try {
            if (collection === 'leads') {
                setLeads(prev => [newItem, ...prev]);
                if (isConnected) {
                    await syncLead(newItem);
                    console.log(`✅ [addItem] Lead synced to cloud: ${newItem.id}`);
                }
            } else if (collection === 'properties') {
                setProperties(prev => {
                    const newList = [newItem, ...prev];
                    localStorage.setItem("sre_properties", JSON.stringify(newList));
                    return newList;
                });
                if (isConnected) await syncProperty(newItem);
            } else if (collection === 'appointments') {
                setAppointments(prev => [newItem, ...prev]);
                if (isConnected) await syncAppointment(newItem);
            } else if (collection === 'clients') {
                setData(prev => {
                    const updated = { ...prev, clients: [newItem, ...prev.clients] };
                    localStorage.setItem("sre_data_v3", JSON.stringify(updated));
                    return updated;
                });
                if (isConnected) await syncClient(newItem);
            } else if (collection === 'orders') {
                setData(prev => {
                    const updated = { ...prev, orders: [newItem, ...prev.orders] };
                    localStorage.setItem("sre_data_v3", JSON.stringify(updated));
                    return updated;
                });
                if (isConnected) await syncOrder(newItem);
            }

            // Success notification
            const collectionNames = {
                leads: 'Lead',
                properties: 'Propiedad',
                appointments: 'Cita',
                clients: 'Cliente',
                orders: 'Orden'
            };
            notifySuccess(`${collectionNames[collection] || 'Item'} guardado correctamente`);

            // Log success only if we reached here
            logActivity({
                type: 'create',
                target: collection,
                message: `Nuevo item creado en ${collection}`
            });

        } catch (error) {
            console.error(`❌ [addItem] FAILED to sync ${collection}:`, error);
            notifyError(`Error al guardar: ${error.message}`);

            // ROLLBACK (Optional but recommended - for now just alert is enough to stop data loss illusion)
            // If we want to be fancy, we remove it from state. But alerting is the MVP fix.
        }
    };

    async function updateItem(collection, id, updates) {
        if (collection === 'leads') {
            // 1. Optimistic Update: Mark as unsynced
            setLeads(prev => prev.map(item => String(item.id) === String(id) ? { ...item, ...updates, _synced: false, _lastModified: Date.now() } : item));

            // 2. Trigger Sync
            const oldItem = leads.find(l => String(l.id) === String(id));
            if (oldItem) {
                const newItem = { ...oldItem, ...updates };
                if (isConnected) {
                    try {
                        await syncLead(newItem);
                        // 3. On Success: Mark as synced
                        console.log("Sync success for lead:", id);
                        setLeads(curr => curr.map(l => String(l.id) === String(id) ? { ...l, _synced: true } : l));
                        return true;
                    } catch (err) {
                        console.error("Sync failed for lead:", id, err);
                        throw err;
                    }
                }
            }
        } else if (collection === 'properties') {
            setProperties(prev => {
                const newList = prev.map(item => String(item.id) === String(id) ? { ...item, ...updates } : item);
                localStorage.setItem("sre_properties", JSON.stringify(newList));
                return newList;
            });
            const updatedItem = properties.find(p => String(p.id) === String(id));
            if (updatedItem && isConnected) return syncProperty({ ...updatedItem, ...updates });
        } else if (collection === 'appointments') {
            setAppointments(prev => prev.map(item => String(item.id) === String(id) ? { ...item, ...updates } : item));
            const updatedItem = appointments.find(a => String(a.id) === String(id));
            if (updatedItem && isConnected) return syncAppointment({ ...updatedItem, ...updates });
        } else if (collection === 'clients') {
            setData(prev => {
                const updatedList = prev.clients.map(item => String(item.id) === String(id) ? { ...item, ...updates } : item);
                const updatedData = { ...prev, clients: updatedList };
                localStorage.setItem("sre_data_v3", JSON.stringify(updatedData));
                return updatedData;
            });
            const updatedItem = data.clients.find(c => String(c.id) === String(id));
            if (updatedItem && isConnected) return syncClient({ ...updatedItem, ...updates });
        } else if (collection === 'orders') {
            setData(prev => {
                const updatedList = prev.orders.map(item => String(item.id) === String(id) ? { ...item, ...updates } : item);
                const updatedData = { ...prev, orders: updatedList };
                localStorage.setItem("sre_data_v3", JSON.stringify(updatedData));
                return updatedData;
            });
            const updatedItem = data.orders.find(o => String(o.id) === String(id));
            if (updatedItem && isConnected) return syncOrder({ ...updatedItem, ...updates });
        }
    }

    async function deleteItem(collection, id) {
        if (collection === 'leads') {
            setLeads(prev => prev.filter(item => String(item.id) !== String(id)));
            if (isConnected) await deleteLead(id);
        } else if (collection === 'properties') {
            setProperties(prev => prev.filter(item => String(item.id) !== String(id)));
            if (isConnected) await deleteProperty(id);
        } else if (collection === 'appointments') {
            setAppointments(prev => prev.filter(item => String(item.id) !== String(id)));
            if (isConnected) await deleteAppointment(id);
        } else if (collection === 'clients') {
            setData(prev => {
                const updatedList = prev.clients.filter(item => String(item.id) !== String(id));
                const updatedData = { ...prev, clients: updatedList };
                localStorage.setItem("sre_data_v3", JSON.stringify(updatedData));
                return updatedData;
            });
            if (isConnected) await deleteClient(id);
        } else if (collection === 'orders') {
            setData(prev => {
                const updatedList = prev.orders.filter(item => String(item.id) !== String(id));
                const updatedData = { ...prev, orders: updatedList };
                localStorage.setItem("sre_data_v3", JSON.stringify(updatedData));
                return updatedData;
            });
            if (isConnected) await deleteOrder(id);
        }

        // Success notification for deletion
        const collectionNames = {
            leads: 'Lead',
            properties: 'Propiedad',
            appointments: 'Cita',
            clients: 'Cliente',
            orders: 'Orden'
        };
        notifySuccess(`${collectionNames[collection] || 'Item'} eliminado`);

        logActivity({
            type: 'delete',
            target: collection,
            message: `Item eliminado de ${collection}`
        });
    }

    // Helper for Smart Authoritative Sync
    const smartSync = (localItems, cloudItems) => {
        const cloudMap = new Map(cloudItems.map(i => [String(i.id), i]));
        const cloudIds = new Set(cloudItems.map(i => String(i.id)));
        const now = Date.now();
        const GRACE_PERIOD_MS = 5 * 60 * 1000; // 5 minutes

        // 1. Keep local items that are:
        //    a) In cloud (Update them later)
        //    b) NOT in cloud BUT are "New" (created recently) -> Preserves optimistic creations
        const preservedLocal = localItems.filter(local => {
            const inCloud = cloudIds.has(String(local.id));
            if (inCloud) return true;

            // Check if it's a recent creation
            if (local.createdAt) {
                const createdTime = new Date(local.createdAt).getTime();
                if (!isNaN(createdTime) && (now - createdTime) < GRACE_PERIOD_MS) {
                    return true; // Keep recent local item
                }
            }
            return false; // Old and missing in cloud -> Assume deleted
        });

        // 2. Merge Cloud Data
        const mergedMap = new Map(preservedLocal.map(i => [String(i.id), i]));

        cloudItems.forEach(cloud => {
            const local = mergedMap.get(String(cloud.id));
            if (local) {
                // INTELLIGENT MERGE: Only overwrite if cloud has real value
                // This protects local images/prices from being wiped by empty cloud cells
                const mergedItem = { ...local };
                Object.keys(cloud).forEach(key => {
                    const cloudVal = cloud[key];
                    // If cloud value is truthy OR (it is explicit 0/false but not empty string/null/undefined)
                    // We allow overwriting. But if cloud is "" or null, we keep local.
                    const isValidCloudVal = cloudVal !== '' && cloudVal !== null && cloudVal !== undefined;

                    if (isValidCloudVal) {
                        mergedItem[key] = cloudVal;
                    }
                });
                mergedMap.set(String(cloud.id), mergedItem);
            } else {
                // New item from cloud
                mergedMap.set(String(cloud.id), cloud);
            }
        });

        return Array.from(mergedMap.values());
    };



    const importLeads = (cloudLeads, isFullSync = false) => {
        let addedCount = 0;
        let updatedCount = 0;
        let idUpdatesCount = 0;
        let errorCount = 0;

        if (!cloudLeads || cloudLeads.length === 0) return { added: 0, updated: 0, idUpdates: 0, errors: 0 };

        // DETECT INPUT TYPE: Array (Rows from Sheet) vs Object (from File/Text Parser)
        const isRowData = Array.isArray(cloudLeads[0]);
        let mappedCloudLeads = [];

        if (isRowData) {
            // --- SMART MAPPING LOGIC (For Sheet Import) ---
            // 1. Separate Headers and Data
            const headers = cloudLeads[0].map(normalizeHeader);
            const dataRows = cloudLeads.slice(1);

            // 2. Build Column Map (Dynamic Indexing)
            // 2. Build Column Map (Dynamic Indexing)
            const colMap = {};
            headers.forEach((h, index) => {
                colMap[h] = index;
            });

            // Known Headers (Normalized) to exclude from "Extra"
            const KNOWN_KEYS = [
                'ID', 'INGRESO', 'FECHA', 'FECHA INGRESO', 'NOMBRE', 'NAME', 'PROSPECTO',
                'EMPRESA', 'TELEFONO', 'TEL', 'PHONE', 'EMAIL', 'CORREO',
                'PROPIEDAD', 'INTERES', 'OBSERVACIONES', 'NOTAS', 'COMENTARIOS',
                'ESTADO', 'STATUS', 'PRECIO', 'PRECIO VENTA', 'MONTO',
                'COMISION', 'COMIPRECIO', 'ORIGEN', 'FUENTE',
                'BROKER', 'ES CORREDOR', 'REFERIDO', 'ES REFERIDO',
                'TIPOCOMISION', 'TIPO COMISION', 'TIPO'
            ];
            const knownHeaderSet = new Set(KNOWN_KEYS.map(k => normalizeHeader(k)));

            // Helper to get value
            const getValue = (row, possibleHeaders) => {
                for (const h of possibleHeaders) {
                    const normalizedH = normalizeHeader(h);
                    const index = colMap[normalizedH];
                    if (index !== undefined && row[index] !== undefined) {
                        return row[index];
                    }
                }
                return '';
            };

            mappedCloudLeads = dataRows.map(row => {
                if (!Array.isArray(row)) return row; // Safety

                // Capture Extra Data
                let extraArr = [];
                row.forEach((cell, idx) => {
                    const header = headers[idx];
                    if (header && cell && String(cell).trim() !== '') {
                        const normH = normalizeHeader(header);
                        if (!knownHeaderSet.has(normH)) {
                            // It's a non-standard column
                            extraArr.push(`${header}: ${cell}`);
                        }
                    }
                });
                const extraString = extraArr.length > 0 ? ` [EXTRA: ${extraArr.join(' | ')}]` : '';

                return {
                    id: getValue(row, ['ID']),
                    fechaIngreso: getValue(row, ['INGRESO', 'FECHA', 'FECHA INGRESO']),
                    nombre: getValue(row, ['NOMBRE', 'NAME', 'PROSPECTO']),
                    empresa: getValue(row, ['EMPRESA']),
                    telefono: getValue(row, ['TELEFONO', 'TEL', 'PHONE']),
                    email: getValue(row, ['EMAIL', 'CORREO']),
                    propiedad: getValue(row, ['PROPIEDAD', 'INTERES']),
                    observaciones: (getValue(row, ['OBSERVACIONES', 'NOTAS']) + extraString).trim(),
                    comentarios: getValue(row, ['COMENTARIOS']),
                    estado: (getValue(row, ['ESTADO', 'STATUS']) || 'FRIO').toUpperCase().trim(),
                    precio: getValue(row, ['PRECIO', 'PRECIO VENTA', 'MONTO']),
                    comision: getValue(row, ['COMISION', 'COMIPRECIO']),
                    origen: getValue(row, ['ORIGEN', 'FUENTE']) || 'Manual',
                    broker: getValue(row, ['BROKER', 'ES CORREDOR']),
                    referido: getValue(row, ['REFERIDO', 'ES REFERIDO']),
                    tipoComision: getValue(row, ['TIPOCOMISION', 'TIPO COMISION', 'TIPO']) || 'DIRECT'
                };
            });
        } else {
            // --- OBJECT LOGIC (Pass-through) ---
            mappedCloudLeads = cloudLeads.map(lead => ({
                ...lead,
                estado: (lead.estado || 'FRIO').toUpperCase().trim()
            }));
        }



        // DIRECT MODE: Override local state completely with cloud data
        // This eliminates "ghosts" and sync conflicts by treating Cloud as Single Source of Truth
        setLeads(mappedCloudLeads);
        console.log(`[DIRECT SYNC] Loaded ${mappedCloudLeads.length} leads from cloud.`);

        /* Legacy Merging Replaced by Direct Set */

        return { added: mappedCloudLeads.length, updated: 0, idUpdates: 0, errors: 0, items: mappedCloudLeads };
    };

    const importProperties = (cloudItems) => {
        if (!cloudItems || cloudItems.length === 0) return { added: 0 };
        const isRowData = Array.isArray(cloudItems[0]);
        let mappedItems = [];

        if (isRowData) {
            const headers = cloudItems[0].map(normalizeHeader);
            const dataRows = cloudItems.slice(1);
            const colMap = {};
            headers.forEach((h, index) => { colMap[h] = index; });
            const getValue = (row, possibleHeaders) => {
                for (const h of possibleHeaders) {
                    const normalizedH = normalizeHeader(h);
                    const index = colMap[normalizedH];
                    if (index !== undefined && row[index] !== undefined) return row[index];
                }
                return '';
            };

            mappedItems = dataRows.map(row => {
                if (!Array.isArray(row)) return row;

                // Helper to conditionally add field if value exists
                const addIfVal = (headers, key, transform = v => v) => {
                    const val = getValue(row, headers);
                    return val ? { [key]: transform(val) } : {};
                };

                return {
                    id: getValue(row, ['ID', 'CODIGO']),
                    ...addIfVal(['NOMBRE', 'TITULO', 'PROPIEDAD'], 'name'),
                    ...addIfVal(['DIRECCION', 'UBICACION'], 'location'),
                    ...addIfVal(['NOTAS', 'OBSERVACIONES', 'DETALLES'], 'description'),
                    ...addIfVal(['IMAGENES', 'IMAGEN', 'IMAGE', 'FOTOS', 'FOTO', 'URL', 'LINK'], 'image'),
                    ...addIfVal(['PRECIO', 'PRECIO VENTA', 'MONTO'], 'price'),
                    ...addIfVal(['ESTADO', 'STATUS'], 'estado', v => v.toUpperCase().trim()),
                };
            }).filter(isValidItem); // STRICT FILTER: Remove Ghost Rows
        } else {
            mappedItems = cloudItems.filter(isValidItem);
        }

        // SMART MERGE: Prevent overwriting local data with empty cloud data
        setProperties(prev => {
            const merged = smartSync(prev, mappedItems);
            // PERSISTENCE: Save on Sync
            localStorage.setItem("sre_properties", JSON.stringify(merged));
            return merged;
        });
        return { added: mappedItems.length, items: mappedItems };
    };

    const importAppointments = (cloudItems) => {
        if (!cloudItems || cloudItems.length === 0) return { added: 0 };
        const isRowData = Array.isArray(cloudItems[0]);
        let mappedItems = [];

        if (isRowData) {
            const headers = cloudItems[0].map(normalizeHeader);
            const dataRows = cloudItems.slice(1);
            const colMap = {};
            headers.forEach((h, index) => { colMap[h] = index; });
            const getValue = (row, possibleHeaders) => {
                for (const h of possibleHeaders) {
                    const normalizedH = normalizeHeader(h);
                    const index = colMap[normalizedH];
                    if (index !== undefined && row[index] !== undefined) return row[index];
                }
                return '';
            };

            mappedItems = dataRows.map(row => {
                if (!Array.isArray(row)) return row;
                const rawDate = getValue(row, ['FECHA', 'INICIO']);
                const normalizedDateStr = normalizeDate(rawDate);
                const t = getValue(row, ['HORA', 'FIN', 'FINAL', 'TIME']);

                return {
                    id: getValue(row, ['ID']),
                    title: getValue(row, ['TITULO', 'ASUNTO']),
                    date: normalizedDateStr,
                    time: t,
                    start: normalizedDateStr && t ? `${normalizedDateStr}T${t}` : (normalizedDateStr || new Date().toISOString()),
                    clientName: getValue(row, ['CLIENTE', 'CONTACTO', 'LEAD']),
                    location: getValue(row, ['UBICACION', 'LUGAR', 'DIRECCION', 'LOCATION']) || '',
                    type: getValue(row, ['TIPO', 'CATEGORIA']),
                    notes: getValue(row, ['NOTAS', 'OBSERVACIONES']),
                    status: getValue(row, ['ESTADO', 'STATUS']) || 'Pendiente'
                };
            });
        } else {
            mappedItems = cloudItems;
        }

        setAppointments(mappedItems);
        return { added: mappedItems.length };
    };

    const importUsers = (cloudItems) => {
        if (!cloudItems || cloudItems.length === 0) return { added: 0 };
        const isRowData = Array.isArray(cloudItems[0]);
        let mappedItems = [];

        if (isRowData) {
            const headers = cloudItems[0].map(normalizeHeader);
            const dataRows = cloudItems.slice(1);
            const colMap = {};
            headers.forEach((h, index) => { colMap[h] = index; });
            const getValue = (row, possibleHeaders) => {
                for (const h of possibleHeaders) {
                    const normalizedH = normalizeHeader(h);
                    const index = colMap[normalizedH];
                    if (index !== undefined && row[index] !== undefined) return row[index];
                }
                return '';
            };

            mappedItems = dataRows.map(row => {
                if (!Array.isArray(row)) return row;
                return {
                    id: getValue(row, ['ID', 'UID']) || `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                    name: getValue(row, ['NOMBRE', 'NAME']),
                    email: getValue(row, ['EMAIL', 'CORREO']),
                    role: getValue(row, ['ROL', 'ROLE']) || 'user',
                    avatar: getValue(row, ['AVATAR', 'FOTO', 'IMAGE', 'URL']) || null,
                    password: getValue(row, ['PASSWORD', 'CLAVE', 'CONTRASEÑA'])
                };
            }).filter(u => u.email);
        } else {
            mappedItems = cloudItems;
        }

        setData(prev => ({ ...prev, users: mappedItems }));
        return { added: mappedItems.length };
    };



    // NO-OP Sync (Firebase is Real-Time) - Keeping signature to check compatibility
    const performFullSync = async () => { };
    const syncFromGoogle = async (silent = false) => {
        // 1. SYNC SHEET -> FIREBASE (If Google Connected)
        if (isGoogleConnected) {
            try {
                if (!silent) console.log("☁️ DataContext: Syncing from Google Sheet...");

                // LEADS
                const sheetLeads = await fetchSheetLeads(); // Uses Smart Tab Detection
                if (sheetLeads && sheetLeads.length > 0) {
                    // Parse Rows (pass true for isFullSync if needed, implies replacing)
                    const { items: parsedLeads } = importLeads(sheetLeads, true);
                    if (parsedLeads && parsedLeads.length > 0) {
                        await bulkUpdateLeads(parsedLeads);
                        console.log(`✅ Synced ${parsedLeads.length} leads to Firestore.`);
                    }
                }

                // PROPERTIES (Smart Sync)
                const sheetProps = await fetchSheetProperties();
                if (sheetProps && sheetProps.length > 0) {
                    const { items: parsedProps } = importProperties(sheetProps);
                    if (parsedProps && parsedProps.length > 0) {
                        await bulkUpdateProperties(parsedProps);
                        console.log(`✅ Synced ${parsedProps.length} properties to Firestore.`);
                    }
                }

            } catch (e) {
                console.error("Google Sheet Sync Failed:", e);
                if (!silent) error("Error al sincronizar con Google Sheets (Revisa la conexión)");
            }
        }

        // 2. REFRESH FIREBASE -> APP
        if (isConnected) {
            const l = await fetchLeads(); setLeads(l);

            // SMART SYNC FOR PROPERTIES
            const p = await fetchProperties();
            setProperties(prev => {
                const merged = smartSync(prev, p);
                localStorage.setItem("sre_properties", JSON.stringify(merged));
                return merged;
            });

            const a = await fetchAppointments(); setAppointments(a);
            if (!silent) success("Sincronizado correctamente (Nube + Sheet)!");
        }
    };

    // 5. Derived State: Enrich properties with lead counts
    // NOTE: We now PRESERVE cantidadLeads from Firebase (set by updatePropertyLeadCounts.js script)
    // instead of calculating dynamically, as dynamic calculation fails with property name variations
    const enrichedProperties = properties.map(prop => {
        // Use Firebase cantidadLeads if available, otherwise calculate as fallback
        const firebaseCount = prop.cantidadLeads;

        // Only calculate if Firebase count is not set (for backwards compatibility)
        let calculatedLeads = [];
        if (firebaseCount === undefined || firebaseCount === null) {
            calculatedLeads = leads.filter(lead => {
                const pName = safeLower(prop.name);
                const lProp = safeLower(lead.propiedad);
                return lProp === pName;
            });
        }

        return {
            ...prop,
            // Prefer Firebase count, fallback to calculated
            cantidadLeads: firebaseCount !== undefined && firebaseCount !== null
                ? firebaseCount
                : calculatedLeads.length,
            leadsAsociados: prop.leadsAsociados || calculatedLeads
        };
    });

    const syncCampaignsState = async (updatedCampaign) => {
        // Optimistic update
        setCampaigns(prev => {
            const exists = prev.find(c => c.id === updatedCampaign.id);
            if (exists) return prev.map(c => c.id === updatedCampaign.id ? updatedCampaign : c);
            return [...prev, updatedCampaign];
        });

        // Sync to cloud (Firebase)
        if (isConnected) {
            await syncCampaign(updatedCampaign);
        }

        // Sync to Google Sheets
        if (isGoogleConnected && syncSheetCampaign) {
            await syncSheetCampaign(updatedCampaign);
        }
    };

    const deleteCampaignState = async (id) => {
        setCampaigns(prev => prev.filter(c => c.id !== id));
        if (isConnected) await deleteCampaign(id);
        if (isGoogleConnected && deleteSheetCampaign) await deleteSheetCampaign(id);
    };

    const updateCampaignLocal = (updatedCampaign) => {
        setCampaigns(prev => {
            const exists = prev.find(c => c.id === updatedCampaign.id);
            if (exists) return prev.map(c => c.id === updatedCampaign.id ? updatedCampaign : c);
            return [...prev, updatedCampaign];
        });
    };

    const updateSettings = (newSettings) => {
        setData(prev => {
            const updatedSettings = { ...prev.whatsappSettings, ...newSettings };
            const updated = { ...prev, whatsappSettings: updatedSettings };

            // LOCAL CACHE (Safe Wrap)
            try {
                localStorage.setItem("sre_data_v3", JSON.stringify(updated));
            } catch (e) { console.error("Local Storage Error:", e); }

            // CLOUD SYNC (Source of Truth)
            if (isConnected) {
                saveSetting('whatsappSettings', updatedSettings).catch(err => console.error("Cloud Sync Error:", err));
            }

            return updated;
        });
    };

    const updateCurrencySettings = (currency, rate) => {
        // 1. Update local state
        setData(prev => {
            const updated = { ...prev, currency, exchangeRate: rate };

            // LOCAL CACHE (Safe Wrap)
            try {
                localStorage.setItem("sre_data_v3", JSON.stringify(updated));
                localStorage.setItem('app_currency', currency);
                localStorage.setItem('app_exchange_rate', String(rate));
            } catch (e) { console.error("Local Storage Error:", e); }

            return updated;
        });

        // 2. Dispatch event (outside setter for cleaner flow)
        window.dispatchEvent(new Event('currencyUpdated'));

        // 3. PERSIST TO CLOUD (ISOLATED BY COMPANY) - MOVED OUTSIDE CALLBACK
        // This ensures async calls are properly initiated
        if (isConnected && saveSetting) {
            console.log(`💾 Saving currency to cloud: ${currency}, rate: ${rate}`);
            saveSetting('currency', currency).catch(err => console.error("Cloud Sync Error (currency):", err));
            saveSetting('exchangeRate', rate).catch(err => console.error("Cloud Sync Error (exchangeRate):", err));
        }
    };


    const clearAllData = () => {
        setLeads([]);
        setProperties([]);
        setAppointments([]);
        setCampaigns([]);
        setData(prev => ({
            ...prev,
            clients: [],
            orders: [],
            activityLog: []
        }));
        try { localStorage.removeItem("sre_data_v3"); } catch (e) { }
    };

    return (
        <DataContext.Provider value={{
            data: { ...data, leads, properties: enrichedProperties, appointments }, // Backward compatibility
            currency: data.currency || 'USD', // Direct Access
            exchangeRate: data.exchangeRate || 1, // Direct Access
            leads, // Direct access
            properties: enrichedProperties, // Direct access with counts
            appointments, // Direct access
            campaigns, // Expose campaigns
            setLeads, // Direct access
            setProperties, // Direct access
            setAppointments, // Direct access
            addItem,
            updateItem,
            deleteItem,
            logActivity,
            updateSettings,
            updateCurrencySettings,
            importLeads,
            importProperties,
            importAppointments,
            importUsers, // Added
            syncFromGoogle,
            addCampaign: syncCampaignsState, // Expose sync wrapper
            deleteCampaign: deleteCampaignState,
            updateCampaignLocal,
            saveCampaign: syncCampaign,
            clearAllData // Added
        }}>
            {children}
        </DataContext.Provider>
    );
};
export default DataProvider;
