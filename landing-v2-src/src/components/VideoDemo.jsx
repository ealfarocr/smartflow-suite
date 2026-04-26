import React from 'react';
import { Play, CheckCircle2 } from 'lucide-react';
import { motion } from 'framer-motion';

const VideoDemo = () => {
    return (
        <section className="py-24 bg-slate-900 overflow-hidden relative">
            <div className="container mx-auto px-6 relative z-10">
                <div className="text-center mb-12">
                    <h2 className="text-3xl md:text-5xl font-bold mb-4">
                        Mira SmartFlow funcionando en <span className="text-gradient-gold">menos de 90 segundos</span>
                    </h2>
                    <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                        Sin complicaciones, sin curvas de aprendizaje interminables. Solo eficiencia pura.
                    </p>
                </div>

                <div className="grid lg:grid-cols-12 gap-12 items-center">
                    {/* Video Player Side */}
                    <div className="lg:col-span-8 flex justify-center">
                        <div className="relative w-full aspect-video rounded-3xl overflow-hidden border border-white/10 shadow-gold-glow bg-slate-950 group">
                            {/* Simple HTML5 Video Player */}
                            <video 
                                className="w-full h-full object-cover"
                                controls
                                preload="none"
                                poster="/web-demo.png"
                            >
                                <source src="/demo-video.mp4" type="video/mp4" />
                                Tu navegador no soporta el formato de video.
                            </video>
                        </div>
                    </div>

                    {/* Quick Benefits Side */}
                    <div className="lg:col-span-4 lg:pl-8 space-y-8">
                        <div className="space-y-6">
                            <div className="flex gap-4">
                                <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                    <CheckCircle2 className="w-6 h-6 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="text-white font-bold mb-1">Setup en 3 segundos</h4>
                                    <p className="text-slate-400 text-sm">Conecta tu cuenta de Google y empieza a organizar tus leads de inmediato.</p>
                                </div>
                            </div>
                            <div className="flex gap-4">
                                <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                    <CheckCircle2 className="w-6 h-6 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="text-white font-bold mb-1">Control Visual Total</h4>
                                    <p className="text-slate-400 text-sm">Arrastra tus prospectos por el pipeline y visualiza tus cierres en tiempo real.</p>
                                </div>
                            </div>
                            <div className="flex gap-4">
                                <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center flex-shrink-0">
                                    <CheckCircle2 className="w-6 h-6 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="text-white font-bold mb-1">Acceso Inmediato</h4>
                                    <p className="text-slate-400 text-sm">Empieza a organizar tus prospectos hoy mismo con el plan que prefieras.</p>
                                </div>
                            </div>
                        </div>

                        <a href="https://app.smartflow-suite.com" onClick={() => { if (typeof fbq === 'function') fbq('track', 'StartTrial'); }} className="w-full py-4 bg-white/5 border border-amber-500/30 text-amber-200 font-bold rounded-2xl hover:bg-amber-500/10 transition-all flex items-center justify-center gap-2">
                            Probar 7 Días Gratis
                        </a>
                    </div>
                </div>
            </div>
        </section>
    );
};

export default VideoDemo;
