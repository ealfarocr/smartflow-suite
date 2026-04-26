/**
 * MetricsCards - Dashboard metrics display component
 * Shows LTV, active users, top plan, and churn rate
 */
import React from 'react';
import Card from '../../../components/UI/Card';
import { TrendingUp, Users, Crown, XCircle } from 'lucide-react';

const MetricsCards = ({ metrics }) => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-4 duration-500">
            {/* LTV Card */}
            <Card className="relative overflow-hidden group border-cyan-500/30">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity text-cyan-400 font-bold tracking-tighter uppercase text-6xl select-none pointer-events-none">SFS</div>
                <div className="p-2">
                    <p className="text-brand-light/60 text-xs uppercase font-bold tracking-wider mb-1">Ingresos Totales (LTV)</p>
                    <h3 className="text-3xl font-bold text-white">${metrics.mrr.toLocaleString()}</h3>
                    <p className="text-brand-light/40 text-xs flex items-center gap-1 mt-2 font-medium">
                        <TrendingUp size={12} className="text-cyan-400" /> Acumulado histórico SFS
                    </p>
                </div>
            </Card>

            {/* Active Users Card */}
            <Card className="relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Users size={64} /></div>
                <div className="p-2">
                    <p className="text-brand-light/60 text-xs uppercase font-bold tracking-wider mb-1">Usuarios Activos</p>
                    <h3 className="text-3xl font-bold text-white">{metrics.activeSubs}</h3>
                    <p className="text-brand-light/40 text-xs mt-2">de {metrics.totalSuscribableUsers} clientes registrados</p>
                </div>
            </Card>

            {/* Top Plan Card */}
            <Card className="relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity"><Crown size={64} /></div>
                <div className="p-2">
                    <p className="text-brand-light/60 text-xs uppercase font-bold tracking-wider mb-1">Plan Más Vendido</p>
                    <h3 className="text-xl font-bold text-white">{metrics.topPlan}</h3>
                    <p className="text-brand-gold text-xs mt-2 font-medium">
                        {metrics.topPlanPercentage}% de las ventas
                    </p>
                </div>
            </Card>

            {/* Signals Today Card */}
            <Card className="relative overflow-hidden group border-purple-500/30">
                <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity text-purple-400 font-bold tracking-tighter uppercase text-6xl select-none pointer-events-none">LIVE</div>
                <div className="p-2">
                    <p className="text-brand-light/60 text-xs uppercase font-bold tracking-wider mb-1">Señales Hoy</p>
                    <h3 className="text-3xl font-bold text-white">{metrics.signalsToday || 0}</h3>
                    <p className="text-brand-light/40 text-xs flex items-center gap-1 mt-2 font-medium">
                        <TrendingUp size={12} className="text-purple-400" /> Nuevos prospectos globales
                    </p>
                </div>
            </Card>
        </div>
    );
};

export default MetricsCards;
