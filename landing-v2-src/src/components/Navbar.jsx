import React, { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

const Navbar = () => {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    useEffect(() => {
        const handleScroll = () => {
            setIsScrolled(window.scrollY > 20);
        };
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    return (
        <nav className={`fixed w-full z-50 transition-all duration-300 ${isScrolled ? 'bg-slate-950/80 backdrop-blur-md border-b border-white/10 py-4' : 'bg-transparent py-6'}`}>
            <div className="container mx-auto px-6 flex justify-between items-center">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-amber-400 to-amber-600 rounded-lg flex items-center justify-center shadow-gold-glow">
                        <span className="text-slate-950 font-bold text-xl">S</span>
                    </div>
                    <span className="text-2xl font-heading font-bold text-slate-100">SmartFlow <span className="text-amber-400">Suite</span></span>
                </div>

                {/* Desktop Menu */}
                <div className="hidden md:flex items-center gap-8">
                    <a href="#features" className="text-slate-300 hover:text-amber-300 transition-colors text-sm font-medium uppercase tracking-wider">Características</a>
                    <a href="#pricing" className="text-slate-300 hover:text-amber-300 transition-colors text-sm font-medium uppercase tracking-wider">Precios</a>
                    
                    <div className="flex items-center gap-4">
                        <a 
                            href="https://app.smartflow-suite.com" 
                            className="text-slate-300 hover:text-amber-300 transition-colors text-sm font-semibold border-r border-white/10 pr-4"
                        >
                            Acceder
                        </a>
                        <a 
                            href="https://app.smartflow-suite.com"
                            onClick={() => { if (typeof fbq === 'function') fbq('track', 'StartTrial'); }}
                            className="px-6 py-2.5 bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 font-bold rounded-full hover:shadow-gold-glow transition-all transform hover:scale-105 text-sm uppercase"
                        >
                            EMPIEZA GRATIS
                        </a>
                    </div>
                </div>

                {/* Mobile Menu Button */}
                <button className="md:hidden text-slate-300" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
                    {isMobileMenuOpen ? <X /> : <Menu />}
                </button>
            </div>

            {/* Mobile Menu */}
            {isMobileMenuOpen && (
                <div className="md:hidden absolute top-full left-0 w-full bg-slate-950/95 backdrop-blur-xl border-b border-white/10 p-6 flex flex-col gap-4">
                    <a href="#features" className="text-slate-300 hover:text-amber-300" onClick={() => setIsMobileMenuOpen(false)}>Características</a>
                    <a href="#pricing" className="text-slate-300 hover:text-amber-300" onClick={() => setIsMobileMenuOpen(false)}>Precios</a>
                    <a 
                        href="https://app.smartflow-suite.com"
                        onClick={() => { if (typeof fbq === 'function') fbq('track', 'StartTrial'); }}
                        className="w-full py-3 bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 font-bold rounded-lg text-center"
                    >
                        EMPIEZA GRATIS
                    </a>
                </div>
            )}
        </nav>
    );
};

export default Navbar;
