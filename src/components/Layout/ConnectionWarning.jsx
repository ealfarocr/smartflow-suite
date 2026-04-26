import React, { useState, useEffect } from 'react';
import { useFirebase } from '../../context/FirebaseContext';
import { useGoogle } from '../../context/GoogleContext'; // Import useGoogle
import { useLicense } from '../../context/LicenseContext';
import { WifiOff, AlertTriangle, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import Button from '../UI/Button';
import { useLocation, useNavigate } from 'react-router-dom';

const ConnectionWarning = () => {
    // Treat Firebase as always initialized for now, error handling done in Context
    const { isConnected: isFirebaseConnected, error } = useFirebase();
    const { isConnected: isGoogleConnected, connect: connectGoogle, isInitialized: isGoogleInitialized } = useGoogle(); // NEW
    const { licenseStatus } = useLicense();
    const isInitialized = true;
    const connect = () => window.location.reload();
    const [isVisible, setIsVisible] = useState(false);
    const [showSheetWarning, setShowSheetWarning] = useState(false); // NEW
    const location = useLocation();
    const navigate = useNavigate();

    useEffect(() => {
        const isIntegrationsPage = location.pathname === '/integrations';
        const isSettingsPage = location.pathname === '/settings'; // Added Settings Page check

        // 1. CRITICAL: Firebase Connection
        if (isInitialized && !isFirebaseConnected && !isIntegrationsPage && licenseStatus !== 'valid') {
            setIsVisible(true);
            setShowSheetWarning(false); // Critical overrides warning
        }
        // 2. WARNING: Google Sheets Connection (Backups)
        // Show if Firebase IS connected, but Google IS NOT, and we are not already fixing it
        else if (isFirebaseConnected && isGoogleInitialized && !isGoogleConnected && !isSettingsPage) {
            setIsVisible(false);
            setShowSheetWarning(true);
        }
        else {
            setIsVisible(false);
            setShowSheetWarning(false);
        }
    }, [isFirebaseConnected, isGoogleConnected, isGoogleInitialized, licenseStatus, location.pathname]);

    const handleConnect = () => {
        connect();
    };

    const handleGoogleConnect = () => {
        connectGoogle();
        // We don't close immediately; wait for connection status to change to true
    };

    const handleGoToIntegrations = () => {
        setIsVisible(false);
        navigate('/integrations');
    };

    const handleGoToSettings = () => {
        setShowSheetWarning(false);
        navigate('/settings');
    };

    return (
        <AnimatePresence>
            {/* CRITICAL FIREBASE WARNING */}
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
                >
                    <motion.div
                        initial={{ scale: 0.9, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        exit={{ scale: 0.9, y: 20 }}
                        className="bg-brand-deep border border-red-500/50 rounded-xl shadow-[0_0_50px_rgba(239,68,68,0.3)] max-w-md w-full overflow-hidden"
                    >
                        <div className="bg-red-500/20 p-8 flex flex-col items-center text-center border-b border-red-500/20">
                            <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center mb-6 text-red-500 animate-pulse">
                                <WifiOff size={40} />
                            </div>
                            <h3 className="text-2xl font-bold text-white mb-3">¡Conexión Perdida!</h3>
                            <p className="text-brand-light/90 text-sm mb-6 leading-relaxed">
                                El sistema se ha bloqueado por seguridad para evitar la pérdida de datos.
                                <br /><br />
                                <strong>No se detecta conexión con Firebase.</strong>
                            </p>

                            {error && (
                                <div className="bg-red-950/50 border border-red-500/30 p-4 rounded-lg text-xs text-red-200 w-full text-left flex items-start gap-3 mb-4">
                                    <AlertTriangle size={18} className="shrink-0 mt-0.5 text-red-400" />
                                    <span>{error.message || JSON.stringify(error)}</span>
                                </div>
                            )}
                        </div>

                        <div className="p-6 bg-brand-deep flex flex-col gap-3">
                            <Button
                                onClick={handleConnect}
                                className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-4 text-lg justify-center shadow-lg shadow-red-900/20"
                            >
                                {error ? 'Reintentar Conexión' : 'Reconectar Ahora'}
                            </Button>

                            <Button
                                onClick={handleGoToIntegrations}
                                variant="secondary"
                                className="w-full border-white/10 text-slate-400 hover:text-white justify-center"
                            >
                                <Settings size={16} className="mr-2" />
                                Ir a Configuración
                            </Button>
                        </div>
                    </motion.div>
                </motion.div>
            )}

            {/* GOOGLE SHEETS BACKUP WARNING */}
            {showSheetWarning && (
                <motion.div
                    initial={{ opacity: 0, y: 50 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 50 }}
                    className="fixed bottom-6 right-6 z-[90] max-w-sm w-full"
                >
                    <div className="bg-brand-deep border border-brand-gold shadow-2xl rounded-xl overflow-hidden relative">
                        {/* Header */}
                        <div className="bg-brand-gold/10 p-4 flex items-center gap-3 border-b border-brand-gold/20">
                            <div className="bg-brand-gold text-brand-deep rounded-full p-2 animate-bounce">
                                <AlertTriangle size={20} />
                            </div>
                            <div>
                                <h4 className="font-bold text-brand-light">Respaldos Desactivados</h4>
                                <p className="text-[10px] text-brand-light/60">Tu Excel no se está actualizando</p>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="p-4">
                            <p className="text-sm text-brand-light/80 mb-4 leading-snug">
                                Para garantizar que tengas una copia de tus datos, necesitas conectar tu cuenta de Google.
                            </p>

                            <div className="flex gap-2">
                                <Button
                                    onClick={handleGoogleConnect}
                                    className="flex-1 bg-brand-gold text-brand-deep font-bold text-sm justify-center py-2"
                                >
                                    Conectar Ahora
                                </Button>
                                <Button
                                    onClick={handleGoToSettings}
                                    variant="secondary"
                                    className="px-3 border-white/10 text-brand-light/50 hover:text-brand-light"
                                    title="Ir a Configuración"
                                >
                                    <Settings size={16} />
                                </Button>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default ConnectionWarning;
