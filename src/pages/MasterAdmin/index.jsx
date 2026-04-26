/**
 * MasterAdmin - Main dashboard component for SaaS management
 * 
 * Refactored to use modular components for better maintainability.
 * This file now serves as a container that orchestrates the subcomponents.
 */
import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useUser } from '../../context/UserContext';
import { useFirebase } from '../../context/FirebaseContext';
import { useGoogle } from '../../context/GoogleContext';
import { useData } from '../../context/DataContext';
import { LayoutDashboard, Zap, RefreshCw } from 'lucide-react';
import { PRICING, LEGACY_MASTER_DB_ID } from '../../config/masterAdminConfig';
import { googleSheetsService } from '../../services/googleSheetsService';
import * as XLSX from 'xlsx';

// Import subcomponents
import {
    MetricsCards,
    ClientsTable,
    TeamViewModal,
    LicenseFormModal,
    BroadcastTab,
    PipelineTab,
    HealthTab,
    ActivationAlert, // NEW: Activation notifications
    // New tabs
    AnalyticsTab,
    TransactionsTab,
    SupportTab,
    EmailsTab,
    NotificationsTab,
    SettingsTab,
    ActivityTab,
    LeaderboardTab,
    DocsTab,
    IntegrationsTab,
    ChangelogTab
} from './components';

// Import custom hook
import useLicenses from './hooks/useLicenses';

