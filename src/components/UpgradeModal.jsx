import React from 'react';
import { X, Check, Zap, Users, Crown, ArrowRight, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useFirebase } from '../context/FirebaseContext';

const PLANS = [
    {
        id: 'pro_monthly',
        name: 'Pro',
        tagline: 'Ideal para un solo realtor',
        price: '$19',
        period: '/mes',
        type: 'monthly',
        icon: Crown,
        color: 'amber',
        features: [
            'CRM completo SmartFlow Suite',
            'Pipeline Kanban ilimitado',
            'Agenda y seguimiento integrado',
            'Sincronización con Google Sheets',
            'Soporte por email'
        ],
        link: 'https://pay.hotmart.com/H104759626N?off=qpb9ehns&src=app_upgrade_pro',
        highlight: false
    },
    {
        id: 'teams_monthly',
        name: 'Teams',
        tagline: 'Para equipos inmobiliarios',
        price: '$39',
        period: '/mes',
        type: 'monthly',
        icon: Users,
        color: 'purple',
        features: [
            'Todo lo del Plan Pro',
            'Usuarios ilimitados',
            'Dashboard de equipo centralizado',
            'Asignación de leads por agente',
            'Soporte prioritario VIP'
        ],
        link: 'https://pay.hotmart.com/H104759626N?off=smyfoif5&src=app_upgrade_teams',
        highlight: true
    },
    {
        id: 'pro_launch',
        name: 'Pro Launch',
        tagline: 'Oferta de lanzamiento · Un solo pago',
        price: '$47',
        period: ' pago único',
        type: 'one_time',
        icon: Crown,
        color: 'amber',
        features: [
            'CRM completo SmartFlow Suite',
            'Pipeline Kanban ilimitado',
            'Agenda y seguimiento integrado',
            'Sincronización con Google Sheets',
            'Soporte por email'
        ],
        link: 'https://pay.hotmart.com/Q103246337B?off=r7etdpet&src=app_upgrade_pro_launch',
        highlight: false
    },
    {
        id: 'teams_launch',
        name: 'Teams Launch',
        tagline: 'Oferta de lanzamiento · Para equipos',
        price: '$97',
        period: ' pago único',
        type: 'one_time',
        icon: Users,
        color: 'purple',
        features: [
            'Todo lo del Plan Pro',
            'Usuarios ilimitados',
            'Dashboard de equipo centralizado',
            'Asignación de leads por agente',
            'Soporte prioritario VIP'
        ],
        link: 'https://pay.hotmart.com/Q103246337B?off=5e874y2o&src=app_upgrade_teams_launch',
        highlight: true
    }
];

