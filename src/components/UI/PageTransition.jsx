import React, { Suspense } from 'react';
import { motion } from 'framer-motion';
import LoadingSpinner from './LoadingSpinner';

// Ultra-Fast Minimal Transition with built-in Suspense protection
const PageTransition = ({ children }) => {
    return (
        <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.1, ease: "linear" }}
            className="w-full h-full"
        >
            <Suspense fallback={<LoadingSpinner />}>
                {children}
            </Suspense>
        </motion.div>
    );
};

export default PageTransition;

