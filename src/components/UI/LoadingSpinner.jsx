import React from 'react';

const LoadingSpinner = () => {
    return (
        <div className="fixed inset-0 bg-[#0F172A] flex flex-col items-center justify-center z-50">
            <div className="relative">
                {/* Outer Ring */}
                <div className="w-16 h-16 border-4 border-[#C5A059]/30 border-t-[#C5A059] rounded-full animate-spin"></div>

                {/* Inner Ring */}
                <div className="absolute top-0 left-0 w-16 h-16 border-4 border-transparent border-b-cyan-400/50 rounded-full animate-spin" style={{ animationDirection: 'reverse', animationDuration: '3s' }}></div>

                {/* Center Dot */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-2 h-2 bg-[#C5A059] rounded-full animate-pulse"></div>
                </div>
            </div>
            <p className="mt-6 text-[#C5A059] font-medium text-xs uppercase tracking-[0.2em] animate-pulse">
                Cargando
            </p>
        </div>
    );
};

export default LoadingSpinner;
