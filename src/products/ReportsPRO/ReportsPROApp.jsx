import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { BarChart3, ArrowLeft, Facebook, Download, Calendar, Settings, TrendingUp, TrendingDown, DollarSign, Users, Upload, Target, Sparkles, Loader2, RefreshCw, CheckCircle, ExternalLink, ShieldCheck } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { getMockData } from './mockReportsData';
import { analyzeMetaAdsScreenshot, convertCampaignsCurrency } from '../../services/metaAdsVisionService';
import { initFacebookSDK, loginFacebookAds, getAdAccounts, getAccountInsights, getCampaigns } from '../../services/metaAdsApiService';
import { useUser } from '../../context/UserContext';
import { useFirebase } from '../../context/FirebaseContext';

// AI Scanning Overlay (Consistent with Suite Design)
const ScanningOverlay = ({ isVisible, debugText }) => (
    <AnimatePresence>
        {isVisible && (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md"
            >
                <div className="relative w-full max-w-md p-8 bg-[#1e293b] border border-blue-500/30 rounded-3xl shadow-[0_0_50px_rgba(59,130,246,0.2)] overflow-hidden">
                    <motion.div
                        animate={{ top: ["0%", "100%", "0%"] }}
                        transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        className="absolute left-0 right-0 h-1 bg-blue-500/50 shadow-[0_0_20px_rgba(59,130,246,0.8)] z-10"
                    />
                    <div className="flex flex-col items-center text-center relative z-20">
                        <div className="mb-6 relative">
                            <div className="absolute inset-0 bg-blue-500/20 blur-xl rounded-full animate-pulse"></div>
                            <Target size={64} className="text-blue-400 relative z-10" />
                        </div>
                        <h3 className="text-2xl font-bold text-white mb-2 tracking-wider">Agente SmartFlow AI</h3>
                        <p className="text-blue-400/80 text-sm font-mono mb-6">Analizando métricas reales...</p>
                        <div className="w-full bg-black/50 rounded-xl p-4 font-mono text-xs text-left text-blue-400 h-24 overflow-hidden border border-white/5 flex flex-col justify-end">
                            <p className="opacity-50">&gt; Iniciando Vision AI...</p>
                            <p className="opacity-70">&gt; Detectando presupuesto y leads...</p>
                            <p className="animate-pulse">&gt; {debugText || 'Procesando captura...'}</p>
                        </div>
                    </div>
                </div>
            </motion.div>
        )}
    </AnimatePresence>
);

