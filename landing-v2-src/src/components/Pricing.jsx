import React, { useState } from 'react';
import { Check, Zap, ArrowRight } from 'lucide-react';

const Pricing = () => {
    const [isMonthly, setIsMonthly] = useState(true);

    const getPlanData = (isMonthly) => {
        if (isMonthly) {
            return [
                {
                    name: "Plan Pro",
                    description: "Ideal para un solo realtor.",
                    price: 19,
                    label: "/mes",
                    features: [
                        "Acceso completo al CRM SmartFlow Suite",
                        "Pipeline Kanban ilimitado",
                        "Agenda y seguimiento integrado",
                        "Sincronización con Google Sheets",
                        "Soporte por email"
                    ],
                    buttonText: "Probar 7 días gratis",
                    buttonLink: "https://app.smartflow-suite.com",
                    buyText: "Comprar ahora",
                    buyLink: "https://pay.hotmart.com/H104759626N?off=qpb9ehns&src=landing_pro_mensual",
                    highlight: false
                },
                {
                    name: "Plan Teams",
                    description: "Para equipos inmobiliarios.",
                    price: 39,
                    label: "/mes",
                    features: [
                        "Todo lo del Plan Pro",
                        "Usuarios ilimitados",
                        "Dashboard de equipo centralizado",
                        "Asignación y distribución de leads",
                        "Soporte prioritario VIP"
                    ],
                    buttonText: "Probar 7 días gratis",
                    buttonLink: "https://app.smartflow-suite.com",
                    buyText: "Comprar ahora",
                    buyLink: "https://pay.hotmart.com/H104759626N?off=smyfoif5&src=landing_teams_mensual",
                    highlight: true
                }
            ];
        } else {
            return [
                {
                    name: "Plan Pro",
                    description: "Ideal para un solo realtor.",
                    price: 49,
                    label: " pago único",
                    features: [
                        "Acceso completo al CRM SmartFlow Suite",
                        "Pipeline Kanban ilimitado",
                        "Agenda y seguimiento integrado",
                        "Sincronización con Google Sheets",
                        "Soporte por email"
                    ],
                    buttonText: "Probar 7 días gratis",
                    buttonLink: "https://app.smartflow-suite.com",
                    buyText: "Activar oferta",
                    buyLink: "https://pay.hotmart.com/Q103246337B?off=r7etdpet&src=landing_pro_lifetime",
                    highlight: false,
                    isLaunch: true
                },
                {
                    name: "Plan Teams",
                    description: "Para equipos inmobiliarios.",
                    price: 97,
                    label: " pago único",
                    features: [
                        "Todo lo del Plan Pro",
                        "Usuarios ilimitados",
                        "Dashboard de equipo centralizado",
                        "Asignación y distribución de leads",
                        "Soporte prioritario VIP"
                    ],
                    buttonText: "Probar 7 días gratis",
                    buttonLink: "https://app.smartflow-suite.com",
                    buyText: "Activar oferta",
                    buyLink: "https://pay.hotmart.com/Q103246337B?off=5e874y2o&src=landing_teams_lifetime",
                    highlight: true,
                    isLaunch: true
                }
            ];
        }
    };

    const plans = getPlanData(isMonthly);

    return (
        <section id="pricing" className="py-24 bg-slate-900 relative overflow-hidden">
            {/* Background Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-amber-500/5 rounded-full blur-[120px] pointer-events-none"></div>

            <div className="container mx-auto px-6 relative z-10">
                <div className="text-center mb-12">
                    <h2 className="text-4xl md:text-5xl font-bold mb-4">Elige tu camino para <span className="text-gradient-gold">vender más</span></h2>
                    <p className="text-slate-400 text-lg mb-4 max-w-2xl mx-auto">
                        Empieza con 7 días gratis y acceso completo. Después, elige el plan que mejor se adapte a tu operación.
                    </p>

                    {/* Trial Badge */}
                    <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-amber-500/10 border border-amber-500/30 mb-8">
                        <Zap className="w-4 h-4 text-amber-400" />
                        <span className="text-amber-200 text-sm font-bold">Prueba completa de 7 días · Sin compromiso</span>
                    </div>

                    {/* Toggle Switch */}
                    <div className="flex items-center justify-center gap-4 mb-12">
                        <span className={`text-sm font-medium transition-colors ${isMonthly ? 'text-white' : 'text-slate-500'}`}>Mensual</span>
                        <button 
                            onClick={() => setIsMonthly(!isMonthly)}
                            className="w-14 h-7 bg-slate-800 rounded-full relative p-1 transition-colors hover:bg-slate-700"
                        >
                            <div className={`w-5 h-5 bg-amber-500 rounded-full transition-transform duration-300 ${!isMonthly ? 'translate-x-7' : 'translate-x-0'}`}></div>
                        </button>
                        <span className={`text-sm font-medium transition-colors flex items-center gap-2 ${!isMonthly ? 'text-white' : 'text-slate-500'}`}>
                            Oferta de Lanzamiento
                            {!isMonthly && <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">⚡ ESPECIAL</span>}
                        </span>
                    </div>
                </div>

                <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
                    {plans.map((plan, index) => (
                        <div 
                            key={index}
                            className={`rounded-3xl p-8 relative transition-all duration-300 ${
                                plan.highlight 
                                ? 'bg-slate-900 border border-amber-500/50 shadow-gold-glow md:-translate-y-4' 
                                : 'bg-slate-950 border border-slate-800 hover:border-slate-700'
                            }`}
                        >
                            {plan.highlight && (
                                <div className="absolute top-0 right-0 bg-amber-500 text-slate-950 text-xs font-bold px-3 py-1 rounded-bl-xl rounded-tr-xl">
                                    MÁS VENDIDO
                                </div>
                            )}
                            {plan.isLaunch && (
                                <div className="absolute top-0 left-0 bg-gradient-to-r from-purple-500 to-pink-500 text-white text-[10px] font-bold px-3 py-1 rounded-br-xl rounded-tl-xl uppercase tracking-wider">
                                    ⚡ Oferta Limitada
                                </div>
                            )}
                            <h3 className="text-2xl font-bold text-white mb-2">{plan.name}</h3>
                            <p className="text-slate-400 mb-6">{plan.description}</p>

                            <div className="mb-6">
                                <div className="flex items-baseline gap-1">
                                    <span className={`text-5xl font-bold ${plan.highlight ? 'text-gradient-gold' : 'text-white'}`}>
                                        ${plan.price}
                                    </span>
                                    <span className="text-slate-400">{plan.label}</span>
                                </div>
                            </div>

                            {/* Primary CTA: Trial */}
                            <a 
                                href={plan.buttonLink}
                                onClick={() => { if (typeof fbq === 'function') fbq('track', 'StartTrial'); }}
                                className={`block w-full py-4 font-bold rounded-xl transition-all text-center ${
                                plan.highlight 
                                ? 'bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 shadow-lg hover:scale-105' 
                                : 'bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 hover:scale-105'
                            } mb-3`}>
                                {plan.buttonText} <ArrowRight className="w-4 h-4 inline ml-1" />
                            </a>

                            {/* Secondary CTA: Direct Purchase */}
                            <a 
                                href={plan.buyLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block w-full py-3 font-medium rounded-xl transition-all text-center bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 mb-8 text-sm"
                            >
                                {plan.buyText}
                            </a>

                            <ul className="space-y-4">
                                {plan.features.map((feature, fIndex) => (
                                    <li key={fIndex} className="flex items-start gap-3 text-slate-300">
                                        <div className="mt-1 bg-amber-500/10 rounded-full p-1">
                                            <Check className="w-4 h-4 text-amber-500" />
                                        </div>
                                        <span>{feature}</span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>

                {/* Trial Reminder */}
                <div className="text-center mt-12">
                    <p className="text-slate-500 text-sm">
                        Explora SmartFlow Suite con acceso real antes de activar tu plan · <a href="https://app.smartflow-suite.com" onClick={() => { if (typeof fbq === 'function') fbq('track', 'StartTrial'); }} className="text-amber-400 hover:underline font-medium">Empieza gratis →</a>
                    </p>
                </div>
            </div>
        </section>
    );
};

export default Pricing;