const MasterAdmin = () => {
    const navigate = useNavigate();
    const { tab } = useParams();
    const { deleteUser } = useUser();
    const { syncUser, nukeSystem, getRawStats } = useFirebase();
    const { isConnected: isGoogleConnected, connect, createRemoteSheet, error: googleError } = useGoogle();

    // Tab state
    const [activeTab, setActiveTab] = useState(tab || 'clients');
    useEffect(() => {
        if (tab) setActiveTab(tab);
    }, [tab]);

    // Use custom hook for license management
    const {
        licenses,
        setLicenses,
        loading,
        error,
        isInitialized,
        metrics,
        getFilteredLicenses,
        recentActivations, // NEW: Get recent activations
        retryLoad, // NEW: Manual retry function
        debugStats // NEW: Debug stats
    } = useLicenses();

    // GET LEADS FOR ACTIVITY
    const { leads } = useData();

    // Transform leads to activity format
    const realActivity = React.useMemo(() => {
        if (!leads) return [];
        return leads
            .filter(l => l.companyId !== 'global') // Filter out global test leads
            .map(l => ({
                id: l.id,
                user: l.fullName || l.name || 'Anónimo',
                company: l.companyName || 'Lead Externo',
                type: 'lead_created',
                description: `Nueva señal: ${l.signalId || 'Lead Manual'} (${l.email || 'sin email'})`,
                timestamp: l.createdAt || l.created || new Date().toISOString()
            }))
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
            .slice(0, 50); // Show last 50
    }, [leads]);

    const signalsToday = React.useMemo(() => {
        if (!leads) return 0;
        const today = new Date().toISOString().split('T')[0];
        return leads.filter(l => (l.createdAt || l.created || '').startsWith(today)).length;
    }, [leads]);

    const enhancedMetrics = React.useMemo(() => ({
        ...metrics,
        signalsToday
    }), [metrics, signalsToday]);

    // UI State
    const [searchTerm, setSearchTerm] = useState('');
    const [showTeamMembers, setShowTeamMembers] = useState(true); // DEFAULT TRUE TO REVEAL ALL
    const [teamViewLicense, setTeamViewLicense] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingLicense, setEditingLicense] = useState(null);
    const [showDebug, setShowDebug] = useState(false); // DEBUG MODE STATE

    // Context cleanup on mount - Only clean if specifically requested or on certain transitions
    // 🛡️ REFACTORED: Removed aggressive auto-cleanup that was causing race conditions
    // during navigation. The Layout and Sidebar already handle context resetting.
    useEffect(() => {
        console.log("🛠️ Master Panel: Active");
    }, []);

    // Get filtered licenses
    const filteredLicenses = getFilteredLicenses(searchTerm, showTeamMembers);

    // Handlers
    const handleAccess = async (license) => {
        let targetSheetId = license.spreadsheetId;
        const targetName = license.companyName || license.owner;

        if (!targetSheetId || targetSheetId === 'N/A' || targetSheetId.startsWith('unknown-')) {
            const fallbackUser = licenses.find(u =>
                (u.companyName && license.companyName && u.companyName === license.companyName) &&
                u.spreadsheetId && !u.spreadsheetId.startsWith('unknown-')
            );
            if (fallbackUser) targetSheetId = fallbackUser.spreadsheetId;
        }

        if (!targetSheetId || targetSheetId === 'N/A') {
            targetSheetId = '0';
        }

        let prettyName = license.companyName || license.owner || 'Cliente';
        if (prettyName.includes('@')) {
            const namePart = prettyName.split('@')[0];
            prettyName = namePart.replace(/[._]/g, ' ').replace(/\w\S*/g, w => w.charAt(0).toUpperCase() + w.slice(1));
        }

        localStorage.setItem('companyName', prettyName);
        localStorage.removeItem('companyLogo');
        localStorage.removeItem('brandColors');
        localStorage.removeItem('sre_brand_colors');
        localStorage.removeItem('app_currency');
        localStorage.removeItem('app_exchange_rate');
        localStorage.setItem('crm_spreadsheet_id', targetSheetId);
        localStorage.setItem('client_business_plan', license.plan || 'pro');
        localStorage.setItem('isMasterSimulating', 'true');
        localStorage.removeItem('sre_data_v3');
        localStorage.removeItem('sre_properties');
        localStorage.removeItem('sre_leads');
        localStorage.removeItem('sre_appointments');
        localStorage.removeItem('sre_campaigns');
        localStorage.removeItem('users');

        window.dispatchEvent(new Event('companyNameUpdated'));
        window.dispatchEvent(new Event('brandColorsUpdated'));
        
        // 🚀 NAVIGATION FIX: Use standard navigate for smoother transition
        // Then reload once to ensure all contexts (Firebase, etc) pick up the fresh ID
        navigate('/dashboard');
        setTimeout(() => {
            window.location.reload();
        }, 100);
    };

    const handleDelete = async (license) => {
        if (confirm(`¿Estás seguro de que deseas ELIMINAR PERMANENTEMENTE a:\n\n${license.name || license.email}\n\nEsta acción no se puede deshacer.`)) {
            try {
                const idToDelete = license.id;
                if (!idToDelete || idToDelete.startsWith('lic_')) {
                    alert("No se pudo identificar un ID válido para eliminar este usuario.");
                    return;
                }
                await deleteUser(idToDelete);
                setLicenses(prev => prev.filter(l => l.id !== idToDelete));
                alert("Usuario eliminado correctamente.");
            } catch (error) {
                console.error("Error deleting user:", error);
                alert("Error al eliminar usuario: " + error.message);
            }
        }
    };

    const handleEditLicense = (license) => {
        setEditingLicense(license);
        setIsModalOpen(true);
    };

    const handleNewLicense = () => {
        setEditingLicense(null);
        setIsModalOpen(true);
    };

    const handleLicenseSubmit = async (formData, isEditing) => {
        try {
            let finalSpreadsheetId = formData.spreadsheetId;

            // Auto-generate Company ID if missing for new clients
            if (!finalSpreadsheetId && formData.isClient && !isEditing) {
                const safeName = (formData.companyName || 'BUSINESS').toUpperCase().replace(/[^A-Z0-9]/g, '_');
                finalSpreadsheetId = `${safeName}_DB_${Date.now()}`;
            }

            // Fix: Generate ID if missing (New User) to avoid Firestore 'undefined' error
            const userId = formData.id || `user_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

            const userData = {
                id: userId,
                email: formData.email,
                name: formData.name || formData.owner || formData.email,
                plan: formData.plan,
                status: formData.status,
                spreadsheetId: finalSpreadsheetId,
                companyId: finalSpreadsheetId,
                role: formData.role || 'owner',
                created: isEditing ? formData.created : new Date().toISOString(),
                isClient: formData.isClient,
                companyName: formData.companyName,
                phone: formData.phone || '',
                expiryDate: formData.expiryDate || '',
                notes: formData.notes || '',
                updatedAt: new Date().toISOString()
            };

            await syncUser(userData);

            const message = isEditing
                ? "Usuario actualizado correctamente."
                : `Usuario creado correctamente${formData.autoCreateSheet ? ' y Hoja de Cálculo vinculada' : ''}.`;
            alert(message);

            setIsModalOpen(false);
            setEditingLicense(null);
            window.location.reload();
        } catch (error) {
            throw error;
        }
    };

    // Loading state
    if (!isInitialized) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center space-y-4">
                    <div className="w-12 h-12 border-4 border-brand-gold/30 border-t-brand-gold rounded-full animate-spin mx-auto"></div>
                    <p className="text-brand-light/60 text-sm font-medium">Cargando panel de administración...</p>
                </div>
            </div>
        );
    }

    // --- LEGACY RECOVERY ---
    // --- CSV RESCUE (UPLOAD) ---
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (evt) => {
            try {
                const bstr = evt.target.result;
                const wb = XLSX.read(bstr, { type: 'binary' });
                // Get first sheet
                const wsname = wb.SheetNames[0];
                const ws = wb.Sheets[wsname];
                // Convert to JSON
                const data = XLSX.utils.sheet_to_json(ws, { header: 1 }); // Header: 1 gives array of arrays

                if (!data || data.length < 2) {
                    alert("El archivo parece vacío o no tiene formato correcto.");
                    return;
                }

                if (!confirm(`Se encontraron ${data.length - 1} filas. ¿Desea importarlas como usuarios?`)) return;

                // Process Data (Assuming Legacy Format or Standard Export)
                // We try to auto-detect columns
                const headers = data[0].map(h => String(h).toLowerCase());

                // Helper to find index by keywords
                const findIdx = (keywords) => headers.findIndex(h => keywords.some(k => h.includes(k)));

                const idxEmail = findIdx(['email', 'correo', 'usuario']);
                const idxName = findIdx(['empresa', 'company', 'nombre', 'business', 'name']);
                const idxSheet = findIdx(['spreadsheet', 'sheet', 'db', 'clave', 'id']);

                if (idxEmail === -1) {
                    alert("No se encontró columna de 'Email' en la cabecera. Verifique el archivo.");
                    return;
                }

                let count = 0;
                for (let i = 1; i < data.length; i++) {
                    const row = data[i];
                    const email = row[idxEmail];
                    const name = idxName !== -1 ? row[idxName] : 'Recuperado CSV';
                    const sheetId = idxSheet !== -1 ? row[idxSheet] : '';

                    if (email && String(email).includes('@')) {
                        // FIX: Ensure sheetId is valid
                        let finalSheetId = sheetId;
                        if (!finalSheetId || finalSheetId === 'N/A' || String(finalSheetId).length < 5) {
                            const safeName = String(name).toUpperCase().replace(/[^A-Z0-9]/g, '_');
                            finalSheetId = `${safeName}_RESCUED_${Date.now()}`;
                        }

                        const userData = {
                            id: String(email).replace(/[^a-zA-Z0-9]/g, '_'),
                            email: String(email).trim(),
                            name: name,
                            companyName: name,
                            spreadsheetId: finalSheetId,
                            companyId: finalSheetId,
                            plan: 'pro',
                            status: 'active',
                            isClient: true,
                            recoveredAt: new Date().toISOString(),
                            source: 'csv_upload'
                        };

                        try {
                            await syncUser(userData);
                            count++;
                        } catch (err) {
                            console.error(`Failed to sync user ${email}:`, err);
                        }
                    }
                }

                alert(`✅ RESTAURACIÓN COMPLETADA: ${count} usuarios importados.`);
                window.location.reload();

            } catch (error) {
                console.error("Parse Error:", error);
                alert("Error al leer archivo: " + error.message);
            }
        };
        reader.readAsBinaryString(file);
    };

    // DIAGNOSTIC HANDLER
    const handleDiagnostics = async () => {
        const stats = await getRawStats();

        // Format Distribution for Alert
        const distStr = stats.distribution
            ? Object.entries(stats.distribution)
                .slice(0, 5) // Top 5
                .map(([id, count]) => `   • ${id}: ${count}`)
                .join('\n')
            : '   (No data)';

        alert(
            `DIAGNÓSTICO RÁPIDO:\n\n` +
            `Total Usuarios (DB): ${stats.totalUsers}\n` +
            `Total Leads (DB): ${stats.allLeadsRaw?.length || '?'}\n\n` +
            `DISTRIBUCIÓN DE LEADS (TOP 5):\n${distStr}\n\n` +
            `Mensaje Probar 2: ${stats.lostLeadMsg}\n\n` +
            `Si el ID de su negocio no aparece arriba, sus leads se están yendo a otro lado o no se están guardando.`
        );
    };

    return (
        <div className="space-y-8 pb-10">
            {/* NEW: Activation Alert - Temporarily disabled for build test */}
            {/* <ActivationAlert activations={recentActivations} /> */}


            {/* Header */}
            <div className="flex items-center justify-between border-b border-brand-light/10 pb-6">
                <div className="flex items-center gap-4">
                    <div className="p-3 glass-panel rounded-xl neon-border-cyan">
                        <LayoutDashboard size={32} className="text-cyan-400" />
                    </div>
                    <div>
                        <h2 className="text-3xl font-bold text-brand-light tracking-tight">Smart Flow Suite</h2>
                        <p className="text-brand-light/60 text-sm font-medium">Panel de Control de Negocio SaaS</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    {/* DEBUG TOGGLE */}
                    <button
                        onClick={() => setShowDebug(!showDebug)}
                        className={`px-4 py-2 rounded-lg border font-mono text-xs transition-colors ${showDebug ? 'bg-red-900 border-red-500 text-red-200' : 'bg-white/5 border-white/10 text-white/40'}`}
                    >
                        {showDebug ? '🔧 DEBUG ON' : '🔧 DEBUG'}
                    </button>

                    <button
                        onClick={handleNewLicense}
                        className="bg-brand-gold hover:bg-brand-gold/90 text-brand-deep px-5 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-brand-gold/20 flex items-center gap-2"
                    >
                        <Zap size={18} /> Nueva Venta
                    </button>
                    <button
                        onClick={handleDiagnostics}
                        className="p-2.5 glass-panel rounded-xl text-white/60 hover:text-cyan-400 transition-colors hover:neon-border-cyan"
                        title="Ejecutar Diagnóstico de Sistema"
                    >
                        <Zap size={20} />
                    </button>
                    <button
                        onClick={() => window.location.reload()}
                        className="p-2.5 glass-panel rounded-xl text-white/60 hover:text-brand-gold transition-colors hover:neon-border-magenta"
                    >
                        <RefreshCw size={20} />
                    </button>
                </div>
            </div>

            {/* RAW DEBUG VIEWER - SHOWS REAL FIREBASE DATA */}
            {showDebug && (
                <div className="mb-8 p-4 bg-black border-2 border-green-500/50 rounded-xl overflow-hidden shadow-2xl relative z-50">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="text-lg font-bold text-green-400 font-mono">📟 TERMINAL DE DATOS CRUDOS</h3>
                        <span className="text-xs text-green-600">Directo de Firebase</span>
                    </div>
                    <p className="text-gray-400 text-xs mb-4">
                        Si sus usuarios aparecen aquí abajo, el problema es visual. Si esto está vacío, la base de datos se borró.
                    </p>
                    <div className="h-[400px] overflow-auto bg-gray-900 p-4 rounded-lg font-mono text-[10px] text-green-300 shadow-inner">
                        <pre>{JSON.stringify(licenses, null, 2)}</pre>
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                        <label className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg shadow-lg shadow-red-500/20 flex items-center gap-2 cursor-pointer">
                            <Zap size={18} /> SUBIR RESPALDO (.xlsx / .csv)
                            <input
                                type="file"
                                accept=".csv, .xlsx, .xls"
                                onChange={handleFileUpload}
                                className="hidden"
                            />
                        </label>
                    </div>
                </div>
            )}

            {/* Metrics - Only show on clients tab */}
            {activeTab === 'clients' && <MetricsCards metrics={enhancedMetrics} />}



            {/* Tab Content */}
            <div className="space-y-6">
                <div className="min-h-[400px]">
                    {activeTab === 'clients' && (
                        <ClientsTable
                            licenses={filteredLicenses}
                            loading={loading}
                            error={error}
                            searchTerm={searchTerm}
                            onSearchChange={setSearchTerm}
                            showTeamMembers={showTeamMembers}
                            onShowTeamMembersChange={setShowTeamMembers}
                            onViewTeam={setTeamViewLicense}
                            onEditLicense={handleEditLicense}
                            onAccess={handleAccess}
                            onDelete={handleDelete}
                            onRetry={retryLoad}
                            debugStats={debugStats}
                        />
                    )}

                    {activeTab === 'health' && <HealthTab />}

                    {activeTab === 'logs' && (
                        <div className="p-8 text-center text-brand-light/40">Bitácora de seguridad vacía.</div>
                    )}

                    {activeTab === 'pipeline' && <PipelineTab licenses={licenses} />}

                    {activeTab === 'broadcast' && <BroadcastTab />}

                    {/* New Tabs */}
                    {activeTab === 'analytics' && <AnalyticsTab realMetrics={metrics} />}
                    {activeTab === 'transactions' && <TransactionsTab />}
                    {activeTab === 'support' && <SupportTab />}
                    {activeTab === 'emails' && <EmailsTab />}
                    {activeTab === 'notifications' && <NotificationsTab />}
                    {activeTab === 'settings' && <SettingsTab />}
                    {activeTab === 'activity' && <ActivityTab realActivity={realActivity} />}
                    {activeTab === 'leaderboard' && <LeaderboardTab />}
                    {activeTab === 'docs' && <DocsTab />}
                    {activeTab === 'integrations' && <IntegrationsTab />}
                    {activeTab === 'changelog' && <ChangelogTab />}
                </div>
            </div>

            {/* Team View Modal */}
            {teamViewLicense && (
                <TeamViewModal
                    license={teamViewLicense}
                    allLicenses={licenses}
                    onClose={() => setTeamViewLicense(null)}
                    onDeleteMember={handleDelete}
                />
            )}

            {/* License Form Modal */}
            <LicenseFormModal
                isOpen={isModalOpen}
                editingLicense={editingLicense}
                onClose={() => { setIsModalOpen(false); setEditingLicense(null); }}
                onSubmit={handleLicenseSubmit}
                isGoogleConnected={isGoogleConnected}
                googleError={googleError}
                onGoogleConnect={connect}
                createRemoteSheet={createRemoteSheet}
                loading={loading}
            />
        </div>
    );
};

export default MasterAdmin;
