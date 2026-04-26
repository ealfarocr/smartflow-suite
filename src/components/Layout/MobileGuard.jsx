import React, { useState, useEffect } from 'react';
import { Monitor, Smartphone } from 'lucide-react';

const MobileGuard = () => {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkScreenSize = () => {
            // Standard mobile breakpoint (md in Tailwind is 768px)
            setIsMobile(window.innerWidth < 768);
        };

        // Check initially
        checkScreenSize();

        // Add listener
        window.addEventListener('resize', checkScreenSize);

        // Cleanup
        return () => window.removeEventListener('resize', checkScreenSize);
    }, []);

    if (!isMobile) return null;

    return (
        <div className="fixed inset-0 z-[9999] bg-brand-deep flex flex-col items-center justify-center p-6 text-center text-brand-light">
            <div className="w-24 h-24 mb-6 rounded-full bg-brand-gold/10 flex items-center justify-center animate-pulse">
                <Monitor size={48} className="text-brand-gold" />
            </div>

            <h1 className="text-2xl font-bold text-brand-gold mb-4 font-heading">
                Versión de Escritorio
            </h1>

            <p className="text-lg text-brand-light/80 mb-8 max-w-md">
                Para garantizar la mejor experiencia y eficiencia en tu gestión, esta plataforma está diseñada exclusivamente para ser utilizada en computadoras de escritorio o laptops.
            </p>

            <div className="flex items-center gap-4 text-sm text-brand-light/50 bg-white/5 px-6 py-4 rounded-lg border border-white/10">
                <div className="flex flex-col items-center gap-2">
                    <Smartphone size={24} className="text-red-400" />
                    <span className="line-through decoration-red-400">Móvil</span>
                </div>
                <div className="h-8 w-px bg-white/10"></div>
                <div className="flex flex-col items-center gap-2">
                    <Monitor size={24} className="text-green-400" />
                    <span>PC / Laptop</span>
                </div>
            </div>

            <p className="mt-12 text-xs text-brand-light/30">
                Por favor, ingresa desde un ordenador para continuar.
            </p>
        </div>
    );
};

export default MobileGuard;
