import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Info, AlertTriangle, AlertOctagon, X } from 'lucide-react';
import { db } from '../../firebase/config';
import { collection, query, where, orderBy, limit, onSnapshot } from 'firebase/firestore';

/**
 * BroadcastBanner Component
 * Shows global messages sent by Master Admin to all users
 * Supports types: info, warning, alert
 */
const BroadcastBanner = () => {
    const [broadcast, setBroadcast] = useState(null);
    const [dismissed, setDismissed] = useState(false);

    // Listen to active broadcasts in real-time
    useEffect(() => {
        const broadcastsRef = collection(db, 'broadcasts');

        // IMPORTANT: We remove where('active', '==', true) to avoid requiring a composite index 
        // in Firestore when using orderBy. We will filter 'active' in memory.
        const q = query(
            broadcastsRef,
            orderBy('createdAt', 'desc'),
            limit(10) // Get more to be sure we find an active one
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            console.log("📡 Broadcast Snapshot received, docs:", snapshot.size);

            if (!snapshot.empty) {
                const activeBroadcasts = snapshot.docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(b => b.active === true);

                if (activeBroadcasts.length > 0) {
                    const broadcastData = activeBroadcasts[0];
                    const dismissedKey = `broadcast_dismissed_${broadcastData.id}`;

                    if (!localStorage.getItem(dismissedKey)) {
                        setBroadcast(broadcastData);
                        setDismissed(false);
                    } else {
                        setBroadcast(null);
                    }
                } else {
                    setBroadcast(null);
                }
            } else {
                setBroadcast(null);
            }
        }, (error) => {
            console.error('Error listening to broadcasts:', error);
        });

        return () => unsubscribe();
    }, []);

    // Handle dismiss
    const handleDismiss = () => {
        if (broadcast) {
            const dismissedKey = `broadcast_dismissed_${broadcast.id}`;
            localStorage.setItem(dismissedKey, 'true');
        }
        setDismissed(true);
    };

    // Don't render if no broadcast or dismissed
    if (!broadcast || dismissed) return null;

    // Configure styles based on type
    const typeConfig = {
        info: {
            icon: Info,
            bg: 'bg-blue-500/20',
            border: 'border-blue-500/50',
            text: 'text-blue-400',
            iconBg: 'bg-blue-500/20'
        },
        warning: {
            icon: AlertTriangle,
            bg: 'bg-amber-500/20',
            border: 'border-amber-500/50',
            text: 'text-amber-400',
            iconBg: 'bg-amber-500/20'
        },
        alert: {
            icon: AlertOctagon,
            bg: 'bg-red-500/20',
            border: 'border-red-500/50',
            text: 'text-red-400',
            iconBg: 'bg-red-500/20'
        }
    };

    const config = typeConfig[broadcast.type] || typeConfig.info;
    const Icon = config.icon;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-deep/80 backdrop-blur-xl"
            >
                <motion.div
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className={`
                        max-w-lg w-full glass-panel p-10 rounded-[2.5rem] border
                        shadow-2xl relative overflow-hidden
                        ${config.border}
                    `}
                >
                    {/* Background Decorative Glow (From AI Welcome) */}
                    <div className={`absolute -top-24 -right-24 w-64 h-64 rounded-full blur-[100px] opacity-20 ${config.bg}`} />
                    <div className={`absolute -bottom-24 -left-24 w-64 h-64 rounded-full blur-[100px] opacity-10 ${config.bg}`} />

                    <div className="relative z-10 flex flex-col items-center text-center space-y-8">
                        {/* Icon Header (AI Style) */}
                        <motion.div
                            animate={{ scale: [1, 1.05, 1] }}
                            transition={{ duration: 3, repeat: Infinity }}
                            className={`p-6 bg-white/5 rounded-3xl border ${config.border} shadow-2xl relative group`}
                        >
                            <div className={`absolute inset-0 blur-xl rounded-full opacity-20 ${config.bg}`} />
                            <Icon className={config.text} size={48} />
                        </motion.div>

                        <div className="space-y-3">
                            <h2 className={`text-3xl font-bold tracking-tight ${config.text}`}>
                                {broadcast.type === 'info' ? 'Información' :
                                    broadcast.type === 'warning' ? 'Aviso Importante' :
                                        'Alerta del Sistema'}
                            </h2>
                            <p className="text-xs uppercase tracking-[0.2em] text-white/30 font-bold">
                                SmartFlow Suite Intelligence Engine
                            </p>
                        </div>

                        <div className="bg-white/5 p-8 rounded-3xl border border-white/5 w-full">
                            <p className="text-brand-light text-lg leading-relaxed font-medium">
                                {broadcast.message}
                            </p>
                        </div>

                        <div className="w-full space-y-4">
                            <button
                                onClick={handleDismiss}
                                className={`
                                    w-full py-5 rounded-2xl font-bold text-lg transition-all shadow-xl
                                    hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-3
                                    ${broadcast.type === 'alert' ? 'bg-red-500 text-white' : 'bg-white text-brand-deep'}
                                `}
                            >
                                <span>Entendido, Continuar</span>
                                <X size={20} />
                            </button>

                            <p className="text-[10px] uppercase tracking-widest text-white/20 font-bold">
                                Enviado el {new Date(broadcast.createdAt).toLocaleDateString('es-ES')}
                            </p>
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default BroadcastBanner;
