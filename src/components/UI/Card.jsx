import React from 'react';

const Card = ({ children, className = '' }) => {
    return (
        <div className={`glass-panel rounded-2xl p-6 relative overflow-hidden group ${className}`}>
            {/* Ambient Light Effects - INTENSIFIED */}

            {/* 1. Deep Background Glow (Brand Color) - Gives the "Atmosphere" */}
            <div className="absolute inset-0 bg-brand-gold opacity-[0.08] blur-[80px] group-hover:opacity-[0.12] transition-opacity duration-500 pointer-events-none"></div>

            {/* 2. Bottom "Stage Light" (Cyan/Blue) - Gives the DEPTH from below */}
            <div className="absolute bottom-[-20%] left-1/2 -translate-x-1/2 w-[80%] h-[40%] bg-cyan-500 opacity-[0.15] blur-[60px] rounded-[100%] pointer-events-none group-hover:opacity-[0.25] transition-opacity duration-500 mix-blend-screen"></div>

            {/* 3. Top-Right Sharp Accent (Brand Highlight) */}
            <div className="absolute top-[-10%] right-[-10%] w-[40%] h-[40%] bg-brand-gold opacity-[0.1] blur-[50px] rounded-full pointer-events-none group-hover:opacity-[0.2] transition-opacity duration-500"></div>

            {/* 4. Elegant Bottom Border Highlight */}
            <div className="absolute bottom-0 left-0 w-full h-[1px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent opacity-30 group-hover:opacity-60 transition-opacity duration-500"></div>

            <div className="relative z-10">
                {children}
            </div>
        </div>
    );
};

export default Card;
