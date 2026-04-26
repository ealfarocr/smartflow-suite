import React from 'react';
import { Plus } from 'lucide-react';

const FAQ = () => {
    const faqs = [
        {
            q: "¿Cómo funciona la prueba gratis?",
            a: "Al registrarte con tu cuenta de Google, obtienes 7 días de acceso completo a SmartFlow Suite sin costo. Podrás explorar todas las funciones, agregar leads y usar el pipeline. Al terminar la prueba, eliges el plan que mejor te funcione."
        },
        {
            q: "¿Qué planes tienen disponibles?",
            a: "Tenemos dos planes: Pro ($19/mes) ideal para un solo realtor, y Teams ($39/mes) para equipos inmobiliarios con usuarios ilimitados. También ofrecemos una oferta de lanzamiento con pago único: Pro por $49 y Teams por $97."
        },
        {
            q: "¿Qué tan difícil es traer mis datos?",
            a: "Si ya tienes tus leads en Excel o CSV, el proceso es muy sencillo. La plataforma está diseñada para que la transición sea ágil y sin complicaciones."
        },
        {
            q: "¿Qué requisitos técnicos necesito?",
            a: "SmartFlow Suite corre sobre navegador (Chrome, Safari, Edge). Solo necesitas una cuenta de Google y acceso a internet para gestionar tu operación desde cualquier lugar."
        },
        {
            q: "¿Recibo ayuda para configurar el sistema?",
            a: "Sí, al unirte recibes acceso a las guías paso a paso de configuración inicial. El objetivo es que tengas tu sistema listo para trabajar en el menor tiempo posible."
        },
        {
            q: "¿Puedo empezar gratis y actualizar después?",
            a: "¡Claro! La prueba gratis te da acceso real por 7 días. Cuando quieras, puedes actualizar al plan que prefieras desde dentro de la app. Sin presiones."
        }
    ];

    return (
        <section id="faq" className="py-24 bg-slate-950">
            <div className="container mx-auto px-6 max-w-3xl">
                <div className="text-center mb-16">
                    <h2 className="text-4xl font-bold mb-4">Preguntas Frecuentes</h2>
                </div>

                <div className="space-y-4">
                    {faqs.map((faq, index) => (
                        <div key={index} className="bg-slate-900/30 border border-slate-800 rounded-xl p-6 hover:bg-slate-900/50 transition-colors cursor-pointer group">
                            <div className="flex justify-between items-center">
                                <h3 className="text-lg font-bold text-slate-200">{faq.q}</h3>
                                <Plus className="w-5 h-5 text-amber-500 group-hover:rotate-90 transition-transform" />
                            </div>
                            <p className="text-slate-400 mt-4 hidden group-hover:block animate-fadeIn">
                                {faq.a}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
};

export default FAQ;
