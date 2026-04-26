import React from 'react';
import { ArrowRight, ShieldCheck, Zap, Database } from 'lucide-react';
import { motion } from 'framer-motion';

const Hero = () => {
    return (
        <section className="relative min-h-screen flex items-center pt-20 overflow-hidden">
            {/* Background Effects */}
            <div className="absolute inset-0 bg-hero-gradient pointer-events-none"></div>
            <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-amber-500/10 rounded-full blur-[100px] pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="container mx-auto px-6 relative z-10 grid lg:grid-cols-2 gap-12 items-center">
                <div className="text-left">
                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-amber-500/30 mb-6">
                        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                        <span className="text-amber-200 text-sm font-medium tracking-wide">PRUEBA GRATIS DE 7 DÍAS</span>
                    </div>

                    <h1 className="text-5xl lg:text-7xl font-bold leading-tight mb-6">
                        Ordena tus leads. <br /><span className="text-gradient-gold">Cierra más ventas.</span>
                    </h1>

                    <p className="text-xl text-slate-400 mb-8 leading-relaxed max-w-xl">
                        El CRM diseñado para realtors individuales y equipos inmobiliarios. Centraliza tu seguimiento, <span className="text-slate-200 font-semibold">recupera oportunidades perdidas</span> y toma el control de tu operación comercial.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-4 mb-12">
                        <a 
                            href="https://app.smartflow-suite.com"
                            onClick={() => { if (typeof fbq === 'function') fbq('track', 'StartTrial'); }}
                            className="px-8 py-4 bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 font-bold text-lg rounded-full shadow-gold-glow hover:scale-105 transition-transform flex items-center justify-center gap-2"
                        >
                            Empieza gratis 7 días <ArrowRight className="w-5 h-5" />
                        </a>
                        <a 
                            href="#pricing"
                            className="px-8 py-4 bg-white/5 border border-white/10 text-slate-300 font-medium text-lg rounded-full hover:bg-white/10 transition-colors flex items-center justify-center gap-2"
                        >
                            Ver planes
                        </a>
                    </div>

                    <div className="flex items-center gap-8 text-slate-500 text-sm font-medium flex-wrap">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-amber-500" />
                            <span>Prueba gratis 7 días</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Database className="w-5 h-5 text-amber-500" />
                            <span>Tus datos, tu control</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <Zap className="w-5 h-5 text-amber-500" />
                            <span>Activa en segundos</span>
                        </div>
                    </div>
                </div>

                <div className="relative">
                    {/* Abstract geometric shapes for 'Premium' feel */}
                    <div className="absolute -top-10 -right-10 w-24 h-24 border border-amber-500/20 rounded-lg rotate-12"></div>
                    <div className="absolute -bottom-10 -left-10 w-32 h-32 border border-slate-700/30 rounded-full"></div>

                    <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-slate-900/50 backdrop-blur-sm group">
                        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                        <img
                            src="/hero-panel.jpeg"
                            alt="SmartFlow Dashboard Mockup"
                            loading="eager"
                            fetchpriority="high"
                            decoding="async"
                            className="w-full h-auto object-cover opacity-90 transition-transform duration-700"
                        />
                    </div>
                </div>
            </div>
        </section>
    );
};

export default Hero;
