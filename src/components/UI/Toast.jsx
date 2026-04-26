import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react';

const Toast = ({ notification, onClose }) => {
    const { id, type, message, duration = 4000 } = notification;

    useEffect(() => {
        const timer = setTimeout(() => {
            onClose(id);
        }, duration);

        return () => clearTimeout(timer);
    }, [id, duration, onClose]);

    const variants = {
        initial: { opacity: 0, y: 50, scale: 0.9 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, scale: 0.9, transition: { duration: 0.2 } }
    };

    const styles = {
        success: {
            icon: <CheckCircle className="text-emerald-400" size={24} />,
            borderColor: "border-emerald-500/50",
            shadow: "shadow-[0_0_20px_rgba(16,185,129,0.2)]",
            bg: "bg-emerald-950/90",
            title: "Éxito"
        },
        error: {
            icon: <XCircle className="text-red-400" size={24} />,
            borderColor: "border-red-500/50",
            shadow: "shadow-[0_0_20px_rgba(239,68,68,0.2)]",
            bg: "bg-red-950/90",
            title: "Error"
        },
        warning: {
            icon: <AlertTriangle className="text-amber-400" size={24} />,
            borderColor: "border-amber-500/50",
            shadow: "shadow-[0_0_20px_rgba(245,158,11,0.2)]",
            bg: "bg-amber-950/90",
            title: "Advertencia"
        },
        info: {
            icon: <Info className="text-blue-400" size={24} />,
            borderColor: "border-blue-500/50",
            shadow: "shadow-[0_0_20px_rgba(59,130,246,0.2)]",
            bg: "bg-blue-950/90",
            title: "Información"
        }
    };

    const style = styles[type] || styles.info;

    return (
        <motion.div
            layout
            variants={variants}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`
                pointer-events-auto w-full max-w-sm overflow-hidden rounded-lg border backdrop-blur-md
                ${style.bg} ${style.borderColor} ${style.shadow}
                flex p-4 gap-3 relative
            `}
        >
            <div className="flex-shrink-0 mt-0.5">
                {style.icon}
            </div>
            <div className="flex-1">
                <h3 className={`text-sm font-medium ${type === 'error' ? 'text-red-200' : 'text-slate-100'}`}>
                    {style.title}
                </h3>
                <p className="mt-1 text-sm text-slate-300/90 leading-relaxed">
                    {message}
                </p>
            </div>
            <button
                onClick={() => onClose(id)}
                className="absolute top-2 right-2 text-slate-400 hover:text-white transition-colors"
            >
                <X size={16} />
            </button>

            {/* Progress Bar Animation */}
            <motion.div
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{ duration: duration / 1000, ease: "linear" }}
                className={`absolute bottom-0 left-0 h-0.5 ${type === 'success' ? 'bg-emerald-500' : type === 'error' ? 'bg-red-500' : type === 'warning' ? 'bg-amber-500' : 'bg-blue-500'}`}
            />
        </motion.div>
    );
};

export default Toast;
