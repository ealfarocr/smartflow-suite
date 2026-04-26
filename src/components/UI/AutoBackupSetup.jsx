import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CloudOff, Shield, CheckCircle, Loader, AlertTriangle, Database, FileSpreadsheet } from 'lucide-react';
import { useGoogle } from '../../context/GoogleContext';
import { useFirebase } from '../../context/FirebaseContext';
import { initializeAutoBackup, getBackupStatus } from '../../services/autoBackupService';
import { isMasterAdmin } from '../../config/masterAdminConfig';

/**
 * AutoBackupSetup Modal
 * Shows when user first logs in without Google Sheets connected
 * Guides them through automatic backup creation
 */
const AutoBackupSetup = ({ onComplete }) => {
    const { isConnected: isGoogleConnected, connect, createNewSheet, saveSetting } = useGoogle();
    const { saveSetting: saveFirebaseSetting, user } = useFirebase();

    const [step, setStep] = useState('check'); // check | setup | connecting | creating | complete | error
    const [error, setError] = useState(null);
    const [sheetInfo, setSheetInfo] = useState(null);
    const [dismissed, setDismissed] = useState(false);

    // Check if backup is needed on mount
    useEffect(() => {
        const status = getBackupStatus();

        // Skip if already configured or master admin
        const isMaster = localStorage.getItem('companyName') === 'SmartFlow Suite' || isMasterAdmin(user?.email);
        if (status.isConfigured || isMaster) {
            setStep('complete');
            setDismissed(true);
            return;
        }

        // Check if user dismissed before
        const dismissedKey = localStorage.getItem('sfs_backup_dismissed');
        if (dismissedKey) {
            const dismissedTime = new Date(dismissedKey).getTime();
            const hoursSince = (Date.now() - dismissedTime) / (1000 * 60 * 60);
            if (hoursSince < 24) {
                setDismissed(true);
                return;
            }
        }

        setStep('setup');
    }, [user]); // Re-run when user loads to catch isMasterAdmin

    // Handle automatic backup setup
    const handleSetup = async () => {
        try {
            setStep('connecting');
            setError(null);

            // If not connected to Google, connect first
            if (!isGoogleConnected) {
                await connect();
            }

            setStep('creating');

            // Create backup sheet
            const result = await initializeAutoBackup({
                createNewSheet,
                connect,
                isGoogleConnected: true,
                saveSetting: saveFirebaseSetting,
                onSuccess: (info) => {
                    console.log('✅ Backup created:', info);
                    setSheetInfo(info);
                },
                onError: (err) => {
                    console.error('❌ Backup error:', err);
                    setError(err.message);
                }
            });

            if (result.success) {
                setStep('complete');
                setTimeout(() => {
                    if (onComplete) onComplete(result);
                }, 2000);
            } else {
                setError(result.error || 'No se pudo crear el respaldo.');
                setStep('error');
            }

        } catch (e) {
            console.error('Setup error:', e);
            setError(e.message);
            setStep('error');
        }
    };

    // Dismiss for 24 hours
    const handleDismiss = () => {
        localStorage.setItem('sfs_backup_dismissed', new Date().toISOString());
        setDismissed(true);
    };

    // Don't render if dismissed or complete
    if (dismissed && step !== 'complete') return null;
    if (step === 'complete') return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
            >
                <motion.div
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className="bg-brand-deep border border-white/10 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden"
                >
                    {/* Header */}
                    <div className="p-6 bg-gradient-to-r from-brand-gold/20 to-orange-500/20 border-b border-white/10">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-brand-gold/20 rounded-xl">
                                <Shield className="text-brand-gold" size={28} />
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-brand-light">
                                    Protege tus Datos
                                </h2>
                                <p className="text-sm text-brand-light/60">
                                    Configuración de Respaldo Automático
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Content based on step */}
                    <div className="p-6">
                        {step === 'setup' && (
                            <>
                                <div className="flex items-start gap-4 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl mb-6">
                                    <AlertTriangle className="text-amber-400 shrink-0 mt-0.5" size={20} />
                                    <div>
                                        <p className="text-sm text-brand-light font-medium mb-1">
                                            ⚠️ Sin respaldo configurado
                                        </p>
                                        <p className="text-xs text-brand-light/60">
                                            Tus datos están solo en Firebase. Te recomendamos activar el respaldo en Google Sheets para mayor seguridad.
                                        </p>
                                    </div>
                                </div>

                                <div className="space-y-3 mb-6">
                                    <div className="flex items-center gap-3 text-brand-light/80">
                                        <Database size={16} className="text-brand-gold" />
                                        <span className="text-sm">Copia de seguridad en Google Drive</span>
                                    </div>
                                    <div className="flex items-center gap-3 text-brand-light/80">
                                        <FileSpreadsheet size={16} className="text-brand-gold" />
                                        <span className="text-sm">Acceso a tus datos en cualquier momento</span>
                                    </div>
                                    <div className="flex items-center gap-3 text-brand-light/80">
                                        <CheckCircle size={16} className="text-brand-gold" />
                                        <span className="text-sm">Sincronización automática</span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-3">
                                    <button
                                        onClick={handleSetup}
                                        className="w-full bg-brand-gold hover:bg-brand-gold/90 text-brand-deep font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all"
                                    >
                                        <Shield size={18} />
                                        Activar Respaldo Automático
                                    </button>
                                    <button
                                        onClick={handleDismiss}
                                        className="w-full bg-transparent border border-white/10 hover:bg-white/5 text-brand-light/60 py-2 px-4 rounded-xl text-sm transition-all"
                                    >
                                        Recordarme después
                                    </button>
                                </div>
                            </>
                        )}

                        {step === 'connecting' && (
                            <div className="text-center py-8">
                                <Loader className="animate-spin text-brand-gold mx-auto mb-4" size={40} />
                                <p className="text-brand-light font-medium">
                                    Conectando con Google...
                                </p>
                                <p className="text-sm text-brand-light/60 mt-2">
                                    Por favor, autoriza el acceso en la ventana emergente
                                </p>
                            </div>
                        )}

                        {step === 'creating' && (
                            <div className="text-center py-8">
                                <Loader className="animate-spin text-brand-gold mx-auto mb-4" size={40} />
                                <p className="text-brand-light font-medium">
                                    Creando hoja de respaldo...
                                </p>
                                <p className="text-sm text-brand-light/60 mt-2">
                                    Esto solo toma unos segundos
                                </p>
                            </div>
                        )}

                        {step === 'complete' && (
                            <div className="text-center py-8">
                                <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <CheckCircle className="text-green-400" size={32} />
                                </div>
                                <p className="text-brand-light font-bold text-lg mb-2">
                                    ¡Respaldo Configurado!
                                </p>
                                <p className="text-sm text-brand-light/60">
                                    Tus datos ahora se respaldarán automáticamente en Google Sheets.
                                </p>
                                {sheetInfo?.url && (
                                    <a
                                        href={sheetInfo.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-brand-gold hover:underline text-sm mt-4 inline-block"
                                    >
                                        Ver hoja de respaldo →
                                    </a>
                                )}
                            </div>
                        )}

                        {step === 'error' && (
                            <div className="text-center py-8">
                                <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <CloudOff className="text-red-400" size={32} />
                                </div>
                                <p className="text-brand-light font-bold text-lg mb-2">
                                    Error al configurar respaldo
                                </p>
                                <p className="text-sm text-red-400 mb-4">
                                    {error}
                                </p>
                                <div className="flex flex-col gap-2">
                                    <button
                                        onClick={handleSetup}
                                        className="w-full bg-brand-gold hover:bg-brand-gold/90 text-brand-deep font-bold py-2 px-4 rounded-xl"
                                    >
                                        Reintentar
                                    </button>
                                    <button
                                        onClick={handleDismiss}
                                        className="text-brand-light/60 text-sm hover:text-brand-light"
                                    >
                                        Continuar sin respaldo
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default AutoBackupSetup;
