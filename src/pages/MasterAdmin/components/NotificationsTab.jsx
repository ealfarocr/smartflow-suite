/**
 * NotificationsTab - Manage active broadcasts
 * Shows current notifications and allows management
 */
import React, { useState, useEffect } from 'react';
import Card from '../../../components/UI/Card';
import { Bell, Trash2, Eye, EyeOff, Plus, AlertTriangle, Info, AlertCircle } from 'lucide-react';
import { db } from '../../../firebase/config';
import { collection, getDocs, doc, updateDoc, deleteDoc } from 'firebase/firestore';

const NotificationsTab = () => {
    const [broadcasts, setBroadcasts] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchBroadcasts();
    }, []);

    const fetchBroadcasts = async () => {
        try {
            const snapshot = await getDocs(collection(db, 'broadcasts'));
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setBroadcasts(data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
        } catch (error) {
            console.error('Error fetching broadcasts:', error);
        } finally {
            setLoading(false);
        }
    };

    const toggleActive = async (broadcast) => {
        try {
            await updateDoc(doc(db, 'broadcasts', broadcast.id), {
                active: !broadcast.active
            });
            setBroadcasts(prev => prev.map(b =>
                b.id === broadcast.id ? { ...b, active: !b.active } : b
            ));
        } catch (error) {
            alert('Error: ' + error.message);
        }
    };

    const deleteBroadcast = async (broadcast) => {
        if (confirm(`¿Eliminar este mensaje?\n\n"${broadcast.message.substring(0, 50)}..."`)) {
            try {
                await deleteDoc(doc(db, 'broadcasts', broadcast.id));
                setBroadcasts(prev => prev.filter(b => b.id !== broadcast.id));
            } catch (error) {
                alert('Error: ' + error.message);
            }
        }
    };

    const getTypeIcon = (type) => {
        switch (type) {
            case 'info': return <Info size={16} className="text-blue-400" />;
            case 'warning': return <AlertTriangle size={16} className="text-yellow-400" />;
            case 'alert': return <AlertCircle size={16} className="text-red-400" />;
            default: return <Bell size={16} className="text-gray-400" />;
        }
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString('es-ES', {
            day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-gold/20 rounded-lg">
                        <Bell size={20} className="text-brand-gold" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-brand-light">Notificaciones Activas</h3>
                        <p className="text-xs text-brand-light/40">Gestiona los mensajes enviados a clientes</p>
                    </div>
                </div>
                <a href="#/master-admin/broadcast" className="px-4 py-2 bg-brand-gold text-brand-deep rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-brand-gold/90 transition-colors">
                    <Plus size={16} /> Nueva
                </a>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <Card className="p-4">
                    <p className="text-2xl font-bold text-white">{broadcasts.length}</p>
                    <p className="text-xs text-brand-light/40">Total enviados</p>
                </Card>
                <Card className="p-4">
                    <p className="text-2xl font-bold text-green-400">{broadcasts.filter(b => b.active).length}</p>
                    <p className="text-xs text-brand-light/40">Activos ahora</p>
                </Card>
                <Card className="p-4">
                    <p className="text-2xl font-bold text-brand-light/40">{broadcasts.filter(b => !b.active).length}</p>
                    <p className="text-xs text-brand-light/40">Ocultos</p>
                </Card>
            </div>

            {/* Broadcasts List */}
            <Card className="p-0 overflow-hidden">
                {loading ? (
                    <div className="p-8 text-center text-brand-light/40">Cargando...</div>
                ) : broadcasts.length === 0 ? (
                    <div className="p-8 text-center">
                        <Bell size={32} className="mx-auto mb-2 text-brand-light/20" />
                        <p className="text-brand-light/40">No hay notificaciones enviadas</p>
                    </div>
                ) : (
                    <div className="divide-y divide-white/5">
                        {broadcasts.map(broadcast => (
                            <div key={broadcast.id} className={`p-4 flex items-start gap-4 ${!broadcast.active ? 'opacity-50' : ''}`}>
                                {/* Type Icon */}
                                <div className="p-2 bg-white/5 rounded-lg flex-shrink-0">
                                    {getTypeIcon(broadcast.type)}
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm text-brand-light">{broadcast.message}</p>
                                    <p className="text-xs text-brand-light/40 mt-1">
                                        Enviado: {formatDate(broadcast.createdAt)}
                                    </p>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-2 flex-shrink-0">
                                    <button
                                        onClick={() => toggleActive(broadcast)}
                                        className={`p-2 rounded-lg transition-colors ${broadcast.active
                                                ? 'bg-green-500/10 text-green-400 hover:bg-green-500/20'
                                                : 'bg-white/5 text-brand-light/40 hover:bg-white/10'
                                            }`}
                                        title={broadcast.active ? 'Ocultar' : 'Mostrar'}
                                    >
                                        {broadcast.active ? <Eye size={16} /> : <EyeOff size={16} />}
                                    </button>
                                    <button
                                        onClick={() => deleteBroadcast(broadcast)}
                                        className="p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500/20 transition-colors"
                                        title="Eliminar"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
};

export default NotificationsTab;
