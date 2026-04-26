import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import WhatsAppButton from '../UI/WhatsAppButton';
import ConnectionWarning from './ConnectionWarning';
import AutoBackupSetup from '../UI/AutoBackupSetup';
import BroadcastBanner from '../UI/BroadcastBanner';
import TrialBanner from '../TrialBanner';
import UpgradeModal from '../UpgradeModal';
import { useData } from '../../context/DataContext';
import { useFirebase } from '../../context/FirebaseContext';
import { useUser } from '../../context/UserContext';
import { useLicense } from '../../context/LicenseContext';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { Menu, Shield, ArrowLeft, Bot } from 'lucide-react';
import WelcomeAIModal from '../UI/WelcomeAIModal';
import { isMasterAdmin, isMasterSimulating } from '../../config/masterAdminConfig';

const Layout = () => {
    console.log("Layout: Rendering...");
    const { currentUser, updateUser } = useUser();
    const { data } = useData();
    const { showUpgradeModal, setShowUpgradeModal, trialActive } = useLicense();
    const navigate = useNavigate();
    const location = useLocation();
    const [showWelcome, setShowWelcome] = useState(false);

    // Route checks
    const isMasterRoute = location.pathname.includes('/master-admin');

    // AI Welcome Logic
    useEffect(() => {
        if (currentUser && !currentUser.hasSeenWelcome && !isMasterRoute) {
            // Check localstorage as fallback for guest/ghost users
            const localDismiss = localStorage.getItem(`welcome_seen_${currentUser.id}`);
            if (!localDismiss) {
                // Short delay for impact
                const timer = setTimeout(() => setShowWelcome(true), 1500);
                return () => clearTimeout(timer);
            }
        }
    }, [currentUser, isMasterRoute]);

    const handleCloseWelcome = async () => {
        setShowWelcome(false);
        if (currentUser) {
            localStorage.setItem(`welcome_seen_${currentUser.id}`, 'true');
            if (updateUser) {
                await updateUser(currentUser.id, { hasSeenWelcome: true });
            }
        }
    };
    const { phoneNumber, defaultTemplate } = data.whatsappSettings || {};
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    // Determine Master Mode based on current user and simulation status
    const isMasterAdminUser = isMasterAdmin(currentUser?.email);
    // Master Mode only if is owner and NOT viewing a client business
    const isSimulatingClient = isMasterSimulating();
    const isMasterMode = isMasterAdminUser && !isSimulatingClient;

    // SECURITY: Option A - Verify access on every navigation
    useAccessGuard();

    // Branding State
    const [companyName, setCompanyName] = useState(localStorage.getItem('companyName') || 'SmartFlow Suite');

    useEffect(() => {
        const handleStorageChange = () => {
            setCompanyName(localStorage.getItem('companyName') || 'SmartFlow Suite');
        };

        window.addEventListener('companyNameUpdated', handleStorageChange);
        window.addEventListener('storage', handleStorageChange);

        return () => {
            window.removeEventListener('companyNameUpdated', handleStorageChange);
            window.removeEventListener('storage', handleStorageChange);
        };
    }, []);



    const handleBackToMaster = async () => {
        // Match Sidebar Logic: Clear Context and Navigate
        localStorage.setItem('companyName', 'SmartFlow Suite');
        localStorage.removeItem('crm_spreadsheet_id');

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
    };



    return (
        <div className="flex h-screen bg-transparent text-white overflow-hidden p-4 md:p-8">
            {/* Main Premium Container with 3D Cyan Glow */}
            <div className="w-full h-full premium-container flex overflow-hidden relative">
                {/* Mobile Menu Button - Only show when closed */}
                {!isMobileMenuOpen && (
                    <button
                        onClick={() => setIsMobileMenuOpen(true)}
                        className="md:hidden absolute top-3 left-3 z-50 p-2 bg-brand-deep/90 backdrop-blur-sm rounded-lg border border-white/10 text-brand-gold shadow-lg hover:bg-brand-deep transition-colors"
                    >
                        <Menu size={24} />
                    </button>
                )}

                {/* Sidebar with mobile state */}
                <Sidebar isOpen={isMobileMenuOpen} onClose={() => setIsMobileMenuOpen(false)} />

                {/* Overlay for mobile */}
                {isMobileMenuOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-30 md:hidden backdrop-blur-sm"
                        onClick={() => setIsMobileMenuOpen(false)}
                    />
                )}

                <div className="flex-1 flex flex-col overflow-hidden relative bg-transparent transition-all duration-300">
                    {/* CONTEXT BANNER */}
                    {/* CONTEXT BANNER */}
                    {isMasterAdminUser && !isMasterRoute && (
                        <div className={`w-full px-4 md:px-4 py-3 flex items-center justify-between md:justify-center relative text-xs md:text-sm font-bold uppercase tracking-wider shadow-md z-20 pl-16 md:pl-4 transition-all ${isMasterMode
                            ? 'bg-gradient-to-r from-brand-gold/20 to-brand-deep border-b border-brand-gold/20 text-brand-gold'
                            : 'bg-blue-600/20 border-b border-blue-500/30 text-blue-300'
                            }`}>

                            <div className="flex items-center gap-2 md:gap-3 truncate pr-2">
                                {isMasterMode ? <Shield size={16} className="shrink-0" /> : <UsersIcon size={16} className="shrink-0" />}
                                <span className="truncate">
                                    {isMasterMode
                                        ? "Master Mode"
                                        : `Modo: Vista Cliente (${companyName})`
                                    }
                                </span>
                            </div>

                            {/* DEBUG INFO FOR MASTER ADMINS */}
                            <div className="hidden lg:flex items-center gap-4 ml-6 text-[10px] opacity-40 hover:opacity-100 transition-opacity">
                                <span>ID: {localStorage.getItem('crm_spreadsheet_id') || 'none'}</span>
                                <span>SIM: {String(isMasterSimulating())}</span>
                                <span>FLAG: {localStorage.getItem('isMasterSimulating') || 'none'}</span>
                            </div>

                            {!isMasterMode && (
                                <button
                                    onClick={handleBackToMaster}
                                    className="flex items-center gap-1 hover:text-white transition-colors shrink-0 bg-black/20 p-1.5 rounded-lg md:bg-transparent md:p-0 md:absolute md:right-4"
                                >
                                    <ArrowLeft size={14} />
                                    <span className="hidden md:inline">Volver a Master</span>
                                </button>
                            )}
                        </div>
                    )}

                    {/* Trial Banner */}
                    {trialActive && !isMasterRoute && (
                        <TrialBanner />
                    )}

                    <div className="md:block hidden">
                        <Header />
                    </div>

                    <div className="md:hidden pl-16 pr-4 py-4 flex items-center justify-center border-b border-white/5">
                        <span className="text-brand-gold font-bold">SmartFlow Suite</span>
                    </div>

                    <main className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar">
                        <Outlet />
                    </main>

                    {/* Footer with Legal Links */}
                    <footer className="px-4 py-2 border-t border-white/5 flex items-center justify-center gap-4 text-[10px] text-white/30">
                        <a
                            href="/terminos-y-condiciones.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-brand-gold transition-colors"
                        >
                            Términos y Condiciones
                        </a>
                        <span>•</span>
                        <a
                            href="/politica-de-privacidad.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-brand-gold transition-colors"
                        >
                            Política de Privacidad
                        </a>
                        <span>•</span>
                        <a
                            href="/limitaciones-del-servicio.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-yellow-400 transition-colors"
                        >
                            Limitaciones
                        </a>
                        <span>•</span>
                        <a
                            href="https://mail.google.com/mail/?view=cm&to=soporte@smartflow-suite.com&su=Solicitud%20de%20Soporte%20-%20SmartFlow%20Suite"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hover:text-brand-gold transition-colors"
                        >
                            Soporte
                        </a>
                    </footer>

                    <div className="absolute bottom-6 right-6 z-50">
                        <WhatsAppButton
                            phoneNumber={phoneNumber}
                            message={defaultTemplate}
                            className="w-12 h-12 md:w-14 md:h-14 !p-0 bg-green-600 hover:bg-green-500 shadow-lg shadow-green-900/20"
                        />
                    </div>
                </div>
            </div> {/* End Main Holographic Container */}
            <ConnectionWarning />
            <AutoBackupSetup />
            {/* AI Welcome Priority: ONLY show broadcast banner AFTER the AI has introduced itself */}
            {!isMasterRoute && currentUser?.hasSeenWelcome && <BroadcastBanner />}
            <WelcomeAIModal
                isOpen={showWelcome}
                onClose={handleCloseWelcome}
                userName={currentUser?.name}
            />
            {/* Upgrade Modal - Global */}
            <UpgradeModal 
                isOpen={showUpgradeModal} 
                onClose={() => setShowUpgradeModal(false)} 
            />
        </div>
    );
};

// Helper Icon
const UsersIcon = ({ size }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>
);

export default Layout;
