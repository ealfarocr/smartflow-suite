import React from 'react';
import { motion } from 'framer-motion';

const Button = ({ children, onClick, variant = 'primary', className = '', ...props }) => {
    const baseStyles = "px-4 py-2 rounded-lg font-semibold flex items-center gap-2 justify-center focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary/50 disabled:opacity-50 disabled:cursor-not-allowed";

    const variants = {
        primary: "bg-brand-gold text-brand-deep hover:bg-brand-gold/80 shadow-lg shadow-brand-gold/20",
        secondary: "bg-brand-soft text-brand-light hover:bg-white/10",
        danger: "bg-red-500 text-white hover:bg-red-600 shadow-lg shadow-red-500/20",
        ghost: "bg-transparent text-brand-light/60 hover:bg-white/5 hover:text-brand-light",
    };

    return (
        <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onClick}
            className={`${baseStyles} ${variants[variant]} ${className}`}
            {...props}
        >
            {children}
        </motion.button>
    );
};

export default Button;
