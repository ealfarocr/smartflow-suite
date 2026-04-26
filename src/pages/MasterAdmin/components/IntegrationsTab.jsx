/**
 * IntegrationsTab - Integration status dashboard
 * Shows connection status for all external services
 */
import React from 'react';
import Card from '../../../components/UI/Card';
import { Link2, Database, Table, CreditCard, MessageCircle, Activity, CheckCircle, XCircle, AlertTriangle, RefreshCw } from 'lucide-react';
import { INTEGRATIONS } from '../data/demoData';

const IntegrationsTab = () => {
    const getStatusBadge = (status) => {
        switch (status) {
            case 'connected':
                return { icon: CheckCircle, text: 'Conectado', color: 'text-green-400 bg-green-500/10' };
            case 'error':
                return { icon: XCircle, text: 'Error', color: 'text-red-400 bg-red-500/10' };
            case 'not_configured':
                return { icon: AlertTriangle, text: 'No Configurado', color: 'text-yellow-400 bg-yellow-500/10' };
            default:
                return { icon: AlertTriangle, text: 'Desconocido', color: 'text-gray-400 bg-gray-500/10' };
        }
    };

    const getIcon = (iconName) => {
        const icons = {
            database: Database,
            table: Table,
            'credit-card': CreditCard,
            'message-circle': MessageCircle,
            activity: Activity
        };
        const Icon = icons[iconName] || Link2;
        return <Icon size={24} />;
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return 'Nunca';
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);

        if (diffMins < 60) return `Hace ${diffMins}m`;
        if (diffHours < 24) return `Hace ${diffHours}h`;
        return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    };

    const connectedCount = INTEGRATIONS.filter(i => i.status === 'connected').length;
    const totalCount = INTEGRATIONS.length;

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-cyan-500/20 rounded-lg">
                        <Link2 size={20} className="text-cyan-400" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-brand-light">Integraciones</h3>
                        <p className="text-xs text-brand-light/40">Estado de conexiones externas</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-white/5 rounded-lg">
                    <div className={`w-2 h-2 rounded-full ${connectedCount === totalCount ? 'bg-green-400' : 'bg-yellow-400'}`} />
                    <span className="text-sm text-brand-light/60">
                        {connectedCount}/{totalCount} activas
                    </span>
                </div>
            </div>

            {/* Integration Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {INTEGRATIONS.map(integration => {
                    const status = getStatusBadge(integration.status);
                    const StatusIcon = status.icon;

                    return (
                        <Card key={integration.id} className="p-5">
                            <div className="flex items-start justify-between">
                                {/* Left side */}
                                <div className="flex items-start gap-4">
                                    <div className={`p-3 rounded-xl ${integration.status === 'connected' ? 'bg-cyan-500/20 text-cyan-400' :
                                            integration.status === 'error' ? 'bg-red-500/20 text-red-400' :
                                                'bg-white/10 text-brand-light/40'
                                        }`}>
                                        {getIcon(integration.icon)}
                                    </div>
                                    <div>
                                        <h4 className="font-bold text-brand-light">{integration.name}</h4>
                                        <p className="text-xs text-brand-light/40">{integration.description}</p>
                                        <p className="text-xs text-brand-light/40 mt-2">
                                            Última sync: {formatDate(integration.lastSync)}
                                        </p>
                                    </div>
                                </div>

                                {/* Status Badge */}
                                <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-xs font-bold ${status.color}`}>
                                    <StatusIcon size={12} />
                                    {status.text}
                                </div>
                            </div>

                            {/* Action Button */}
                            {integration.status === 'not_configured' && (
                                <button className="mt-4 w-full py-2 bg-cyan-500/10 text-cyan-400 rounded-lg text-sm font-bold hover:bg-cyan-500/20 transition-colors flex items-center justify-center gap-2">
                                    <Link2 size={14} /> Configurar
                                </button>
                            )}
                            {integration.status === 'connected' && (
                                <button className="mt-4 w-full py-2 bg-white/5 text-brand-light/60 rounded-lg text-sm font-medium hover:bg-white/10 transition-colors flex items-center justify-center gap-2">
                                    <RefreshCw size={14} /> Sincronizar
                                </button>
                            )}
                        </Card>
                    );
                })}
            </div>
        </div>
    );
};

export default IntegrationsTab;