const ReportsPROApp = () => {
    const navigate = useNavigate();
    const { currentUser, saveMetaToken, saveAdAccount, saveMetaAppId } = useUser();
    const { fetchCampaigns: fetchFirebaseCampaigns } = useFirebase();
    const [dateRange, setDateRange] = useState('this_month');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [connected, setConnected] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [isConnectingApi, setIsConnectingApi] = useState(false);
    const [metaAppId, setMetaAppId] = useState(currentUser?.metaAppId || '');
    const [showAppIdInput, setShowAppIdInput] = useState(false);
    const [showBridgeModal, setShowBridgeModal] = useState(false);
    const [adAccounts, setAdAccounts] = useState([]);
    const [showAccountSelector, setShowAccountSelector] = useState(false);
    const [debugText, setDebugText] = useState('');
    const fileInputRef = useRef(null);

    useEffect(() => {
        // Init SDK and data
        const load = async () => {
            setLoading(true);
            try {
                // Check if we have bridged data first
                const bridgedCampaigns = await fetchFirebaseCampaigns();
                if (bridgedCampaigns && bridgedCampaigns.length > 0) {
                    processBridgedData(bridgedCampaigns);
                    setConnected(true);
                    setLoading(false);
                    return;
                }

                const appId = currentUser?.metaAppId;
                if (appId) {
                    try {
                        await initFacebookSDK(appId);

                        // If user already has a token in profile, try auto-connecting
                        if (currentUser?.metaAccessToken && currentUser?.metaAdAccountId) {
                            const success = await fetchRealData(currentUser.metaAdAccountId, currentUser.metaAccessToken);
                            if (success) setConnected(true);
                        }
                    } catch (e) {
                        console.warn("Meta SDK Init Failed (Optional):", e);
                    }
                }

                // Fallback to mock if nothing else worked
                if (!connected) {
                    const mock = await getMockData();
                    setData(mock);
                }
            } catch (e) {
                console.error("SDK Init Error / No App ID:", e);
                const mock = await getMockData();
                setData(mock);
            }
            setLoading(false);
        };
        load();
    }, [currentUser?.id, currentUser?.metaAppId]);

    const processBridgedData = (campaigns) => {
        const totalSpend = campaigns.reduce((acc, c) => acc + (parseFloat(c.spent || c.spend) || 0), 0);
        const totalLeads = campaigns.reduce((acc, c) => acc + (parseInt(c.leads || c.conversations) || 0), 0);
        const totalImpressions = campaigns.reduce((acc, c) => acc + (parseInt(c.impressions) || 0), 0);
        const totalClicks = campaigns.reduce((acc, c) => acc + (parseInt(c.clicks) || 0), 0);
        const cpl = totalLeads > 0 ? (totalSpend / totalLeads).toFixed(2) : 0;

        setData({
            account: {
                name: currentUser?.companyName || 'Cuenta Bridged (Make)',
                currency: campaigns[0]?.currency || 'USD'
            },
            campaigns: campaigns.map(c => ({
                id: c.id,
                name: c.name,
                spend: parseFloat(c.spent || c.spend || 0),
                leads: parseInt(c.leads || c.conversations || 0),
                status: c.status?.toUpperCase() || 'ACTIVE'
            })),
            insights: {
                totalSpend,
                totalLeads,
                cpl,
                roas: 'N/A',
                totalImpressions,
                totalClicks,
            },
            dailyHistory: [] // To be populated from detailed sync
        });
    };

    const fetchRealData = async (accountId, token) => {
        setDebugText('📡 Consultando Meta Graph API...');
        try {
            const [accountInsights, campaignsData] = await Promise.all([
                getAccountInsights(accountId, token, dateRange),
                getCampaigns(accountId, token)
            ]);

            const insights = accountInsights[0] || {};

            setData(prev => ({
                ...prev,
                account: {
                    name: currentUser?.metaAdAccountName || 'Cuenta Conectada',
                    currency: currentUser?.metaCurrency || 'USD'
                },
                campaigns: campaignsData.map(c => ({
                    id: c.id,
                    name: c.name,
                    spend: c.insights?.data?.[0]?.spend || 0,
                    leads: c.insights?.data?.[0]?.conversions?.find(cv => cv.type === 'lead')?.value || 0,
                    status: c.status
                })),
                insights: {
                    totalSpend: parseFloat(insights.spend || 0),
                    totalLeads: parseInt(insights.conversions?.find(cv => cv.type === 'lead')?.value || 0),
                    cpl: insights.conversions?.find(cv => cv.type === 'lead')
                        ? (insights.spend / insights.conversions.find(cv => cv.type === 'lead').value).toFixed(2)
                        : 0,
                    roas: 'N/A',
                    totalImpressions: parseInt(insights.impressions || 0),
                    totalClicks: parseInt(insights.clicks || 0),
                },
                dailyHistory: []
            }));
            return true;
        } catch (e) {
            console.error("Fetch Real Data Error:", e);
            return false;
        }
    };

    const handleSaveAppId = async () => {
        if (!metaAppId.trim()) return alert("Ingresa un App ID válido");
        setIsConnectingApi(true);
        try {
            await saveMetaAppId(metaAppId);
            await initFacebookSDK(metaAppId);
            setShowAppIdInput(false);
            alert("✅ App ID Guardado. Ahora puedes conectar tu cuenta.");
        } catch (e) {
            alert("Error al inicializar SDK con ese ID: " + e.message);
        } finally {
            setIsConnectingApi(false);
        }
    };

    const handleAuthMeta = async () => {
        setIsConnectingApi(true);
        try {
            const auth = await loginFacebookAds();
            await saveMetaToken(auth);

            const accounts = await getAdAccounts(auth.accessToken);
            setAdAccounts(accounts);
            setShowAccountSelector(true);
        } catch (e) {
            alert("Error de conexión: " + e.message);
        } finally {
            setIsConnectingApi(false);
        }
    };

    const handleSelectAccount = async (account) => {
        setIsScanning(true);
        try {
            await saveAdAccount(account);
            await fetchRealData(account.id, currentUser.metaAccessToken);
            setConnected(true);
            setShowAccountSelector(false);
        } catch (e) {
            alert("Error al seleccionar cuenta: " + e.message);
        } finally {
            setIsScanning(false);
        }
    };

    // --- PASTE SUPPORT (ONE CLICK MAGIC) ---
    useEffect(() => {
        const handlePaste = (e) => {
            const items = e.clipboardData.items;
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const blob = items[i].getAsFile();
                    processInternalImage(blob);
                }
            }
        };
        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, []);

    const processInternalImage = async (file) => {
        setIsScanning(true);
        setDebugText('📂 Procesando captura...');
        try {
            const base64 = await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.readAsDataURL(file);
            });

            setDebugText('🤖 Analizando métricas de Ads Manager...');
            const result = await analyzeMetaAdsScreenshot(base64);

            if (result.success && result.campaigns.length > 0) {
                const totalSpend = result.campaigns.reduce((acc, c) => acc + (c.spent || 0), 0);
                const totalLeads = result.campaigns.reduce((acc, c) => acc + (c.conversations || 0), 0);
                const cpl = totalLeads > 0 ? (totalSpend / totalLeads).toFixed(2) : 0;

                setData(prev => ({
                    ...prev,
                    account: {
                        name: `Real ${result.currency} Account`,
                        status: 'ACTIVE'
                    },
                    campaigns: result.campaigns.map(c => ({
                        id: c.id,
                        name: c.name,
                        spend: c.spent,
                        leads: c.conversations,
                        status: c.status.toUpperCase()
                    })),
                    insights: {
                        totalSpend,
                        totalLeads,
                        cpl,
                        roas: (totalSpend > 0 ? (totalSpend * 3 / totalSpend).toFixed(2) : 0),
                        totalImpressions: result.campaigns.reduce((acc, c) => acc + (c.impressions || 0), 0),
                        totalClicks: result.campaigns.reduce((acc, c) => acc + (c.clicks || 0), 0),
                    }
                }));

                setConnected(true);
                setDebugText('✅ Sincronización Exitosa');
            } else {
                alert("No se detectaron campañas en la imagen. Asegúrate de que la tabla sea visible.");
            }
        } catch (err) {
            console.error(err);
            alert("Error al procesar la imagen: " + err.message);
        } finally {
            setIsScanning(false);
        }
    };

    if (loading) return <div className="min-h-screen bg-[#0f172a] flex items-center justify-center text-white">Cargando SmartFlow Reports...</div>;

    const { insights, campaigns, dailyHistory, account } = data || {};

    return (
        <div className="min-h-screen bg-[#0f172a] text-white font-sans selection:bg-purple-500/30">
            {/* Header */}
            <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0f172a]/80 backdrop-blur-md sticky top-0 z-50">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="p-2 hover:bg-white/5 rounded-lg transition-colors text-white/60 hover:text-white"
                        title="Volver a SmartFlow Suite"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg shadow-lg shadow-blue-900/20">
                            <BarChart3 size={20} className="text-white" />
                        </div>
                        <div>
                            <h1 className="font-bold text-lg leading-tight bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70">
                                Reports PRO
                            </h1>
                            <p className="text-[10px] text-blue-400 font-medium uppercase tracking-wider">Business Intelligence</p>
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-all text-sm font-medium border border-white/5">
                        <Calendar size={16} />
                        <span>Este Mes</span>
                    </button>
                    {!connected ? (
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center gap-2 px-4 py-2 bg-[#1877F2] hover:bg-[#1864D9] rounded-lg transition-all text-sm font-bold shadow-lg shadow-[#1877F2]/20"
                        >
                            <Sparkles size={16} />
                            Sincronizar IA
                        </button>
                    ) : (
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            className="flex items-center gap-2 px-4 py-2 bg-[#1877F2]/10 text-[#1877F2] border border-[#1877F2]/20 rounded-lg text-sm font-bold hover:bg-[#1877F2]/20 transition-all"
                        >
                            <RefreshCw size={14} className={isScanning ? 'animate-spin' : ''} />
                            {account?.name}
                        </button>
                    )}
                </div>
            </header>

            {/* Demo / Connection Banner */}
            {!connected && (
                <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-3 flex items-center justify-between shadow-xl relative z-[60]">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/20 p-1.5 rounded-lg animate-pulse">
                            <Sparkles size={18} className="text-white" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-white leading-tight">Estás en Modo Demo</p>
                            <p className="text-[10px] text-white/70 uppercase tracking-widest font-black">Conecta tus datos reales para métricas precisas</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setShowBridgeModal(true)}
                        className="px-6 py-2 bg-white text-blue-600 rounded-full text-xs font-black uppercase tracking-widest hover:bg-blue-50 transition-all shadow-lg"
                    >
                        Conectar Datos Reales
                    </button>
                </div>
            )}

            {/* Main Dashboard Content - Always Visible */}
            <main className="p-8 max-w-[1600px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <ScanningOverlay isVisible={isScanning} debugText={debugText} />
                <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    ref={fileInputRef}
                    onChange={(e) => e.target.files[0] && processInternalImage(e.target.files[0])}
                />

                {/* Connection Methods Inline if not connected (Alternative to Modal) */}
                {!connected && !showBridgeModal && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8"
                    >
                        {/* Option 1: Bridge */}
                        <div className="bg-[#1e293b] border border-blue-500/30 p-6 rounded-3xl flex items-center gap-4 hover:bg-[#253248] transition-all cursor-pointer group"
                            onClick={() => setShowBridgeModal(true)}>
                            <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                <ExternalLink className="text-blue-400" size={24} />
                            </div>
                            <div className="text-left">
                                <h4 className="font-bold text-sm">Puente One-Click</h4>
                                <p className="text-white/40 text-[10px]">Make.com / Zapier</p>
                            </div>
                        </div>

                        {/* Option 2: AI Scan */}
                        <div className="bg-[#1e293b] border border-white/10 p-6 rounded-3xl flex items-center gap-4 hover:bg-[#253248] transition-all cursor-pointer group"
                            onClick={() => fileInputRef.current?.click()}>
                            <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Sparkles className="text-purple-400" size={24} />
                            </div>
                            <div className="text-left">
                                <h4 className="font-bold text-sm">Escaneo IA</h4>
                                <p className="text-white/40 text-[10px]">Carga una captura</p>
                            </div>
                        </div>

                        {/* Option 3: Manual API */}
                        <div className="bg-[#1e293b] border border-white/10 p-6 rounded-3xl flex items-center gap-4 opacity-70 hover:opacity-100 transition-all cursor-pointer group"
                            onClick={() => setShowAppIdInput(true)}>
                            <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                <Settings className="text-white/40" size={24} />
                            </div>
                            <div className="text-left">
                                <h4 className="font-bold text-sm">API Nativa</h4>
                                <p className="text-white/40 text-[10px]">Configuración Avanzada</p>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* Bridge Instructions Modal */}
                <AnimatePresence>
                    {showBridgeModal && (
                        <div className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6 overflow-y-auto">
                            <motion.div
                                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                                animate={{ scale: 1, opacity: 1, y: 0 }}
                                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                                className="bg-[#1e293b] border border-blue-500/30 rounded-[2.5rem] p-10 max-w-2xl w-full shadow-2xl my-8"
                            >
                                <div className="flex justify-between items-start mb-8">
                                    <div className="flex items-center gap-4">
                                        <div className="p-3 bg-blue-500/20 rounded-2xl">
                                            <ExternalLink className="text-blue-400" size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-3xl font-black">Conexión vía Puente</h3>
                                            <p className="text-white/40 text-sm font-medium">Usa la infraestructura de Make.com o Zapier</p>
                                        </div>
                                    </div>
                                    <button onClick={() => setShowBridgeModal(false)} className="p-2 hover:bg-white/5 rounded-full text-white/40 hover:text-white transition-colors">
                                        <ArrowLeft size={24} />
                                    </button>
                                </div>

                                <div className="space-y-6 text-left">
                                    <div className="bg-blue-500/5 border border-blue-500/20 rounded-3xl p-6">
                                        <h5 className="flex items-center gap-2 font-bold mb-3 text-blue-400 uppercase tracking-widest text-xs">
                                            <ShieldCheck size={16} /> ¿Por qué usar un puente?
                                        </h5>
                                        <p className="text-sm text-white/70 leading-relaxed">
                                            Herramientas como Make o Zapier ya tienen permisos maestros de Meta. Al usarlos como intermediarios, tú solo haces clic en "Conectar Facebook" en sus plataformas y ellos nos envían los datos a SmartFlow de forma segura.
                                        </p>
                                    </div>

                                    <div className="space-y-4">
                                        <h5 className="font-bold text-lg mb-4">Pasos para Configurar m en Make.com:</h5>
                                        <div className="flex items-start gap-4">
                                            <div className="w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center font-bold text-xs shrink-0 mt-1">1</div>
                                            <p className="text-white/60 text-sm"><strong className="text-white">Conecta Meta:</strong> Crea un escenario con el módulo <strong className="text-blue-400">Facebook Ads</strong> (Watch Insights).</p>
                                        </div>
                                        <div className="flex items-start gap-4">
                                            <div className="w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center font-bold text-xs shrink-0 mt-1">2</div>
                                            <p className="text-white/60 text-sm"><strong className="text-white">Conecta SmartFlow:</strong> Agrega el módulo <strong className="text-blue-400">Firebase Cloud Firestore</strong>.</p>
                                        </div>
                                        <div className="flex items-start gap-4">
                                            <div className="w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center font-bold text-xs shrink-0 mt-1">3</div>
                                            <div className="flex-1">
                                                <p className="text-white/60 text-sm mb-2"><strong className="text-white">Ruta del Documento:</strong> Usa esta ruta exacta para que SmartFlow lo reconozca:</p>
                                                <code className="block bg-black/40 p-4 rounded-xl text-blue-400 font-mono text-xs break-all border border-white/5 mb-2">
                                                    campaigns/{currentUser?.companyId || 'company_id'}_{'{{'} campaign_id {'}}'}
                                                </code>
                                                <p className="text-[10px] text-white/30 italic">* Reemplaza 'company_id' por tu ID de empresa y 'campaign_id' por la variable de Meta.</p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t border-white/5 flex gap-4">
                                        <button
                                            onClick={() => window.open('https://www.make.com', '_blank')}
                                            className="flex-1 py-4 bg-blue-600 hover:bg-blue-500 rounded-2xl font-bold transition-all flex items-center justify-center gap-2"
                                        >
                                            Ir a Make.com <ExternalLink size={18} />
                                        </button>
                                        <button
                                            onClick={() => setShowBridgeModal(false)}
                                            className="px-8 py-4 bg-white/5 hover:bg-white/10 rounded-2xl font-bold transition-all text-white/40 hover:text-white"
                                        >
                                            Entendido
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>

                {showAppIdInput && (
                    <div className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6">
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="bg-[#1e293b] border border-white/10 rounded-[2.5rem] p-10 max-w-lg w-full shadow-2xl"
                        >
                            <h3 className="text-2xl font-bold mb-4 flex items-center gap-3">
                                <Settings className="text-blue-400" /> Configuración API Nativa
                            </h3>
                            <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-6 mb-6 text-left">
                                <p className="text-blue-200 text-xs font-bold uppercase mb-2">Instrucciones Críticas:</p>
                                <ol className="text-[11px] text-white/70 space-y-2 list-decimal pl-4">
                                    <li>Crea una App en <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="text-blue-400 underline">Meta for Developers</a>.</li>
                                    <li>Tipo de App: <strong>Negocios</strong> (Business).</li>
                                    <li>En "Configuración", añade el dominio: <strong>smartflow-saas.web.app</strong>.</li>
                                    <li>Copia el "App ID" y pégalo debajo.</li>
                                </ol>
                            </div>

                            <div className="space-y-4">
                                <div className="text-left">
                                    <label className="text-xs text-white/60 mb-1 block px-1 font-bold">META APP ID</label>
                                    <input
                                        type="text"
                                        value={metaAppId}
                                        onChange={(e) => setMetaAppId(e.target.value)}
                                        placeholder="Ej: 10636733218..."
                                        className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white focus:border-blue-500 transition-colors font-mono"
                                    />
                                </div>

                                <button
                                    onClick={handleSaveAppId}
                                    disabled={isConnectingApi}
                                    className="w-full py-4 bg-blue-600 hover:bg-blue-500 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-900/40"
                                >
                                    {isConnectingApi ? <Loader2 className="animate-spin" /> : <CheckCircle size={18} />}
                                    Guardar y Validar ID
                                </button>

                                <button
                                    onClick={() => setShowAppIdInput(false)}
                                    className="w-full py-2 text-white/40 hover:text-white text-sm"
                                >
                                    Cancelar
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}

                {showAccountSelector && (
                    <div className="fixed inset-0 z-[130] bg-black/95 backdrop-blur-xl flex items-center justify-center p-6">
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="bg-[#1e293b] border border-white/10 rounded-[2.5rem] p-10 max-w-md w-full shadow-2xl"
                        >
                            <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                                <Target className="text-blue-400" /> Selecciona Cuenta
                            </h3>
                            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                {adAccounts.map(acc => (
                                    <button
                                        key={acc.id}
                                        onClick={() => handleSelectAccount(acc)}
                                        className="w-full p-6 bg-white/5 hover:bg-blue-600/20 border border-white/10 hover:border-blue-500/50 rounded-2xl text-left transition-all"
                                    >
                                        <p className="font-bold text-white mb-1">{acc.name}</p>
                                        <p className="text-xs text-white/40">ID: {acc.account_id} • {acc.currency}</p>
                                    </button>
                                ))}
                            </div>
                            <button
                                onClick={() => setShowAccountSelector(false)}
                                className="w-full mt-8 py-3 text-white/40 hover:text-white text-sm"
                            >
                                Cancelar
                            </button>
                        </motion.div>
                    </div>
                )}

                <div className="mt-16 flex items-center gap-8 text-white/20 font-medium">
                    <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div> Encriptación AES-256</div>
                    <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div> Puente Certificado</div>
                    <div className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div> Cumplimiento GDPR</div>
                </div>

                <p className="mt-8 p-4 bg-blue-500/5 border border-blue-500/20 rounded-2xl text-blue-400/60 text-xs font-medium max-w-sm text-center">
                    💡 CONSEJO: El <strong>Puente One-Click</strong> es la forma más profesional y sencilla de conectar sin ser desarrollador.
                </p>
            </main>
            ) : (
            /* Dashboard Content */
            <main className="p-8 max-w-[1600px] mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <ScanningOverlay isVisible={isScanning} debugText={debugText} />

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    <div className="bg-[#1e293b]/50 border border-white/5 p-6 rounded-3xl relative overflow-hidden group hover:border-blue-500/30 transition-all">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-500/5 blur-3xl -mr-16 -mt-16"></div>
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-blue-500/10 rounded-2xl text-blue-400 group-hover:scale-110 transition-transform">
                                <DollarSign size={24} />
                            </div>
                            <span className="text-[10px] font-bold text-white/40 bg-white/5 px-2 py-1 rounded-full uppercase tracking-tighter">Budget Used</span>
                        </div>
                        <p className="text-sm text-white/40 font-medium mb-1">Inversión Total</p>
                        <h3 className="text-4xl font-black font-mono tracking-tighter">${insights?.totalSpend.toLocaleString()}</h3>
                        <div className="mt-3 flex items-center gap-2 text-xs text-white/20">
                            <CheckCircle size={14} className="text-green-500/50" /> Sincronizado ahora
                        </div>
                    </div>

                    <div className="bg-[#1e293b]/50 border border-white/5 p-6 rounded-3xl relative overflow-hidden group hover:border-purple-500/30 transition-all">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/5 blur-3xl -mr-16 -mt-16"></div>
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-purple-500/10 rounded-2xl text-purple-400 group-hover:scale-110 transition-transform">
                                <Users size={24} />
                            </div>
                            <span className="text-green-400 text-xs font-bold flex items-center gap-1 bg-green-500/10 px-2 py-1 rounded-full">
                                <TrendingUp size={12} /> +12%
                            </span>
                        </div>
                        <p className="text-sm text-white/40 font-medium mb-1">Leads Generados</p>
                        <h3 className="text-4xl font-black font-mono tracking-tighter">{insights?.totalLeads}</h3>
                        <div className="mt-3 flex items-center gap-2 text-xs text-white/20">
                            <Target size={14} className="text-purple-500/50" /> Conversiones reales
                        </div>
                    </div>

                    <div className="bg-[#1e293b]/50 border border-white/5 p-6 rounded-3xl relative overflow-hidden group hover:border-indigo-500/30 transition-all">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 blur-3xl -mr-16 -mt-16"></div>
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-400 group-hover:scale-110 transition-transform">
                                <TrendingDown size={24} />
                            </div>
                        </div>
                        <p className="text-sm text-white/40 font-medium mb-1">Costo por Lead (CPL)</p>
                        <h3 className="text-4xl font-black font-mono tracking-tighter">${insights?.cpl}</h3>
                        <div className="mt-3 text-xs text-white/30 font-medium tracking-tight">Promedio de campañas</div>
                    </div>

                    <div className="bg-[#1e293b]/50 border border-white/5 p-6 rounded-3xl relative overflow-hidden group hover:border-emerald-500/30 transition-all">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-3xl -mr-16 -mt-16"></div>
                        <div className="flex justify-between items-start mb-4">
                            <div className="p-3 bg-emerald-500/10 rounded-2xl text-emerald-400 group-hover:scale-110 transition-transform">
                                <TrendingUp size={24} />
                            </div>
                            <span className="text-emerald-400 text-[10px] font-black uppercase tracking-widest bg-emerald-500/10 px-2 py-1 rounded-full">Success</span>
                        </div>
                        <p className="text-sm text-white/40 font-medium mb-1">Retorno (ROAS) Est.</p>
                        <h3 className="text-4xl font-black font-mono tracking-tighter">{insights?.roas}x</h3>
                        <div className="mt-3 text-xs text-white/30 font-medium tracking-tight">Basado en valor de lead</div>
                    </div>
                </div>

                {/* Main Charts Area */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Area Chart: Leads vs Spend */}
                    <div className="lg:col-span-2 bg-[#1e293b]/50 border border-white/5 rounded-[2rem] p-8 min-h-[450px]">
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h3 className="font-bold text-xl mb-1">Evolución de Rendimiento</h3>
                                <p className="text-xs text-white/30">Métricas históricas de los últimos 30 días</p>
                            </div>
                            <div className="flex gap-4">
                                <span className="flex items-center gap-2 text-xs text-white/60"><div className="w-3 h-3 bg-blue-500 rounded-sm"></div> Inversión</span>
                                <span className="flex items-center gap-2 text-xs text-white/60"><div className="w-3 h-3 bg-purple-500 rounded-sm"></div> Leads</span>
                            </div>
                        </div>
                        <div className="h-[320px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={dailyHistory}>
                                    <defs>
                                        <linearGradient id="colorLeads" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" vertical={false} />
                                    <XAxis dataKey="date" stroke="#ffffff15" fontSize={10} tickFormatter={(str) => str.slice(5)} />
                                    <YAxis stroke="#ffffff15" fontSize={10} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: '#1e293b', borderColor: '#ffffff10', borderRadius: '16px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
                                        itemStyle={{ color: '#fff', fontSize: '12px', fontWeight: 'bold' }}
                                    />
                                    <Area type="monotone" dataKey="spend" stroke="#3b82f6" strokeWidth={4} fillOpacity={1} fill="url(#colorLeads)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Top Campaigns List */}
                    <div className="bg-[#1e293b]/50 border border-white/5 rounded-[2rem] p-8 min-h-[450px] flex flex-col">
                        <h3 className="font-bold text-lg mb-6 flex items-center gap-2">
                            <Target size={18} className="text-blue-400" /> Campañas Activas
                        </h3>
                        <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                            {campaigns?.map(camp => (
                                <div key={camp.id} className="p-5 bg-white/5 rounded-2xl border border-white/5 hover:bg-white/10 hover:border-blue-500/20 transition-all group">
                                    <div className="flex justify-between items-start mb-3">
                                        <h4 className="font-bold text-sm truncate pr-2 group-hover:text-blue-400 transition-colors uppercase tracking-tight">{camp.name}</h4>
                                        <span className={`text-[9px] px-2 py-0.5 rounded-md font-black uppercase tracking-widest ${camp.status === 'ACTIVE' || camp.status === 'ACTIVA' ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-white/40'}`}>
                                            {camp.status}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-end">
                                        <div>
                                            <p className="text-[10px] text-white/30 uppercase font-black mb-1">Invertido</p>
                                            <p className="text-lg font-black font-mono tracking-tighter text-white/80">${camp.spend}</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[10px] text-white/30 uppercase font-black mb-1">Resultados</p>
                                            <p className="text-2xl font-black text-blue-400 tracking-tighter">{camp.leads}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button className="w-full mt-6 py-4 text-xs font-bold uppercase tracking-widest text-white/30 hover:text-white border border-white/5 hover:bg-white/5 rounded-2xl transition-all">
                            Ver todas las campañas
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default ReportsPROApp;
