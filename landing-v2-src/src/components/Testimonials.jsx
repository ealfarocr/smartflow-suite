import React from 'react';
import { Star } from 'lucide-react';

const Testimonials = () => {
    const stats = [
        {
            label: "Infraestructura Google",
            value: "100% Cloud",
            desc: "Baja latencia y seguridad profesional en Firebase.",
            icon: "🚀"
        },
        {
            label: "Datos Propios",
            value: "Control",
            desc: "Tus bases de datos te pertenecen, no a terceros.",
            icon: "🔒"
        },
        {
            label: "Integración Nativa",
            value: "Agilidad",
            desc: "Sincronización directa con Drive y Meta Ads.",
            icon: "🔄"
        }
    ];

    return (
        <section className="py-24 bg-slate-950 relative overflow-hidden">
            <div className="absolute inset-0 bg-amber-500/5 opacity-30 pointer-events-none"></div>
            
            <div className="container mx-auto px-6 relative z-10">
                <div className="text-center mb-16">
                    <h2 className="text-4xl font-bold mb-4">Confianza en la <span className="text-gradient-gold">Base Técnica</span></h2>
                    <p className="text-slate-400 max-w-2xl mx-auto">SmartFlow Suite se apoya en la infraestructura que sostiene proyectos profesionales de alto nivel.</p>
                </div>

                <div className="grid md:grid-cols-3 gap-8">
                    {stats.map((stat, index) => (
                        <div key={index} className="bg-slate-900/50 border border-slate-800 p-8 rounded-3xl hover:border-amber-500/30 transition-all text-center">
                            <div className="text-4xl mb-4">{stat.icon}</div>
                            <div className="text-5xl font-bold text-white mb-2">{stat.value}</div>
                            <h4 className="text-lg font-bold text-amber-400 mb-2 uppercase tracking-wider">{stat.label}</h4>
                            <p className="text-slate-400">{stat.desc}</p>
                        </div>
                    ))}
                </div>

                {/* Integration Badges */}
                <div className="mt-20 flex flex-wrap justify-center items-center gap-12 opacity-50 grayscale hover:grayscale-0 transition-all duration-700">
                    {["Firebase", "Google Cloud", "Meta Ads", "Google Drive"].map((brand) => (
                        <span key={brand} className="text-2xl font-bold text-slate-500">{brand}</span>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default Testimonials;
