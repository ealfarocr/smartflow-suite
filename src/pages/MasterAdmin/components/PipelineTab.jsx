/**
 * PipelineTab - Kanban-style pipeline for client management
 * Shows clients organized by plan type
 */
import React from 'react';
import { Kanban, GripVertical, Crown, Users, Star } from 'lucide-react';
import { PRICING } from '../../../config/masterAdminConfig';

const PipelineTab = ({ licenses }) => {
    // Filter functions
    const getProspects = () => licenses.filter(l => l.plan?.toLowerCase() === 'prospecto' || l.plan?.toLowerCase() === 'trial' || l.plan?.toLowerCase() === 'basic' || l.status === 'ACTIVE');
    const getProClients = () => licenses.filter(l => l.plan?.toLowerCase() === 'pro');
    const getTeamsClients = () => licenses.filter(l => l.plan?.toLowerCase() === 'teams');
    const getSociosClients = () => licenses.filter(l => l.plan?.toLowerCase() === 'socios' || l.plan?.toLowerCase() === 'multi');

    const ClientCard = ({ client, colorClass, borderClass, icon: Icon }) => (
        <div className={`bg-brand-deep/50 rounded-lg p-3 border ${borderClass} cursor-pointer transition-all group`}>
            <div className="flex items-center gap-2 mb-2">
                <GripVertical size={14} className="text-white/20 group-hover:text-white/40" />
                <span className="text-sm font-medium text-brand-light truncate">{client.companyName || client.owner}</span>
            </div>
            <p className="text-xs text-brand-light/50 truncate">{client.ownerEmail || client.owner}</p>
            <div className="flex items-center justify-between text-[10px] uppercase font-bold text-brand-light/40 mt-3 pt-3 border-t border-brand-light/5 relative z-20">
                <span className="flex items-center gap-1.5 
                  group-hover:text-amber-400/90 transition-colors duration-300">
                    {(() => {
                        const plan = client.plan?.toLowerCase();
                        if (plan === 'trial') return 'Trial Activo';
                        if (plan === 'owner') return 'Admin';
                        return PRICING[plan] > 0 ? `$${PRICING[plan]} USD` : 'Partner';
                    })()}
                </span>
                <Icon size={12} className={colorClass} />
            </div>
        </div>
    );

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-xl font-bold text-brand-light flex items-center gap-2">
                        <Kanban className="text-brand-gold" size={24} />
                        Pipeline de Clientes SFS
                    </h3>
                    <p className="text-sm text-brand-light/50 mt-1">Gestiona tus clientes por etapa de plan</p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="text-xs text-brand-light/40">
                        {licenses.filter(l => l.status === 'USED' || l.status === 'ACTIVE').length} clientes activos
                    </span>
                </div>
            </div>

            {/* Kanban Board */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* PROSPECTO Column */}
                <div className="bg-slate-800/50 rounded-xl border border-white/5 p-4 min-h-[400px]">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-slate-400"></div>
                            <span className="text-sm font-bold text-slate-400">GRATIS (Trial)</span>
                        </div>
                        <span className="text-xs bg-slate-500/20 text-slate-400 px-2 py-0.5 rounded-full">
                            {getProspects().length}
                        </span>
                    </div>
                    <div className="space-y-3">
                        {getProspects().slice(0, 5).map(client => (
                            <ClientCard
                                key={client.id}
                                client={client}
                                colorClass="text-gray-400/70"
                                borderClass="border-white/5 hover:border-gray-400/30"
                                icon={Crown}
                            />
                        ))}
                    </div>
                </div>

                {/* PRO Column */}
                <div className="bg-amber-900/20 rounded-xl border border-amber-500/20 p-4 min-h-[400px]">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-amber-400"></div>
                            <span className="text-sm font-bold text-amber-400">PRO</span>
                        </div>
                        <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">
                            {getProClients().length}
                        </span>
                    </div>
                    <div className="space-y-3">
                        {getProClients().map(client => (
                            <ClientCard
                                key={client.id}
                                client={client}
                                colorClass="text-amber-400/70"
                                borderClass="border-amber-500/20 hover:border-amber-400/50"
                                icon={Crown}
                            />
                        ))}
                    </div>
                </div>

                {/* TEAMS Column */}
                <div className="bg-purple-900/20 rounded-xl border border-purple-500/20 p-4 min-h-[400px]">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-purple-400"></div>
                            <span className="text-sm font-bold text-purple-400">TEAMS</span>
                        </div>
                        <span className="text-xs bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded-full">
                            {getTeamsClients().length}
                        </span>
                    </div>
                    <div className="space-y-3">
                        {getTeamsClients().map(client => (
                            <ClientCard
                                key={client.id}
                                client={client}
                                colorClass="text-purple-400/70"
                                borderClass="border-purple-500/20 hover:border-purple-400/50"
                                icon={Users}
                            />
                        ))}
                    </div>
                </div>

                {/* SOCIOS Column */}
                <div className="bg-emerald-900/20 rounded-xl border border-emerald-500/20 p-4 min-h-[400px]">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                            <span className="text-sm font-bold text-emerald-400">SOCIOS</span>
                        </div>
                        <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">
                            {getSociosClients().length}
                        </span>
                    </div>
                    <div className="space-y-3">
                        {getSociosClients().map(client => (
                            <ClientCard
                                key={client.id}
                                client={client}
                                colorClass="text-emerald-400/70"
                                borderClass="border-emerald-500/20 hover:border-emerald-400/50"
                                icon={Star}
                            />
                        ))}
                    </div>
                </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap gap-4 justify-center text-xs text-brand-light/40 pt-4 border-t border-white/5">
                <span>💡 Arrastra clientes entre columnas para actualizar su plan</span>
            </div>
        </div>
    );
};

export default PipelineTab;
