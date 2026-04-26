import React, { createContext, useContext, useState, useEffect } from 'react';
import { googleSheetsService } from '../services/googleSheetsService';

const GoogleContext = createContext();

export const useGoogle = () => useContext(GoogleContext);

export const GoogleProvider = ({ children }) => {
    const [isConnected, setIsConnected] = useState(false);
    const [isInitialized, setIsInitialized] = useState(false);
    const [config, setConfig] = useState({
        apiKey: 'AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs',
        clientId: '995650299250-ct8lfmqudu5frtklsnsq5jk9s9k455i5.apps.googleusercontent.com'
    });
    const [spreadsheetId, setSpreadsheetId] = useState(localStorage.getItem('crm_spreadsheet_id') || '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh');

    // CONSTANTS
    const SRE_SPREADSHEET_ID = '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh';

    // Determine default sheet name based on ID (Migration logic moved to helper/init)
    const isSRE = (id) => id === SRE_SPREADSHEET_ID || sheetName === 'BASE COMPLETA';

    const [sheetName, setSheetName] = useState('BASE COMPLETA'); // Updated to new master tab
    const [googleUser, setGoogleUser] = useState(null);
    const [error, setError] = useState(null);

    // Load initial config from localStorage
    useEffect(() => {
        const savedApiKey = localStorage.getItem('crm_google_api_key');
        const savedClientId = localStorage.getItem('crm_google_client_id');
        const savedSpreadsheetId = localStorage.getItem('crm_spreadsheet_id');
        const savedSheetName = localStorage.getItem('crm_sheet_name');

        if (savedApiKey && savedClientId) {
            // Hotfix: Ignore cached Client ID if it's the old one
            const OLD_CLIENT_ID = '948927392282-nnmn8m71p63l3v45p8do0e2lr3ku55d7.apps.googleusercontent.com';
            if (savedClientId === OLD_CLIENT_ID) {
                console.log("Hotfix: Detected old Client ID in storage. forcing update to New Credentials.");
                // Update Client ID
                localStorage.setItem('crm_google_client_id', '995650299250-ct8lfmqudu5frtklsnsq5jk9s9k455i5.apps.googleusercontent.com');

                // Update API Key (Ensuring they match the same project)
                const NEW_API_KEY = 'AIzaSyAT2iLHroe3Z3XzKQcsP2qQv-82yzk4FKw';
                localStorage.setItem('crm_google_api_key', NEW_API_KEY);

                setConfig({
                    apiKey: NEW_API_KEY,
                    clientId: '995650299250-ct8lfmqudu5frtklsnsq5jk9s9k455i5.apps.googleusercontent.com'
                });
            } else {
                // Determine which API Key to use: Prefer saved if it matches new project context? 
                // RISKY: If savedApiKey is from old project but savedClientId is NEW (manually changed?), we still error.
                // SAFER: Always force the hardcoded API key if we are reasonably sure it is the correct one for the Hardcoded Client ID.
                const NEW_API_KEY = 'AIzaSyAT2iLHroe3Z3XzKQcsP2qQv-82yzk4FKw';
                const TARGET_CLIENT_ID = '995650299250-ct8lfmqudu5frtklsnsq5jk9s9k455i5.apps.googleusercontent.com';

                if (savedClientId === TARGET_CLIENT_ID && savedApiKey !== NEW_API_KEY) {
                    console.warn("Hotfix: Correct Client ID but Malformed/Old API Key. Forcing Correct Key.");
                    localStorage.setItem('crm_google_api_key', NEW_API_KEY);
                    setConfig({ apiKey: NEW_API_KEY, clientId: savedClientId });
                } else {
                    setConfig({ apiKey: savedApiKey, clientId: savedClientId });
                }
            }
        }
        if (savedSpreadsheetId) {
            // AUTO-MIGRATION V2: DISABLED to prevent blocking valid client IDs
            /*
            const DEPRECATED_IDS = [
                '1nYjpLsf_reC8T1ieev6217G2vXkZnW0o-7jizdxIRKE', // Old
                '1P0ywv9FMnphw_aMuWoGW-7f85hEV78vOi3-NQpxlNxk', // Broken
                '181sV7piunwM2nHfKBrTxX4WT30UeWLObRXBHFgwz4x4', // Previous Fixed
                '1_uEZ8cWzMM5T5stMly6yetg4NVKPaJmO'             // Incorrect Excel File Match
            ];
            const NEW_SRE_ID = '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh';

            if (DEPRECATED_IDS.includes(savedSpreadsheetId)) {
                console.log("Migration V2: Updating to New Master Sheet ID");
                setSpreadsheetId(NEW_SRE_ID);
                localStorage.setItem('crm_spreadsheet_id', NEW_SRE_ID);
            } else {
                setSpreadsheetId(savedSpreadsheetId);
            }
            */
            setSpreadsheetId(savedSpreadsheetId);
        }
        // Only override if savedSheetName exists and is NOT the old default 'Sheet1' if we want to force migration?
        // Actually, let's trust localStorage if set, but if it is 'Sheet1' (default), maybe we should check if we should auto-switch?
        // For now, let's just respect localStorage if present, else use default.
        // User might need to clear cache or we force it via 'crm_sheet_name' update?
        // Let's force update logic inside a useEffect if needed, but for now changing default is good for new sessions.
        if (savedSheetName) {
            if (savedSheetName === 'Sheet1' || savedSheetName === 'Hoja1') {
                console.log("Migration: Auto-switching default sheet to BASE COMPLETA");
                setSheetName('BASE COMPLETA');
                localStorage.setItem('crm_sheet_name', 'BASE COMPLETA');
            } else {
                setSheetName(savedSheetName);
            }
        }
    }, []);

    // FORCE SHEET NAME FOR SRE
    // This fixes the issue where sheetName defaults to 'Sheet1' if localStorage is null
    useEffect(() => {
        if (spreadsheetId && isSRE(spreadsheetId) && sheetName !== 'BASE COMPLETA') {
            console.log("Auto-Correcting Sheet Name to BASE COMPLETA");
            setSheetName('BASE COMPLETA');
            localStorage.setItem('crm_sheet_name', 'BASE COMPLETA');
        }
    }, [spreadsheetId, sheetName]);

    // Initialize Google API
    useEffect(() => {
        if (!isInitialized) {
            googleSheetsService.initialize(config.apiKey, config.clientId, (success, error) => {
                if (success) {
                    setIsInitialized(true);
                    // Try to restore session
                    googleSheetsService.restoreSession(async (restored) => {
                        if (restored) {
                            console.log("Session restored from storage.");
                            setIsConnected(true);
                            const userInfo = await googleSheetsService.getUserInfo();
                            if (userInfo) setGoogleUser(userInfo);
                        } else {
                            console.log("Session expired. Attempting silent login...");
                            googleSheetsService.trySilentLogin(async (resp) => {
                                if (resp && resp.access_token) {
                                    console.log("Silent login successful.");
                                    setIsConnected(true);
                                    const userInfo = await googleSheetsService.getUserInfo();
                                    if (userInfo) setGoogleUser(userInfo);
                                }
                            }, (err) => {
                                console.warn("Silent login failed:", err);
                                // Remains disconnected, user must click Connect
                            });
                        }
                    });
                } else {
                    const errorMsg = error?.result?.error?.message || error?.message || JSON.stringify(error);
                    setError("Failed to initialize Google Service: " + errorMsg);
                }
            });
        }
    }, [config, isInitialized]);

    // Helper for actual login once initialized
    const performLogin = () => {
        googleSheetsService.login(async (response) => {
            if (response && response.access_token) {
                setIsConnected(true);
                const userInfo = await googleSheetsService.getUserInfo();
                if (userInfo) setGoogleUser(userInfo);
                setError(null);
            }
        }, (err) => {
            setError("Login failed: " + JSON.stringify(err));
        });
    };

    const connect = () => {
        return new Promise((resolve, reject) => {
            console.log(`[GoogleContext] Requesting Login... (Initialized: ${isInitialized})`);

            const handleLogin = () => {
                googleSheetsService.login(async (response) => {
                    if (response && response.access_token) {
                        setIsConnected(true);
                        const userInfo = await googleSheetsService.getUserInfo();
                        if (userInfo) setGoogleUser(userInfo);
                        setError(null);
                        resolve(userInfo);
                    } else {
                        reject(new Error("No access token received"));
                    }
                }, (err) => {
                    const errMsg = "Login failed: " + JSON.stringify(err);
                    setError(errMsg);
                    reject(new Error(errMsg));
                });
            };

            if (!isInitialized) {
                console.warn("[GoogleContext] Service not initialized. Attempting lazy initialization...");
                setError("Inicializando servicios de Google...");

                googleSheetsService.initialize(config.apiKey, config.clientId, (success, initError) => {
                    if (success) {
                        console.log("[GoogleContext] Lazy Init Successful. Proceeding to login.");
                        setIsInitialized(true);
                        handleLogin();
                    } else {
                        console.error("[GoogleContext] Lazy Init Failed:", initError);
                        const errorMsg = initError?.result?.error?.message || initError?.message || JSON.stringify(initError);
                        setError("Error al inicializar Google: " + errorMsg);
                        reject(new Error(errorMsg));
                    }
                });
                return;
            }

            handleLogin();
        });
    };

    const disconnect = () => {
        setIsConnected(false);
        setGoogleUser(null);
        localStorage.removeItem('sre_google_token');
        // Optional: Revoke token?
    };

    const saveConfig = (newConfig) => {
        setConfig(newConfig);
        localStorage.setItem('crm_google_api_key', newConfig.apiKey);
        localStorage.setItem('crm_google_client_id', newConfig.clientId);
        setIsInitialized(false); // Force re-init
    };

    const resetConfig = () => {
        localStorage.removeItem('crm_google_api_key');
        localStorage.removeItem('crm_google_client_id');
        window.location.reload();
    };

    const createNewSheet = async (title) => {
        if (!isConnected) throw new Error("Google account not connected");
        try {
            const result = await googleSheetsService.createSheet(title);
            return result;
        } catch (e) {
            console.error("Create Sheet Error:", e);
            const msg = e.result?.error?.message || e.message || "Unknown error creating sheet";

            // Auto-disconnect if permission denied to force re-auth
            const lowerMsg = msg.toLowerCase();
            if (lowerMsg.includes('permission') || lowerMsg.includes('access') || lowerMsg.includes('denied')) {
                console.warn("Permission error detected. Forcing disconnect to refresh scopes.");
                disconnect(); // Log out from context
                throw new Error("Permisos insuficientes. Por favor, conecta tu cuenta de Google nuevamente y acepta todos los permisos.");
            }

            throw new Error(msg);
        }
    };

    // Master Admin Helper: Use the main definition
    // (Removed duplicate definition to fix variable redeclaration error)

    const changeSpreadsheet = async (id) => {
        setSpreadsheetId(id);
        localStorage.setItem('crm_spreadsheet_id', id);
        // Don't await ensureSystemTabs to unblock UI
        ensureSystemTabs(id).catch(e => console.error("Background tab check error:", e));
        await loadAndApplySettings();
    };

    const updateSheetName = (name) => {
        setSheetName(name);
        localStorage.setItem('crm_sheet_name', name);
    };

    // --- SCHEMAS DEFINITION ---
    const STANDARD_SCHEMAS = {
        LEADS: {
            id: 'ID',
            fechaIngreso: 'Fecha',
            nombre: 'Nombre',
            empresa: 'Empresa',
            telefono: 'Telefono',
            email: 'Email',
            propiedad: 'Propiedad',
            observaciones: 'Notas',
            comentarios: 'Comentarios',
            estado: 'Estado',
            precio: 'Precio',
            comision: 'Comision',
            origen: 'Origen',
            broker: 'Broker',
            referido: 'Referido',
            tipoComision: 'TipoComision'
        },
        PROPERTIES: { id: 'ID', nombre: 'Nombre', direccion: 'Direccion', precio: 'Precio', estado: 'Estado', propietario: 'Propietario', telefono: 'Telefono', email: 'Email', description: 'Notas', image: 'Imagenes' },
        APPOINTMENTS: { id: 'ID', title: 'Titulo', date: 'Fecha', time: 'Hora', client: 'Cliente', type: 'Tipo', notes: 'Notas', status: 'Estado' },
        USERS: { id: 'ID', name: 'Nombre', email: 'Email', password: 'Password', role: 'Rol', avatar: 'Avatar' },
        CLIENTS: { id: 'ID', name: 'Nombre', email: 'Email', phone: 'Telefono', type: 'Tipo', status: 'Estado', notes: 'Notas' },
        ORDERS: { id: 'ID', client: 'Cliente', product: 'Producto', quantity: 'Cantidad', price: 'Precio', date: 'Fecha', status: 'Estado' },
        ACTIVITY: { id: 'ID', user: 'Usuario', action: 'Accion', detail: 'Detalle', timestamp: 'Fecha' },
        CAMPAIGNS: { id: 'ID', name: 'Nombre', platform: 'Plataforma', status: 'Estado', budget: 'Presupuesto', spent: 'Gasto', impressions: 'Impresiones', clicks: 'Clics', conversions: 'Conversiones', startDate: 'FechaInicio', endDate: 'FechaFin' }
    };

    const SRE_SCHEMAS = {
        LEADS: {
            id: 'ID',
            fechaIngreso: 'INGRESO',
            nombre: 'NOMBRE',
            empresa: 'EMPRESA',
            telefono: 'TELEFONO',
            email: 'EMAIL',
            propiedad: 'PROPIEDAD',
            observaciones: 'OBSERVACIONES',
            comentarios: 'COMENTARIOS',
            estado: 'ESTADO',
            precio: 'PRECIO',
            comision: 'COMISION',
            origen: 'ORIGEN',
            broker: 'BROKER',
            referido: 'REFERIDO',
            tipoComision: 'TIPOCOMISION'
        },
        // Copy standard for others as fallback
        PROPERTIES: {
            id: 'ID',
            name: 'NOMBRE',
            location: 'DIRECCION',
            description: 'DESCRIPCION',
            price: 'PRECIO',
            salePrice: 'PRECIO VENTA', // Optional if split
            rentPrice: 'PRECIO RENTA', // Optional if split
            image: 'IMAGEN',
            // Also try 'FOTOS' or ' IMAGENES' just in case? No, schema values are single strings.
            // We'll stick to 'IMAGEN' based on SRE standard usually being uppercase.
            estado: 'ESTADO',
            propietario: 'PROPIETARIO',
            telefono: 'TELEFONO',
            email: 'EMAIL'
        },
        APPOINTMENTS: STANDARD_SCHEMAS.APPOINTMENTS,
        USERS: STANDARD_SCHEMAS.USERS,
        CLIENTS: STANDARD_SCHEMAS.CLIENTS,
        ORDERS: STANDARD_SCHEMAS.ORDERS,
        ACTIVITY: STANDARD_SCHEMAS.ACTIVITY,
        CAMPAIGNS: STANDARD_SCHEMAS.CAMPAIGNS
    };

    const getSchema = () => {
        return isSRE(spreadsheetId) ? SRE_SCHEMAS : STANDARD_SCHEMAS;
    };

    // --- HELPER: Dynamic Header Mapping ---
    const getHeaderMap = (headerRow) => {
        const map = {};
        if (!headerRow) return map;
        headerRow.forEach((colName, index) => {
            if (colName) map[colName.trim().toUpperCase()] = index;
        });
        return map;
    };

    const getRowObject = (headers, row, schema) => {
        const headerMap = getHeaderMap(headers);
        const obj = {};
        Object.keys(schema).forEach(key => {
            const headerName = schema[key];
            const index = headerMap[headerName.toUpperCase()];
            if (index !== undefined && row[index] !== undefined) {
                obj[key] = row[index];
            } else {
                obj[key] = ''; // Default to empty string if missing
            }
        });
        return obj;
    };

    const calculateRowData = (headers, item, schema) => {
        const headerMap = getHeaderMap(headers);
        // Create array of correct length filled with empty strings (max index + 1)
        const maxIndex = Math.max(...Object.values(headerMap), 0);
        const rowData = new Array(maxIndex + 1).fill('');

        Object.keys(schema).forEach(key => {
            const headerName = schema[key];
            let index = headerMap[headerName.toUpperCase()];

            // If header exists, map data to that index
            if (index !== undefined) {
                rowData[index] = item[key] !== undefined ? item[key] : '';
            } else {
                // Warn if critical header is missing? For now silently ignore or could append?
                // Current limitation: We only write to EXISTING columns. 
                // If the user deleted the "Price" column, we can't write price.
                // This is Safer than appending blindly.
            }
        });
        return rowData;
    };


    // --- LEAD FETCHING (DYNAMIC) ---
    const fetchLeads = async (forceId = null) => {
        const targetId = forceId || spreadsheetId;
        if (!isConnected || !targetId) {
            console.warn("fetchLeads aborted: Disconnected or No ID");
            return null;
        }
        try {
            // SMART TAB DETECTION
            // Tries to find the leads data in multiple common tab names
            // This prevents issues where user didn't rename "Hoja 1" to "BASE COMPLETA"
            let activeTab = sheetName;
            let allRows = null;

            // Priority: Current Setting -> Requested Name -> Common Defaults
            let CANDIDATE_TABS = [sheetName, 'BASE COMPLETA', 'Hoja 1', 'Sheet1', 'Leads', 'Prospectos', 'Hoja1', 'Base de Datos', 'Base Completa', 'Sheet 1'];

            // SRE SPECIFIC: Prioritize 'BASE COMPLETA' above all else (even above saved sheetName)
            if (targetId === '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh') {
                CANDIDATE_TABS = ['BASE COMPLETA', 'Base Completa', 'BASE GENERAL', sheetName, 'Hoja 1'];
            }

            // Remove duplicates just in case
            const uniqueTabs = [...new Set(CANDIDATE_TABS)];

            for (const tab of uniqueTabs) {
                try {
                    const rows = await googleSheetsService.getRows(targetId, tab);
                    // Check if valid: Must have headers and ideally some data, but at least headers (length >= 1)
                    if (rows && rows.length > 0) {
                        allRows = rows;
                        activeTab = tab;
                        console.log(`[GoogleContext] ✅ Leads Data Found in tab: '${tab}'`);

                        // Auto-Update State if we found it in a different tab
                        if (activeTab !== sheetName) {
                            console.log(`[GoogleContext] Auto-Correcting Active Tab from '${sheetName}' to '${activeTab}'`);
                            setSheetName(activeTab);
                            localStorage.setItem('crm_sheet_name', activeTab);
                        }
                        break;
                    }
                } catch (e) {
                    // Silent fail for this tab, try next
                }
            }

            if (!allRows || allRows.length < 2) {
                console.warn(`[GoogleContext] ⚠️ No leads found in any candidate tab for ID: ${targetId}`);
                // Try one last desperate fetch on the default 'Sheet1' or 'Hoja 1' if input failed?
                // No, we already tried them in the loop.
                return [];
            }

            const headers = allRows[0];
            const dataRows = allRows.slice(1);

            // --- FUZZY HEADER MAPPING (ROBUST) ---
            // Normalize: Remove accents, uppercase, trim sides, collapse internal spaces
            const normalize = (str) => str ? String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim().replace(/\s+/g, ' ') : '';

            // Helper to find column index with prioritized keywords
            const getColIndex = (keywords) => {
                // 1. Exact Match (Normalized)
                let idx = headers.findIndex(h => {
                    const norm = normalize(h);
                    return keywords.some(k => norm === k || norm === normalize(k)); // FIX: Compare normalized against normalized keyword
                });
                if (idx !== -1) return idx;

                // 2. Partial Match (Normalized)
                return headers.findIndex(h => {
                    const norm = normalize(h);
                    return keywords.some(k => norm.includes(k) || norm.includes(normalize(k)));
                });
            };

            const idIdx = getColIndex(['ID', 'CODIGO']);
            const dateIdx = getColIndex(['INGRESO', 'FECHA', 'DATE', 'CREATED', 'TIMESTAMP']);
            const nameIdx = getColIndex(['NOMBRE', 'NAME', 'PROSPECTO', 'CLIENTE']);
            const companyIdx = getColIndex(['EMPRESA', 'COMPANY', 'ORGANIZACION']);
            const phoneIdx = getColIndex(['TELEFONO', 'PHONE', 'MOVIL', 'CELULAR', 'WHATSAPP']);
            const emailIdx = getColIndex(['EMAIL', 'CORREO', 'MAIL', 'E-MAIL']);
            const propIdx = getColIndex(['PROPIEDAD', 'INTERES', 'PROPERTY', 'DETALLE']);
            const statusIdx = getColIndex(['ESTADO', 'STATUS', 'ETAPA', 'SITUACION', 'FASE', 'STEP', 'STATE']);
            const priceIdx = getColIndex(['PRECIO', 'PRECIO VENTA', 'MONTO', 'BUDGET', 'VALOR', 'COSTO']);
            const commIdx = getColIndex(['COMISION', 'COMIPRECIO', 'COMMISSION', 'FEE']);
            const originIdx = getColIndex(['ORIGEN', 'FUENTE', 'SOURCE', 'CANAL', 'MEDIO']);
            const brokerIdx = getColIndex(['BROKER', 'ES CORREDOR', 'AGENTE', 'CORREDOR', 'TIPO', 'INMOBILIARIA']);
            const obsIdx = getColIndex(['OBSERVACIONES', 'NOTAS', 'NOTES', 'DETALLES', 'INFO']);
            const commentsIdx = getColIndex(['COMENTARIOS', 'COMMENTS', 'SEGUIMIENTO', 'BITACORA', 'GESTION', 'HISTORIAL']);


            // Identify Unmapped Columns (Dynamic Data Capture)
            const mappedIndices = [idIdx, dateIdx, nameIdx, companyIdx, phoneIdx, emailIdx, propIdx, statusIdx, priceIdx, commIdx, originIdx, brokerIdx, obsIdx, commentsIdx];
            // Filter out indices that are -1 (not found) from key list, then find real header indices not in that set
            const usedSet = new Set(mappedIndices.filter(i => i !== -1));
            const extraIndices = headers.map((h, i) => usedSet.has(i) ? -1 : i).filter(i => i !== -1);

            const mappedData = dataRows.map((row, index) => {
                const val = (idx) => (idx !== -1 && row[idx] !== undefined) ? row[idx] : '';

                // Capture Extra Data from Unmapped Columns
                let extraDataArr = [];
                extraIndices.forEach(idx => {
                    const rowVal = row[idx];
                    if (rowVal && String(rowVal).trim() !== '') {
                        extraDataArr.push(`${headers[idx]}: ${rowVal}`);
                    }
                });
                const extraString = extraDataArr.length > 0 ? ` [EXTRA: ${extraDataArr.join(' | ')}]` : '';

                const rawStatus = (val(statusIdx) || 'FRIO').toUpperCase().trim();


                let normalizedStatus = rawStatus;

                // Status Normalization
                if (rawStatus.includes('CORREDOR') || rawStatus.includes('INMOBILIARIA') || rawStatus.includes('BROKER') || rawStatus.includes('AGENTE')) {
                    normalizedStatus = 'BROKER'; // Map to virtual status for detection
                }

                const obj = {
                    id: val(idIdx) || `lead_${index}_${Date.now()}`,
                    fechaIngreso: val(dateIdx),
                    nombre: val(nameIdx),
                    empresa: val(companyIdx),
                    telefono: val(phoneIdx),
                    email: val(emailIdx),
                    propiedad: val(propIdx),
                    observaciones: (val(obsIdx) + extraString).trim(), // Appended Extra Data
                    comentarios: val(commentsIdx),
                    estado: normalizedStatus, // Use normalized
                    precio: val(priceIdx),
                    comision: val(commIdx),
                    origen: val(originIdx) || 'Manual',
                    broker: false,
                    referido: false,
                    tipoComision: 'DIRECT'
                };

                // Normalize Booleans & Detect Broker from Multiple Sources
                const brokerVal = String(val(brokerIdx)).toUpperCase();
                const isBrokerColTrue = brokerVal === 'TRUE' || brokerVal === 'VERDADERO' || brokerVal === 'YES' || brokerVal === 'SI' || brokerVal === 'CORREDOR' || brokerVal === 'AGENTE';

                if (isBrokerColTrue || obj.estado === 'BROKER') {
                    obj.broker = true;
                    // If status was virtual 'BROKER', strictly mapped, we might keep it or map to 'FRIO' for Kanban default?
                    // Leads.jsx handles 'BROKER' status okay? No, 'BROKER' is not a column ID.
                    // But 'FRIO' column includes (l.broker).
                    // So we can leave status as 'BROKER' or 'FRIO'.
                    // If we leave it as 'BROKER': Leads.jsx line 477: (l.broker ...) match! 
                    // Card color: Leads.jsx 515 default blue/gold.
                }

                if (!obj.estado) obj.estado = 'FRIO';
                // Hotfix: empty status should be FRIO
                if (obj.estado === '' || obj.estado === '-') obj.estado = 'FRIO';

                // Map Common Variations to Standard Statuses
                const s = obj.estado;
                if (s.includes('NUEVO') || s.includes('NEW') || s.includes('INICIO')) obj.estado = 'FRIO';
                if (s.includes('CONTACTADO') || s.includes('SEGUIMIENTO') || s.includes('INTERESADO')) obj.estado = 'TIBIO';
                if (s.includes('CITA') || s.includes('VISITA') || s.includes('OFFER') || s.includes('OFERTA') || s.includes('APARTADO')) obj.estado = 'CALIENTE';
                if (s.includes('VENDID') || s.includes('SOLD') || s.includes('CERRADO')) obj.estado = 'VENTA';

                return obj;
            });

            return mappedData;
        } catch (e) {
            console.error("Error fetching leads:", e);
            return [];
        }
    };

    const syncLead = async (lead) => {
        if (!isConnected || !spreadsheetId) return;

        // Fetch Current Headers to know where to write
        const headers = await googleSheetsService.getHeaders(spreadsheetId, sheetName);
        if (!headers || headers.length === 0) {
            console.error("❌ Fatal: No headers found in sheet.");
            return;
        }

        const rowData = calculateRowData(headers, lead, getSchema().LEADS);

        // Critical: Ensure ID is preserved. 
        // Logic: findRowIndexById likely still relies on column 0 being ID?
        // Let's make findRowIndexById smarter or assume ID is usually first?
        // Actually, let's update findRowIndexById to accept a column Index.
        // We find the index of "ID" column.

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().LEADS.id] !== undefined ? headerMap[getSchema().LEADS.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, sheetName, lead.id, idColIndex);

        if (rowIndex !== -1) {
            await googleSheetsService.updateRow(spreadsheetId, sheetName, rowIndex, rowData);
        } else {
            await googleSheetsService.appendRow(spreadsheetId, sheetName, rowData);
        }
    };

    const deleteLead = async (id) => {
        if (!isConnected || !spreadsheetId) return;
        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, sheetName, id);
        if (rowIndex !== -1) {
            await googleSheetsService.deleteRow(spreadsheetId, 0, rowIndex);
        }
    };

    // Generic Fetchers
    // Generic Fetchers
    const fetchProperties = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            // 1. Try to find a dedicated Property Tab first
            const potentialTabs = ['Propiedades', 'INVENTARIO', 'Particulares', 'Bienes Raices', 'Inventario', 'bienes raices', 'PROPIEDADES', 'Inventario Propiedades'];
            let allRows = null;
            let usedTab = '';

            for (const tab of potentialTabs) {
                try {
                    const rows = await googleSheetsService.getRows(spreadsheetId, tab);
                    if (rows && rows.length > 1) {
                        allRows = rows;
                        usedTab = tab;
                        break;
                    }
                } catch (e) { /* Check next */ }
            }

            // 2. IF FOUND: Process as standard inventory
            if (allRows && allRows.length >= 2) {
                const headers = allRows[0];
                const schema = getSchema().PROPERTIES;

                console.log("DEBUG: Property Headers found:", headers);

                // Fuzzy Match Indices
                const findIdx = (keywords) => headers.findIndex(h => {
                    if (!h) return false;
                    const upper = h.toString().toUpperCase();
                    return keywords.some(k => upper.includes(k));
                });

                const nameIdx = findIdx(['NOMBRE', 'PROPIEDAD', 'BODEGA', 'APARTAMENTO', 'TITULO', 'MODELO', 'TIPO']);
                const priceIdx = findIdx(['PRECIO', 'VALOR', 'VENTA', 'COSTO', 'MONTO']);
                const imageIdx = findIdx(['IMAGEN', 'FOTO', 'URL', 'LINK', 'ADJUNTO']);
                const descIdx = findIdx(['DESCRIPCION', 'DETALLE', 'NOTA', 'OBSERVACION', 'COMENTARIOS']);
                const locIdx = findIdx(['DIRECCION', 'UBICACION', 'LUGAR', 'ZONA']);

                const mappedProps = allRows.slice(1).map((row, idx) => {
                    const obj = getRowObject(headers, row, schema);

                    // Smart Fill
                    if (!obj.name && nameIdx !== -1 && row[nameIdx]) obj.name = row[nameIdx];
                    if (!obj.name) { if (row[1]) obj.name = row[1]; else if (row[0]) obj.name = row[0]; }

                    if (!obj.price && priceIdx !== -1 && row[priceIdx]) obj.price = row[priceIdx];
                    if (!obj.salePrice && obj.price) obj.salePrice = obj.price;

                    if ((!obj.image || obj.image === '') && imageIdx !== -1 && row[imageIdx]) obj.image = row[imageIdx];
                    if (!obj.location && locIdx !== -1 && row[locIdx]) obj.location = row[locIdx];
                    if (!obj.description && descIdx !== -1 && row[descIdx]) obj.description = row[descIdx];

                    if (!obj.id) obj.id = `prop_${usedTab}_${idx + 1}`;
                    return obj;
                });

                // QUALITY CHECK: If we found rows but they have no names, it's likely a bad map.
                const validCount = mappedProps.filter(p => p.name && p.name.trim().length > 0).length;

                if (validCount > 0) {
                    console.log(`[GoogleContext] Valid properties mapped: ${validCount}`);
                    return mappedProps;
                } else {
                    console.warn("[GoogleContext] Property tab found but mapping failed (all names empty). Falling back to auto-extract.");
                }
            }

            // 3. IF NOT FOUND: Auto-Extract from Leads Sheet (The user's "Crear" request)
            console.log("[GoogleContext] No property tab found. Auto-extracting from Leads...");
            const leadRows = await googleSheetsService.getRows(spreadsheetId, sheetName); // Uses current active Leads sheet

            if (!leadRows || leadRows.length < 2) return [];

            const lHeaders = leadRows[0];
            const propColIdx = lHeaders.findIndex(h => h && h.toString().toUpperCase().includes('PROPIEDAD')); // Find "PROPIEDAD" column in Leads

            if (propColIdx === -1) {
                console.warn("Could not find 'PROPIEDAD' column in leads sheet to auto-create properties.");
                return [];
            }

            // Extract unique property names
            // Extract unique property names
            const uniqueProps = new Set();
            leadRows.slice(1).forEach(row => {
                const val = row[propColIdx];
                if (val && typeof val === 'string') {
                    const normalized = val.trim().toUpperCase();
                    // Filter: must be > 3 chars, not equal to header "PROPIEDAD", and not "SIN ASIGNAR" etc if needed
                    if (normalized.length > 3 && normalized !== 'PROPIEDAD' && !normalized.includes('PROPIEDAD')) {
                        uniqueProps.add(val.trim()); // Keep original case for display
                    }
                }
            });

            // Convert to Property Objects
            const generatedProps = Array.from(uniqueProps).map((name, idx) => ({
                id: `auto_prop_${idx}`,
                name: name,
                price: 0,
                salePrice: 0,
                location: 'Generada desde Leads',
                description: 'Propiedad generada automáticamente desde base de leads',
                image: '',
                status: 'Active'
            }));

            console.log(`[GoogleContext] Auto-generated ${generatedProps.length} properties from leads.`);
            return generatedProps;

        } catch (e) {
            console.error("Error fetching properties:", e);
            return [];
        }
    };
    const syncProperty = async (item) => {
        if (!isConnected || !spreadsheetId) return;
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Propiedades');
        if (!headers) return; // Silent fail if no headers or sheet

        const rowData = calculateRowData(headers, item, getSchema().PROPERTIES);

        // Map price fields to the single 'Precio' column in schema if exists
        // (Note: The schema has 'precio': 'Precio'. If item has salePrice/rentPrice, we must map it manually before passing to calculateRowData 
        //  OR ensure the item object passed in has 'precio' set correctly).
        // Let's ensure the item aligns with schema keys before calling calculateRowData if needed.
        // Actually, calculateRowData just looks for keys. The item passed from Provider normally has specific keys.
        // Looking at old code: item.salePrice || item.rentPrice || 0 was used.
        // Usage check: Who calls syncProperty? PropertiesContext?
        // Let's standardize the input item to matching keys.
        const standardizedItem = {
            ...item,
            precio: item.salePrice || item.rentPrice || item.precio || 0,
            description: item.description || item.notas || ''
        };
        const finalRowData = calculateRowData(headers, standardizedItem, getSchema().PROPERTIES);

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().PROPERTIES.id] !== undefined ? headerMap[getSchema().PROPERTIES.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Propiedades', item.id, idColIndex);
        if (rowIndex !== -1) await googleSheetsService.updateRow(spreadsheetId, 'Propiedades', rowIndex, finalRowData);
        else await googleSheetsService.appendRow(spreadsheetId, 'Propiedades', finalRowData);
    };
    const deleteProperty = async (id) => {
        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Propiedades', id);
        if (rowIndex !== -1) await googleSheetsService.deleteRow(spreadsheetId, await getSheetId(spreadsheetId, 'Propiedades'), rowIndex);
    };

    const fetchAppointments = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            // 1. Search for Appointment Tab
            const potentialTabs = ['Agenda', 'Citas', 'Calendario', 'Reuniones', 'Appointments', 'Events', 'Calendar'];
            let allRows = null;
            let usedTab = '';

            for (const tab of potentialTabs) {
                try {
                    const rows = await googleSheetsService.getRows(spreadsheetId, tab);
                    if (rows && rows.length > 1) {
                        allRows = rows;
                        usedTab = tab;
                        console.log(`[GoogleContext] Found Appointments in tab: ${tab}`);
                        break;
                    }
                } catch (e) { /* Check next */ }
            }

            if (!allRows || allRows.length < 2) return [];

            const headers = allRows[0];
            const schema = getSchema().APPOINTMENTS;

            // Fuzzy Match Helpers
            const normalize = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

            const findIdx = (keywords) => headers.findIndex(h => {
                if (!h) return false;
                const upper = normalize(h.toString());
                return keywords.some(k => upper.includes(k));
            });

            const dateIdx = findIdx(['FECHA', 'DIA', 'DATE', 'INICIO', 'START']);
            const timeIdx = findIdx(['HORA', 'TIME', 'DURACION', 'FIN']); // Added FIN
            const titleIdx = findIdx(['TITULO', 'ASUNTO', 'TITLE', 'EVENTO', 'ACTIVIDAD', 'PROPIEDAD']);
            const descIdx = findIdx(['DESCRIPCION', 'NOTAS', 'DETALLE', 'OBSERVACION']);
            const clientIdx = findIdx(['CLIENTE', 'CONTACTO', 'LEAD', 'NOMBRE']);

            return allRows.slice(1).map((row, idx) => {
                const obj = getRowObject(headers, row, schema);

                // Smart Fill
                if (!obj.title && titleIdx !== -1 && row[titleIdx]) obj.title = row[titleIdx];
                if (!obj.title && clientIdx !== -1 && row[clientIdx]) obj.title = `Cita con ${row[clientIdx]}`; // Fallback title
                if (!obj.title) obj.title = 'Sin Título';

                if (!obj.date && dateIdx !== -1 && row[dateIdx]) obj.date = row[dateIdx];
                if (!obj.time && timeIdx !== -1 && row[timeIdx]) obj.time = row[timeIdx];
                if (!obj.description && descIdx !== -1 && row[descIdx]) obj.description = row[descIdx];

                // Ensure ID
                if (!obj.id) obj.id = `appt_${usedTab}_${idx + 1}`;

                return obj;
            });
        } catch (e) {
            console.error("Error fetching appointments:", e);
            return [];
        }
    };
    const syncAppointment = async (item) => {
        if (!isConnected || !spreadsheetId) return;
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Agenda');
        if (!headers) return;

        const rowData = calculateRowData(headers, item, getSchema().APPOINTMENTS);

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().APPOINTMENTS.id] !== undefined ? headerMap[getSchema().APPOINTMENTS.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Agenda', item.id, idColIndex);
        if (rowIndex !== -1) await googleSheetsService.updateRow(spreadsheetId, 'Agenda', rowIndex, rowData);
        else await googleSheetsService.appendRow(spreadsheetId, 'Agenda', rowData);
    };
    const deleteAppointment = async (id) => {
        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Agenda', id);
        if (rowIndex !== -1) await googleSheetsService.deleteRow(spreadsheetId, await getSheetId(spreadsheetId, 'Agenda'), rowIndex);
    };

    const fetchUsers = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            const allRows = await googleSheetsService.getRows(spreadsheetId, 'Usuarios');
            if (!allRows || allRows.length < 2) return [];
            return allRows.slice(1).map(row => getRowObject(allRows[0], row, getSchema().USERS));
        } catch (e) {
            console.error("Error fetching users:", e);
            return [];
        }
    };
    const addUserToSheet = async (user) => {
        try {
            const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Usuarios');
            // If strict headers required, ensure they exist. For now assuming they exist or we read existing.

            const rowData = calculateRowData(headers, user, getSchema().USERS);
            await googleSheetsService.appendRow(spreadsheetId, 'Usuarios', rowData);
            return true;
        } catch (e) { console.error(e); return false; }
    };
    const updateUserInSheet = async (user) => {
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Usuarios');
        if (!headers) return;

        const rowData = calculateRowData(headers, user, getSchema().USERS);

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().USERS.id] !== undefined ? headerMap[getSchema().USERS.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Usuarios', user.id, idColIndex);
        if (rowIndex !== -1) await googleSheetsService.updateRow(spreadsheetId, 'Usuarios', rowIndex, rowData);
    };

    // Session Logging
    const logSessionStart = async (user) => {
        if (!isConnected || !spreadsheetId) return null;
        const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();
        try {
            await googleSheetsService.appendRow(spreadsheetId, 'Actividad', [sessionId, user.email || user.id, 'Login', 'Inicio de sesión', timestamp]);
            return sessionId;
        } catch (e) {
            console.error("Error logging session start:", e);
            return null;
        }
    };

    const logSessionEnd = async (userId, sessionId) => {
        if (!isConnected || !spreadsheetId || !sessionId) return;
        const timestamp = new Date().toISOString();
        try {
            await googleSheetsService.appendRow(spreadsheetId, 'Actividad', [sessionId, userId, 'Logout', 'Cierre de sesión', timestamp]);
        } catch (e) {
            console.error("Error logging session end:", e);
        }
    };

    // Settings Fetchers
    const fetchSettings = async () => {
        if (!isConnected || !spreadsheetId) return null;
        try {
            const rows = await googleSheetsService.getRows(spreadsheetId, 'Settings');
            if (!rows || rows.length === 0) return {};

            const settings = {};
            rows.forEach(row => {
                if (row[0]) settings[row[0]] = row[1];
            });
            return settings;
        } catch (error) {
            console.error("Error fetching settings:", error);
            return null;
        }
    };

    const saveSetting = async (key, value) => {
        if (!isConnected || !spreadsheetId) return;
        try {
            const rows = await googleSheetsService.getRows(spreadsheetId, 'Settings');
            const rowIndex = rows.findIndex(r => r[0] === key);

            if (rowIndex !== -1) {
                const realRowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Settings', key);
                if (realRowIndex !== -1) {
                    await googleSheetsService.updateRow(spreadsheetId, 'Settings', realRowIndex, [key, value]);
                }
            } else {
                await googleSheetsService.appendRow(spreadsheetId, 'Settings', [key, value]);
            }
        } catch (error) {
            console.error("Error saving setting:", error);
        }
    };

    // Helper to get Sheet ID (GID) from Title
    const getSheetId = async (spreadsheetId, title) => {
        const details = await googleSheetsService.getSpreadsheetDetails(spreadsheetId);
        const sheet = details.sheets.find(s => s.properties.title === title);
        return sheet ? sheet.properties.sheetId : 0;
    };

    // ... other fetchers (Clients, Orders, Activity, Campaigns) ...
    const fetchClients = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            const allRows = await googleSheetsService.getRows(spreadsheetId, 'Clientes');
            if (!allRows || allRows.length < 2) return [];
            return allRows.slice(1).map(row => getRowObject(allRows[0], row, getSchema().CLIENTS));
        } catch (e) {
            console.error("Error fetching clients:", e);
            return [];
        }
    };
    const syncClient = async (item) => {
        if (!isConnected || !spreadsheetId) return;
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Clientes');
        if (!headers) return;

        const rowData = calculateRowData(headers, item, getSchema().CLIENTS);

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().CLIENTS.id] !== undefined ? headerMap[getSchema().CLIENTS.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Clientes', item.id, idColIndex);
        if (rowIndex !== -1) await googleSheetsService.updateRow(spreadsheetId, 'Clientes', rowIndex, rowData);
        else await googleSheetsService.appendRow(spreadsheetId, 'Clientes', rowData);
    };
    const deleteClient = async (id) => {
        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Clientes', id);
        if (rowIndex !== -1) await googleSheetsService.deleteRow(spreadsheetId, await getSheetId(spreadsheetId, 'Clientes'), rowIndex);
    };

    const fetchOrders = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            const allRows = await googleSheetsService.getRows(spreadsheetId, 'Pedidos');
            if (!allRows || allRows.length < 2) return [];
            return allRows.slice(1).map(row => getRowObject(allRows[0], row, getSchema().ORDERS));
        } catch (e) {
            console.error("Error fetching orders:", e);
            return [];
        }
    };
    const syncOrder = async (item) => {
        if (!isConnected || !spreadsheetId) return;
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Pedidos');
        if (!headers) return;

        const rowData = calculateRowData(headers, item, getSchema().ORDERS);

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().ORDERS.id] !== undefined ? headerMap[getSchema().ORDERS.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Pedidos', item.id, idColIndex);
        if (rowIndex !== -1) await googleSheetsService.updateRow(spreadsheetId, 'Pedidos', rowIndex, rowData);
        else await googleSheetsService.appendRow(spreadsheetId, 'Pedidos', rowData);
    };
    const deleteOrder = async (id) => {
        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Pedidos', id);
        if (rowIndex !== -1) await googleSheetsService.deleteRow(spreadsheetId, await getSheetId(spreadsheetId, 'Pedidos'), rowIndex);
    };

    const fetchActivity = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            const allRows = await googleSheetsService.getRows(spreadsheetId, 'Actividad');
            if (!allRows || allRows.length < 2) return [];
            return allRows.slice(1).map(row => getRowObject(allRows[0], row, getSchema().ACTIVITY));
        } catch (e) {
            console.error("Error fetching activity:", e);
            return [];
        }
    };
    const syncActivity = async (item) => {
        if (!isConnected || !spreadsheetId) return;
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Actividad');
        if (!headers) {
            // Fallback for activity if headers missing (rare, but logging shouldn't break app)
            await googleSheetsService.appendRow(spreadsheetId, 'Actividad', [item.id, item.user, item.action, item.detail, item.timestamp]);
            return;
        }

        const rowData = calculateRowData(headers, item, getSchema().ACTIVITY);
        await googleSheetsService.appendRow(spreadsheetId, 'Actividad', rowData);
    };

    const fetchCampaigns = async () => {
        if (!isConnected || !spreadsheetId) return [];
        try {
            const allRows = await googleSheetsService.getRows(spreadsheetId, 'Campañas');
            if (!allRows || allRows.length < 2) return [];
            return allRows.slice(1).map(row => getRowObject(allRows[0], row, getSchema().CAMPAIGNS));
        } catch (e) {
            console.error("Error fetching campaigns:", e);
            return [];
        }
    };
    const syncCampaign = async (item) => {
        if (!isConnected || !spreadsheetId) return;
        const headers = await googleSheetsService.getHeaders(spreadsheetId, 'Campañas');
        if (!headers) return;

        const rowData = calculateRowData(headers, item, getSchema().CAMPAIGNS);

        const headerMap = getHeaderMap(headers);
        const idColIndex = headerMap[getSchema().CAMPAIGNS.id] !== undefined ? headerMap[getSchema().CAMPAIGNS.id] : 0;

        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Campañas', item.id, idColIndex);
        if (rowIndex !== -1) await googleSheetsService.updateRow(spreadsheetId, 'Campañas', rowIndex, rowData);
        else await googleSheetsService.appendRow(spreadsheetId, 'Campañas', rowData);
    };
    const deleteCampaign = async (id) => {
        const rowIndex = await googleSheetsService.findRowIndexById(spreadsheetId, 'Campañas', id);
        if (rowIndex !== -1) await googleSheetsService.deleteRow(spreadsheetId, await getSheetId(spreadsheetId, 'Campañas'), rowIndex);
    };

    // --- SYSTEM TABS & SETTINGS ---
    const ensureSystemTabs = async (id = spreadsheetId) => {
        // Essential tabs for the app to function
        const requiredTabs = ['Settings', 'Usuarios', 'Campañas', 'Actividad', 'Clientes', 'Pedidos'];

        try {
            const details = await googleSheetsService.getSpreadsheetDetails(id);
            const validSheets = details.sheets || [];
            const sheetTitles = validSheets.map(s => s.properties.title);

            for (const tab of requiredTabs) {
                if (!sheetTitles.includes(tab)) {
                    console.log(`Creating missing system tab: ${tab}`);
                    await googleSheetsService.addSheet(id, tab);
                    // Initialize headers for specific tabs?
                    if (tab === 'Settings') await googleSheetsService.ensureHeaders(id, tab, ['Key', 'Value']);
                    if (tab === 'Usuarios') await googleSheetsService.ensureHeaders(id, tab, Object.values(SCHEMAS.USERS));
                    // Add other schema inits if needed
                }
            }
        } catch (e) {
            console.error("Error ensuring system tabs:", e);
        }
    };

    const loadAndApplySettings = async () => {
        if (!isConnected || !spreadsheetId) return;
        const settings = await fetchSettings();
        if (settings && Object.keys(settings).length > 0) {
            // Apply Company Name
            if (settings.companyName) {
                localStorage.setItem('companyName', settings.companyName);
                window.dispatchEvent(new Event('companyNameUpdated'));
            }

            // Apply Logo
            if (settings.companyLogo) {
                localStorage.setItem('companyLogo', settings.companyLogo);
                window.dispatchEvent(new Event('logoUpdated'));
            }

            // Apply Brand Colors
            if (settings.brandColors) {
                try {
                    const colors = JSON.parse(settings.brandColors);
                    localStorage.setItem('brandColors', JSON.stringify(colors));
                    window.dispatchEvent(new Event('themeUpdated'));
                } catch (e) { console.error("Error parsing brand colors", e); }
            }
        } else {
            // Fallback for SRE Default (Hardcoded for demo/failover)
            if (isSRE(spreadsheetId)) {
                const SRE_COLORS = {
                    primary: '#0f172a',
                    secondary: '#1e293b',
                    accent: '#F59E0B',
                    text: '#f8fafc'
                };
                localStorage.setItem('brandColors', JSON.stringify(SRE_COLORS));
                window.dispatchEvent(new Event('themeUpdated'));
            }
        }
    };

    const debugSheet = async (targetSheetName) => {
        if (!isConnected || !spreadsheetId) return null;
        try {
            console.log(`[DEBUG] Fetching raw data from ${targetSheetName}...`);
            const response = await googleSheetsService.getRows(spreadsheetId, targetSheetName);
            console.log(`[DEBUG] Response for ${targetSheetName}:`, response);
            return response;
        } catch (e) {
            console.error(`[DEBUG] Error fetching ${targetSheetName}:`, e);
            return { error: e.message };
        }
    };

    // --- SHEET CREATION FOR MASTER ADMIN ---
    const createRemoteSheet = async (title) => {
        if (!isConnected) throw new Error("No hay conexión con Google.");
        try {
            console.log(`Creating new Remote Sheet: ${title}...`);
            const result = await googleSheetsService.createSheet(title);
            const newId = result.spreadsheetId;
            console.log(`Sheet Created! ID: ${newId}`);

            // Initialize with basic headers
            // We use a small delay to ensure propagation
            setTimeout(async () => {
                try {
                    const headers = Object.values(getSchema().LEADS);
                    await googleSheetsService.ensureHeaders(newId, 'Sheet1', headers);
                    // Rename Sheet1 to BASE COMPLETA if possible, or add it
                    await googleSheetsService.addSheet(newId, 'BASE COMPLETA');
                } catch (e) {
                    console.warn("Post-creation setup partial error:", e);
                }
            }, 2000);

            return newId;
        } catch (e) {
            console.error("Error creating remote sheet:", e);
            throw e;
        }
    };

    // --- AUTO-CONSOLIDATION TOOL ---
    const consolidateDatabase = async (masterSheetName = 'BASE COMPLETA') => {
        if (!isConnected || !spreadsheetId) return { success: false, message: "No conectado." };
        if (!isSRE(spreadsheetId)) return { success: false, message: "Esta función solo está disponible para SRE." };

        const SOURCE_TABS = [
            'Frio - Nuevo',
            'Tibio - Seguimiento',
            'Caliente - Interesado',
            'Cierre Ganado',
            'Sin Responder',
            'Descartados',
            'Broker',
            'Corredor - bienes raices' // User reported specific tab name
        ];

        try {
            console.log("🚀 Starting consolidation...");
            let allLeads = [];

            // 1. Fetch all data from source tabs
            for (const tab of SOURCE_TABS) {
                try {
                    console.log(`Reading ${tab}...`);
                    const rows = await googleSheetsService.getRows(spreadsheetId, tab);
                    if (rows && rows.length > 1) {
                        const headers = rows[0];
                        const data = rows.slice(1);

                        // Smart Map: Create objects using the Source Header Map
                        // But normalize to SRE Schema Keys for the Master Sheet
                        const tabSchema = SRE_SCHEMAS.LEADS; // We want to target this structure

                        // We need to map Source Headers (e.g. 'PRECIO') to Schema Keys (e.g. 'precio')
                        // Then from Schema Keys to Dest Headers (e.g. 'PRECIO')

                        // Let's assume Source Headers MATCH Dest Headers mostly (UPPERCASE)
                        // If they are Title Case in Source, we need to be flexible.

                        // Define Status Based on Tab Name
                        const STATUS_MAP = {
                            'Frio - Nuevo': 'FRIO',
                            'Tibio - Seguimiento': 'TIBIO',
                            'Caliente - Interesado': 'CALIENTE',
                            'Cierre Ganado': 'VENTA',
                            'Sin Responder': 'SIN_RESPONDER',
                            'Descartados': 'DESCARTADO',
                            'Broker': 'BROKER', // Special case
                            'Corredor - bienes raices': 'BROKER'
                        };

                        const mappedData = data.map(row => {
                            const rowObj = {};

                            // Map existing columns
                            headers.forEach((h, i) => {
                                if (!h) return;
                                const header = h.trim().toUpperCase();
                                const schemaKey = Object.keys(tabSchema).find(k => tabSchema[k].toUpperCase() === header);
                                if (schemaKey) rowObj[schemaKey] = row[i];
                            });

                            // INJECT STATUS from Tab Name (Critical for visibility)
                            // UPDATE: Only apply if 'estado' is missing in the row data itself.
                            // This allows rows in 'Frio' tab to have a specific status overwriting the tab default.
                            if (STATUS_MAP[tab] && (!rowObj.estado || rowObj.estado.trim() === '')) {
                                rowObj.estado = STATUS_MAP[tab];
                            }

                            // Handle Broker Flag
                            if (tab === 'Broker' || tab === 'Corredor - bienes raices') {
                                rowObj.broker = true;
                                if (!rowObj.estado || rowObj.estado === 'BROKER') {
                                    // Ensure they show up in the Pipeline under a visible column if 'BROKER' column doesn't exist?
                                    // Actually 'BROKER' is a valid status key in Leads.jsx usually.
                                    // But if we want them as 'FRIO' but with broker flag:
                                    // rowObj.estado = 'FRIO'; 
                                    // Let's run with 'BROKER' status as per STATUS_MAP for now.
                                }
                            }

                            // Ensure ID exists (or generate one if missing but name exists?)
                            if (!rowObj.id && rowObj.nombre) {
                                // Generate temp ID to prevent data loss if ID column missing
                                rowObj.id = Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
                            }

                            if (rowObj.id) return rowObj;
                            return null;
                        }).filter(Boolean);

                        allLeads = [...allLeads, ...mappedData];
                    }
                } catch (e) {
                    const errorMsg = e.message || e.result?.error?.message || JSON.stringify(e);
                    console.warn(`Skipping tab '${tab}' in spreadsheet '${spreadsheetId}': ${errorMsg}`);
                }
            }

            console.log(`Collected ${allLeads.length} total leads. Merging...`);

            // 2. Write to Master Sheet
            const masterHeaders = Object.values(SRE_SCHEMAS.LEADS); // ['ID', 'INGRESO', ...]

            // Ensure Master Sheet has headers
            await googleSheetsService.ensureHeaders(spreadsheetId, masterSheetName, masterHeaders);

            await bulkUpdateLeads(allLeads, masterSheetName); // Pass explicit sheet name

            return { success: true, count: allLeads.length };

        } catch (e) {
            console.error("Consolidate failed:", e);
            return { success: false, message: e.message };
        }
    };

    const bulkUpdateLeads = async (leads, targetSheet = sheetName) => {
        if (!isConnected || !spreadsheetId) return;

        // 1. Get Current Schema
        const schema = getSchema().LEADS;

        // 2. Fetch headers of target sheet to know order
        let headers = await googleSheetsService.getHeaders(spreadsheetId, targetSheet);

        // If no headers, we use the Schema values as default headers
        if (!headers || headers.length === 0) {
            headers = Object.values(schema);
            await googleSheetsService.ensureHeaders(spreadsheetId, targetSheet, headers);
        }

        // 3. Convert objects to rows based on HEADERS
        const rows = leads.map(lead => calculateRowData(headers, lead, schema));

        // 4. Clear existing content (preserve headers - clear starting at A2)
        // Safety: Clear A2:Z10000 first.
        try {
            await googleSheetsService.clearRange(spreadsheetId, `'${targetSheet}'!A2:Z10000`);
        } catch (e) { console.warn("Clear range failed, trying standard clearSheet", e); }

        // 5. Batch upload new content
        if (rows.length > 0) {
            await googleSheetsService.updateRange(spreadsheetId, `'${targetSheet}'!A2`, rows);
        }
    };

    // --- DIAGNOSTIC TOOL ---
    const diagnoseSheetStructure = async () => {
        if (!isConnected || !spreadsheetId) return "No conectado o sin ID de Hoja.";
        try {
            const tabs = ['BASE COMPLETA', 'Leads', 'Propiedades', 'INVENTARIO', 'Particulares', 'Bienes Raices'];
            let report = `ID Hoja: ${spreadsheetId}\n\n`;

            for (const tab of tabs) {
                try {
                    const rows = await googleSheetsService.getRows(spreadsheetId, tab);
                    if (rows && rows.length > 0) {
                        report += `=== PESTAÑA: ${tab} ===\n`;
                        report += `Filas Totales: ${rows.length}\n`;
                        report += `Fila 1 (Headers?): ${JSON.stringify(rows[0])}\n`;
                        if (rows.length > 1) report += `Ejemplo Datos: ${JSON.stringify(rows[1])}\n`;
                        report += `\n`;
                    } else {
                        report += `[INFO] Pestaña '${tab}' no encontrada o vacía.\n`;
                    }
                } catch (e) {
                    const errMsg = e.message || JSON.stringify(e);
                    // Ignore common 404/Not Found for optional tabs to reduce noise
                    if (errMsg.includes('Unable to parse range') || errMsg.includes('Grid range')) {
                        report += `[INFO] Pestaña '${tab}' no existe.\n`;
                    } else {
                        report += `[Error leyendo ${tab}]: ${errMsg}\n`;
                    }
                }
            }
            return report;
        } catch (e) {
            return "Error General de Diagnóstico: " + e.message;
        }
    };


    return (
        <GoogleContext.Provider value={{
            isConnected,
            isInitialized,
            config,
            spreadsheetId,
            sheetName,
            googleUser,
            error,
            connect,
            disconnect,
            saveConfig,
            resetConfig,
            createNewSheet,
            createRemoteSheet, // Exported for Master Admin
            changeSpreadsheet,
            updateSheetName,
            fetchLeads, syncLead, deleteLead,
            fetchProperties, syncProperty, deleteProperty,
            fetchAppointments, syncAppointment, deleteAppointment,
            fetchUsers, addUserToSheet, updateUserInSheet,
            fetchClients, syncClient, deleteClient,
            fetchOrders, syncOrder, deleteOrder,
            fetchActivity, syncActivity,
            fetchCampaigns, syncCampaign, deleteCampaign,
            ensureSystemTabs,
            fetchSettings, saveSetting,
            logSessionStart, logSessionEnd,
            getSpreadsheetDetails: googleSheetsService.getSpreadsheetDetails,
            debugSheet,
            diagnoseSheetStructure, // Exposed
            consolidateDatabase, // Re-expose
            wipeCloudData: async (localLeads) => {
                if (!isConnected || !spreadsheetId) return;

                if (!localLeads || localLeads.length === 0) {
                    console.log("NUCLEAR PURGE DETECTED. Clearing entire sheet...");
                    await googleSheetsService.clearSheet(spreadsheetId, sheetName);
                    return;
                }

                console.log("Starting Master Purge...");
                const cloudLeads = await fetchLeads();
                const localIds = new Set(localLeads.map(l => String(l.id)));

                const toDelete = cloudLeads.filter(l => !localIds.has(String(l[0])));

                for (const row of toDelete) {
                    const id = row[0] || row.id;
                    if (id) await deleteLead(id);
                }
            },
            bulkUpdateLeads
        }}>
            {children}
        </GoogleContext.Provider>
    );
};
export default GoogleProvider;
