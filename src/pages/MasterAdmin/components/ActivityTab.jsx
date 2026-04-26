/**
 * ActivityTab - Real-time activity feed
 * Shows recent actions from all businesses
 */
import React, { useState } from 'react';
import Card from '../../../components/UI/Card';
import { Activity, UserPlus, DollarSign, Home, LogIn, AlertTriangle, RefreshCw } from 'lucide-react';
import { DEMO_ACTIVITY } from '../data/demoData';

const ActivityTab = ({ realActivity = [] }) => {
    // Default to real data if we have it
    const [showDemo, setShowDemo] = useState(realActivity.length === 0);

    const activities = showDemo ? DEMO_ACTIVITY : realActivity;

    const getActivityIcon = (type) => {
        const icons = {
            lead_created: <UserPlus size={16} className="text-blue-400" />,
            sale_closed: <DollarSign size={16} className="text-green-400" />,
            property_added: <Home size={16} className="text-purple-400" />,
            login: <LogIn size={16} className="text-cyan-400" />
        };
        return icons[type] || <Activity size={16} className="text-gray-400" />;
    };

    const getActivityColor = (type) => {
        const colors = {
            lead_created: 'border-blue-500/30 bg-blue-500/5',
            sale_closed: 'border-green-500/30 bg-green-500/5',
            property_added: 'border-purple-500/30 bg-purple-500/5',
            login: 'border-cyan-500/30 bg-cyan-500/5'
        };
        return colors[type] || 'border-white/10';
    };

    const formatTime = (dateStr) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);

        if (diffMins < 1) return 'Ahora mismo';
        if (diffMins < 60) return `Hace ${diffMins}m`;
        if (diffHours < 24) return `Hace ${diffHours}h`;
        return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Demo Toggle */}
            {showDemo && (
                <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-yellow-400" />
                        <span className="text-sm text-yellow-400 font-medium">Mostrando actividad de demostración</span>
                    </div>
                    <button onClick={() => setShowDemo(false)} className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs font-bold rounded-lg">
                        Ocultar Demo
                    </button>
                </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-gold/20 rounded-lg">
                        <Activity size={20} className="text-brand-gold" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-brand-light">Actividad en Tiempo Real</h3>
                        <p className="text-xs text-brand-light/40">Acciones de todos los negocios</p>
                    </div>
                </div>
                <button className="p-2 bg-white/5 rounded-lg hover:bg-white/10 transition-colors">
                    <RefreshCw size={16} className="text-brand-light/60" />
                </button>
            </div>

            {/* Activity Feed */}
            <Card className="p-0 overflow-hidden">
                <div className="divide-y divide-white/5">
                    {activities.length === 0 ? (
                        <div className="p-8 text-center text-brand-light/40">
                            <Activity size={32} className="mx-auto mb-2 opacity-50" />
                            <p>No hay actividad registrada</p>
                        </div>
                    ) : (
                        activities.map(activity => (
                            <div
                                key={activity.id}
                                className={`p-4 flex items-start gap-4 border-l-2 ${getActivityColor(activity.type)}`}
                            >
                                {/* Icon */}
                                <div className="p-2 bg-white/5 rounded-lg flex-shrink-0">
                                    {getActivityIcon(activity.type)}
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm text-brand-light">
                                        <span className="font-bold">{activity.user}</span>
                                        <span className="text-brand-light/60"> • </span>
                                        <span className="text-brand-light/60">{activity.company}</span>
                                    </p>
                                    <p className="text-sm text-brand-light/80 mt-1">{activity.description}</p>
                                </div>

                                {/* Time */}
                                <span className="text-xs text-brand-light/40 flex-shrink-0">
                                    {formatTime(activity.timestamp)}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </Card>
        </div>
    );
};

export default ActivityTab;
