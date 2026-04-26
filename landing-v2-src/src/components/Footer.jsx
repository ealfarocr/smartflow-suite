import React from 'react';

const Footer = () => {
    return (
        <footer className="py-20 bg-slate-950 border-t border-slate-900">
            <div className="container mx-auto px-6">
                <div className="grid md:grid-cols-4 gap-12 mb-16">
                    <div className="col-span-1 md:col-span-2">
                        <div className="flex items-center gap-2 mb-6">
                            <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-amber-600 rounded-lg flex items-center justify-center">
                                <span className="text-slate-950 font-bold text-xl">S</span>
                            </div>
                            <span className="text-2xl font-bold text-white">SmartFlow <span className="text-amber-400">Suite</span></span>
                        </div>
                        <p className="text-slate-400 max-w-sm mb-8">
                            Tu segundo cerebro para vender más. El CRM diseñado para agentes inmobiliarios de alto rendimiento.
                        </p>
                    </div>
                    
                    <div>
                        <h4 className="text-white font-bold mb-6">Producto</h4>
                        <ul className="space-y-4 text-slate-400">
                            <li><a href="#features" className="hover:text-amber-400 transition-colors">Funciones</a></li>
                            <li><a href="#pricing" className="hover:text-amber-400 transition-colors">Precios</a></li>
                            <li><a href="#faq" className="hover:text-amber-400 transition-colors">FAQ</a></li>
                        </ul>
                    </div>

                    <div>
                        <h4 className="text-white font-bold mb-6">Legal</h4>
                        <ul className="space-y-4 text-slate-400">
                            <li><a href="/politica-de-privacidad.html" className="hover:text-amber-400 transition-colors">Privacidad</a></li>
                            <li><a href="/terminos-y-condiciones.html" className="hover:text-amber-400 transition-colors">Términos</a></li>
                            <li><a href="mailto:soporte@smartflow-suite.com" className="hover:text-amber-400 transition-colors">Soporte</a></li>
                        </ul>
                    </div>
                </div>
                
                <div className="pt-8 border-t border-slate-900 flex flex-col md:flex-row justify-between items-center gap-6 text-slate-500 text-sm">
                    <p>© 2026 SmartFlow Suite. Todos los derechos reservados.</p>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
