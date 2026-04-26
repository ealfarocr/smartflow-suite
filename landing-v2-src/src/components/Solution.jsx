import React from 'react';
import { CheckCircle2, Users, Calendar, Home, Database, Cloud } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const Solution = () => {
    return (
        <section className="py-24 bg-slate-900 relative">
            <div className="absolute inset-0 bg-hero-gradient opacity-50 pointer-events-none"></div>

            <div className="container mx-auto px-6 relative z-10">
                <div className="grid lg:grid-cols-2 gap-16 items-center">
                    <div>
                        <div className="inline-block px-4 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-sm font-bold mb-6">
                            LA SOLUCIÓN DEFINITIVA
                        </div>
                        <h2 className="text-4xl md:text-5xl font-bold mb-6">
                            SmartFlow Suite: <br />
                            <span className="text-gradient-gold">Tu Segundo Cerebro</span>
                        </h2>
                        <p className="text-lg text-slate-400 mb-8">
                            Fusionamos la potencia de una App moderna con la flexibilidad de Google Sheets. El resultado es un sistema indestructible que se adapta a ti, y no al revés.
                        </p>

                        <ul className="space-y-4">
                            {[
                                "Tus datos están alojados en Firebase - Google Drive",
                                "Interfaz Drag & Drop intuitiva (Cero curva de aprendizaje)",
                                "Agenda inteligente trazabilidad con todos los datos",
                                "Prueba gratis de 7 días · Activa cuando quieras"
                            ].map((item, index) => (
                                <li key={index} className="flex items-center gap-3">
                                    <CheckCircle2 className="w-6 h-6 text-amber-400 flex-shrink-0" />
                                    <span className="text-slate-200 text-lg">{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="relative min-h-[400px] flex items-center justify-center">
                        <div className="absolute inset-0 bg-gradient-to-r from-amber-500 to-amber-700 blur-[100px] opacity-10 rounded-full"></div>
                        
                        <div className="relative w-full max-w-lg bg-slate-950/50 border border-slate-800 rounded-2xl p-6 shadow-2xl backdrop-blur-sm overflow-hidden">
                            <ProcessAnimation />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
};

const ProcessAnimation = () => {
    const [step, setStep] = React.useState(0);
    const totalSteps = 5;

    React.useEffect(() => {
        const timer = setInterval(() => {
            setStep((s) => (s + 1) % totalSteps);
        }, 3000);
        return () => clearInterval(timer);
    }, []);

    const steps = [
        {
            title: "Nuevo Lead",
            desc: "Ingresa prospecto desde Facebook Ads",
            icon: <Users className="w-8 h-8 text-blue-400" />,
            color: "blue"
        },
        {
            title: "Pipeline Activo",
            desc: "Seguimiento en embudo inteligente",
            icon: <div className="flex gap-1"><div className="w-2 h-6 bg-amber-500/50 rounded-full" /><div className="w-2 h-8 bg-amber-500 rounded-full" /><div className="w-2 h-4 bg-amber-500/30 rounded-full" /></div>,
            color: "amber"
        },
        {
            title: "Cita Agendada",
            desc: "Sincronización automática con Calendario",
            icon: <Calendar className="w-8 h-8 text-purple-400" />,
            color: "purple"
        },
        {
            title: "Propiedad Vendida",
            desc: "¡Cierre exitoso del negocio!",
            icon: <Home className="w-8 h-8 text-green-400" />,
            color: "green"
        },
        {
            title: "Respaldo Total",
            desc: "Datos seguros en Firebase & Drive",
            icon: <div className="flex gap-3"><Database className="w-6 h-6 text-amber-500" /><Cloud className="w-6 h-6 text-blue-400" /></div>,
            color: "gold"
        }
    ];

    return (
        <div className="h-[280px] flex flex-col items-center justify-center">
            <AnimatePresence mode="wait">
                <motion.div
                    key={step}
                    initial={{ opacity: 0, y: 20, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -20, scale: 0.9 }}
                    transition={{ duration: 0.5, ease: "easeOut" }}
                    className="flex flex-col items-center text-center"
                >
                    <div className={`p-6 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl mb-6 relative`}>
                        <motion.div
                            animate={{ 
                                scale: [1, 1.1, 1],
                                rotate: [0, 5, -5, 0]
                            }}
                            transition={{ duration: 2, repeat: Infinity }}
                        >
                            {steps[step].icon}
                        </motion.div>
                        
                        {/* Connecting Line effect */}
                        <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-px h-8 bg-gradient-to-b from-slate-700 to-transparent"></div>
                    </div>

                    <h3 className="text-2xl font-bold text-white mb-2">{steps[step].title}</h3>
                    <p className="text-slate-400">{steps[step].desc}</p>
                </motion.div>
            </AnimatePresence>

            <div className="mt-12 flex gap-2">
                {steps.map((_, i) => (
                    <motion.div
                        key={i}
                        className={`h-1.5 rounded-full transition-all duration-500 ${i === step ? 'w-8 bg-amber-500' : 'w-2 bg-slate-800'}`}
                        animate={i === step ? { scale: [1, 1.2, 1] } : {}}
                    />
                ))}
            </div>
            
            <div className="mt-6 text-[10px] uppercase tracking-[0.2em] text-slate-600 font-bold">
                SmartFlow Intelligence Engine
            </div>
        </div>
    );
};

export default Solution;
