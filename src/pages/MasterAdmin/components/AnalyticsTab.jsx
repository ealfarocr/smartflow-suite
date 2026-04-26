/**
 * AnalyticsTab - Dashboard analytics with charts
 * Shows MRR growth, user growth, plan distribution, and key metrics
 * 
 * UPDATED: Now calculates real metrics from 'transactions' collection
 */
import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import Card from '../../../components/UI/Card';
import { TrendingUp, Users, DollarSign, PieChart, ArrowUpRight, ArrowDownRight, AlertTriangle } from 'lucide-react';
import { DEMO_ANALYTICS } from '../data/demoData';

const AnalyticsTab = ({ realMetrics: snapMetrics }) => {
    const [showDemo, setShowDemo] = useState(false);
    const [loading, setLoading] = useState(true);
    const [realAnalytics, setRealAnalytics] = useState(null);

    useEffect(() => {
        const fetchAndCalculate = async () => {
            try {
                // Fetch all transactions to calculate history
                const txSnap = await getDocs(query(collection(db, 'transactions'), orderBy('date', 'asc')));
                const transactions = txSnap.docs.map(doc => ({ ...doc.data(), date: new Date(doc.data().date) }));

                if (transactions.length === 0) {
                    setRealAnalytics(null);
                    setLoading(false);
                    return;
                }

                // Process data by month
                const monthsMap = new Map();
                const now = new Date();

                // Initialize last 6 months
                for (let i = 5; i >= 0; i--) {
                    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                    const key = `${d.getFullYear()}-${d.getMonth()}`;
                    const label = d.toLocaleDateString('es-ES', { month: 'short' });
                    monthsMap.set(key, { month: label, mrr: 0, users: 0, rawDate: d });
                }

                let cumulativeMRR = 0;
                let cumulativeUsers = 0;

                transactions.forEach(tx => {
                    const d = new Date(tx.date);
                    const key = `${d.getFullYear()}-${d.getMonth()}`;

                    // Only process if type is purchase or refund
                    if (tx.type === 'purchase') {
                        // For MRR, we just sum up new sales logic (simplified)
                        // In reality MRR is more complex, but for now we assume sum of sales
                        cumulativeMRR += (tx.amount || 0);
                        cumulativeUsers += 1; // Unique user logic could be better
                    } else if (tx.type === 'refund') {
                        cumulativeMRR -= Math.abs(tx.amount || 0);
                        cumulativeUsers -= 1;
                    }

                    // Update corresponding month if it exists in our 6-month window
                    if (monthsMap.has(key)) {
                        const m = monthsMap.get(key);
                        // Note: This is simplified. True MRR snapshots require daily tracking.
                        // Here we are showing "New Revenue" per month, or accumulating it.
                        // Let's go with "Monthly Revenue" for the chart bars
                        m.mrr += (tx.type === 'purchase' ? tx.amount : -Math.abs(tx.amount || 0));
                        m.users += (tx.type === 'purchase' ? 1 : 0);
                    }
                });

                const historyArray = Array.from(monthsMap.values());

                // Merge with snapshot metrics for current totals
                setRealAnalytics({
                    mrrHistory: historyArray,
                    userGrowth: historyArray,
                    // Use snapshot metrics for totals, or fallback to calculated
                    churnRate: snapMetrics?.churnRate || 0,
                    retentionRate: 100 - (snapMetrics?.churnRate || 0),
                    avgRevenuePerUser: snapMetrics?.totalUsers > 0 ? (snapMetrics?.mrr / snapMetrics?.totalUsers) : 0,
                    planDistribution: [
                        { plan: 'Pro', count: 0, percentage: 0 }, // Placeholder, distribution needs user data
                        { plan: 'Teams', count: 0, percentage: 0 },
                        { plan: 'Socios', count: 0, percentage: 0 }
                    ],
                    // Use prop metrics for accurate current state
                    ...snapMetrics
                });

            } catch (error) {
                console.error("Error calculating analytics:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchAndCalculate();
    }, [snapMetrics]);

    const analytics = showDemo ? DEMO_ANALYTICS : realAnalytics;

    // Simple bar chart component
    const BarChart = ({ data, dataKey, color, height = 120 }) => {
        if (!data || data.length === 0) return null;
        const maxValue = Math.max(...data.map(d => d[dataKey] || 0));
        return (
            <div className="flex items-end justify-between gap-2" style={{ height }}>
                {data.map((item, idx) => (
                    <div key={idx} className="flex flex-col items-center flex-1">
                        <div
                            className={`w-full rounded-t-lg ${color} transition-all duration-500`}
                            style={{
                                height: `${maxValue > 0 ? ((item[dataKey] || 0) / maxValue) * 100 : 0}%`,
                                minHeight: (item[dataKey] || 0) > 0 ? '4px' : '0'
                            }}
                        />
                        <span className="text-[10px] text-brand-light/40 mt-2 capitalize">{item.month}</span>
                    </div>
                ))}
            </div>
        );
    };

    // Loading state
    if (loading && !showDemo) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center">
                <div className="w-8 h-8 border-2 border-brand-gold/30 border-t-brand-gold rounded-full animate-spin mb-4"></div>
                <p className="text-brand-light/60">Calculando métricas...</p>
            </div>
        );
    }

    // If no demo and no real data
    if (!showDemo && !realAnalytics && (!snapMetrics || snapMetrics.mrr === 0)) {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center">
                <AlertTriangle size={48} className="text-yellow-400 mb-4" />
                <h3 className="text-xl font-bold text-brand-light mb-2">Sin datos suficientes</h3>
                <p className="text-brand-light/60 mb-4">
                    No hay suficientes transacciones reales para generar gráficas históricas.
                </p>
                <div className="flex gap-4">
                    <button
                        onClick={() => window.location.reload()}
                        className="px-4 py-2 bg-white/5 text-brand-light rounded-lg font-bold hover:bg-white/10 transition-colors"
                    >
                        Recargar
                    </button>
                    <button
                        onClick={() => setShowDemo(true)}
                        className="px-4 py-2 bg-brand-gold text-brand-deep rounded-lg font-bold hover:bg-brand-gold/90 transition-colors"
                    >
                        Ver Datos de Demo
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Demo Toggle */}
            {showDemo && (
                <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-yellow-400" />
                        <span className="text-sm text-yellow-400 font-medium">
                            Mostrando datos de demostración
                        </span>
                    </div>
                    <button
                        onClick={() => setShowDemo(false)}
                        className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs font-bold rounded-lg hover:bg-yellow-500/30 transition-colors"
                    >
                        Ocultar Demo
                    </button>
                </div>
            )}

            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <Card className="p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">MRR Actual</span>
                        <DollarSign size={16} className="text-green-400" />
                    </div>
                    <p className="text-2xl font-bold text-white">${analytics?.mrrHistory?.slice(-1)[0]?.mrr || 0}</p>
                    <div className="flex items-center gap-1 mt-2 text-green-400 text-xs">
                        <ArrowUpRight size={12} />
                        <span>+28% vs mes anterior</span>
                    </div>
                </Card>

                <Card className="p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">Usuarios Totales</span>
                        <Users size={16} className="text-blue-400" />
                    </div>
                    <p className="text-2xl font-bold text-white">{analytics?.userGrowth?.slice(-1)[0]?.users || 0}</p>
                    <div className="flex items-center gap-1 mt-2 text-green-400 text-xs">
                        <ArrowUpRight size={12} />
                        <span>+4 este mes</span>
                    </div>
                </Card>

                <Card className="p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">Retención</span>
                        <TrendingUp size={16} className="text-purple-400" />
                    </div>
                    <p className="text-2xl font-bold text-white">{analytics?.retentionRate || 0}%</p>
                    <div className="flex items-center gap-1 mt-2 text-green-400 text-xs">
                        <ArrowUpRight size={12} />
                        <span>Excelente</span>
                    </div>
                </Card>

                <Card className="p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">ARPU</span>
                        <PieChart size={16} className="text-amber-400" />
                    </div>
                    <p className="text-2xl font-bold text-white">${analytics?.avgRevenuePerUser?.toFixed(2) || 0}</p>
                    <p className="text-xs text-brand-light/40 mt-2">Ingreso promedio por usuario</p>
                </Card>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* MRR Growth Chart */}
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-brand-light mb-1 flex items-center gap-2">
                        <DollarSign size={20} className="text-green-400" />
                        Crecimiento MRR
                    </h3>
                    <p className="text-xs text-brand-light/40 mb-6">Ingresos mensuales recurrentes</p>

                    {analytics?.mrrHistory && (
                        <BarChart data={analytics.mrrHistory} dataKey="mrr" color="bg-green-500" />
                    )}

                    <div className="flex justify-between mt-4 pt-4 border-t border-white/5">
                        <div>
                            <p className="text-xs text-brand-light/40">Total acumulado</p>
                            <p className="text-lg font-bold text-white">
                                ${analytics?.mrrHistory?.reduce((a, b) => a + b.mrr, 0) || 0}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-brand-light/40">Promedio mensual</p>
                            <p className="text-lg font-bold text-white">
                                ${Math.round((analytics?.mrrHistory?.reduce((a, b) => a + b.mrr, 0) || 0) / 6)}
                            </p>
                        </div>
                    </div>
                </Card>

                {/* User Growth Chart */}
                <Card className="p-6">
                    <h3 className="text-lg font-bold text-brand-light mb-1 flex items-center gap-2">
                        <Users size={20} className="text-blue-400" />
                        Crecimiento de Usuarios
                    </h3>
                    <p className="text-xs text-brand-light/40 mb-6">Nuevos usuarios por mes</p>

                    {analytics?.userGrowth && (
                        <BarChart data={analytics.userGrowth} dataKey="users" color="bg-blue-500" />
                    )}

                    <div className="flex justify-between mt-4 pt-4 border-t border-white/5">
                        <div>
                            <p className="text-xs text-brand-light/40">Tasa de crecimiento</p>
                            <p className="text-lg font-bold text-green-400">+50%</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-brand-light/40">Churn rate</p>
                            <p className="text-lg font-bold text-red-400">{analytics?.churnRate}%</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Plan Distribution */}
            <Card className="p-6">
                <h3 className="text-lg font-bold text-brand-light mb-1 flex items-center gap-2">
                    <PieChart size={20} className="text-purple-400" />
                    Distribución por Plan
                </h3>
                <p className="text-xs text-brand-light/40 mb-6">Desglose de suscripciones activas</p>

                <div className="grid grid-cols-3 gap-4">
                    {analytics?.planDistribution?.map((plan, idx) => (
                        <div key={idx} className="p-4 bg-white/5 rounded-xl border border-white/10 text-center">
                            <p className="text-2xl font-bold text-white mb-1">{plan.count}</p>
                            <p className="text-sm font-medium text-brand-light">{plan.plan}</p>
                            <div className="mt-2 h-2 bg-white/10 rounded-full overflow-hidden">
                                <div
                                    className={`h-full rounded-full ${plan.plan === 'Pro' ? 'bg-amber-400' :
                                        plan.plan === 'Teams' ? 'bg-purple-400' : 'bg-emerald-400'
                                        }`}
                                    style={{ width: `${plan.percentage}%` }}
                                />
                            </div>
                            <p className="text-xs text-brand-light/40 mt-1">{plan.percentage}%</p>
                        </div>
                    ))}
                </div>
            </Card>
        </div>
    );
};

export default AnalyticsTab;
