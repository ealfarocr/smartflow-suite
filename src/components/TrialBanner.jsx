import React from 'react';
import { Zap, ArrowRight, X } from 'lucide-react';
import { useLicense } from '../context/LicenseContext';

const TrialBanner = () => {
    const { trialActive, trialDaysLeft, showUpgradeModal, setShowUpgradeModal } = useLicense();
    const [dismissed, setDismissed] = React.useState(false);

    if (!trialActive || dismissed) return null;

    const urgencyColor = trialDaysLeft <= 2
        ? 'from-red-500/20 to-orange-500/20 border-red-500/30'
        : trialDaysLeft <= 4
            ? 'from-orange-500/20 to-amber-500/20 border-orange-500/30'
            : 'from-amber-500/10 to-amber-600/10 border-amber-500/30';

    const urgencyText = trialDaysLeft <= 1
        ? '¡Último día de prueba!'
        : trialDaysLeft <= 2
            ? `¡Te quedan ${trialDaysLeft} días!`
            : `Te quedan ${trialDaysLeft} días de acceso completo`;

    return (
        <div className={`w-full bg-gradient-to-r ${urgencyColor} border-b backdrop-blur-sm px-4 py-2.5 flex items-center justify-center gap-4 relative z-40`}>
            <div className="flex items-center gap-3 flex-wrap justify-center">
                <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400" />
                    <span className="text-amber-200 text-sm font-medium">
                        Tu prueba gratis está activa
                    </span>
                </div>
                <span className="text-amber-100/60 text-sm hidden sm:inline">—</span>
                <span className="text-amber-100 text-sm font-bold">{urgencyText}</span>
            </div>

            <button
                onClick={() => setShowUpgradeModal(true)}
                className="px-4 py-1.5 bg-gradient-to-r from-amber-400 to-amber-600 text-slate-950 text-xs font-bold rounded-full hover:scale-105 transition-transform flex items-center gap-1.5 whitespace-nowrap"
            >
                Actualizar plan <ArrowRight className="w-3 h-3" />
            </button>

            <button
                onClick={() => setDismissed(true)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-400/40 hover:text-amber-400 transition-colors"
            >
                <X className="w-4 h-4" />
            </button>
        </div>
    );
};

export default TrialBanner;
