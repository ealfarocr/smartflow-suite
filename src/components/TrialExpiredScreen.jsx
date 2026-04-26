import React from 'react';
import { Lock, ArrowRight, Check, Zap, Crown, Users, LogOut } from 'lucide-react';
import { motion } from 'framer-motion';
import { PLANS } from './UpgradeModal';
import { useUser } from '../context/UserContext';
import { useNavigate } from 'react-router-dom';

const TrialExpiredScreen = () => {
    const { logout } = useUser();
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const monthlyPlans = PLANS.filter(p => p.type === 'monthly');
    const launchPlans = PLANS.filter(p => p.type === 'one_time');

    return (
        <div className="fixed inset-0 z-[200] bg-brand-deep flex items-center justify-center p-4 overflow-y-auto">
            {/* Background effects */}
            <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full blur-[100px]" style={{ backgroundColor: '#C5A059', opacity: 0.05 }}></div>
            <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-500/5 rounded-full blur-[100px]"></div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-3xl relative z-10"
            >
                {/* Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-6">
                        <Lock className="w-10 h-10 text-amber-400" />
                    </div>
                    <h1 className="text-3xl font-bold text-brand-light mb-3">Tu prueba gratis terminó</h1>
                    <p className="text-brand-light/50 text-lg max-w-lg mx-auto">
                        Activa tu plan para seguir usando SmartFlow Suite. Tu configuración y datos están guardados.
                    </p>
                </div>

                {/* Monthly Plans */}
                <div className="mb-6">
                    <h3 className="text-sm font-bold text-brand-light/30 uppercase tracking-wider mb-4 text-center">Planes Mensuales</h3>
                    <div className="grid sm:grid-cols-2 gap-4">
                        {monthlyPlans.map((plan) => {
                            const PlanIcon = plan.icon;
                            const isPurple = plan.color === 'purple';
                            return (
                                <div key={plan.id} className={`rounded-2xl p-6 border ${plan.highlight ? (isPurple ? 'border-purple-500/40 bg-purple-500/5' : 'border-amber-500/40 bg-amber-500/5') : 'border-white/10 bg-brand-soft/50'} transition-all hover:scale-[1.02]`}>
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className={`p-2 rounded-lg ${isPurple ? 'bg-purple-500/10' : 'bg-amber-500/10'}`}>
                                            <PlanIcon className={`w-5 h-5 ${isPurple ? 'text-purple-400' : 'text-amber-400'}`} />
                                        </div>
                                        <div>
                                            <h4 className="text-brand-light font-bold text-lg">{plan.name}</h4>
                                            <p className="text-brand-light/40 text-xs">{plan.tagline}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-baseline gap-1 mb-4">
                                        <span className="text-4xl font-bold text-brand-light">{plan.price}</span>
                                        <span className="text-brand-light/40">{plan.period}</span>
                                    </div>
                                    <ul className="space-y-2 mb-5">
                                        {plan.features.map((f, i) => (
                                            <li key={i} className="flex items-center gap-2 text-sm text-brand-light/60">
                                                <Check className="w-3 h-3 text-amber-500 flex-shrink-0" />
                                                <span>{f}</span>
                                            </li>
                                        ))}
                                    </ul>
                                    <a
                                        href={plan.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`block w-full py-3 font-bold rounded-xl text-center transition-all hover:scale-105 ${isPurple ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white' : 'bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950'}`}
                                    >
                                        Activar {plan.name} <ArrowRight className="w-4 h-4 inline ml-1" />
                                    </a>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Launch Offers */}
                <div className="mb-8">
                    <div className="flex items-center gap-3 justify-center mb-4">
                        <Zap className="w-4 h-4 text-amber-400" />
                        <h3 className="text-sm font-bold text-brand-light/30 uppercase tracking-wider">Ofertas de Lanzamiento — Pago Único</h3>
                        <Zap className="w-4 h-4 text-amber-400" />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                        {launchPlans.map((plan) => {
                            const PlanIcon = plan.icon;
                            const isPurple = plan.color === 'purple';
                            return (
                                <div key={plan.id} className="rounded-xl p-5 border border-white/10 bg-brand-soft/30 transition-all hover:bg-brand-soft/50">
                                    <div className="flex items-center justify-between mb-3">
                                        <div className="flex items-center gap-2">
                                            <PlanIcon className={`w-4 h-4 ${isPurple ? 'text-purple-400' : 'text-amber-400'}`} />
                                            <span className="text-brand-light font-bold">{plan.name}</span>
                                        </div>
                                        <span className="text-brand-light/40 text-xs">{plan.tagline}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-2xl font-bold text-brand-light">{plan.price}<span className="text-sm text-brand-light/40">{plan.period}</span></span>
                                        <a
                                            href={plan.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={`px-4 py-2 font-bold rounded-lg text-sm transition-all hover:scale-105 ${isPurple ? 'bg-purple-500/20 text-purple-300 hover:bg-purple-500/30' : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'}`}
                                        >
                                            Activar →
                                        </a>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Logout */}
                <div className="text-center">
                    <button
                        onClick={handleLogout}
                        className="text-brand-light/30 hover:text-brand-light/50 text-sm transition-colors flex items-center gap-2 mx-auto"
                    >
                        <LogOut className="w-4 h-4" /> Cerrar sesión
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

export default TrialExpiredScreen;
