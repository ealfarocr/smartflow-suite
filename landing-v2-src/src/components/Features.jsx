import React from 'react';
import { Database, BarChart3, Layout, Monitor, Check } from 'lucide-react';
import { motion } from 'framer-motion';
import FunnelAnimation from './FunnelAnimation';

const Features = () => {
    const features = [
        {
            title: "Toma el control real de tu pipeline",
            description: "Visualiza tus prospectos y oportunidades en un tablero Kanban pensado para vender. Mueve cada lead entre etapas con claridad y sin perder el hilo del seguimiento.",
            icon: Layout,
            image: "/pipeline.png",
            color: "text-amber-400",
            bg: "bg-amber-500/10",
            bullets: [
                "Claridad inmediata sobre cada oportunidad.",
                "Prioridad en las acciones que realmente mueven cierres.",
                "Menos carga mental: el sistema te ayuda a no olvidar nada importante."
            ]
        },
        {
            title: "Tus datos son uno de tus activos más valiosos",
            description: "A diferencia de sistemas cerrados que te amarran a su plataforma, SmartFlow trabaja sobre infraestructura Google para que tu operación tenga respaldo, continuidad y mayor control.",
            icon: Database,
            image: "/data-security.png",
            color: "text-blue-400",
            bg: "bg-blue-500/10",
            bullets: [
                "Mayor control sobre la información de tus clientes.",
                "Sincronización en tiempo real sin capas innecesarias.",
                "Escalabilidad apoyada en la infraestructura de Google."
            ]
        },
        {
            title: "Visibilidad de embudo con enfoque comercial",
            description: "Nuestra IA analiza tus métricas de Meta Ads para identificar cuellos de botella en tu embudo de ventas, permitiéndote visualizar el flujo real de prospectos.",
            icon: BarChart3,
            render: () => <FunnelAnimation key="funnel-v2" />,
            color: "text-purple-400",
            bg: "bg-purple-500/10",
            bullets: [
                "Identifica qué campañas generan interés real (TOFU).",
                "Mide la efectividad de tu seguimiento (MOFU).",
                "Visualiza la tasa de cierre y rentabilidad (BOFU)."
            ]
        },
        {
            title: "Tu centro de operaciones diario",
            description: "Un espacio claro para revisar agenda, leads, tareas y seguimiento sin abrir diez herramientas distintas.",
            icon: Monitor,
            image: "/centro-operaciones.png?v=2",
            color: "text-green-400",
            bg: "bg-green-500/10",
            bullets: [
                "Vista clara y enfocada en lo importante.",
                "Agenda, propiedades y seguimiento en un solo lugar.",
                "Diseñado para ayudarte a actuar rápido y dar seguimiento mejor."
            ]
        }
    ];

    return (
        <section id="features" className="py-24 bg-slate-950 overflow-hidden">
            <div className="container mx-auto px-6">
                <div className="text-center mb-24">
                    <h2 className="text-4xl md:text-5xl font-bold mb-6">Todo lo que necesitas para <span className="text-gradient-gold">Escalar</span></h2>
                    <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                        Sin relleno ni complejidad innecesaria. Solo las herramientas que realmente ayudan a dar seguimiento, ordenar oportunidades y cerrar más.
                    </p>
                </div>

                <div className="space-y-32">
                    {features.map((feature, index) => (
                        <div key={index} className={`flex flex-col ${index % 2 === 0 ? 'lg:flex-row' : 'lg:flex-row-reverse'} items-center gap-12 lg:gap-20`}>

                            {/* Image Side */}
                            <div className="w-full lg:w-1/2 relative group">
                                <div className={`absolute inset-0 ${feature.bg} blur-[60px] rounded-full opacity-0 group-hover:opacity-50 transition-opacity duration-700`}></div>
                                <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl transform group-hover:scale-[1.02] transition-transform duration-500">
                                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 to-transparent z-10"></div>
                                    {feature.render ? (
                                        feature.render()
                                    ) : (
                                        <img
                                            src={feature.image}
                                            alt={feature.title}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-[400px] object-cover"
                                        />
                                    )}
                                    {/* Floating Badge */}
                                    <div className="absolute bottom-6 left-6 z-20 bg-slate-900/90 backdrop-blur-md border border-white/10 px-4 py-2 rounded-lg flex items-center gap-3 shadow-lg">
                                        <feature.icon className={`w-5 h-5 ${feature.color}`} />
                                        <span className="text-slate-200 font-medium text-sm">SmartFlow Feature</span>
                                    </div>
                                </div>
                            </div>

                            {/* Text Side */}
                            <div className="w-full lg:w-1/2">
                                <div className={`w-14 h-14 ${feature.bg} rounded-2xl flex items-center justify-center mb-6`}>
                                    <feature.icon className={`w-7 h-7 ${feature.color}`} />
                                </div>
                                <h3 className="text-3xl font-bold text-white mb-6">{feature.title}</h3>
                                <p className="text-slate-400 text-lg leading-relaxed mb-8">
                                    {feature.description}
                                </p>
                                <ul className="space-y-3">
                                    {feature.bullets.map((bullet, i) => (
                                        <li key={i} className="flex items-center gap-3">
                                            <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center flex-shrink-0">
                                                <Check className="w-3 h-3 text-amber-400" />
                                            </div>
                                            <span className="text-slate-300 text-sm">{bullet}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Features;
