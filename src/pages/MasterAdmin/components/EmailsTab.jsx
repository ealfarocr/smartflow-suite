/**
 * EmailsTab - Email log and history
 * Shows all system emails sent (welcome, notifications, etc.)
 */
import React, { useState } from 'react';
import Card from '../../../components/UI/Card';
import { Mail, Send, CheckCircle, XCircle, Eye, Clock, AlertTriangle, Search } from 'lucide-react';
import { DEMO_EMAILS } from '../data/demoData';

const EmailsTab = ({ realEmails = [] }) => {
    const [showDemo, setShowDemo] = useState(true);
    const [filter, setFilter] = useState('all');

    const emails = showDemo ? DEMO_EMAILS : realEmails;

    const filteredEmails = filter === 'all'
        ? emails
        : emails.filter(e => e.type === filter);

    const getTypeLabel = (type) => {
        const types = {
            welcome: { label: 'Bienvenida', color: 'bg-green-500/20 text-green-400' },
            notification: { label: 'Notificación', color: 'bg-blue-500/20 text-blue-400' },
            refund_confirmation: { label: 'Reembolso', color: 'bg-red-500/20 text-red-400' },
            reminder: { label: 'Recordatorio', color: 'bg-yellow-500/20 text-yellow-400' }
        };
        return types[type] || { label: type, color: 'bg-gray-500/20 text-gray-400' };
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleDateString('es-ES', {
            day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        });
    };

    // Stats
    const totalSent = emails.length;
    const delivered = emails.filter(e => e.status === 'delivered').length;
    const opened = emails.filter(e => e.openedAt).length;
    const openRate = totalSent > 0 ? ((opened / totalSent) * 100).toFixed(0) : 0;

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Demo Toggle */}
            {showDemo && (
                <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-yellow-400" />
                        <span className="text-sm text-yellow-400 font-medium">Mostrando emails de demostración</span>
                    </div>
                    <button onClick={() => setShowDemo(false)} className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs font-bold rounded-lg">
                        Ocultar Demo
                    </button>
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-4 gap-4">
                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <Send size={20} className="text-blue-400" />
                        <div>
                            <p className="text-2xl font-bold text-white">{totalSent}</p>
                            <p className="text-xs text-brand-light/40">Enviados</p>
                        </div>
                    </div>
                </Card>
                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <CheckCircle size={20} className="text-green-400" />
                        <div>
                            <p className="text-2xl font-bold text-white">{delivered}</p>
                            <p className="text-xs text-brand-light/40">Entregados</p>
                        </div>
                    </div>
                </Card>
                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <Eye size={20} className="text-purple-400" />
                        <div>
                            <p className="text-2xl font-bold text-white">{opened}</p>
                            <p className="text-xs text-brand-light/40">Abiertos</p>
                        </div>
                    </div>
                </Card>
                <Card className="p-4">
                    <div className="flex items-center gap-3">
                        <Mail size={20} className="text-cyan-400" />
                        <div>
                            <p className="text-2xl font-bold text-white">{openRate}%</p>
                            <p className="text-xs text-brand-light/40">Tasa Apertura</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex gap-2 flex-wrap">
                {['all', 'welcome', 'notification', 'refund_confirmation'].map(f => (
                    <button
                        key={f}
                        onClick={() => setFilter(f)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${filter === f ? 'bg-brand-gold text-brand-deep' : 'bg-white/5 text-brand-light/60'
                            }`}
                    >
                        {f === 'all' ? 'Todos' : getTypeLabel(f).label}
                    </button>
                ))}
            </div>

            {/* Email Table */}
            <Card className="overflow-hidden p-0">
                <table className="w-full text-left">
                    <thead className="bg-brand-deep/50 border-b border-white/5">
                        <tr className="text-xs uppercase text-brand-light/40">
                            <th className="p-4 font-bold">Tipo</th>
                            <th className="p-4 font-bold">Destinatario</th>
                            <th className="p-4 font-bold">Asunto</th>
                            <th className="p-4 font-bold">Enviado</th>
                            <th className="p-4 font-bold">Abierto</th>
                            <th className="p-4 font-bold">Estado</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredEmails.map(email => {
                            const typeInfo = getTypeLabel(email.type);
                            return (
                                <tr key={email.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4">
                                        <span className={`px-2 py-1 text-xs font-bold rounded ${typeInfo.color}`}>
                                            {typeInfo.label}
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm text-brand-light/80">{email.to}</td>
                                    <td className="p-4 text-sm text-brand-light truncate max-w-xs">{email.subject}</td>
                                    <td className="p-4 text-xs text-brand-light/40">{formatDate(email.sentAt)}</td>
                                    <td className="p-4 text-xs">
                                        {email.openedAt ? (
                                            <span className="text-green-400 flex items-center gap-1">
                                                <Eye size={12} /> {formatDate(email.openedAt)}
                                            </span>
                                        ) : (
                                            <span className="text-brand-light/40">Sin abrir</span>
                                        )}
                                    </td>
                                    <td className="p-4">
                                        <span className={`flex items-center gap-1 text-xs ${email.status === 'delivered' ? 'text-green-400' : 'text-red-400'
                                            }`}>
                                            {email.status === 'delivered' ? <CheckCircle size={12} /> : <XCircle size={12} />}
                                            {email.status === 'delivered' ? 'Entregado' : 'Fallido'}
                                        </span>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </Card>
        </div>
    );
};

export default EmailsTab;
