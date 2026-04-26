/**
 * BroadcastTab - Global message broadcast component
 * Allows Master Admin to send messages to all businesses
 */
import React, { useState } from 'react';
import Card from '../../../components/UI/Card';
import { MessageCircle, RefreshCw } from 'lucide-react';
import { db } from '../../../firebase/config';
import { doc, setDoc } from 'firebase/firestore';

const BroadcastTab = () => {
    const [broadcastType, setBroadcastType] = useState('info');
    const [broadcastMessage, setBroadcastMessage] = useState('');
    const [isBroadcasting, setIsBroadcasting] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSendBroadcast = async () => {
        if (!broadcastMessage.trim() || isBroadcasting) return;

        // Block UI INSTANTLY to prevent double-clicks
        setIsBroadcasting(true);
        setLoading(true);

        try {
            if (!confirm(`¿Estás seguro de enviar este mensaje a TODOS los negocios?\n\nTipo: ${broadcastType.toUpperCase()}\nMensaje: "${broadcastMessage}"`)) {
                setIsBroadcasting(false);
                setLoading(false);
                return;
            }

            const broadcastId = `broadcast_${Date.now()}`;
            const broadcastData = {
                id: broadcastId,
                type: broadcastType,
                message: broadcastMessage.trim(),
                createdAt: new Date().toISOString(),
                createdBy: 'Master Admin',
                active: true,
                readBy: []
            };

            await setDoc(doc(db, 'broadcasts', broadcastId), broadcastData);

            setBroadcastMessage('');
            setIsBroadcasting(false);
            setLoading(false);

            alert(`✅ Mensaje enviado exitosamente!\n\nTodos los usuarios verán este aviso la próxima vez que accedan a la plataforma.`);
        } catch (err) {
            console.error('Error sending broadcast:', err);
            alert(`❌ Error al enviar mensaje: ${err.message}`);
            setIsBroadcasting(false);
            setLoading(false);
        }
    };

    return (
        <div className="flex justify-center p-8">
            <Card className="w-full max-w-lg p-6 space-y-6">
                <h3 className="text-lg font-bold text-brand-light flex items-center gap-2">
                    <MessageCircle className="text-brand-gold" size={20} /> Enviar Mensaje Global
                </h3>
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-brand-light/60 mb-2">Tipo de Mensaje</label>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setBroadcastType('info')}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg border ${broadcastType === 'info' ? 'bg-blue-500/20 border-blue-500 text-blue-400' : 'border-white/10 text-brand-light/40'}`}
                            >
                                INFO
                            </button>
                            <button
                                onClick={() => setBroadcastType('warning')}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg border ${broadcastType === 'warning' ? 'bg-yellow-500/20 border-yellow-500 text-yellow-400' : 'border-white/10 text-brand-light/40'}`}
                            >
                                AVISO
                            </button>
                            <button
                                onClick={() => setBroadcastType('alert')}
                                className={`flex-1 py-2 text-xs font-bold rounded-lg border ${broadcastType === 'alert' ? 'bg-red-500/20 border-red-500 text-red-400' : 'border-white/10 text-brand-light/40'}`}
                            >
                                ALERTA
                            </button>
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-brand-light/60 mb-2 font-mono uppercase tracking-widest">Contenido del Mensaje</label>
                        <textarea
                            autoFocus
                            value={broadcastMessage}
                            onChange={e => setBroadcastMessage(e.target.value)}
                            className="w-full bg-white border border-white/10 rounded-2xl p-6 text-brand-deep h-40 focus:border-brand-gold/50 outline-none resize-none relative z-10 cursor-text text-base font-medium"
                            placeholder="Escribe aquí el anuncio para todos los negocios..."
                        />
                    </div>
                    <button
                        onClick={handleSendBroadcast}
                        disabled={!broadcastMessage.trim() || loading}
                        className={`w-full py-4 font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 ${!broadcastMessage.trim() || loading ? 'bg-white/5 text-brand-light/20 cursor-not-allowed' : 'bg-brand-gold text-brand-deep hover:bg-brand-gold/90 shadow-brand-gold/20'}`}
                    >
                        {loading ? <RefreshCw size={18} className="animate-spin" /> : <MessageCircle size={18} />}
                        {loading ? 'Enviando...' : 'Enviar Transmisión'}
                    </button>
                </div>
            </Card>
        </div>
    );
};

export default BroadcastTab;
