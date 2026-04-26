import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next'; // Import translation hook
import {
    LayoutDashboard,
    Users,
    Megaphone,
    Building2,
    ShoppingCart,
    Calendar,
    Settings,
    Shield,
    Link,
    X,
    LogOut,
    Kanban,
    Zap,
    MessageCircle,
    // New icons for Master Admin tabs
    BarChart3,
    CreditCard,
    HelpCircle,
    Mail,
    Bell,
    Activity,
    Trophy,
    Book,
    Link2,
    History,
    FileText,
    Search
} from 'lucide-react';
import { useUser } from '../../context/UserContext';
import { useData } from '../../context/DataContext';
import { useLicense } from '../../context/LicenseContext';
import { useFirebase } from '../../context/FirebaseContext';
import { isMasterAdmin, isMasterSimulating } from '../../config/masterAdminConfig';

import { motion, AnimatePresence } from 'framer-motion';

const Sidebar = ({ isOpen, onClose }) => {
    const { t } = useTranslation(); // Initialize hook
    const { currentUser } = useUser();
    const { properties, leads, appointments, campaigns } = useData();
    const { fetchSettings } = useFirebase();
    const navigate = useNavigate();

    const [logo, setLogo] = React.useState(null);
    const [companyName, setCompanyName] = React.useState(localStorage.getItem('companyName') || 'SmartFlow Suite');
    const [isExiting, setIsExiting] = React.useState(false);

    // Logic: Master Mode only if User is Master Admin AND we are NOT viewing (simulating) another business
    const isMasterAdminUser = isMasterAdmin(currentUser?.email) || currentUser?.role === 'admin' || currentUser?.role === 'owner';
    const isOnMasterAdminPage = window.location.hash.includes('master-admin');
    const isSimulatingClient = isMasterSimulating() && !isOnMasterAdminPage;
    const isMasterMode = isMasterAdminUser && !isSimulatingClient;

    // EFFECT REMOVED: Auto-wiping ID based on state is risky and causes persistence issues during reloads.
    // relying on explicit 'Volver a Master' action instead.
    /*
    React.useEffect(() => {
        // Only clear client context if we are definitely in Master Mode
        if (isMasterMode && localStorage.getItem('crm_spreadsheet_id')) {
            localStorage.removeItem('crm_spreadsheet_id');
        }
    }, [isMasterMode]);
    */

    React.useEffect(() => {
        const storedLogo = localStorage.getItem("companyLogo");
        if (storedLogo) setLogo(storedLogo);

        const handleLogoUpdate = () => {
            const newLogo = localStorage.getItem("companyLogo");
            setLogo(newLogo);
        };

        const handleCompanyNameUpdate = () => {
            const newName = localStorage.getItem("companyName");
            if (newName) setCompanyName(newName);
        };

        window.addEventListener('logoUpdated', handleLogoUpdate);
        window.addEventListener('companyNameUpdated', handleCompanyNameUpdate);

        return () => {
            window.removeEventListener('logoUpdated', handleLogoUpdate);
            window.removeEventListener('companyNameUpdated', handleCompanyNameUpdate);
        };
    }, []);

    const handleBackToMaster = () => {
        setIsExiting(true);
        setTimeout(() => {
            localStorage.setItem('companyName', 'SmartFlow Suite');
            localStorage.removeItem('crm_spreadsheet_id');
            localStorage.removeItem('isMasterSimulating');

            // CLEAR CLIENT BRANDING - Restore Master Theme
            localStorage.removeItem('companyLogo');
            localStorage.removeItem('brandColors');
            localStorage.removeItem('sre_brand_colors');

            // Set default SmartFlow Suite colors (Navy/Gold)
            const masterColors = {
                deep: '#0F172A',
                soft: '#1E293B',
                gold: '#F59E0B',
                light: '#F8FAFC'
            };
            localStorage.setItem('sre_brand_colors', JSON.stringify(masterColors));

            window.dispatchEvent(new Event('companyNameUpdated'));
            window.dispatchEvent(new Event('brandColorsUpdated'));
            navigate('/master-admin');
            setIsExiting(false);
        }, 800);
    };

    const clientsCount = leads?.filter(l => l.estado === 'VENTA' || l.estado === 'GANADO').length || 0;
    const leadsCount = leads?.length || 0;
    const salesCount = leads?.filter(l => l.estado === 'VENTA' || l.estado === 'GANADO').length || 0;
    const appointmentsCount = appointments?.filter(a => {
        if (!a.date) return false;
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const todayStr = `${year}-${month}-${day}`;
        return a.date >= todayStr;
    }).length || 0;

    let navItems = [];

    if (isMasterMode) {
        // --- MASTER ADMIN VIEW ---
        navItems = [
            // Main Dashboard
            { path: '/master-admin', icon: LayoutDashboard, label: t('sidebar.suiteDashboard') },
            { path: '/master-admin/pipeline', icon: Kanban, label: 'Pipeline SFS' },
            { path: '/master-admin/analytics', icon: BarChart3, label: 'Analytics' },
            { path: '/master-admin/transactions', icon: CreditCard, label: 'Transacciones' },

            // System Status
            { path: '/master-admin/health', icon: Zap, label: 'Estado Sistema' },
            { path: '/master-admin/integrations', icon: Link2, label: 'Integraciones' },
            { path: '/master-admin/activity', icon: Activity, label: 'Actividad' },

            // Communication
            { path: '/master-admin/broadcast', icon: MessageCircle, label: 'Mensajes Globales' },
            { path: '/master-admin/notifications', icon: Bell, label: 'Notificaciones' },
            { path: '/master-admin/emails', icon: Mail, label: 'Emails' },
            { path: '/master-admin/support', icon: HelpCircle, label: 'Soporte' },

            // Engagement & Config
            { path: '/master-admin/leaderboard', icon: Trophy, label: 'Leaderboard' },
            { path: '/master-admin/settings', icon: Settings, label: 'Precios y Planes' },
            { path: '/master-admin/docs', icon: Book, label: 'Documentación' },
            { path: '/master-admin/changelog', icon: History, label: 'Changelog' },

            // Security
            { path: '/master-admin/logs', icon: Shield, label: 'Seguridad' },

            // Business Config (moneda, logo, colores)
            { path: '/settings', icon: Settings, label: 'Mi Negocio' }
        ];
    } else {
        // --- STANDARD CLIENT VIEW ---
        // Ordered for optimal user flow: Overview → Team → Inventory → Prospects → Calendar → Results → Config
        const { licenseData, hasProduct } = useLicense();
        const isSinglePlan = licenseData?.plan === 'single' || licenseData?.plan === 'basic';

        // Users item depends on role and plan
        const usersItem = (currentUser?.role === 'admin' && !isSinglePlan)
            ? { path: '/users', icon: Shield, label: t('sidebar.users') }
            : { path: '/users', icon: Users, label: t('sidebar.myProfile') };

        navItems = [
            { path: '/dashboard', icon: LayoutDashboard, label: t('sidebar.dashboard') },
            usersItem,
            { path: '/properties', icon: Building2, label: t('sidebar.properties'), count: properties?.length || 0 },
            { path: '/leads', icon: Megaphone, label: t('sidebar.leads'), count: leadsCount },
            { path: '/conversations', icon: MessageCircle, label: 'Conversaciones' },
            { path: '/agenda', icon: Calendar, label: t('sidebar.agenda'), count: appointmentsCount },
            { path: '/orders', icon: ShoppingCart, label: t('sidebar.sales'), count: salesCount },
            { path: '/settings', icon: Settings, label: t('sidebar.settings') },
            { path: '/integrations', icon: Link, label: t('sidebar.integrations') },

            // Mobile Only: Contextual Access since Header is hidden
            ...(window.innerWidth < 768 ? [
                { path: '/notifications', icon: Bell, label: 'Notificaciones' },
                { path: '/search', icon: Search, label: 'Búsqueda Global' }
            ] : []),

            // Apps / Order Bumps (Dynamic via hasProduct)
            ...(hasProduct('pdf-creator') ? [{ path: '/pdf-creator', icon: FileText, label: 'Creador de Fichas', isNew: true }] : []),
            ...(hasProduct('reports-pro') ? [{ path: '/reports-pro', icon: BarChart3, label: 'Reports PRO', isNew: true }] : [])
        ];
    }

    return (
        <>
            <AnimatePresence>
                {isExiting && (
                    <motion.div
                        key="overlay"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[100] bg-brand-deep flex items-center justify-center p-10 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ scale: 0.8, opacity: 0, y: 20 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            transition={{ type: "spring", stiffness: 300, damping: 20 }}
                            className="bg-brand-gold rounded-3xl p-10 shadow-2xl shadow-brand-gold/20 flex flex-col items-center gap-6 text-center border border-white/10"
                        >
                            <div className="bg-brand-deep p-4 rounded-2xl">
                                <Shield size={48} className="text-brand-gold" />
                            </div>
                            <div>
                                <h2 className="text-2xl font-bold text-brand-deep font-heading">Smart Flow Suite</h2>
                                <p className="text-brand-deep/80 font-medium mt-1">Regresando a Control Maestro...</p>
                            </div>
                            <div className="w-full bg-brand-deep/10 h-1 mt-2 rounded-full overflow-hidden">
                                <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: "100%" }}
                                    transition={{ duration: 0.8, ease: "easeInOut" }}
                                    className="h-full bg-brand-deep"
                                />
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            <aside className={`
                fixed inset-y-0 left-0 z-40 w-64 bg-transparent border-r border-white/5 flex flex-col h-full transition-transform duration-300 ease-in-out
                ${isOpen ? 'translate-x-0' : '-translate-x-full'} 
                md:translate-x-0 md:static
            `}>
                <div className="p-6 flex items-center justify-between border-b border-white/5 h-[88px]">
                    <div className="flex items-center gap-3">
                        {isMasterMode ? (
                            <div className="flex items-center gap-2">
                                <div className="w-10 h-10 glass-panel rounded-xl flex items-center justify-center neon-border-cyan">
                                    <Shield className="text-cyan-400" size={24} />
                                </div>
                                <div>
                                    <h1 className="font-heading font-bold text-lg text-white">Master Admin</h1>
                                    <p className="text-[10px] text-cyan-400 tracking-widest uppercase text-glow">Control Panel</p>
                                </div>
                            </div>
                        ) : logo ? (
                            <img src={logo} alt="Logo" className="max-h-12 max-w-full object-contain" />
                        ) : (
                            <>
                                <div className="w-10 h-10 glass-panel rounded-xl flex items-center justify-center neon-border-cyan">
                                    <Building2 className="text-cyan-400" size={24} />
                                </div>
                                <div>
                                    <h1 className="font-heading font-bold text-xl text-white">{companyName}</h1>
                                    <p className="text-xs text-brand-gold tracking-widest uppercase">{t('sidebar.realEstate')}</p>
                                </div>
                            </>
                        )}
                    </div>
                    <button
                        onClick={onClose}
                        className="md:hidden p-2 text-brand-light/50 hover:text-brand-gold transition-colors"
                    >
                        <X size={24} />
                    </button>
                </div>

                <nav className="flex-1 p-4 space-y-2 overflow-y-auto custom-scrollbar">
                    {navItems.map((item) => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end
                            onClick={() => {
                                if (window.innerWidth < 768 && onClose) onClose();
                            }}
                            className={({ isActive }) =>
                                `flex items-center gap-4 px-6 py-4 rounded-2xl mb-3 transition-all duration-300 group font-bold text-lg ${isActive
                                    ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-400/50 shadow-[0_0_20px_rgba(0,240,255,0.25)] scale-[1.02]'
                                    : 'text-white/60 hover:bg-white/5 hover:text-white border border-transparent hover:border-white/10'
                                }`
                            }
                        >
                            <item.icon size={20} className="transition-transform group-hover:scale-110" />
                            <span className="flex-1">{item.label}</span>
                            {item.count > 0 && (
                                <span className="bg-brand-gold text-brand-deep text-xs font-bold px-2 py-0.5 rounded-full">
                                    {item.count}
                                </span>
                            )}
                        </NavLink>
                    ))}
                </nav>

                <div className="p-4 border-t border-white/5 space-y-3">
                    {/* Back to Master Button */}
                    {isSimulatingClient && isMasterAdminUser && (
                        <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={handleBackToMaster}
                            className="w-full py-2.5 px-4 bg-brand-deep rounded-xl border border-brand-gold/30 text-brand-gold text-sm font-bold hover:bg-brand-gold hover:text-brand-deep transition-all flex items-center justify-center gap-2 mb-2 shadow-lg shadow-brand-gold/10"
                        >
                            <Shield size={16} /> Volver a Master
                        </motion.button>
                    )}

                    <div className="bg-brand-soft rounded-xl p-4 border border-white/5">
                        <div className="flex items-center gap-3 mb-2">
                            {currentUser?.avatar ? (
                                <img src={currentUser.avatar} alt="Avatar" className="w-8 h-8 rounded-full object-cover border border-brand-gold/30" />
                            ) : (
                                <div className="w-8 h-8 rounded-full bg-brand-gold/20 flex items-center justify-center text-brand-gold font-bold">
                                    {currentUser?.name?.charAt(0) || 'U'}
                                </div>
                            )}
                            <div className="overflow-hidden flex-1">
                                <p className="text-sm font-bold text-brand-light truncate">{currentUser?.name}</p>
                                <p className="text-xs text-brand-light/50 capitalize">{currentUser?.role}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </aside >
        </>
    );
};

export default Sidebar;
