import React, { useState, useEffect, useRef } from 'react';
import { Bell, Search, LogOut, Calendar, Clock, MapPin, X, ChevronDown, User, Building2, Phone, Mail, ArrowRight, Sun, Moon, Crown, Shield, Users, Download, FileSpreadsheet, Cloud, CloudOff } from 'lucide-react';
import { useTranslation } from 'react-i18next'; // Import hook
import { useUser } from '../../context/UserContext';
import { useData } from '../../context/DataContext';
import { useTheme } from '../../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import LanguageSwitcher from '../LanguageSwitcher';
import { exportLeadsToExcel } from '../../services/exportService';
import { useFirebase } from '../../context/FirebaseContext';
import { useLicense } from '../../context/LicenseContext';
import { isMasterAdmin as checkMasterAdmin } from '../../config/masterAdminConfig';

const Header = () => {
    const { t } = useTranslation(); // Initialize hook
    const { currentUser, users, switchUser, logout } = useUser();
    const { theme, toggleTheme } = useTheme();
    const { appointments, leads, properties } = useData();
    const { isConnected } = useFirebase();
    const { trialActive, trialDaysLeft, isTrialUser, setShowUpgradeModal } = useLicense();
    const navigate = useNavigate();
    const [showNotifications, setShowNotifications] = useState(false);
    const [upcomingAppointments, setUpcomingAppointments] = useState([]);
    const [showUserMenu, setShowUserMenu] = useState(false);
    const [userSearchTerm, setUserSearchTerm] = useState('');
    const notificationRef = useRef(null);
    const userMenuRef = useRef(null);
    const searchRef = useRef(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState({ leads: [], properties: [] });
    const [showResults, setShowResults] = useState(false);

    // Backup modal state
    const [showBackupModal, setShowBackupModal] = useState(false);
    const [isExporting, setIsExporting] = useState(false);

    // Company Name State
    const [companyName, setCompanyName] = useState(localStorage.getItem('companyName') || 'Signature Real Estate');

    // Listen for company name updates
    useEffect(() => {
        const handleCompanyNameUpdate = () => {
            setCompanyName(localStorage.getItem('companyName') || 'Signature Real Estate');
        };
        window.addEventListener('companyNameUpdated', handleCompanyNameUpdate);
        return () => window.removeEventListener('companyNameUpdated', handleCompanyNameUpdate);
    }, []);

    // Determine Plan Type from localStorage (set by MasterAdmin handleAccess or LicenseContext)
    const clientPlan = localStorage.getItem('client_business_plan')?.toLowerCase() || 'pro';

    // Check if currently simulating a client business (has crm_spreadsheet_id set)
    const isSimulatingClient = !!localStorage.getItem('crm_spreadsheet_id');

    // Check if we are on any master-admin route
    const isOnMasterAdminRoute = window.location.hash.includes('master-admin');

    // Check if Master Admin (Owner Account) - Show "Control Maestro" when on master-admin routes OR when in master mode
    const isMasterAdmin = isOnMasterAdminRoute || (!isSimulatingClient && (
        checkMasterAdmin(currentUser?.email) ||
        currentUser?.role === 'owner' ||
        companyName === 'SmartFlow Suite'
    ));

    // Plan Categories
    const isSociosPlan = ['socios', 'partner', 'multi'].includes(clientPlan);
    const isTeamsPlan = ['teams', 'team'].includes(clientPlan);
    const isProPlan = !isSociosPlan && !isTeamsPlan && !isMasterAdmin;

    // Plan Display Config - OWNER (cyan), SOCIOS (emerald), TEAMS (purple), PRO (gold)
    let planType, PlanIcon, planColor, planBg, planGlow, planLabel;

    if (isMasterAdmin) {
        planType = 'OWNER';
        PlanIcon = Shield;
        planColor = 'text-cyan-400';
        planBg = 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border-cyan-500/30';
        planGlow = 'shadow-cyan-500/20';
        planLabel = 'Master';
    } else if (isTrialUser && trialActive) {
        planType = 'TRIAL';
        PlanIcon = Crown;
        planColor = 'text-amber-400';
        planBg = 'bg-gradient-to-r from-amber-500/20 to-orange-500/20 border-amber-500/30 animate-pulse';
        planGlow = 'shadow-amber-500/20';
        planLabel = `${trialDaysLeft}d`;
    } else if (isSociosPlan) {
        planType = 'SOCIOS';
        PlanIcon = Shield;
        planColor = 'text-emerald-400';
        planBg = 'bg-gradient-to-r from-emerald-500/20 to-teal-500/20 border-emerald-500/30';
        planGlow = 'shadow-emerald-500/20';
        planLabel = 'Partner';
    } else if (isTeamsPlan) {
        planType = 'TEAMS';
        PlanIcon = Users;
        planColor = 'text-purple-400';
        planBg = 'bg-gradient-to-r from-purple-500/20 to-pink-500/20 border-purple-500/30';
        planGlow = 'shadow-purple-500/20';
        planLabel = 'Premium';
    } else {
        planType = 'PRO';
        PlanIcon = Crown;
        planColor = 'text-brand-gold';
        planBg = 'bg-gradient-to-r from-amber-500/20 to-orange-500/20 border-amber-500/30';
        planGlow = 'shadow-amber-500/20';
        planLabel = null; // No extra label, but will show upgrade link
    }

    // Search Logic
    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults({ leads: [], properties: [] });
            return;
        }

        const query = searchQuery.toLowerCase();

        const filteredLeads = (leads || []).filter(lead =>
            (lead.nombre && lead.nombre.toLowerCase().includes(query)) ||
            (lead.telefono && lead.telefono.includes(query)) ||
            (lead.email && lead.email.toLowerCase().includes(query)) ||
            (lead.id && String(lead.id).includes(query)) ||
            (lead.fechaIngreso && lead.fechaIngreso.toLowerCase().includes(query))
        ).slice(0, 5);

        const filteredProperties = (properties || []).map(prop => {
            // Match by property name or location
            const nameMatch = prop.name && prop.name.toLowerCase().includes(query);
            const locationMatch = prop.location && prop.location.toLowerCase().includes(query);
            let matchedUnit = null; // Track which unit matched

            // Helper to find matching unit
            const findMatchingUnit = (units) => {
                if (!units || !Array.isArray(units)) return null;
                return units.find(unit =>
                    (unit.name && unit.name.toLowerCase().includes(query)) ||
                    (unit.lote && String(unit.lote).toLowerCase().includes(query)) ||
                    (unit.id && String(unit.id).toLowerCase().includes(query))
                );
            };

            // Check direct units array
            if (!matchedUnit) {
                matchedUnit = findMatchingUnit(prop.units);
            }

            // Also check sublotes field
            if (!matchedUnit && prop.sublotes) {
                const found = prop.sublotes.find(sub =>
                    (sub.nombre && sub.nombre.toLowerCase().includes(query)) ||
                    (sub.name && sub.name.toLowerCase().includes(query)) ||
                    (sub.lote && String(sub.lote).toLowerCase().includes(query))
                );
                if (found) matchedUnit = { name: found.nombre || found.name || `Lote ${found.lote}` };
            }

            // IMPORTANT: Parse units from description JSON (where projects store units)
            if (!matchedUnit && prop.description && prop.description.startsWith('{')) {
                try {
                    const metadata = JSON.parse(prop.description);
                    matchedUnit = findMatchingUnit(metadata.units);
                } catch (e) {
                    // Ignore parsing errors
                }
            }

            if (nameMatch || locationMatch || matchedUnit) {
                return { ...prop, matchedUnit: matchedUnit ? (matchedUnit.name || matchedUnit.lote || matchedUnit.id) : null };
            }
            return null;
        }).filter(Boolean).slice(0, 5);

        setSearchResults({ leads: filteredLeads, properties: filteredProperties });
        setShowResults(true);
    }, [searchQuery, leads, properties]);

    // Show backup modal before logout (if user has data AND is owner/admin)
    // SECURITY: Regular users cannot download database to prevent data theft
    const handleLogoutClick = () => {
        const hasData = leads && leads.length > 0;
        const isOwnerOrAdmin = ['owner', 'admin', 'master'].includes(currentUser?.role?.toLowerCase());

        if (hasData && isOwnerOrAdmin) {
            setShowBackupModal(true);
        } else {
            // Regular users or no data - proceed directly without backup option
            logout();
            navigate('/login');
        }
    };

    const handleExportAndLogout = async () => {
        setIsExporting(true);
        try {
            exportLeadsToExcel(leads);
            // Small delay to let download start
            await new Promise(resolve => setTimeout(resolve, 500));
        } catch (e) {
            console.error('Export failed:', e);
        }
        setIsExporting(false);
        setShowBackupModal(false);
        logout();
        navigate('/login');
    };

    const handleSkipBackup = () => {
        setShowBackupModal(false);
        logout();
        navigate('/login');
    };

    // Close notifications when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (notificationRef.current && !notificationRef.current.contains(event.target)) {
                setShowNotifications(false);
            }
            if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
                setShowUserMenu(false);
            }
            if (searchRef.current && !searchRef.current.contains(event.target)) {
                setShowResults(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, []);

    // Filter and sort upcoming appointments
    useEffect(() => {
        if (!appointments) return;

        const now = new Date();
        const upcoming = appointments
            .filter(app => {
                if (!app.date || !app.time) return false;
                const appDate = new Date(`${app.date}T${app.time}`);
                return appDate > now; // Only future appointments
            })
            .sort((a, b) => {
                const dateA = new Date(`${a.date}T${a.time}`);
                const dateB = new Date(`${b.date}T${b.time}`);
                return dateA - dateB;
            })
            .slice(0, 5); // Show next 5

        setUpcomingAppointments(upcoming);
    }, [appointments]);

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const date = new Date(dateStr + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const diffTime = date - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return t('header.today');
        if (diffDays === 1) return t('header.tomorrow');

        return date.toLocaleDateString(t('language') === 'en' ? 'en-US' : 'es-CR', { day: 'numeric', month: 'short' });
    };

    const closeTimeoutRef = useRef(null);

    const handleUserMenuLeave = () => {
        closeTimeoutRef.current = setTimeout(() => {
            setShowUserMenu(false);
        }, 300);
    };

    const handleUserMenuEnter = () => {
        if (closeTimeoutRef.current) {
            clearTimeout(closeTimeoutRef.current);
        }
    };

    return (
        <>
            <header className="h-20 bg-brand-deep border-b border-brand-light/10 flex items-center justify-between px-8 sticky top-0 z-30 backdrop-blur-md bg-opacity-90">
                <div className="flex items-center gap-4 flex-1">
                    <div className="relative w-96 group" ref={searchRef}>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light/40 group-focus-within:text-brand-gold transition-colors" size={20} />
                        <input
                            type="text"
                            placeholder={t('header.searchPlaceholder')}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onFocus={() => { if (searchQuery.trim()) setShowResults(true); }}
                            className="w-full bg-brand-soft border border-white/5 rounded-xl py-2.5 pl-10 pr-4 text-brand-light placeholder-brand-light/30 focus:outline-none focus:border-brand-gold/50 focus:ring-1 focus:ring-brand-gold/50 transition-all"
                        />

                        {/* Search Results Dropdown */}
                        <AnimatePresence>
                            {showResults && (searchResults.leads.length > 0 || searchResults.properties.length > 0) && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: 10 }}
                                    className="absolute top-full left-0 right-0 mt-2 bg-brand-deep border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50 max-h-[500px] overflow-y-auto custom-scrollbar"
                                >
                                    {searchResults.leads.length > 0 && (
                                        <div className="p-2">
                                            <h4 className="text-xs font-bold text-brand-light/40 uppercase tracking-wider px-3 py-2 mb-1 flex items-center gap-2">
                                                <User size={12} /> {t('header.prospects')}
                                            </h4>
                                            {searchResults.leads.map(lead => (
                                                <button
                                                    key={lead.id}
                                                    onClick={() => {
                                                        navigate('/leads', { state: { openLeadId: lead.id } });
                                                        setShowResults(false);
                                                        setSearchQuery('');
                                                    }}
                                                    className="w-full text-left p-3 hover:bg-white/5 rounded-lg transition-colors flex justify-between items-center group"
                                                >
                                                    <div>
                                                        <p className="text-brand-light font-bold text-sm group-hover:text-brand-gold transition-colors">{lead.nombre}</p>
                                                        <div className="flex items-center gap-2 text-xs text-brand-light/50">
                                                            {lead.telefono && <span className="flex items-center gap-1"><Phone size={10} /> {lead.telefono}</span>}
                                                            {lead.propiedad && <span className="flex items-center gap-1"><Building2 size={10} /> {lead.propiedad}</span>}
                                                        </div>
                                                    </div>
                                                    <div className="text-xs font-mono text-brand-gold/50 border border-brand-gold/20 px-1.5 py-0.5 rounded">
                                                        ID: {lead.id}
                                                    </div>
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {searchResults.leads.length > 0 && searchResults.properties.length > 0 && (
                                        <div className="h-px bg-white/5 mx-2 my-1"></div>
                                    )}

                                    {searchResults.properties.length > 0 && (
                                        <div className="p-2">
                                            <h4 className="text-xs font-bold text-brand-light/40 uppercase tracking-wider px-3 py-2 mb-1 flex items-center gap-2">
                                                <Building2 size={12} /> {t('header.properties')}
                                            </h4>
                                            {searchResults.properties.map(prop => (
                                                <button
                                                    key={prop.id}
                                                    onClick={() => {
                                                        navigate('/properties', { state: { highlightPropertyId: prop.id } });
                                                        setShowResults(false);
                                                        setSearchQuery('');
                                                    }}
                                                    className="w-full text-left p-3 hover:bg-white/5 rounded-lg transition-colors flex justify-between items-center group"
                                                >
                                                    <div>
                                                        {prop.matchedUnit ? (
                                                            <>
                                                                <p className="text-brand-gold font-bold text-sm">{prop.matchedUnit}</p>
                                                                <p className="text-xs text-brand-light/60">en {prop.name}</p>
                                                            </>
                                                        ) : (
                                                            <p className="text-brand-light font-bold text-sm group-hover:text-brand-gold transition-colors">{prop.name}</p>
                                                        )}
                                                        <div className="flex items-center gap-2 text-xs text-brand-light/50">
                                                            <span className="flex items-center gap-1"><MapPin size={10} /> {prop.location}</span>
                                                        </div>
                                                    </div>
                                                    <ArrowRight size={14} className="text-brand-light/20 group-hover:text-brand-gold transition-colors" />
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                <div className="flex items-center gap-6">
                    {/* Plan Badge - Professional Display (or Owner Badge for Master Admin) */}
                    <div className={`flex items-center gap-2 px-4 py-2 rounded-xl border ${planBg} shadow-lg ${planGlow} transition-all hover:scale-105`}>
                        <PlanIcon size={18} className={planColor} />
                        <span className={`text-sm font-bold ${planColor}`}>
                            {isMasterAdmin ? 'Control Maestro' : `Plan ${planType}`}
                        </span>
                        {planLabel && !isMasterAdmin && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold uppercase ${isSociosPlan ? 'bg-emerald-500/30 text-emerald-300' : 'bg-purple-500/30 text-purple-300'
                                }`}>
                                {planLabel}
                            </span>
                        )}
                        {(isProPlan || (isTrialUser && trialActive)) && (
                            <button
                                onClick={() => setShowUpgradeModal(true)}
                                className="text-[10px] text-brand-gold hover:text-brand-gold/90 ml-1 font-bold bg-brand-gold/10 px-2 py-0.5 rounded-full hover:bg-brand-gold/20 transition-all"
                            >
                                Actualizar Plan →
                            </button>
                        )}
                    </div>

                    {/* Language Switcher */}
                    <LanguageSwitcher />

                    {/* Cloud Sync Indicator */}
                    <div className="relative group">
                        <div className={`p-1.5 rounded-lg transition-all ${isConnected
                            ? 'text-green-400 bg-green-500/10'
                            : 'text-red-400 bg-red-500/10 animate-pulse'}`}
                        >
                            {isConnected ? <Cloud size={20} /> : <CloudOff size={20} />}
                        </div>
                        {/* Tooltip */}
                        <div className="absolute top-full right-0 mt-2 px-2 py-1 bg-brand-deep border border-white/10 rounded-lg text-xs text-brand-light/80 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
                            {isConnected ? '✓ Sincronizado' : '⚠ Sin conexión'}
                        </div>
                    </div>

                    {/* Theme Toggle - Redesigned for visibility */}
                    <button
                        onClick={toggleTheme}
                        className={`
                            relative flex items-center gap-2 px-3 py-2 rounded-xl 
                            border-2 transition-all duration-300 
                            ${theme === 'dark'
                                ? 'bg-slate-800 border-slate-600 hover:border-amber-500 text-amber-400'
                                : 'bg-white border-gray-300 hover:border-blue-500 text-slate-700 shadow-md'
                            }
                        `}
                        title={theme === 'dark' ? t('header.themeLight') : t('header.themeDark')}
                    >
                        {theme === 'dark' ? (
                            <>
                                <Sun size={18} className="text-amber-400" />
                                <span className="text-xs font-medium hidden sm:inline">Claro</span>
                            </>
                        ) : (
                            <>
                                <Moon size={18} className="text-slate-700" />
                                <span className="text-xs font-medium hidden sm:inline">Oscuro</span>
                            </>
                        )}
                    </button>

                    {/* Notifications */}
                    <div className="relative" ref={notificationRef}>
                        <button
                            onClick={() => setShowNotifications(!showNotifications)}
                            className="relative text-brand-light/60 hover:text-brand-gold transition-colors p-1"
                        >
                            <Bell size={24} />
                            {upcomingAppointments.length > 0 && (
                                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full border-2 border-brand-deep text-[10px] font-bold text-white flex items-center justify-center">
                                    {upcomingAppointments.length}
                                </span>
                            )}
                        </button>

                        <AnimatePresence>
                            {showNotifications && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                    className="absolute right-0 mt-3 w-80 bg-brand-deep border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50"
                                >
                                    <div className="p-4 border-b border-white/5 flex justify-between items-center bg-white/5">
                                        <h3 className="font-bold text-brand-light">{t('header.upcomingAppointments')}</h3>
                                        <button onClick={() => setShowNotifications(false)} className="text-brand-light/40 hover:text-white">
                                            <X size={16} />
                                        </button>
                                    </div>

                                    <div className="max-h-[400px] overflow-y-auto">
                                        {upcomingAppointments.length === 0 ? (
                                            <div className="p-8 text-center text-brand-light/40">
                                                <Calendar size={32} className="mx-auto mb-2 opacity-50" />
                                                <p className="text-sm">{t('header.noAppointments')}</p>
                                            </div>
                                        ) : (
                                            <div className="divide-y divide-white/5">
                                                {upcomingAppointments.map(app => (
                                                    <div key={app.id} className="p-4 hover:bg-white/5 transition-colors cursor-pointer" onClick={() => navigate('/agenda')}>
                                                        <div className="flex justify-between items-start mb-1">
                                                            <h4 className="font-bold text-brand-light text-sm">{app.title}</h4>
                                                            <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold uppercase ${formatDate(app.date) === t('header.today') ? 'bg-red-500/20 text-red-400' :
                                                                formatDate(app.date) === t('header.tomorrow') ? 'bg-orange-500/20 text-orange-400' :
                                                                    'bg-brand-gold/20 text-brand-gold'
                                                                }`}>
                                                                {formatDate(app.date)}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-3 text-xs text-brand-light/60 mt-2">
                                                            <div className="flex items-center gap-1">
                                                                <Clock size={12} />
                                                                <span>{app.time}</span>
                                                            </div>
                                                            {app.location && (
                                                                <div className="flex items-center gap-1 truncate max-w-[120px]">
                                                                    <MapPin size={12} />
                                                                    <span className="truncate">{app.location}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    <div className="p-3 bg-white/5 border-t border-white/5 text-center">
                                        <button
                                            onClick={() => { navigate('/agenda'); setShowNotifications(false); }}
                                            className="text-xs text-brand-gold hover:underline font-medium"
                                        >
                                            {t('header.viewFullAgenda')}
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    <div className="h-8 w-px bg-white/10"></div>

                    <div className="flex items-center gap-3">
                        <div
                            className="relative"
                            ref={userMenuRef}
                            onMouseLeave={handleUserMenuLeave}
                            onMouseEnter={handleUserMenuEnter}
                        >
                            <button
                                onClick={() => setShowUserMenu(!showUserMenu)}
                                className="flex items-center gap-3 hover:bg-white/5 p-2 rounded-xl transition-colors group"
                            >
                                <div className="text-right hidden md:block">
                                    <p className="text-sm font-bold text-brand-light group-hover:text-brand-gold transition-colors">{currentUser?.name}</p>
                                    <p className="text-xs text-brand-light/50 capitalize">{currentUser?.role}</p>
                                </div>
                                <div className="w-10 h-10 rounded-full bg-brand-gold flex items-center justify-center text-brand-deep font-bold text-lg shadow-lg shadow-brand-gold/20 ring-2 ring-brand-gold/20 group-hover:ring-brand-gold transition-all overflow-hidden">
                                    {currentUser?.avatar ? (
                                        <img src={currentUser.avatar} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        currentUser?.name?.charAt(0) || 'U'
                                    )}
                                </div>
                                <ChevronDown size={16} className={`text-brand-light/50 transition-transform duration-300 ${showUserMenu ? 'rotate-180' : ''}`} />
                            </button>

                            <AnimatePresence>
                                {showUserMenu && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                                        transition={{ duration: 0.2 }}
                                        className="absolute right-0 mt-2 w-72 bg-brand-deep border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50"
                                    >
                                        {currentUser?.role === 'admin' && (
                                            <>
                                                <div className="p-3 border-b border-white/5">
                                                    <div className="relative">
                                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light/40" size={14} />
                                                        <input
                                                            type="text"
                                                            placeholder={t('header.searchUser')}
                                                            value={userSearchTerm}
                                                            onChange={(e) => setUserSearchTerm(e.target.value)}
                                                            className="w-full bg-brand-soft border border-white/5 rounded-lg py-2 pl-9 pr-3 text-sm text-brand-light placeholder-brand-light/30 focus:outline-none focus:border-brand-gold/50 transition-all"
                                                            autoFocus
                                                        />
                                                    </div>
                                                </div>

                                                <div className="max-h-60 overflow-y-auto py-2">
                                                    <p className="px-4 py-2 text-xs font-bold text-brand-light/40 uppercase tracking-wider">{t('header.changeAccount')}</p>
                                                    {users
                                                        .filter(u => u.id !== currentUser?.id)
                                                        // SECURITY FIX: Only show Owners/Admins/Paid Accounts in Switcher. Hide sub-users.
                                                        .filter(u => {
                                                            // Always show if explicitly marked as client
                                                            if (u.isClient === true) return true;
                                                            // Show if role/plan indicates a primary account holder
                                                            const validRoles = ['admin', 'owner', 'pro', 'teams', 'socios'];
                                                            if (validRoles.includes(u.role) || validRoles.includes(u.plan)) return true;
                                                            // Hide standard 'user' role (employees)
                                                            return false;
                                                        })
                                                        .filter(u => (u.name || '').toLowerCase().includes(userSearchTerm.toLowerCase()))
                                                        .map(user => (
                                                            <button
                                                                key={user.id}
                                                                onClick={() => {
                                                                    switchUser(user);
                                                                    setShowUserMenu(false);
                                                                }}
                                                                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left"
                                                            >
                                                                <div className="w-8 h-8 rounded-full bg-brand-soft border border-brand-light/10 flex items-center justify-center text-brand-light font-bold text-xs overflow-hidden">
                                                                    {user.avatar ? (
                                                                        <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                                                                    ) : (
                                                                        user.name?.charAt(0) || 'U'
                                                                    )}
                                                                </div>
                                                                <div>
                                                                    <p className="text-sm font-bold text-brand-light">{user.name}</p>
                                                                    <p className="text-xs text-brand-light/50 capitalize">{user.role}</p>
                                                                </div>
                                                            </button>
                                                        ))}
                                                    {users.filter(u => u.id !== currentUser?.id).length === 0 && (
                                                        <div className="px-4 py-3 text-center text-brand-light/40 text-sm">
                                                            {t('header.noUsers')}
                                                        </div>
                                                    )}
                                                </div>
                                            </>
                                        )}

                                        <div className="p-2 border-t border-white/5 bg-white/5">
                                            <button
                                                onClick={handleLogoutClick}
                                                className="w-full flex items-center justify-center gap-2 p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors text-sm font-medium"
                                            >
                                                <LogOut size={16} />
                                                {t('header.logout')}
                                            </button>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    </div>
                </div>
            </header>

            {/* Backup Modal */}
            <AnimatePresence>
                {showBackupModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
                        onClick={() => setShowBackupModal(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.9, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.9, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-brand-deep border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl"
                        >
                            <div className="flex items-center gap-4 mb-4">
                                <div className="p-3 bg-brand-gold/20 rounded-xl">
                                    <FileSpreadsheet className="text-brand-gold" size={28} />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-brand-light">
                                        {t('header.backupTitle') || '¿Descargar Respaldo?'}
                                    </h3>
                                    <p className="text-sm text-brand-light/60">
                                        {t('header.backupSubtitle') || 'Guarda tus datos antes de cerrar sesión'}
                                    </p>
                                </div>
                            </div>

                            <div className="bg-brand-soft/50 rounded-xl p-4 mb-6 border border-white/5">
                                <p className="text-sm text-brand-light/80 mb-2">
                                    {t('header.backupDescription') || 'Tienes'} <span className="font-bold text-brand-gold">{leads?.length || 0} leads</span> {t('header.backupInYourAccount') || 'en tu cuenta.'}
                                </p>
                                <p className="text-xs text-brand-light/50">
                                    {t('header.backupCloudSafe') || 'Tus datos están seguros en la nube, pero siempre es bueno tener un respaldo local.'}
                                </p>
                            </div>

                            <div className="flex flex-col gap-3">
                                <button
                                    onClick={handleExportAndLogout}
                                    disabled={isExporting}
                                    className="w-full bg-brand-gold hover:bg-brand-gold/90 text-brand-deep font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all disabled:opacity-50"
                                >
                                    {isExporting ? (
                                        <><span className="animate-spin">⏳</span> Exportando...</>
                                    ) : (
                                        <><Download size={18} /> {t('header.backupDownload') || 'Descargar Excel y Salir'}</>
                                    )}
                                </button>
                                <button
                                    onClick={handleSkipBackup}
                                    className="w-full bg-transparent border border-white/10 hover:bg-white/5 text-brand-light/70 font-medium py-2.5 px-4 rounded-xl transition-all"
                                >
                                    {t('header.backupSkip') || 'Salir sin descargar'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default Header;
