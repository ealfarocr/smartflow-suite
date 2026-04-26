import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFirebase } from '../context/FirebaseContext';
import { useLicense } from '../context/LicenseContext';
import { Lock, Key, ArrowRight, CheckCircle, AlertCircle, Crown } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next'; // Import i18n hooks
import LanguageSwitcher from '../components/LanguageSwitcher'; // Import Language Switcher
import { isMasterAdmin } from '../config/masterAdminConfig';

const Login = () => {
    const { t } = useTranslation(); // Initialize hook
    const { login, signInWithGoogle, isConnected, user: googleUser, loading, getUserProfile } = useFirebase();
    const { validateLicense, licenseStatus } = useLicense();
    const navigate = useNavigate();
    const location = useLocation();

    const [emailInput, setEmailInput] = useState('');
    const [passwordInput, setPasswordInput] = useState('');
    const [keyInput, setKeyInput] = useState('');
    const [isValidating, setIsValidating] = useState(false);
    const [error, setError] = useState('');
    const [showMasterOption, setShowMasterOption] = useState(false);

    // Check if Master Admin with stored context
    useEffect(() => {
        if (isConnected && isMasterAdmin(googleUser?.email)) {
            const storedContext = localStorage.getItem('crm_spreadsheet_id');
            if (storedContext && storedContext !== 'global') {
                setShowMasterOption(true);
            }
        }
    }, [isConnected, googleUser]);

    const handleGoToMasterPanel = () => {
        // Clear business context
        localStorage.removeItem('crm_spreadsheet_id');
        localStorage.removeItem('companyName');
        localStorage.removeItem('companyLogo');
        localStorage.removeItem('brandColors');
        // Navigate to Master Admin
        navigate('/master-admin', { replace: true });
    };

    // Redirect if already fully authenticated
    useEffect(() => {
        // ANTI-LOOP PROTECTION: Prevent infinite reload cycles
        const reloadKey = 'login_reload_guard';
        const lastReload = sessionStorage.getItem(reloadKey);
        const now = Date.now();

        // If we reloaded less than 3 seconds ago, DON'T reload again
        if (lastReload && (now - parseInt(lastReload)) < 3000) {
            console.warn("⚠️ Login: Prevented infinite reload loop");
            sessionStorage.removeItem(reloadKey);
            return;
        }

        // Check for Shared Spreadsheet ID in URL
        const params = new URLSearchParams(location.search);
        const sid = params.get('sid');
        if (sid) {
            const currentId = localStorage.getItem('crm_spreadsheet_id');
            if (currentId !== sid) {
                localStorage.setItem('crm_spreadsheet_id', sid);
                sessionStorage.setItem(reloadKey, now.toString());
                window.location.reload();
                return;
            }
        }

        if (isConnected) {
            // Wait for googleUser to be loaded
            if (!googleUser) return;

            // Master Admin Redirect - ALWAYS prioritize Master Panel on entry
            if (isMasterAdmin(googleUser.email)) {
                const params = new URLSearchParams(location.search);
                if (!params.get('sid')) {
                    navigate('/master-admin', { replace: true });
                    return;
                }
            }

            // --- AUTO-TRIAL: Skip license key for new users ---
            // If license is 'trial' or 'trial_expired', go to dashboard (RequireAuth handles expiration wall)
            if (licenseStatus === 'trial' || licenseStatus === 'trial_expired') {
                const from = location.state?.from?.pathname || '/dashboard';
                navigate(from, { replace: true });
                return;
            }

            // --- CONTEXT RESTORATION FOR TEAM MEMBERS ---
            const restoreContext = async () => {
                const currentId = localStorage.getItem('crm_spreadsheet_id');

                // Only restore if missing or 'global' (and not Master Admin)
                if ((!currentId || currentId === 'global')) {
                    console.log("🔍 Checking for Business Context for team member:", googleUser.email);

                    if (getUserProfile) {
                        const profile = await getUserProfile(googleUser.uid, googleUser.email);

                        if (profile && profile.companyId && profile.companyId !== 'global') {
                            console.log("✅ Context Restored from Profile during Login:", profile.companyId);
                            localStorage.setItem('crm_spreadsheet_id', profile.companyId);
                            if (profile.companyName) localStorage.setItem('companyName', profile.companyName);

                            // Auto-validate license for team members
                            if (validateLicense) {
                                await validateLicense('TEAM-MEMBER-AUTO');
                            }

                            navigate('/dashboard', { replace: true });
                            return;
                        }
                    }
                }

                // Standard User Redirect (if license already valid)
                if (licenseStatus === 'valid') {
                    const from = location.state?.from?.pathname || '/dashboard';
                    navigate(from, { replace: true });
                }
            };

            restoreContext();
        }
    }, [isConnected, licenseStatus, navigate, location, googleUser]);

    const [isLoggingIn, setIsLoggingIn] = useState(false);

    const handleGoogleLogin = async () => {
        if (isLoggingIn) return; // Prevent double clicks
        setIsLoggingIn(true);
        setError('');
        if (signInWithGoogle) {
            try {
                const result = await signInWithGoogle();
                if (!result.success) {
                    console.error("Login failed:", result.error);
                    if (result.error && result.error.includes('auth/cancelled-popup-request')) {
                        // Ignore specific error or show friendlier message
                        console.log("Popup cancelled by user.");
                    } else {
                        setError(t('login.errorLogin') + (result.error || t('login.unknown')));
                    }
                }
            } catch (e) {
                console.error(e);
                setError(t('login.errorLogin') + e.message);
            } finally {
                setIsLoggingIn(false);
            }
            // Success logic is handled by the useEffect listener for 'isConnected'/'user'
        } else {
            console.error("signInWithGoogle function not found in context");
            setError(t('login.errorConfig'));
            setIsLoggingIn(false);
        }
    };

    const handleEmailLogin = async (e) => {
        e.preventDefault();
        if (isLoggingIn || !emailInput || !passwordInput) return;
        setIsLoggingIn(true);
        setError('');

        try {
            const result = await login(emailInput, passwordInput);
            if (!result.success) {
                console.error("Email Login failed:", result.error);
                if (result.error.includes('auth/invalid-credential') || result.error.includes('auth/user-not-found') || result.error.includes('auth/wrong-password')) {
                    setError('Correo o contraseña incorrectos.');
                } else {
                    setError('Error al iniciar sesión: ' + result.error);
                }
            }
        } catch (e) {
            console.error(e);
            setError('Error de conexión.');
        } finally {
            setIsLoggingIn(false);
        }
    };

    // DEBUG: Show detailed license info if available
    const debugLicenseInfo = () => {
        if (!googleUser) return null;
        return (
            <div className="mt-4 p-2 text-xs text-left bg-black/20 rounded text-gray-500 font-mono">
                <p>Email: {googleUser.email}</p>
                <p>UID: {googleUser.uid}</p>
                <p>Status: {loading ? 'Loading...' : 'Ready'}</p>
                {/* <p>Profile Found: {hasProfile ? 'Yes' : 'No'}</p> */}
            </div>
        );
    };

    const handleLicenseSubmit = async (e) => {
        e.preventDefault();
        if (!keyInput.trim()) return;

        setIsValidating(true);
        setError('');

        // Get current user email for license binding
        const userEmail = googleUser?.email || localStorage.getItem('googleUserEmail');
        if (userEmail) {
            localStorage.setItem('googleUserEmail', userEmail);
        }

        // Validate and activate license
        const result = await validateLicense(keyInput.trim(), userEmail, false);

        if (!result.success) {
            // Special handling for already-activated licenses
            if (result.code === 'ALREADY_ACTIVATED') {
                setError('⚠️ ' + result.message);
            } else {
                setError(result.message);
            }
        } else {
            // Force navigation immediately on success
            navigate('/dashboard', { replace: true });
        }
        setIsValidating(false);
    };

    return (
        <div
            className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
            style={{ backgroundColor: '#0F172A' }}
        >
            {/* Background Elements */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                <div
                    className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full blur-[100px]"
                    style={{ backgroundColor: '#C5A059', opacity: 0.05 }}
                ></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/5 rounded-full blur-[100px]"></div>
            </div>

            <LanguageSwitcher className="absolute top-4 right-4" />

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="border rounded-2xl shadow-2xl p-8 w-full max-w-md relative z-10"
                style={{
                    backgroundColor: '#1E293B',
                    borderColor: 'rgba(255,255,255,0.1)'
                }}
            >
                {/* Dynamic Logo Section */}
                <div className="text-center mb-8">
                    {(() => {
                        const params = new URLSearchParams(location.search);
                        const sid = params.get('sid');
                        const localLogo = localStorage.getItem('companyLogo');
                        // Use SFS logo by default on login page unless explicitly targeting a business via sid
                        // This prevents "poisoned" localStorage from previous sessions (e.g. Master Admin simulation)
                        const displayLogo = sid ? (localLogo || '/sfs-logo-new.png') : '/sfs-logo-new.png'; 

                        return (
                            <>
                                <div className="flex justify-center mb-6">
                                    <img
                                        src={displayLogo}
                                        alt="Company Logo"
                                        className="h-32 w-auto object-contain max-w-[280px]"
                                        onError={(e) => {
                                            // Fallback to Icon if image fails
                                            e.target.style.display = 'none';
                                            e.target.nextSibling.style.display = 'flex';
                                        }}
                                    />
                                    {/* Fallback Icon Container (Hidden by default unless image fails) */}
                                    <div
                                        className="w-20 h-20 rounded-full flex items-center justify-center hidden"
                                        style={{
                                            backgroundColor: 'rgba(197, 160, 89, 0.15)'
                                        }}
                                    >
                                        <div style={{ color: '#C5A059' }}>
                                            <Lock size={40} />
                                        </div>
                                    </div>
                                </div>

                                {/* Hide text title if using the full logo with text, otherwise show it? 
                                    The user's logo has text "SmartFlow Suite". 
                                    So we might want to hide the h1 if the logo is present to avoid duplication.
                                */}
                                {!localLogo && !displayLogo.includes('sfs-logo') && (
                                    <h1
                                        className="text-3xl font-heading font-bold mb-2"
                                        style={{ color: '#F8FAFC' }}
                                    >
                                        SmartFlow Suite
                                    </h1>
                                )}
                            </>
                        );
                    })()}

                    <p style={{ color: '#F8FAFC', opacity: 0.5 }}>{t('login.secureAccess')}</p>
                </div>

                {/* Step 1: Login Form */}
                {!isConnected ? (
                    <div className="space-y-6">
                        <form onSubmit={handleEmailLogin} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#F8FAFC', opacity: 0.6 }}>
                                    Correo Electrónico
                                </label>
                                <div className="relative">
                                    <input
                                        type="email"
                                        value={emailInput}
                                        onChange={(e) => setEmailInput(e.target.value)}
                                        placeholder="tu@correo.com"
                                        className="w-full border rounded-xl py-3 px-4 focus:outline-none transition-all"
                                        style={{
                                            backgroundColor: '#0F172A',
                                            borderColor: 'rgba(255,255,255,0.1)',
                                            color: '#F8FAFC',
                                            '::placeholder': { color: '#F8FAFC', opacity: 0.2 }
                                        }}
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#F8FAFC', opacity: 0.6 }}>
                                    Contraseña
                                </label>
                                <div className="relative">
                                    <input
                                        type="password"
                                        value={passwordInput}
                                        onChange={(e) => setPasswordInput(e.target.value)}
                                        placeholder="••••••••"
                                        className="w-full border rounded-xl py-3 px-4 focus:outline-none transition-all"
                                        style={{
                                            backgroundColor: '#0F172A',
                                            borderColor: 'rgba(255,255,255,0.1)',
                                            color: '#F8FAFC',
                                            '::placeholder': { color: '#F8FAFC', opacity: 0.2 }
                                        }}
                                        required
                                    />
                                </div>
                            </div>

                            {error && !isConnected && (
                                <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 p-3 rounded-lg border border-red-500/20">
                                    <AlertCircle size={16} />
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isLoggingIn || !emailInput || !passwordInput}
                                className="w-full font-bold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                                style={{
                                    backgroundColor: '#C5A059',
                                    color: '#0F172A'
                                }}
                            >
                                {isLoggingIn ? (
                                    <span className="animate-pulse">{t('login.connecting')}</span>
                                ) : (
                                    <>
                                        Iniciar Sesión <ArrowRight size={18} />
                                    </>
                                )}
                            </button>
                        </form>

                        <div className="relative flex items-center py-2">
                            <div className="flex-grow border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}></div>
                            <span className="flex-shrink-0 mx-4 text-xs uppercase" style={{ color: '#F8FAFC', opacity: 0.3 }}>o continúa con</span>
                            <div className="flex-grow border-t" style={{ borderColor: 'rgba(255,255,255,0.1)' }}></div>
                        </div>

                        <div className="rounded-xl border text-center" style={{ borderColor: 'rgba(255,255,255,0.05)' }}>
                            <button
                                onClick={handleGoogleLogin}
                                type="button"
                                disabled={loading || isLoggingIn}
                                className="w-full bg-white text-gray-900 font-bold py-3 px-4 rounded-xl hover:bg-gray-100 transition-all flex items-center justify-center gap-3 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <img src="https://www.google.com/favicon.ico" alt="Google" className="w-5 h-5" />
                                {loading || isLoggingIn ? t('login.connecting') : "Google"}
                            </button>
                        </div>
                    </div>
                ) : (
                    /* Step 2: License Key */
                    <div className="space-y-6">
                        <div className="flex items-center gap-3 bg-green-500/10 border border-green-500/20 p-3 rounded-xl mb-6">
                            <CheckCircle className="text-green-400" size={20} />
                            <p className="text-sm text-green-200">{t('login.googleConnected')}</p>
                        </div>

                        {/* Master Admin Option - Go to Main Panel */}
                        {showMasterOption && (
                            <button
                                onClick={handleGoToMasterPanel}
                                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-bold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-3 shadow-lg mb-4"
                            >
                                <Crown size={20} />
                                {t('login.goToMasterPanel') || 'Ir a Panel Principal (Master Admin)'}
                            </button>
                        )}

                        <form onSubmit={handleLicenseSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider mb-2" style={{ color: '#F8FAFC', opacity: 0.6 }}>
                                    {t('login.accessLicense')}
                                </label>
                                <div className="relative">
                                    <div className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: '#F8FAFC', opacity: 0.3 }}>
                                        <Key size={18} />
                                    </div>
                                    <input
                                        type="text"
                                        value={keyInput}
                                        onChange={(e) => setKeyInput(e.target.value)}
                                        placeholder={t('login.licensePlaceholder')}
                                        className="w-full border rounded-xl py-3 pl-10 pr-4 focus:outline-none transition-all font-mono"
                                        style={{
                                            backgroundColor: '#0F172A',
                                            borderColor: 'rgba(255,255,255,0.1)',
                                            color: '#F8FAFC',
                                            '::placeholder': { color: '#F8FAFC', opacity: 0.2 }
                                        }}
                                    />
                                </div>
                            </div>

                            {error && isConnected && (
                                <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 p-3 rounded-lg border border-red-500/20">
                                    <AlertCircle size={16} />
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isValidating || !keyInput}
                                className="w-full font-bold py-3 px-4 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                                style={{
                                    backgroundColor: '#C5A059',
                                    color: '#0F172A'
                                }}
                            >
                                {isValidating ? (
                                    <span className="animate-pulse">{t('login.validating')}</span>
                                ) : (
                                    <>
                                        {t('login.validateAccess')} <ArrowRight size={18} />
                                    </>
                                )
                                }
                            </button>
                        </form>

                        <div className="text-center mt-4">
                            <p className="text-xs" style={{ color: '#F8FAFC', opacity: 0.3 }}>
                                {t('login.noLicense')} <a href="https://smartflow-suite.com/#pricing" target="_blank" rel="noopener noreferrer" className="hover:underline" style={{ color: '#C5A059' }}>{t('login.getLicense')}</a>
                            </p>
                            <p className="text-xs mt-2" style={{ color: '#F8FAFC', opacity: 0.2 }}>
                                ¿No tienes licencia? <a href="https://app.smartflow-suite.com" className="hover:underline" style={{ color: '#C5A059' }}>Inicia sesión con Google para probar 7 días gratis</a>
                            </p>
                            {/* DEBUG INFO FOR SUPPORT */}
                            {debugLicenseInfo()}
                        </div>
                    </div>
                )}
            </motion.div>
        </div>
    );
};

export default Login;
