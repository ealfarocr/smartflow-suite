import React from 'react';
import { Download, Rocket, ShieldCheck } from 'lucide-react';

const SuccessSteps = () => {
    const steps = [
        {
            title: "Activa",
            description: "Elige tu plan y recibe acceso inmediato para configurar tu CRM en segundos.",
            icon: Download
        },
        {
            title: "Conecta",
            description: "Vincula tu base de datos en Google Sheets y Google Calendar para tener todo en un solo lugar.",
            icon: Rocket
        },
        {
            title: "Vende",
            description: "Empieza a dar seguimiento profesional y cierra las ventas que antes se te escapaban.",
            icon: ShieldCheck
        }
    ];

    return (
        <section className="py-24 bg-slate-900/50">
            <div className="container mx-auto px-6">
                <div className="text-center mb-16">
                    <h2 className="text-3xl font-bold text-white mb-4">Vende en 3 pasos</h2>
                    <p className="text-slate-400">Queremos que sepas exactamente qué esperar de tu proceso de inicio.</p>
                </div>
                <div className="grid md:grid-cols-3 gap-12 max-w-5xl mx-auto">
                    {steps.map((step, index) => (
                        <div key={index} className="text-center group">
                            <div className="w-16 h-16 bg-amber-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform">
                                <step.icon className="w-8 h-8 text-amber-500" />
                            </div>
                            <h3 className="text-xl font-bold text-white mb-4">{step.title}</h3>
                            <p className="text-slate-400">{step.description}</p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default SuccessSteps;