const UpgradeModal = ({ isOpen, onClose }) => {
    const { user } = useFirebase();
    const companyId = localStorage.getItem('crm_spreadsheet_id') || '0';

    if (!isOpen) return null;

    // Helper to inject user details into Hotmart links for CRM context synchronization
    const getDeepLink = (baseLink) => {
        if (!user?.email) return baseLink;
        const separator = baseLink.includes('?') ? '&' : '?';
        // Add email for pre-fill and xcb for business context mapping in Make
        return `${baseLink}${separator}email=${encodeURIComponent(user.email)}&xcb=${encodeURIComponent(companyId)}`;
    };

    const monthlyPlans = PLANS.filter(p => p.type === 'monthly');
    const launchPlans = PLANS.filter(p => p.type === 'one_time');

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[100] flex items-center justify-center p-4"
                onClick={onClose}
            >
                <motion.div
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                    onClick={(e) => e.stopPropagation()}
                    className="bg-brand-deep border border-white/10 rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-2xl"
                >
                    {/* Header */}
                    <div className="p-6 border-b border-white/5 flex items-center justify-between sticky top-0 bg-brand-deep z-10">
                        <div>
                            <h2 className="text-xl font-bold text-brand-light">Elige tu plan SmartFlow Suite</h2>
                            <p className="text-sm text-brand-light/50 mt-1">Conserva tu configuración y continúa trabajando</p>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-brand-light/40 hover:text-brand-light p-2 hover:bg-white/5 rounded-lg transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    <div className="p-6">
                        {/* Monthly Plans — Primary */}
                        <div className="mb-8">
                            <h3 className="text-sm font-bold text-brand-light/40 uppercase tracking-wider mb-4">Planes Mensuales</h3>
                            <div className="grid sm:grid-cols-2 gap-4">
                                {monthlyPlans.map((plan) => (
                                    <PlanCard key={plan.id} plan={plan} getLink={getDeepLink} />
                                ))}
                            </div>
                        </div>

                        {/* Separator */}
                        <div className="flex items-center gap-4 mb-8">
                            <div className="flex-1 h-px bg-white/5"></div>
                            <div className="flex items-center gap-2 text-xs text-brand-light/30">
                                <Zap className="w-3 h-3" />
                                <span className="uppercase tracking-wider font-bold">Ofertas de Lanzamiento</span>
                                <Zap className="w-3 h-3" />
                            </div>
                            <div className="flex-1 h-px bg-white/5"></div>
                        </div>

                        {/* Launch Plans — Secondary */}
                        <div>
                            <div className="grid sm:grid-cols-2 gap-4">
                                {launchPlans.map((plan) => (
                                    <PlanCard key={plan.id} plan={plan} isLaunch getLink={getDeepLink} />
                                ))}
                            </div>
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

const PlanCard = ({ plan, isLaunch = false, getLink }) => {
    const PlanIcon = plan.icon;
    const colorMap = {
        amber: {
            iconBg: 'bg-amber-500/10',
            iconText: 'text-amber-400',
            border: plan.highlight ? 'border-amber-500/40' : 'border-white/10',
            button: 'bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950',
        },
        purple: {
            iconBg: 'bg-purple-500/10',
            iconText: 'text-purple-400',
            border: plan.highlight ? 'border-purple-500/40' : 'border-white/10',
            button: 'bg-gradient-to-r from-purple-500 to-pink-500 text-white',
        }
    };
    const colors = colorMap[plan.color];

    return (
        <div className={`rounded-xl p-5 border ${colors.border} bg-brand-soft/50 hover:bg-brand-soft transition-colors relative ${isLaunch ? 'opacity-90' : ''}`}>
            {plan.highlight && !isLaunch && (
                <div className="absolute -top-2 right-4 bg-purple-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase">
                    Popular
                </div>
            )}
            {isLaunch && (
                <div className="absolute -top-2 right-4 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase flex items-center gap-1">
                    <Zap className="w-3 h-3" /> Especial
                </div>
            )}

            <div className="flex items-center gap-3 mb-3">
                <div className={`p-2 rounded-lg ${colors.iconBg}`}>
                    <PlanIcon className={`w-5 h-5 ${colors.iconText}`} />
                </div>
                <div>
                    <h4 className="text-brand-light font-bold">{plan.name}</h4>
                    <p className="text-brand-light/40 text-xs">{plan.tagline}</p>
                </div>
            </div>

            <div className="flex items-baseline gap-1 mb-4">
                <span className="text-3xl font-bold text-brand-light">{plan.price}</span>
                <span className="text-brand-light/40 text-sm">{plan.period}</span>
            </div>

            <ul className="space-y-2 mb-5">
                {plan.features.slice(0, 3).map((f, i) => (
                    <li key={i} className="flex items-center gap-2 text-xs text-brand-light/60">
                        <Check className="w-3 h-3 text-amber-500 flex-shrink-0" />
                        <span>{f}</span>
                    </li>
                ))}
                {plan.features.length > 3 && (
                    <li className="text-xs text-brand-light/30 pl-5">+{plan.features.length - 3} más</li>
                )}
            </ul>

            <a
                href={getLink(plan.link)}
                target="_blank"
                rel="noopener noreferrer"
                className={`block w-full py-3 font-bold rounded-xl text-center text-sm transition-all hover:scale-[1.02] ${colors.button}`}
            >
                Activar {plan.name} <ArrowRight className="w-3 h-3 inline ml-1" />
            </a>
        </div>
    );
};

export { UpgradeModal, PLANS };
export default UpgradeModal;
