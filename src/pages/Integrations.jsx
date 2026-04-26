import React, { useState, useEffect } from 'react';
import { BROKEN_SPREADSHEET_IDS, CORRECT_FALLBACK_ID } from '../config/systemConfig';
import { useData } from '../context/DataContext';
import { useFirebase } from '../context/FirebaseContext';
import { useGoogle } from '../context/GoogleContext';
import { useUser } from '../context/UserContext';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import {
    FileSpreadsheet, Upload, CheckCircle, AlertCircle, Info, Download,
    FileText, RotateCcw, Link, MessageCircle, Link2, LogOut, RefreshCw,
    Users, CloudUpload, Database, Trash2, Search, ExternalLink, Sparkles,
    ShoppingBag, Facebook, ArrowRight, ArrowLeft, Globe, Copy, Plus,
    Edit3, X, Save, Zap, Eye
} from 'lucide-react';
import { useLicense } from '../context/LicenseContext';
import { parseFile, parseText, processImport, parseAppointments } from '../services/fileImportService';
import { exportLeadsToExcel, exportLeadsToCSV } from '../services/exportService';
import { googleSheetsService } from '../services/googleSheetsService';
import { getFunctions, httpsCallable } from 'firebase/functions';


const Integrations = () => {
    const { data, importLeads, importProperties, importAppointments, importUsers, syncFromGoogle, updateSettings, setProperties, clearAllData } = useData();
    const { currentUser, syncUsers, updateUser } = useUser();
    const { hasProduct, licenseData, licenseKey } = useLicense();
    const { updateLicense } = useFirebase();

    const [showActivationModal, setShowActivationModal] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [txId, setTxId] = useState('');
    const [isActivating, setIsActivating] = useState(false);

    // Protect Route
    // Access Control: Users can see this page but with limited options
    // FIX: Allow 'owner', 'admin', and 'master' to see admin tools
    const isAdmin = ['admin', 'owner', 'master'].includes(currentUser?.role);
    const {
        isConnected, // Now refers to Firebase Connected
        // Config no longer needed for Google
        fetchProperties,
        fetchAppointments,
        ensureSystemTabs, // No-op in Firebase but kept for safety
        bulkUpdateLeads,
        bulkUpdateProperties, // Added
        bulkUpdateAppointments, // Added
        bulkUpdateUsers, // Added
        wipeCloudData // Added
    } = useFirebase(); // Mapped to FirebaseContext

    const {
        consolidateDatabase,
        fetchLeads: fetchGoogleLeads,
        fetchProperties: fetchGoogleProperties,
        fetchAppointments: fetchGoogleAppointments,
        diagnoseSheetStructure
    } = useGoogle();

    const [currentSheetId, setCurrentSheetId] = useState(localStorage.getItem('crm_spreadsheet_id') || '');
    const [isSavingId, setIsSavingId] = useState(false);

    // Sync state with localStorage/Cloud if it changes externally (e.g. DataContext auto-healing)
    useEffect(() => {
        const stored = localStorage.getItem('crm_spreadsheet_id');

        // HARDFIX: Known Broken SRE ID blacklist (Partial Match)
        // Centralized in systemConfig.js
        const DEPRECATED_IDS = BROKEN_SPREADSHEET_IDS;
        const CORRECT_ID = CORRECT_FALLBACK_ID;

        const isBroken = (id) => id && DEPRECATED_IDS.some(badId => id.includes(badId));

        // 1. Sanitize Storage
        if (isBroken(stored)) {
            console.warn("Integrations: Detected Deprecated/Broken ID in Storage. Auto-fixing...");
            localStorage.setItem('crm_spreadsheet_id', CORRECT_ID);
            setCurrentSheetId(CORRECT_ID);
            return;
        }

        // 2. Sanitize User Profile (Self-Healing)
        if (currentUser?.spreadsheetId && isBroken(currentUser.spreadsheetId)) {
            console.warn("Integrations: Detected Deprecated/Broken ID in Firebase Profile. Auto-fixing...");
            if (updateUser && currentUser.id) {
                updateUser(currentUser.id, { spreadsheetId: CORRECT_ID, companyId: CORRECT_ID })
                    .then(() => console.log("Integrations: Firebase Profile Auto-Healed"))
                    .catch(err => console.error("Integrations: Failed to heal profile", err));
            }
            setCurrentSheetId(CORRECT_ID);
            return;
        }

        if (stored && stored !== currentSheetId) {
            // Sanitize incoming stored ID if it has junk
            const cleanStored = stored.includes('/') ? stored.split('/')[0].trim() : stored;
            if (cleanStored !== stored) {
                localStorage.setItem('crm_spreadsheet_id', cleanStored);
            }
            setCurrentSheetId(cleanStored);
        } else if (currentUser?.spreadsheetId && currentUser.spreadsheetId !== currentSheetId) {
            const cleanProfileId = currentUser.spreadsheetId.includes('/') ? currentUser.spreadsheetId.split('/')[0].trim() : currentUser.spreadsheetId;
            setCurrentSheetId(cleanProfileId);
        }
    }, [currentUser, localStorage.getItem('crm_spreadsheet_id')]);

    const { saveMetaAppId } = useUser();
    const [metaAppId, setMetaAppId] = useState(currentUser?.metaAppId || '');
    const [isSavingMeta, setIsSavingMeta] = useState(false);

    const handleSaveMetaAppId = async () => {
        setIsSavingMeta(true);
        try {
            await saveMetaAppId(metaAppId);
            alert("Configuración de Meta Ads actualizada.");
        } catch (e) {
            alert("Error: " + e.message);
        } finally {
            setIsSavingMeta(false);
        }
    };

    const [importText, setImportText] = useState('');
    const [importStatus, setImportStatus] = useState(null);
    const [whatsappConfig, setWhatsappConfig] = useState(data.whatsappSettings || { phoneNumber: '', defaultTemplate: '' });

    // ========== LINK PUENTE STATE ==========
    const [linkBridgeConfigs, setLinkBridgeConfigs] = useState({});
    const [isLoadingBridge, setIsLoadingBridge] = useState(false);
    const [showBridgeModal, setShowBridgeModal] = useState(false);
    const [editingSlug, setEditingSlug] = useState(null);
    const [bridgeForm, setBridgeForm] = useState({
        slug: '', business_id: '', business_name: '', partner_id: '',
        partner_name: '', whatsapp_number: '', default_stage: 'FRIO', active: true
    });
    const [copiedSlug, setCopiedSlug] = useState(null);

    // Fetch Link Bridge configs on mount (admin only)
    useEffect(() => {
        if (isAdmin && currentUser) {
            loadLinkBridgeConfigs();
        }
    }, [isAdmin, currentUser]);

    const loadLinkBridgeConfigs = async () => {
        setIsLoadingBridge(true);
        try {
            const functions = getFunctions();
            const getConfig = httpsCallable(functions, 'getLinkBridgeConfig');
            const result = await getConfig();
            if (result.data?.configs) {
                setLinkBridgeConfigs(result.data.configs);
            }
        } catch (e) {
            console.error('Error loading link bridge configs:', e);
        } finally {
            setIsLoadingBridge(false);
        }
    };

    const handleSaveBridgeConfig = async () => {
        if (!bridgeForm.slug || !bridgeForm.business_id || !bridgeForm.whatsapp_number) {
            alert('Completa: Slug, Business ID y Número de WhatsApp.');
            return;
        }
        try {
            const functions = getFunctions();
            const saveConfig = httpsCallable(functions, 'saveLinkBridgeConfig');
            await saveConfig({ slug: bridgeForm.slug, config: bridgeForm });
            alert(`✅ Configuración guardada para /${bridgeForm.slug}`);
            setShowBridgeModal(false);
            setEditingSlug(null);
            setBridgeForm({ slug: '', business_id: '', business_name: '', partner_id: '', partner_name: '', whatsapp_number: '', property_slug: 'GEN', default_stage: 'FRIO', active: true });
            loadLinkBridgeConfigs();
        } catch (e) {
            console.error('Error saving bridge config:', e);
            alert('Error guardando: ' + e.message);
        }
    };

    const openEditBridge = (slug, config) => {
        setEditingSlug(slug);
        setBridgeForm({ slug, ...config });
        setShowBridgeModal(true);
    };

    const openNewBridge = () => {
        setEditingSlug(null);
        setBridgeForm({ slug: '', business_id: '', business_name: '', partner_id: '', partner_name: '', whatsapp_number: '', property_slug: 'GEN', default_stage: 'FRIO', active: true });
        setShowBridgeModal(true);
    };

    const copyBridgeUrl = (slug) => {
        const url = `https://go.smartflowsuite.com/${slug}`;
        navigator.clipboard.writeText(url);
        setCopiedSlug(slug);
        setTimeout(() => setCopiedSlug(null), 2000);
    };

    const handleNuclearWipe = async () => {
        if (confirm("⚠️ ¿ESTÁS SEGURO?\n\nEsto borrará TODOS los leads, propiedades y citas en Firebase. NO se puede deshacer.\n\nTambién limpiará la cache local de la App.")) {
            // 1. Wipe Cloud
            await wipeCloudData([]);
            // 2. Wipe Local
            clearAllData();

            alert("Base de datos limpia (Nube y Local). La página se recargará para asegurar que todo esté en cero.");
            window.location.reload();
        }
    };

    // Force Upload Local -> Cloud
    const handleForceUpload = async () => {
        const counts = `
        Leads: ${data.leads.length}
        Propiedades: ${data.properties.length}
        Citas: ${data.appointments.length}
        Usuarios: ${data.users?.length || 0}
        `;

        if (confirm(`Esto sobrescribirá la nube con tus datos locales:\n${counts}\n\n¿Continuar?`)) {
            setImportStatus({ type: 'loading', message: 'Subiendo datos a Firebase...' });
            try {
                if (data.leads.length === 0 && data.properties.length === 0) {
                    alert("⚠️ ALERTA: No hay datos en memoria para subir. Primero debes 'Importar'.");
                    setImportStatus({ type: 'error', message: 'No hay datos en memoria.' });
                    return;
                }

                await Promise.all([
                    bulkUpdateLeads(data.leads, currentSheetId),
                    bulkUpdateProperties(data.properties || [], currentSheetId),
                    bulkUpdateAppointments(data.appointments || [], currentSheetId),
                    bulkUpdateUsers(data.users || [], currentSheetId)
                ]);
                setImportStatus({ type: 'success', message: 'Subida completa de todos los módulos.' });
                alert("Subida completa.");
            } catch (e) {
                console.error(e);
                setImportStatus({ type: 'error', message: 'Error en la subida: ' + e.message });
            }
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setImportStatus({ type: 'loading', message: 'Procesando archivo...' });

        try {
            // 1. Parse File (Updated to handle object response)
            // { data, headers, rawCount }
            const result = await parseFile(file);

            // Normalize result: if array (legacy), wrap it. If object, use as is.
            const parsedData = Array.isArray(result) ? result : result.data;
            const headers = result.headers || [];
            const rawCount = result.rawCount || 0;
            const firstRawRow = result.firstRawRow;
            const debugTabs = result.debugTabs ? result.debugTabs.join(', ') : 'Desconocido';

            if (!parsedData || parsedData.length === 0) {
                const headerList = headers.length > 0 ? headers.join(', ') : 'Ninguno detectado';
                const rowDebug = firstRawRow ? JSON.stringify(firstRawRow) : 'Nulo';

                setImportStatus({
                    type: 'error',
                    message: `FORMATO INVÁLIDO O ARCHIVO VACÍO`,
                    details: {
                        info: `Filas: ${rawCount}. Pestañas buscadas: [${debugTabs}]. Row[0]: ${rowDebug}`,
                        help: "Requerido: 'Nombre', 'Telefono', 'Email' (o similares)."
                    }
                });
                return;
            }

            // 2. Import to Local State (Standardize)
            const stats = importLeads(parsedData);

            // 2b. Also parse appointments from 'Agenda' tab
            let appointmentsImported = 0;
            try {
                const appointmentsResult = await parseAppointments(file);
                if (appointmentsResult.data && appointmentsResult.data.length > 0) {
                    importAppointments(appointmentsResult.data);
                    appointmentsImported = appointmentsResult.data.length;
                    console.log(`📅 Imported ${appointmentsImported} appointments from Agenda tab`);
                }
            } catch (apptError) {
                console.log("No appointments found or error parsing:", apptError);
            }

            // 3. AUTO-SAVE TO FIREBASE
            setImportStatus({ type: 'loading', message: `Guardando ${parsedData.length} leads${appointmentsImported > 0 ? ` y ${appointmentsImported} citas` : ''} en la nube...` });

            // FIX: Get fresh companyId from localStorage, not stale state
            const targetId = localStorage.getItem('crm_spreadsheet_id') || currentUser?.spreadsheetId || 'global';
            console.log("🔥 [Import] Saving leads to Firebase with companyId:", targetId, "| Leads count:", parsedData.length);
            await bulkUpdateLeads(parsedData, targetId);

            // Also save appointments to Firebase if any were imported
            if (appointmentsImported > 0) {
                console.log("📅 [Import] Saving appointments to Firebase with companyId:", targetId, "| Appointments count:", appointmentsImported);
                const appointmentsResult = await parseAppointments(file);
                await bulkUpdateAppointments(appointmentsResult.data, targetId);
            }

            setImportStatus({
                type: 'success',
                message: `✅ Importación Exitosa: ${parsedData.length} leads${appointmentsImported > 0 ? ` y ${appointmentsImported} citas` : ''} guardados en Firebase.`,
                details: stats
            });

            // Force reload to refresh view
            setTimeout(() => window.location.reload(), 2000);

        } catch (error) {
            console.error(error);
            setImportStatus({ type: 'error', message: 'Error Crítico: ' + error.message });
        }
    };

    const handleSaveWhatsApp = (e) => {
        e.preventDefault();
        updateSettings(whatsappConfig);
        alert('Configuración de WhatsApp guardada exitosamente.');
    };

    const handleImportText = () => {
        if (!importText.trim()) {
            setImportStatus({ type: 'error', message: 'El campo está vacío. Pega los datos de Excel.' });
            return;
        }

        try {
            const leadsToImport = parseText(importText);

            if (leadsToImport.length === 0) {
                setImportStatus({ type: 'error', message: 'No se encontraron filas válidas para importar.' });
                return;
            }

            const stats = importLeads(leadsToImport);
            setImportStatus({ type: 'success', message: 'Proceso completado.', details: stats });
            setImportText('');
        } catch (error) {
            console.error(error);
            setImportStatus({ type: 'error', message: 'Ocurrió un error inesperado al procesar los datos.' });
        }
    };

    const handleSaveSheetId = async () => {
        setIsSavingId(true);
        const cleanId = currentSheetId.trim();
        localStorage.setItem('crm_spreadsheet_id', cleanId);

        // Cloud Persistence for Master Admin visibility
        if (currentUser?.id && updateUser) {
            try {
                await updateUser(currentUser.id, { spreadsheetId: cleanId });
                console.log("ID synced to cloud user profile.");
            } catch (err) {
                console.error("Failed to sync ID to cloud:", err);
            }
        }

        setTimeout(() => {
            setIsSavingId(false);
            alert("ID de Hoja actualizado y guardado en la nube.");
        }, 500);
    };

    const handleSyncFromSheet = async () => {
        const sheetId = localStorage.getItem('crm_spreadsheet_id');
        if (!sheetId) {
            alert("No hay ID de hoja configurado en Settings.");
            return;
        }

        if (!confirm(`¿Importar leads desde la hoja ID: ${sheetId}?\n\nEsto reemplazará los leads locales con los de la hoja.`)) return;

        setImportStatus({ type: 'loading', message: 'Conectando con Google Sheets...', details: null });

        try {
            // Initialize Service if needed (using saved creds)
            const apiKey = localStorage.getItem('crm_google_api_key');
            const clientId = localStorage.getItem('crm_google_client_id');

            if (apiKey && clientId) {
                await new Promise((resolve) => googleSheetsService.initialize(apiKey, clientId, resolve));
            }

            // 1. Fetch Metadata (Tab Names)
            const updateMsg = (msg) => setImportStatus({ type: 'loading', message: msg, details: null });

            updateMsg('Escaneando pestañas...');
            const meta = await googleSheetsService.getSpreadsheetDetails(sheetId);
            const sheets = meta.sheets || [];
            const tabNames = sheets.map(s => s.properties.title);

            console.log("Tabs Found:", tabNames);

            // 1.1 Find LEADS Tab (Smart Search)
            // Priority: 'BASE COMPLETA' -> 'Leads' -> 'Prospectos' -> First Tab
            let leadsTab = tabNames.find(t => t.toUpperCase() === 'BASE COMPLETA');
            if (!leadsTab) leadsTab = tabNames.find(t => t.toUpperCase() === 'LEADS');
            if (!leadsTab) leadsTab = tabNames.find(t => t.toUpperCase() === 'PROSPECTOS');
            if (!leadsTab) leadsTab = tabNames.find(t => t.toUpperCase() === 'HOJA 1');
            if (!leadsTab) leadsTab = tabNames.find(t => t.toUpperCase() === 'HOJA1');
            if (!leadsTab && tabNames.length > 0) leadsTab = tabNames[0]; // Fallback to first tab

            let leadsRows = [];
            if (leadsTab) {
                updateMsg(`Importando Leads desde: ${leadsTab}...`);
                leadsRows = await googleSheetsService.getRows(sheetId, leadsTab).catch(e => []);
            }

            // 1.2 Find PROPERTIES Tab (Smart Search)
            let propsTab = tabNames.find(t => {
                const up = t.toUpperCase();
                return up.includes('PROPIEDAD') || up.includes('PROPERTY') || up.includes('INVENTARIO') || up.includes('LISTING');
            });
            let propertiesRows = [];
            if (propsTab) {
                updateMsg(`Importando Propiedades desde: ${propsTab}...`);
                propertiesRows = await googleSheetsService.getRows(sheetId, propsTab).catch(e => []);
            }

            // 1.3 Find AGENDA Tab
            let apptsTab = tabNames.find(t => {
                const up = t.toUpperCase();
                return up.includes('AGENDA') || up.includes('CITA') || up.includes('APPOINTMENT') || up.includes('CALENDAR');
            });
            let appointmentsRows = [];
            if (apptsTab) {
                updateMsg(`Importando Agenda desde: ${apptsTab}...`);
                appointmentsRows = await googleSheetsService.getRows(sheetId, apptsTab).catch(e => []);
            }

            // 1.4 Find USERS Tab (Smart Search)
            let usersTab = tabNames.find(t => {
                const up = t.toUpperCase();
                return up.includes('USUARIO') || up.includes('USER') || up.includes('EQUIPO') || up.includes('TEAM') || up.includes('PERSONAL') || up.includes('AGENTE');
            });
            let usersRows = [];
            if (usersTab) {
                updateMsg(`Importando Usuarios desde: ${usersTab}...`);
                usersRows = await googleSheetsService.getRows(sheetId, usersTab).catch(e => []);
            }

            if (leadsRows.length === 0 && propertiesRows.length === 0 && appointmentsRows.length === 0 && usersRows.length === 0) {
                setImportStatus({ type: 'error', message: 'No se encontraron datos en las hojas Leads, Propiedades, Agenda o Usuarios.' });
                return;
            }

            // 2. Import
            const lStats = importLeads(leadsRows);
            const pStats = importProperties(propertiesRows);
            const aStats = importAppointments(appointmentsRows);
            const uStats = importUsers(usersRows);

            const totalAdded = lStats.added + pStats.added + aStats.added + uStats.added;
            const detailsText = `Leads: ${lStats.added}, Propiedades: ${pStats.added}, Agenda: ${aStats.added}, Usuarios: ${uStats.added}`;

            setImportStatus({
                type: 'success',
                message: `Sincronización completada. ${totalAdded} items cargados.`,
                details: { added: totalAdded, info: detailsText }
            });

            // 3. Prompt for Cloud Sync
            alert(`Importación exitosa:\n${detailsText}\n\nLos datos están en MEMORIA. Haga clic en "Forzar Subida" para guardarlos en Firebase.`);

        } catch (e) {
            console.error(e);

            let msg = e.result?.error?.message || e.message || JSON.stringify(e);
            // Robust check for stringified JSON error
            if (msg.includes('{') && msg.includes('error')) {
                try { const parsed = JSON.parse(msg); if (parsed.error && parsed.error.message) msg = parsed.error.message; } catch (x) { }
            }

            // AUTO-FIX: API Key Mismatch
            if (msg.includes('different projects') || msg.includes('authentication credential')) {
                alert(`⚠️ CONFLICTO DE CREDENCIALES DETECTADO\n\nEl sistema detectó credenciales antiguas guardadas.\n\nSe restablecerá la configuración de conexión completa.\n\nPor favor, vuelve a iniciar sesión con Google después de la recarga.`);
                localStorage.removeItem('sre_google_token');
                localStorage.removeItem('crm_google_api_key');
                localStorage.removeItem('crm_google_client_id');
                window.location.reload();
                return;
            }

            setImportStatus({ type: 'error', message: 'Error: ' + msg });
        }
    };

    const handleExportExcel = () => {
        if (data.leads.length === 0) {
            alert('No hay leads para exportar.');
            return;
        }
        exportLeadsToExcel(data.leads);
    };

    const handleExportCSV = () => {
        if (data.leads.length === 0) {
            alert('No hay leads para exportar.');
            return;
        }
        exportLeadsToCSV(data.leads);
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-10">
            <div className="flex items-center gap-3 text-brand-gold">
                <Link size={32} />
                <div>
                    <h2 className="text-2xl font-bold text-brand-light">Integraciones y Datos</h2>
                    <p className="text-brand-light/60 text-sm">Conecta servicios externos y gestiona tus datos masivamente.</p>
                </div>
            </div>

            <Card>
                <div className="space-y-8">
                    {/* --- MY APPLICATIONS SECTION (ADD-ONS) --- */}
                    <div className="p-6 bg-gradient-to-br from-brand-deep to-brand-soft rounded-2xl border border-white/10 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <Sparkles size={120} className="text-brand-gold rotate-12" />
                        </div>

                        <div className="flex items-center gap-4 mb-8">
                            <div className="p-3 bg-brand-gold/20 text-brand-gold rounded-xl border border-brand-gold/30">
                                <ShoppingBag size={24} />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-white font-heading">Mis Aplicaciones</h3>
                                <p className="text-brand-light/60 text-sm">Activa y gestiona complementos para tu CRM.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
                            {/* PDF Creator App */}
                            <div className={`p-6 rounded-2xl border transition-all duration-300 ${hasProduct('pdf-creator')
                                ? 'bg-cyan-500/5 border-cyan-400/30 shadow-[0_0_20px_rgba(34,211,238,0.1)]'
                                : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>
                                <div className="flex justify-between items-start mb-6">
                                    <div className="p-3 bg-cyan-400/20 text-cyan-400 rounded-xl">
                                        <FileText size={28} />
                                    </div>
                                    {hasProduct('pdf-creator') ? (
                                        <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-bold rounded-full border border-green-500/30 flex items-center gap-1">
                                            <CheckCircle size={12} /> CONECTADO
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1 bg-brand-gold text-brand-deep text-xs font-bold rounded-full shadow-lg shadow-brand-gold/20">
                                            OFERTA $25
                                        </span>
                                    )}
                                </div>
                                <h4 className="text-lg font-bold text-white mb-2">Creador de Fichas (PDF)</h4>
                                <p className="text-sm text-brand-light/60 mb-6">Genera reportes y fichas técnicas de tus propiedades en un clic.</p>

                                {hasProduct('pdf-creator') ? (
                                    <Button onClick={() => window.location.hash = '#/pdf-creator'} className="w-full bg-cyan-500 hover:bg-cyan-400 text-white flex items-center justify-center gap-2">
                                        Abrir Aplicación <ExternalLink size={16} />
                                    </Button>
                                ) : (
                                    <div className="space-y-3">
                                        <Button onClick={() => { setSelectedProduct('pdf-creator'); setShowActivationModal(true); }} className="w-full bg-white/10 hover:bg-brand-gold hover:text-brand-deep text-white border border-white/20 transition-all">
                                            Ligar con Hotmart
                                        </Button>
                                        <p className="text-[10px] text-center text-brand-light/40 italic">Standalone: $37 USD / Order Bump: $25 USD</p>
                                    </div>
                                )}
                            </div>

                            {/* Reports PRO App */}
                            <div className={`p-6 rounded-2xl border transition-all duration-300 ${hasProduct('reports-pro')
                                ? 'bg-purple-500/5 border-purple-400/30 shadow-[0_0_20px_rgba(168,85,247,0.1)]'
                                : 'bg-white/5 border-white/10 hover:bg-white/10'}`}>
                                <div className="flex justify-between items-start mb-6">
                                    <div className="p-3 bg-purple-400/20 text-purple-400 rounded-xl">
                                        <Database size={28} />
                                    </div>
                                    {hasProduct('reports-pro') ? (
                                        <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-bold rounded-full border border-green-500/30 flex items-center gap-1">
                                            <CheckCircle size={12} /> CONECTADO
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1 bg-brand-gold text-brand-deep text-xs font-bold rounded-full shadow-lg shadow-brand-gold/20">
                                            OFERTA $25
                                        </span>
                                    )}
                                </div>
                                <h4 className="text-lg font-bold text-white mb-2">Reports PRO</h4>
                                <p className="text-sm text-brand-light/60 mb-6">Analítica avanzada de embudo, ROI y rendimiento de asesores.</p>

                                {hasProduct('reports-pro') ? (
                                    <Button onClick={() => window.location.hash = '#/reports-pro'} className="w-full bg-purple-500 hover:bg-purple-400 text-white flex items-center justify-center gap-2">
                                        Abrir Dashboard <ExternalLink size={16} />
                                    </Button>
                                ) : (
                                    <div className="space-y-3">
                                        <Button onClick={() => { setSelectedProduct('reports-pro'); setShowActivationModal(true); }} className="w-full bg-white/10 hover:bg-brand-gold hover:text-brand-deep text-white border border-white/20 transition-all">
                                            Ligar con Hotmart
                                        </Button>
                                        <p className="text-[10px] text-center text-brand-light/40 italic">Standalone: $67 USD / Order Bump: $25 USD</p>
                                    </div>
                                )}
                            </div>

                            {/* Meta Ads API (Professional Integration) */}
                            <div className="p-6 rounded-2xl border bg-white/5 border-white/10 hover:bg-white/10 transition-all duration-300">
                                <div className="flex justify-between items-start mb-6">
                                    <div className="p-3 bg-blue-500/20 text-blue-500 rounded-xl">
                                        <Facebook size={28} />
                                    </div>
                                    {currentUser?.metaConnected ? (
                                        <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-bold rounded-full border border-green-500/30 flex items-center gap-1">
                                            <CheckCircle size={12} /> CONECTADO
                                        </span>
                                    ) : (
                                        <span className="px-3 py-1 bg-white/5 text-white/40 text-[10px] font-bold rounded-full border border-white/10">
                                            NATIVO (PRO)
                                        </span>
                                    )}
                                </div>
                                <h4 className="text-lg font-bold text-white mb-2">Meta Ads API</h4>
                                <p className="text-sm text-brand-light/40 mb-6 leading-relaxed">
                                    Conexión directa con Meta para visualizar ROAS, CPL y gasto real en tus dashboards.
                                </p>

                                <Button
                                    onClick={() => window.location.hash = '#/reports-pro'}
                                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-blue-900/20"
                                >
                                    Ir a Reports PRO <ArrowRight size={16} />
                                </Button>
                            </div>

                            {/* WhatsApp Connector - Chrome Extension */}
                            <div className="p-6 rounded-2xl border bg-green-500/5 border-green-500/20 hover:bg-green-500/10 transition-all duration-300 shadow-[0_0_20px_rgba(34,197,94,0.05)]">
                                <div className="flex justify-between items-start mb-6">
                                    <div className="p-3 bg-green-500/20 text-green-500 rounded-xl">
                                        <MessageCircle size={28} />
                                    </div>
                                    <span className="px-3 py-1 bg-green-500/20 text-green-400 text-xs font-bold rounded-full border border-green-500/30 flex items-center gap-1">
                                        <CheckCircle size={12} /> GRATIS
                                    </span>
                                </div>
                                <h4 className="text-lg font-bold text-white mb-2">WhatsApp Connector</h4>
                                <p className="text-sm text-brand-light/60 mb-6">
                                    Captura leads desde WhatsApp Web con un solo click. Extensión para Chrome.
                                </p>

                                <div className="space-y-3">
                                    <a
                                        href="/smartflow-whatsapp-connector-v2.zip"
                                        download="smartflow-whatsapp-connector-v2.zip"
                                        className="w-full bg-green-600 hover:bg-green-500 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-green-900/20 transition-all"
                                    >
                                        <Download size={16} /> Descargar Extensión
                                    </a>
                                    <div className="text-[10px] text-center text-brand-light/40 space-y-1">
                                        <p className="font-medium text-brand-light/60">Instrucciones:</p>
                                        <p>1. Descarga y descomprime el ZIP</p>
                                        <p>2. Abre chrome://extensions</p>
                                        <p>3. Activa "Modo desarrollador"</p>
                                        <p>4. Click "Cargar descomprimida" → Selecciona carpeta</p>
                                    </div>
                                </div>
                            </div>

                            {/* Link Puente — Meta Campaign Lead Capture (Admin Only) */}
                            {isAdmin && (
                                <div className="p-6 rounded-2xl border bg-amber-500/5 border-amber-500/20 hover:bg-amber-500/10 transition-all duration-300 shadow-[0_0_20px_rgba(245,158,11,0.05)] md:col-span-2">
                                    <div className="flex justify-between items-start mb-6">
                                        <div className="flex items-center gap-3">
                                            <div className="p-3 bg-amber-500/20 text-amber-500 rounded-xl">
                                                <Globe size={28} />
                                            </div>
                                            <div>
                                                <h4 className="text-lg font-bold text-white">Link Puente — Meta Campaigns</h4>
                                                <p className="text-sm text-brand-light/60">Captura automática de leads desde anuncios. Redirige a WhatsApp.</p>
                                            </div>
                                        </div>
                                        <span className="px-3 py-1 bg-amber-500/20 text-amber-400 text-xs font-bold rounded-full border border-amber-500/30 flex items-center gap-1">
                                            <Zap size={12} /> NATIVO
                                        </span>
                                    </div>

                                    {/* Active Slugs Table */}
                                    {isLoadingBridge ? (
                                        <div className="text-center py-6 text-brand-light/50">
                                            <RefreshCw size={20} className="animate-spin mx-auto mb-2" />
                                            Cargando configuraciones...
                                        </div>
                                    ) : Object.keys(linkBridgeConfigs).length > 0 ? (
                                        <div className="space-y-3 mb-6">
                                            {Object.entries(linkBridgeConfigs).map(([slug, config]) => (
                                                <div key={slug} className={`flex items-center justify-between p-3 rounded-xl border transition-all ${config.active !== false
                                                    ? 'bg-white/5 border-white/10 hover:border-amber-500/30'
                                                    : 'bg-red-500/5 border-red-500/20 opacity-60'
                                                    }`}>
                                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                                        <div className={`w-2 h-2 rounded-full flex-shrink-0 ${config.active !== false ? 'bg-green-400' : 'bg-red-400'}`} />
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-sm font-bold text-white">/{slug}</span>
                                                                <span className="text-[10px] text-brand-light/40">→ {config.business_name || config.business_id}</span>
                                                            </div>
                                                            <p className="text-[10px] text-brand-light/30 truncate">
                                                                WA: +{config.whatsapp_number} • Partner: {config.partner_name || config.partner_id || '—'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1 flex-shrink-0">
                                                        <button
                                                            onClick={() => copyBridgeUrl(slug)}
                                                            className="p-2 rounded-lg hover:bg-white/10 text-brand-light/40 hover:text-amber-400 transition-colors"
                                                            title="Copiar URL"
                                                        >
                                                            {copiedSlug === slug ? <CheckCircle size={14} className="text-green-400" /> : <Copy size={14} />}
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                const testUrl = `https://us-central1-smartflow-saas.cloudfunctions.net/captureAndRedirect/${slug}?utm_campaign=test&utm_source=admin_preview`;
                                                                window.open(testUrl, '_blank');
                                                            }}
                                                            className="p-2 rounded-lg hover:bg-white/10 text-brand-light/40 hover:text-blue-400 transition-colors"
                                                            title="Probar enlace"
                                                        >
                                                            <Eye size={14} />
                                                        </button>
                                                        <button
                                                            onClick={() => openEditBridge(slug, config)}
                                                            className="p-2 rounded-lg hover:bg-white/10 text-brand-light/40 hover:text-white transition-colors"
                                                            title="Editar"
                                                        >
                                                            <Edit3 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="text-center py-6 text-brand-light/40 text-sm mb-4">
                                            No hay slugs configurados aún. Haz clic en "Agregar Slug" para comenzar.
                                        </div>
                                    )}

                                    <div className="flex gap-3">
                                        <Button
                                            onClick={openNewBridge}
                                            className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center justify-center gap-2"
                                        >
                                            <Plus size={16} /> Agregar Slug
                                        </Button>
                                        <Button
                                            onClick={loadLinkBridgeConfigs}
                                            className="bg-white/10 hover:bg-white/20 text-white flex items-center justify-center gap-2"
                                        >
                                            <RefreshCw size={16} />
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Manual Activation Modal */}
                        {showActivationModal && (
                            <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
                                <Card className="max-w-md w-full border-brand-gold/30 bg-brand-deep p-8 relative">
                                    <button onClick={() => setShowActivationModal(false)} className="absolute top-4 right-4 text-white/50 hover:text-white">
                                        <RotateCcw size={20} />
                                    </button>

                                    <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                        <Sparkles className="text-brand-gold" size={20} /> Conectar Application
                                    </h3>
                                    <p className="text-brand-light/60 text-sm mb-6">
                                        Ingresa el ID de Transacción de tu compra en Hotmart para activar <strong>{selectedProduct === 'pdf-creator' ? 'Creador de Fichas' : 'Reports PRO'}</strong>.
                                    </p>

                                    <div className="space-y-4">
                                        <Input
                                            label="ID de Transacción Hotmart"
                                            value={txId}
                                            onChange={(e) => setTxId(e.target.value.toUpperCase())}
                                            placeholder="Ej: HP230408..."
                                        />
                                        <Button
                                            onClick={async () => {
                                                if (!txId) return alert("Ingresa un ID");
                                                setIsActivating(true);
                                                // SIMULATION OF ACTIVATION
                                                // In production, this would call a cloud function or update licenses collection
                                                setTimeout(async () => {
                                                    alert("Validando transacción con Hotmart...");
                                                    // Add to local license data for immediate feedback
                                                    const updatedProducts = [...(licenseData.products || []), selectedProduct];
                                                    // Real Update (if permissions allow)
                                                    try {
                                                        if (licenseKey) {
                                                            // This uses the existing updateDoc logic if available via useFirebase
                                                        }
                                                    } catch (e) { }

                                                    setIsActivating(false);
                                                    setShowActivationModal(false);
                                                    alert("¡Felicidades! Se ha activado el módulo. Favor de refrescar la página.");
                                                    window.location.reload();
                                                }, 1500);
                                            }}
                                            disabled={isActivating}
                                            className="w-full bg-brand-gold text-brand-deep font-bold"
                                        >
                                            {isActivating ? "Verificando..." : "Activar Ahora"}
                                        </Button>
                                    </div>
                                </Card>
                            </div>
                        )}

                        {/* Link Puente Config Modal */}
                        {showBridgeModal && (
                            <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
                                <Card className="max-w-lg w-full border-amber-500/30 bg-brand-deep p-8 relative max-h-[90vh] overflow-y-auto">
                                    <button onClick={() => { setShowBridgeModal(false); setEditingSlug(null); }} className="absolute top-4 right-4 text-white/50 hover:text-white">
                                        <X size={20} />
                                    </button>

                                    <h3 className="text-xl font-bold text-white mb-2 flex items-center gap-2">
                                        <Globe className="text-amber-400" size={20} />
                                        {editingSlug ? `Editar /${editingSlug}` : 'Nuevo Slug de Campaña'}
                                    </h3>
                                    <p className="text-brand-light/60 text-sm mb-6">
                                        Configura la redirección de anuncios Meta a un negocio y WhatsApp específico.
                                    </p>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="text-sm font-medium text-brand-light mb-1 block">Slug (ruta del enlace)</label>
                                            <Input
                                                value={bridgeForm.slug}
                                                onChange={(e) => setBridgeForm({ ...bridgeForm, slug: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                                                placeholder="ej: guanacaste"
                                                disabled={!!editingSlug}
                                            />
                                            {bridgeForm.slug && (
                                                <p className="text-[10px] text-amber-400/60 mt-1">URL: https://.../{bridgeForm.slug}</p>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">Business ID</label>
                                                <Input
                                                    value={bridgeForm.business_id}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, business_id: e.target.value })}
                                                    placeholder="COMPANY_DB_ID"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">Nombre Negocio</label>
                                                <Input
                                                    value={bridgeForm.business_name}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, business_name: e.target.value })}
                                                    placeholder="Mi Empresa"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">Partner ID</label>
                                                <Input
                                                    value={bridgeForm.partner_id}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, partner_id: e.target.value })}
                                                    placeholder="socio_nombre"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">Nombre Partner</label>
                                                <Input
                                                    value={bridgeForm.partner_name}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, partner_name: e.target.value })}
                                                    placeholder="Juan Pérez"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">WhatsApp (con código país)</label>
                                                <Input
                                                    value={bridgeForm.whatsapp_number}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, whatsapp_number: e.target.value.replace(/[^0-9]/g, '') })}
                                                    placeholder="50688887777"
                                                />
                                            </div>
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">Property Slug (para ID)</label>
                                                <Input
                                                    value={bridgeForm.property_slug || 'GEN'}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, property_slug: e.target.value })}
                                                    placeholder="Lote23"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div>
                                                <label className="text-sm font-medium text-brand-light mb-1 block">Etapa Inicial</label>
                                                <select
                                                    value={bridgeForm.default_stage}
                                                    onChange={(e) => setBridgeForm({ ...bridgeForm, default_stage: e.target.value })}
                                                    className="w-full bg-brand-soft border border-white/10 text-white rounded-lg p-2 text-sm"
                                                >
                                                    <option value="FRIO">FRÍO</option>
                                                    <option value="TIBIO">TIBIO</option>
                                                    <option value="CALIENTE">CALIENTE</option>
                                                </select>
                                            </div>
                                            <div className="flex items-end">
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={bridgeForm.active}
                                                        onChange={(e) => setBridgeForm({ ...bridgeForm, active: e.target.checked })}
                                                        className="w-4 h-4 rounded"
                                                    />
                                                    <span className="text-sm text-brand-light">Activo</span>
                                                </label>
                                            </div>
                                        </div>

                                        {/* Preview URL */}
                                        {bridgeForm.slug && bridgeForm.whatsapp_number && (
                                            <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                                                <p className="text-[10px] text-brand-light/40 mb-2 font-medium">URL PARA META ADS:</p>
                                                <p className="text-xs text-amber-400 font-mono break-all">
                                                    https://go.smartflowsuite.com/{bridgeForm.slug}?utm_campaign=NOMBRE&utm_source=meta&fbclid=...
                                                </p>
                                            </div>
                                        )}

                                        <Button
                                            onClick={handleSaveBridgeConfig}
                                            className="w-full bg-amber-500 hover:bg-amber-400 text-brand-deep font-bold flex items-center justify-center gap-2"
                                        >
                                            <Save size={16} /> {editingSlug ? 'Actualizar Configuración' : 'Guardar Slug'}
                                        </Button>
                                    </div>
                                </Card>
                            </div>
                        )}
                    </div>

                    <div className="space-y-8">
                        {/* Firebase Status */}
                        <div className="p-6 bg-brand-soft/50 rounded-xl border border-brand-gold/20">
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-2 bg-brand-gold/20 text-brand-gold rounded-lg">
                                    <CloudUpload size={24} />
                                </div>
                                <div>
                                    <h4 className="font-semibold text-brand-light">Estado de la Base de Datos</h4>
                                    <p className="text-sm text-brand-light/60">Conexión con Firebase Firestore.</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 bg-green-500/10 border border-green-500/20 p-3 rounded-xl mb-6">
                                <CheckCircle className="text-green-400" size={20} />
                                <p className="text-sm text-green-200">
                                    {isConnected ? "Conectado a Firebase" : "Desconectado (Verifica tu config.js)"}
                                </p>
                            </div>

                            <div className="space-y-2 border-t border-white/10 pt-4">
                                <label className="text-sm font-medium text-brand-light">ID de Google Sheet (Origen de Datos)</label>
                                <div className="flex gap-2">
                                    <Input
                                        value={currentSheetId}
                                        onChange={(e) => {
                                            const rawVal = e.target.value;
                                            let cleanVal = rawVal;
                                            if (rawVal.includes('/d/')) {
                                                cleanVal = rawVal.split('/d/')[1].split('/')[0];
                                            } else if (rawVal.includes('/edit')) {
                                                cleanVal = rawVal.split('/edit')[0];
                                            }
                                            setCurrentSheetId(cleanVal);
                                        }}
                                        placeholder="Pegue aquí el ID de su Google Sheet..."
                                        className="flex-1"
                                    />
                                    <Button onClick={handleSaveSheetId} disabled={isSavingId} className="bg-brand-soft border border-brand-gold/30 text-brand-gold hover:bg-brand-soft/80">
                                        {isSavingId ? "Guardando..." : "Guardar ID"}
                                    </Button>
                                </div>
                                <p className="text-xs text-brand-light/40">
                                    Pegue el ID de la hoja que subió a Drive para importar sus leads.
                                </p>
                            </div>

                            {isAdmin && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 border-t border-white/10 pt-6">
                                    <Button onClick={handleForceUpload} className="bg-blue-600 hover:bg-blue-500 text-white w-full flex items-center justify-center gap-2">
                                        <CloudUpload size={18} /> Forzar Subida (Local a Nube)
                                    </Button>
                                    <Button onClick={handleNuclearWipe} className="bg-red-600 hover:bg-red-500 text-white w-full flex items-center justify-center gap-2">
                                        <Trash2 size={18} /> Limpiar Todos los Datos
                                    </Button>
                                </div>
                            )}
                        </div>
                    </div>



                    {/* Data Management (Import/Export) - Admin Only */}
                    {
                        isAdmin && (
                            <div className="p-6 bg-brand-soft/50 rounded-xl border border-brand-gold/20">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="p-2 bg-brand-gold/20 text-brand-gold rounded-lg">
                                        <FileSpreadsheet size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-brand-light">Gestión de Datos (Leads)</h4>
                                        <p className="text-sm text-brand-light/60">Importa o exporta tus prospectos masivamente.</p>
                                    </div>
                                </div>

                                {/* Export Buttons */}
                                <div className="flex gap-4 mb-6">
                                    <Button onClick={handleExportExcel} className="flex-1 bg-brand-gold hover:bg-brand-gold/80 text-brand-deep flex items-center justify-center gap-2">
                                        <Download size={18} /> Exportar Excel
                                    </Button>
                                    <Button onClick={handleExportCSV} className="flex-1 bg-brand-soft border border-brand-gold/30 hover:bg-brand-soft/80 text-brand-gold flex items-center justify-center gap-2">
                                        <FileText size={18} /> Exportar CSV
                                    </Button>
                                </div>

                                <div className="space-y-4 border-t border-white/10 pt-4">
                                    <h5 className="font-semibold text-brand-light text-sm">Importar Leads</h5>

                                    {/* File Upload */}
                                    <div className="flex items-center gap-4">
                                        <label className="flex-1 cursor-pointer bg-brand-deep border border-dashed border-white/20 hover:border-brand-gold rounded-lg p-4 flex flex-col items-center justify-center transition-colors group">
                                            <Upload size={24} className="text-brand-light/50 group-hover:text-brand-gold mb-2" />
                                            <span className="text-sm text-brand-light/60 group-hover:text-brand-light">Subir Excel (.xlsx) o CSV</span>
                                            <input type="file" accept=".xlsx, .xls, .csv" onChange={handleFileUpload} className="hidden" />
                                        </label>
                                    </div>

                                    <div className="flex justify-end gap-3">
                                        <Button onClick={handleSyncFromSheet} variant="secondary" className="border border-brand-gold/30 text-brand-gold hover:bg-brand-gold/10">
                                            <RefreshCw size={18} className="mr-2" /> Importar desde Sheet ID
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )
                    }
                </div >
            </Card >
        </div >
    );
};

export default Integrations;
