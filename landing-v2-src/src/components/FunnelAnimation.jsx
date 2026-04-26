import React from 'react';
import { motion } from 'framer-motion';

const FunnelAnimation = () => {
  return (
    <div className="relative w-full h-[400px] flex items-center justify-center bg-slate-900/50 rounded-2xl overflow-hidden border border-white/5">
      {/* Background Grid */}
      <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 brightness-50"></div>
      
      <div className="relative z-10 w-full max-w-md px-8 space-y-4">
        {/* TOFU */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="relative"
        >
          <div className="h-20 bg-gradient-to-r from-blue-500/20 to-blue-400/10 border border-blue-400/30 rounded-xl flex items-center justify-between px-6 backdrop-blur-sm">
            <span className="text-blue-400 font-bold uppercase tracking-wider text-sm">TOFU</span>
            <span className="text-slate-400 text-xs">Atracción de Tráfico</span>
            <div className="w-12 h-1 bg-blue-500/50 rounded-full overflow-hidden">
              <motion.div 
                animate={{ x: ["-100%", "100%"] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="w-full h-full bg-blue-400"
              />
            </div>
          </div>
          {/* Arrow down */}
          <div className="h-4 flex justify-center">
            <div className="w-px h-full bg-gradient-to-b from-blue-400/50 to-purple-400/50"></div>
          </div>
        </motion.div>

        {/* MOFU */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.4 }}
          className="relative flex justify-center"
        >
          <div className="w-[85%] h-20 bg-gradient-to-r from-purple-500/20 to-purple-400/10 border border-purple-400/30 rounded-xl flex items-center justify-between px-6 backdrop-blur-sm">
            <span className="text-purple-400 font-bold uppercase tracking-wider text-sm">MOFU</span>
            <span className="text-slate-400 text-xs">Conversión a Lead</span>
            <div className="w-12 h-1 bg-purple-500/50 rounded-full overflow-hidden">
              <motion.div 
                animate={{ x: ["-100%", "100%"] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear", delay: 0.5 }}
                className="w-full h-full bg-purple-400"
              />
            </div>
          </div>
          {/* Arrow down */}
          <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 h-4 w-px bg-gradient-to-b from-purple-400/50 to-amber-400/50"></div>
        </motion.div>
        <div className="h-4"></div>

        {/* BOFU */}
        <motion.div 
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="relative flex justify-center"
        >
          <div className="w-[70%] h-20 bg-gradient-to-r from-amber-500/20 to-amber-400/10 border border-amber-400/30 rounded-xl flex items-center justify-between px-6 backdrop-blur-sm shadow-[0_0_20px_rgba(251,191,36,0.1)]">
            <span className="text-amber-400 font-bold uppercase tracking-wider text-sm">BOFU</span>
            <span className="text-slate-400 text-xs">Cierre de Venta</span>
            <div className="w-12 h-1 bg-amber-500/50 rounded-full overflow-hidden">
              <motion.div 
                animate={{ x: ["-100%", "100%"] }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear", delay: 1 }}
                className="w-full h-full bg-amber-400"
              />
            </div>
          </div>
        </motion.div>

        {/* Link to App Animation */}
        <motion.div
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute bottom-4 right-8 flex items-center gap-2 text-[10px] text-slate-500"
        >
          <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></div>
          Connected to app.smartflow-suite.com
        </motion.div>
      </div>
    </div>
  );
};

export default FunnelAnimation;
