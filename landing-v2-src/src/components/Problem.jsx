import React from 'react';
import { AlertTriangle, Clock, Lock } from 'lucide-react';

const Problem = () => {
    return (
        <section className="py-24 bg-slate-950 relative overflow-hidden">
            <div className="container mx-auto px-6 relative z-10">
                <div className="text-center max-w-3xl mx-auto mb-16">
                    <h2 className="text-3xl md:text-5xl font-bold mb-6">
                        ¿Cuánto dinero estás dejando <span className="text-red-500">sobre la mesa</span> por falta de seguimiento?
                    </h2>
                    <p className="text-lg text-slate-400">
                        No es solo desorden. Es la ansiedad de no saber a quién llamar hoy y perder comisiones que ya eran tuyas.
                    </p>
                </div>

                <div className="grid md:grid-cols-3 gap-8">
                    {/* Card 1 */}
                    <div className="group relative rounded-2xl overflow-hidden border border-slate-800 hover:border-red-500/50 transition-all duration-300">
                        <div className="h-48 overflow-hidden relative">
                            <div className="absolute inset-0 bg-red-900/20 group-hover:bg-red-900/10 transition-colors z-10"></div>
                            <img
                                src="/problem-1.png"
                                alt="Messy Desk"
                                className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700"
                            />
                            <div className="absolute top-4 left-4 z-20 bg-slate-950/80 p-2 rounded-lg">
                                <AlertTriangle className="w-6 h-6 text-red-500" />
                            </div>
                        </div>
                        <div className="p-8 bg-slate-900/50">
                            <h3 className="text-xl font-bold text-slate-200 mb-4">Caos de Leads</h3>
                            <p className="text-slate-400 text-sm">
                                Notas en servilletas, Excel desactualizados y WhatsApps perdidos. Pierdes comisiones simplemente porque olvidaste hacer seguimiento.
                            </p>
                        </div>
                    </div>

                    {/* Card 2 */}
                    <div className="group relative rounded-2xl overflow-hidden border border-slate-800 hover:border-red-500/50 transition-all duration-300">
                        <div className="h-48 overflow-hidden relative">
                            <div className="absolute inset-0 bg-red-900/20 group-hover:bg-red-900/10 transition-colors z-10"></div>
                            <img
                                src="/problem-2.png"
                                alt="Locked Server"
                                className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700"
                            />
                            <div className="absolute top-4 left-4 z-20 bg-slate-950/80 p-2 rounded-lg">
                                <Lock className="w-6 h-6 text-red-500" />
                            </div>
                        </div>
                        <div className="p-8 bg-slate-900/50">
                            <h3 className="text-xl font-bold text-slate-200 mb-4">Secuestro de Datos</h3>
                            <p className="text-slate-400 text-sm">
                                Si dejas de pagar tu CRM actual, ¿qué pasa con TUS clientes? Se los quedan ellos. Estás construyendo tu casa en terreno ajeno.
                            </p>
                        </div>
                    </div>

                    {/* Card 3 */}
                    <div className="group relative rounded-2xl overflow-hidden border border-slate-800 hover:border-red-500/50 transition-all duration-300">
                        <div className="h-48 overflow-hidden relative">
                            <div className="absolute inset-0 bg-red-900/20 group-hover:bg-red-900/10 transition-colors z-10"></div>
                            <img
                                src="/problem-3.png"
                                alt="Complex UI"
                                className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700"
                            />
                            <div className="absolute top-4 left-4 z-20 bg-slate-950/80 p-2 rounded-lg">
                                <Clock className="w-6 h-6 text-red-500" />
                            </div>
                        </div>
                        <div className="p-8 bg-slate-900/50">
                            <h3 className="text-xl font-bold text-slate-200 mb-4">Curva de Aprendizaje</h3>
                            <p className="text-slate-400 text-sm">
                                Software complejo con mil botones que no usas. Necesitas vender casas, no un máster en ingeniería de software.
                            </p>
                        </div>
                    </div>

                </div>
            </div>
        </section>
    );
};

export default Problem;
