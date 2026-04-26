import React, { useMemo, useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import Card from '../components/UI/Card';
import CollapsibleCard from '../components/UI/CollapsibleCard'; // Keep for other uses if needed, or remove if unused. It seems imported but we reuse existing import line.
import AdaptiveSection from '../components/UI/AdaptiveSection'; // Import AdaptiveSection
import { getLeadRecommendations } from '../services/cloudflareAIService';

import { DollarSign, Users, Target, TrendingUp, Activity, MessageCircle, LayoutDashboard, Building2, ArrowRight, Sparkles, Loader2, PieChart } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useUser } from '../context/UserContext';
import { parseCurrency, getLeadValue, getLeadCommission, getCurrencySymbol } from '../utils/formatUtils';
import { isMasterAdmin, isMasterSimulating } from '../config/masterAdminConfig';

const Dashboard = () => {
    const { t } = useTranslation();
    const { data, leads, properties } = useData();
    const navigate = useNavigate();
    const { currentUser } = useUser();

    // AI Insight State
    const [aiInsight, setAiInsight] = useState('');
    const [isLoadingInsight, setIsLoadingInsight] = useState(false);

    // PROTECTION: Redirect Master Admin to Master Panel if not viewing a specific business
    React.useEffect(() => {
        const isMaster = isMasterAdmin(currentUser?.email);
        const isSimulating = isMasterSimulating();

        console.log("🛡️ Access Guard:", { isMaster, isSimulating, email: currentUser?.email });

        if (isMaster && !isSimulating) {
            console.log("🚀 Redirecting Master Admin to Master Panel (Neutral state)");
            navigate('/master-admin');
        }
    }, [currentUser, navigate]);
    
    // Explicitly re-check if simulation flag changes (e.g. from Sidebar)
    useEffect(() => {
        const handleStorage = () => {
             const isMaster = isMasterAdmin(currentUser?.email);
             const isSimulating = isMasterSimulating();
             if (isMaster && !isSimulating) navigate('/master-admin');
        };
        window.addEventListener('storage', handleStorage);
        return () => window.removeEventListener('storage', handleStorage);
    }, [currentUser, navigate]);

    // Fetch AI Insight when leads change
    useEffect(() => {
        const fetchInsight = async () => {
            if (!leads || leads.length === 0) return;
            if (aiInsight || isLoadingInsight) return;

            setIsLoadingInsight(true);
            try {
                const insight = await getLeadRecommendations(leads);
                setAiInsight(insight);
            } catch (err) {
                console.log('AI Insight Error:', err);
                setAiInsight('');
            } finally {
                setIsLoadingInsight(false);
            }
        };

        fetchInsight();
    }, [leads]);

    const wonLeads = (leads || []).filter(l => {
        const status = (l.estado || '').toString().trim().toUpperCase();
        return status === 'CIERRE' || status === 'VENTA' || status === 'GANADO';
    });

    const totalSales = wonLeads.reduce((acc, lead) => acc + getLeadValue(lead, properties), 0);
    const totalCommissions = wonLeads.reduce((acc, lead) => acc + getLeadCommission(lead, properties), 0);
    const currencySymbol = getCurrencySymbol(data?.currency);

    const stats = [
        {
            title: t('dashboard.totalSales'),
            value: `${currencySymbol}${totalSales.toLocaleString()}`,
            icon: DollarSign,
            color: 'text-cyan-400',
            bg: 'bg-cyan-500/10',
            border: 'border-cyan-500/50',
            shadow: 'shadow-cyan-500/20',
            trend: `${wonLeads.length} ${t('dashboard.closed')}`,
            path: '/clients'
        },
        {
            title: t('dashboard.commissions'),
            value: `${currencySymbol}${totalCommissions.toLocaleString()}`,
            icon: TrendingUp,
            color: 'text-fuchsia-400',
            bg: 'bg-fuchsia-500/10',
            border: 'border-fuchsia-500/50',
            shadow: 'shadow-fuchsia-500/20',
            trend: t('dashboard.estimatedProfit'),
            path: '/clients'
        },
        {
            title: t('dashboard.activeProspects'),
            value: (leads || []).filter(l => {
                const status = (l.estado || '').toString().trim().toUpperCase();
                return status !== 'VENTA' && status !== 'GANADO' && status !== 'PERDIDO';
            }).length,
            icon: Target,
            color: 'text-blue-400',
            bg: 'bg-blue-500/10',
            border: 'border-blue-500/50',
            shadow: 'shadow-blue-500/20',
            trend: (() => {
                const active = (leads || []).filter(l => {
                    const status = (l.estado || '').toString().trim().toUpperCase();
                    return status !== 'CIERRE' && status !== 'VENTA' && status !== 'GANADO' && status !== 'PERDIDO';
                });
                const contactados = active.filter(l => (l.estado || '').toUpperCase() === 'CONTACTADO' || (l.estado || '').toUpperCase() === 'TIBIO').length;
                const calientes = active.filter(l => (l.estado || '').toUpperCase() === 'CALIENTE').length;
                return `${contactados} Contactado • ${calientes} ${t('dashboard.hot')}`;
            })(),
            path: '/leads'
        },
        {
            title: t('dashboard.propertiesCount'),
            value: (properties || []).length,
            icon: Building2,
            color: 'text-green-400',
            bg: 'bg-green-500/10',
            border: 'border-green-500/50',
            shadow: 'shadow-green-500/20',
            trend: (() => {
                const all = properties || [];
                const onlySale = all.filter(p => Number(p.salePrice) > 0 && !(Number(p.rentPrice) > 0)).length;
                const onlyRent = all.filter(p => Number(p.rentPrice) > 0 && !(Number(p.salePrice) > 0)).length;
                const both = all.filter(p => Number(p.salePrice) > 0 && Number(p.rentPrice) > 0).length;
                const noPrice = all.filter(p => !(Number(p.salePrice) > 0) && !(Number(p.rentPrice) > 0)).length;

                const forSale = onlySale + both;
                const forRent = onlyRent + both;

                if (noPrice > 0) {
                    return `${forSale} ${t('dashboard.forSale')} • ${forRent} ${t('dashboard.forRent')} • ${noPrice} sin precio`;
                }
                return `${forSale} ${t('dashboard.forSale')} • ${forRent} ${t('dashboard.forRent')}`;
            })(),
            path: '/properties'
        },
    ];

    const chartData = useMemo(() => {
        const months = {};
        wonLeads.forEach(lead => {
            let date;
            try {
                date = lead.fechaIngreso ? new Date(lead.fechaIngreso) : new Date();
                if (isNaN(date.getTime())) date = new Date();
            } catch (e) {
                date = new Date();
            }

            const monthKey = date.toLocaleString('es-ES', { month: 'short' });
            if (!months[monthKey]) months[monthKey] = 0;
            months[monthKey] += getLeadValue(lead, properties);
        });
        return Object.entries(months).map(([name, sales]) => ({ name, sales }));
    }, [wonLeads, properties]);

    const focusItems = React.useMemo(() => {
        if (!leads || leads.length === 0) return [];
        const now = new Date();
        const analyze = (lead) => {
            const lastContact = lead.fechaContacto ? new Date(lead.fechaContacto) : new Date(lead.fechaIngreso || now);
            const days = Math.floor((now - lastContact) / (1000 * 60 * 60 * 24));

            let score = 0;
            if (lead.estado === 'CALIENTE') score += 50;
            if (lead.estado === 'CONTACTADO' || lead.estado === 'TIBIO') score += 30;
            if (lead.presupuesto > 1000000) score += 20;
            if (days > 5) score -= 20;

            let action = { label: 'Revisar', type: 'review' };
            if (lead.estado === 'NUEVO' || !lead.estado) action = { label: 'Llamar Ahora', type: 'call' };
            else if (days > 3 && lead.estado === 'CALIENTE') action = { label: 'Seguimiento', type: 'message' };

            return { ...lead, ai_score: score, ai_action: action, ai_days: days };
        };

        return leads
            .map(analyze)
            .filter(l => l.estado !== 'CIERRE' && l.estado !== 'VENTA' && l.estado !== 'PERDIDO' && l.estado !== 'DESCARTADO')
            .sort((a, b) => b.ai_score - a.ai_score)
            .slice(0, 3);
    }, [leads]);

    const handleFocusAction = (item) => {
        navigate('/leads', { state: { openLeadId: item.id } });
    };

    const container = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
        }
    };

    const item = {
        hidden: { opacity: 0, y: 20 },
        show: { opacity: 1, y: 0 }
    };

    return (
        <motion.div
            variants={container}
            initial="hidden"
            animate="show"
            className="space-y-6 max-w-7xl mx-auto"
        >
            <div className="flex items-center gap-3 text-brand-gold mb-4">
                <LayoutDashboard size={28} />
                <div>
                    <h2 className="text-xl md:text-2xl font-bold text-brand-light">{t('dashboard.title')}</h2>
                    <p className="text-brand-light/60 text-xs md:text-sm">{t('dashboard.description')} {localStorage.getItem('companyName') || 'SmartFlow'}</p>
                </div>
            </div>

            {/* AI FOCUS WIDGET - Adaptive */}
            <AdaptiveSection title={t('dashboard.focus.title') || "Enfoque de Hoy"} icon={Target} defaultOpen={true}>
                <div className="flex flex-col md:flex-row gap-6">
                    {/* Header / Intro */}
                    <div className="md:w-1/3 border-b md:border-b-0 md:border-r border-white/10 pb-4 md:pb-0 md:pr-6">
                        <p className="text-brand-light/60 text-sm mb-4">
                            {t('dashboard.focus.description')}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-brand-gold/80 bg-brand-gold/5 p-2 rounded-lg border border-brand-gold/10 mb-3">
                            <TrendingUp size={14} />
                            <span>{focusItems.length} {t('dashboard.focus.opportunities')}</span>
                        </div>

                        {/* AI Insight */}
                        {(isLoadingInsight || aiInsight) && (
                            <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-3 mt-2">
                                <div className="flex items-center gap-2 text-purple-400 text-xs font-bold mb-1">
                                    {isLoadingInsight ? (
                                        <Loader2 size={12} className="animate-spin" />
                                    ) : (
                                        <Sparkles size={12} />
                                    )}
                                    <span>Insight IA</span>
                                </div>
                                {isLoadingInsight ? (
                                    <p className="text-white/50 text-xs">Analizando leads...</p>
                                ) : (
                                    <p className="text-white/80 text-xs leading-relaxed line-clamp-4">
                                        {aiInsight}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Action Items */}
                    <div className="md:w-2/3 grid grid-cols-1 md:grid-cols-3 gap-4">
                        {focusItems.length > 0 ? focusItems.map((item, index) => (
                            <div key={item.id} className="bg-white/5 hover:bg-white/10 transition-colors rounded-xl p-4 border border-white/5 flex flex-col justify-between group cursor-pointer" onClick={() => handleFocusAction(item)}>
                                <div>
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="text-brand-gold text-xs font-bold uppercase tracking-wider">
                                            #{index + 1} {item.ai_score > 50 ? '🔥' : '⚡'}
                                        </span>
                                        <span className="text-xs text-brand-light/40">{item.ai_days}{t('dashboard.focus.daysNoContact')}</span>
                                    </div>
                                    <h3 className="text-brand-light font-bold truncate">{item.nombre}</h3>
                                    <p className="text-sm text-brand-light/60 truncate">{item.propiedad || 'Sin propiedad definida'}</p>
                                </div>
                                <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                                    <span className="text-xs font-medium text-blue-300 flex items-center gap-1">
                                        {item.ai_action.type === 'call' ? <Users size={12} /> : <MessageCircle size={12} />}
                                        {item.ai_action.label}
                                    </span>
                                    <div className="bg-brand-gold text-brand-deep rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity transform scale-75 group-hover:scale-100">
                                        <ArrowRight size={14} />
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <div className="col-span-3 flex flex-col items-center justify-center text-brand-light/40 py-4">
                                <span className="mb-2">🎉</span>
                                <p className="text-sm">{t('dashboard.focus.allClear')}</p>
                            </div>
                        )}
                    </div>
                </div>
            </AdaptiveSection>

            {/* General Stats - Adaptive */}
            <AdaptiveSection title={t('dashboard.generalStats') || "Métricas Generales"} icon={PieChart} defaultOpen={true}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {stats.map((stat, index) => (
                        <motion.div key={index} variants={item} onClick={() => navigate(stat.path)}>
                            <div className={`p-4 rounded-xl border ${stat.border} ${stat.bg} bg-opacity-20 hover:scale-105 transition-transform cursor-pointer shadow-lg`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-brand-light/60 text-xs font-medium uppercase tracking-wider">{stat.title}</p>
                                        <h3 className={`text-2xl font-bold mt-1 ${stat.color}`}>{stat.value}</h3>
                                        <span className="text-[10px] opacity-70 block mt-1">{stat.trend}</span>
                                    </div>
                                    <div className={`p-2 rounded-lg ${stat.bg} ${stat.color}`}>
                                        <stat.icon size={20} />
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </AdaptiveSection>

            {/* Pipeline Status Counters */}
            <AdaptiveSection title="Pipeline" icon={Target} defaultOpen={true}>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                    {[
                        { stage: 'FRIO', label: 'Frío', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30', icon: '❄️' },
                        { stage: 'CONTACTADO', label: 'Contactado', color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30', icon: '📞' },
                        { stage: 'CALIENTE', label: 'Caliente', color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/30', icon: '🔥' },
                        { stage: 'CIERRE', label: 'Cierre', color: 'text-green-400', bg: 'bg-green-500/10', border: 'border-green-500/30', icon: '✅' },
                        { stage: 'PERDIDO', label: 'Perdido', color: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/30', icon: '❌' }
                    ].map(s => {
                        const count = (leads || []).filter(l => {
                            const estado = (l.estado || '').toUpperCase();
                            if (s.stage === 'FRIO') return estado === 'FRIO' || estado === 'NUEVO';
                            if (s.stage === 'CONTACTADO') return estado === 'CONTACTADO' || estado === 'TIBIO';
                            if (s.stage === 'CIERRE') return estado === 'CIERRE' || estado === 'VENTA' || estado === 'GANADO';
                            if (s.stage === 'PERDIDO') return estado === 'PERDIDO' || estado === 'DESCARTADO';
                            return estado === s.stage;
                        }).length;
                        return (
                            <motion.div
                                key={s.stage}
                                variants={item}
                                onClick={() => navigate('/leads')}
                                className={`p-4 rounded-xl border ${s.border} ${s.bg} bg-opacity-20 hover:scale-105 transition-transform cursor-pointer text-center`}
                            >
                                <span className="text-2xl">{s.icon}</span>
                                <h4 className={`text-3xl font-black mt-1 ${s.color}`}>{count}</h4>
                                <p className="text-white/50 text-xs font-medium mt-1">{s.label}</p>
                            </motion.div>
                        );
                    })}
                </div>
            </AdaptiveSection>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Sales Performance - Adaptive */}
                <div className="lg:col-span-2">
                    <AdaptiveSection title={t('dashboard.salesPerformance')} icon={TrendingUp} defaultOpen={true} className="h-full">
                        <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                                    <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} dy={10} />
                                    <YAxis stroke="#94a3b8" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `${currencySymbol}${value}`} dx={-10} />
                                    <Tooltip
                                        cursor={{ fill: '#ffffff05' }}
                                        contentStyle={{
                                            backgroundColor: '#0f172aCC',
                                            borderRadius: '12px',
                                            border: '1px solid rgba(255,255,255,0.1)',
                                            color: '#f8fafc',
                                            boxShadow: '0 10px 30px -10px rgba(0,0,0,0.5)',
                                            backdropFilter: 'blur(10px)'
                                        }}
                                    />
                                    <Bar dataKey="sales" fill="url(#colorSales)" radius={[6, 6, 0, 0]} barSize={50} className="drop-shadow-[0_0_15px_rgba(34,211,238,0.3)]" />
                                    <defs>
                                        <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#22d3ee" stopOpacity={1} />
                                            <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.3} />
                                        </linearGradient>
                                    </defs>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </AdaptiveSection>
                </div>

                {/* Recent Activity - Adaptive */}
                <div>
                    <AdaptiveSection title={t('dashboard.recentActivity')} icon={Activity} defaultOpen={true} className="h-full">
                        <div className="space-y-4 overflow-y-auto custom-scrollbar flex-1 max-h-[300px] pr-2">
                            {data?.activityLog && data.activityLog.length > 0 ? (
                                data.activityLog.slice(0, 10).map((log) => (
                                    <div key={log.id} className="flex items-start gap-3 pb-3 border-b border-white/5 last:border-0 hover:bg-white/5 p-2 rounded-lg transition-colors">
                                        <div className={`mt-1 p-2 rounded-lg flex-shrink-0 ${log.type === 'whatsapp' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'}`}>
                                            {log.type === 'whatsapp' ? <MessageCircle size={14} /> : <Activity size={14} />}
                                        </div>
                                        <div>
                                            <p className="text-sm text-brand-light font-medium line-clamp-2 leading-relaxed">{log.message}</p>
                                            <span className="text-[10px] text-brand-light/40 uppercase tracking-wider font-semibold">{new Date(log.date).toLocaleString()}</span>
                                        </div>
                                    </div>
                                ))
                            ) : (
                                <div className="flex flex-col items-center justify-center h-full text-brand-light/30 gap-2">
                                    <Activity size={32} className="opacity-20" />
                                    <p className="text-sm">{t('dashboard.noActivity')}</p>
                                </div>
                            )}
                        </div>
                    </AdaptiveSection>
                </div>
            </div>
        </motion.div>
    );
};

export default Dashboard;
