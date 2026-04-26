import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bot, Sparkles, ChevronRight, MessageSquare, Zap, ShieldCheck } from 'lucide-react';

const WelcomeAIModal = ({ isOpen, onClose, userName }) => {
    const [currentStep, setCurrentStep] = useState(0);
    const [displayedText, setDisplayedText] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    const steps = [
        {
            title: `¡Hola ${userName || 'líder'}! Soy SFS-AI`,
            message: "Bienvenido a tu nueva central de inteligencia inmobiliaria. He sido configurado para ayudarte a escalar tu negocio al siguiente nivel.",
            icon: <Bot className="text-cyan-400" size={48} />,
            color: "cyan"
        },
        {
            title: "Control Total en un solo lugar",
            message: "He organizado tus leads, propiedades y agenda para que no pierdas ni una sola oportunidad de cierre. Todo está sincronizado y listo.",
            icon: <Zap className="text-brand-gold" size={48} />,
            color: "brand-gold"
        },
        {
            title: "Estoy aquí para apoyarte",
            message: "¿Necesitas ayuda? Siempre me encontrarás en el botón inferior. ¡Hagamos cosas increíbles juntos!",
            icon: <Sparkles className="text-magenta-400" size={48} />,
            color: "magenta"
        }
    ];

    useEffect(() => {
        if (isOpen) {
            typeText(steps[currentStep].message);
        }
    }, [currentStep, isOpen]);

    const typeText = (text) => {
        setIsTyping(true);
        setDisplayedText('');
        let charIndex = 0;

        const typeNextChar = () => {
            if (charIndex < text.length) {
                // Use substring from 0 to current index - more reliable than building char by char
                setDisplayedText(text.substring(0, charIndex + 1));
                charIndex++;
                setTimeout(typeNextChar, 30);
            } else {
                setIsTyping(false);
            }
        };

        // Start typing after a tiny delay to ensure state is ready
        setTimeout(typeNextChar, 50);
    };


    const handleNext = () => {
        if (isTyping) {
            // Skip typing
            setDisplayedText(steps[currentStep].message);
            setIsTyping(false);
            return;
        }

        if (currentStep < steps.length - 1) {
            setCurrentStep(currentStep + 1);
        } else {
            onClose();
        }
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-brand-deep/80 backdrop-blur-xl"
                onClick={(e) => e.stopPropagation()}
            >
                <motion.div
                    initial={{ scale: 0.9, y: 20, opacity: 0 }}
                    animate={{ scale: 1, y: 0, opacity: 1 }}
                    exit={{ scale: 0.9, y: 20, opacity: 0 }}
                    className="relative w-full max-w-lg glass-panel p-8 md:p-10 rounded-[2.5rem] border border-white/10 overflow-hidden"
                >
                    {/* Background Decorative Glow */}
                    <div className="absolute -top-24 -right-24 w-64 h-64 bg-cyan-500/20 rounded-full blur-[100px] animate-pulse" />
                    <div className="absolute -bottom-24 -left-24 w-64 h-64 bg-brand-gold/10 rounded-full blur-[100px]" />

                    <div className="relative z-10 flex flex-col items-center text-center space-y-8">
                        {/* Animated Icon Container */}
                        <motion.div
                            key={currentStep}
                            initial={{ scale: 0.8, rotate: -10, opacity: 0 }}
                            animate={{ scale: 1, rotate: 0, opacity: 1 }}
                            className={`p-6 bg-white/5 rounded-3xl border border-white/10 shadow-2xl relative`}
                        >
                            <div className="absolute inset-0 bg-cyan-400/10 blur-xl rounded-full" />
                            {steps[currentStep].icon}

                            {/* AI Scanning Effect Line */}
                            <motion.div
                                animate={{ y: [0, 60, 0] }}
                                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                                className="absolute left-0 right-0 h-0.5 bg-cyan-400/50 blur-sm z-20 mx-4"
                                style={{ top: '20%' }}
                            />
                        </motion.div>

                        <div className="space-y-4">
                            <motion.h2
                                key={`title-${currentStep}`}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-3xl md:text-4xl font-bold text-white tracking-tight"
                            >
                                {steps[currentStep].title}
                            </motion.h2>

                            <div className="min-h-[80px] flex items-center justify-center px-4">
                                <p className="text-brand-light/70 text-lg leading-relaxed font-medium">
                                    {displayedText}
                                    {isTyping && <span className="inline-block w-2 h-5 bg-cyan-400 animate-pulse ml-1 align-middle" />}
                                </p>
                            </div>
                        </div>

                        {/* Progress Indicators */}
                        <div className="flex gap-2">
                            {steps.map((_, idx) => (
                                <div
                                    key={idx}
                                    className={`h-1.5 rounded-full transition-all duration-500 ${idx === currentStep ? 'w-8 bg-cyan-400 shadow-[0_0_10px_rgba(0,240,255,0.5)]' : 'w-2 bg-white/10'}`}
                                />
                            ))}
                        </div>

                        <button
                            onClick={handleNext}
                            className="group relative w-full bg-white text-brand-deep py-5 rounded-2xl font-bold text-lg transition-all hover:scale-[1.02] active:scale-95 shadow-xl flex items-center justify-center gap-3 overflow-hidden"
                        >
                            <span className="relative z-10">
                                {currentStep === steps.length - 1 ? '¡Comencemos!' : 'Continuar'}
                            </span>
                            <ChevronRight className="relative z-10 group-hover:translate-x-1 transition-transform" />
                            <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 to-brand-gold opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>

                        <p className="text-[10px] uppercase tracking-widest text-white/20 font-bold">
                            SmartFlow Suite Intelligence Engine v1.0
                        </p>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default WelcomeAIModal;
