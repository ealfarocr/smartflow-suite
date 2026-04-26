/**
 * SettingsTab - Global system configuration
 * Manage pricing, plan features, and system settings
 */
import React, { useState } from 'react';
import Card from '../../../components/UI/Card';
import { Settings, DollarSign, Crown, Users, User, Save, AlertTriangle } from 'lucide-react';
import { PRICING } from '../../../config/masterAdminConfig';

const SettingsTab = () => {
    const [prices, setPrices] = useState({ ...PRICING });
    const [hasChanges, setHasChanges] = useState(false);

    const handlePriceChange = (plan, value) => {
        setPrices(prev => ({ ...prev, [plan]: parseInt(value) || 0 }));
        setHasChanges(true);
    };

    const handleSave = () => {
        alert('⚠️ Los cambios de precio requieren actualización del archivo de configuración.\n\nEsta funcionalidad estará disponible próximamente.');
        setHasChanges(false);
    };

    const planDetails = [
        { key: 'pro', name: 'Plan Pro', icon: User, color: 'amber', features: ['1 Usuario', 'CRM Completo', 'Google Sheets', 'Soporte Email'] },
        { key: 'teams', name: 'Plan Teams', icon: Users, color: 'purple', features: ['5 Usuarios', 'Todo de Pro', 'Multi-usuario', 'Reportes Avanzados'] },
        { key: 'socios', name: 'Plan Socios', icon: Crown, color: 'emerald', features: ['Usuarios Ilimitados', 'White Label', 'API Access', 'Soporte Prioritario'] }
    ];

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-gold/20 rounded-lg">
                        <Settings size={20} className="text-brand-gold" />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-brand-light">Configuración Global</h3>
                        <p className="text-xs text-brand-light/40">Ajustes de precios y planes</p>
                    </div>
                </div>
                {hasChanges && (
                    <button
                        onClick={handleSave}
                        className="px-4 py-2 bg-brand-gold text-brand-deep rounded-lg font-bold text-sm flex items-center gap-2"
                    >
                        <Save size={16} /> Guardar Cambios
                    </button>
                )}
            </div>

            {/* Warning */}
            <div className="p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-xl flex items-start gap-3">
                <AlertTriangle size={20} className="text-yellow-400 flex-shrink-0 mt-0.5" />
                <div>
                    <p className="text-sm text-yellow-400 font-medium">Modo de Vista</p>
                    <p className="text-xs text-yellow-400/70">Los cambios aquí son solo visuales. Para modificar precios reales, edita el archivo masterAdminConfig.js</p>
                </div>
            </div>

            {/* Pricing Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {planDetails.map(plan => {
                    const Icon = plan.icon;
                    return (
                        <Card key={plan.key} className={`p-6 border-${plan.color}-500/30`}>
                            {/* Plan Header */}
                            <div className="flex items-center gap-3 mb-4">
                                <div className={`p-2 bg-${plan.color}-500/20 rounded-lg`}>
                                    <Icon size={20} className={`text-${plan.color}-400`} />
                                </div>
                                <div>
                                    <h4 className="font-bold text-brand-light">{plan.name}</h4>
                                    <p className="text-xs text-brand-light/40">{plan.key.toUpperCase()}</p>
                                </div>
                            </div>

                            {/* Price Input */}
                            <div className="mb-6">
                                <label className="text-xs text-brand-light/40 uppercase font-bold mb-2 block">
                                    Precio (USD)
                                </label>
                                <div className="relative">
                                    <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light/40" />
                                    <input
                                        type="number"
                                        value={prices[plan.key]}
                                        onChange={(e) => handlePriceChange(plan.key, e.target.value)}
                                        className="w-full bg-brand-soft border border-white/10 rounded-lg p-3 pl-9 text-brand-light text-xl font-bold focus:border-brand-gold/50 outline-none"
                                    />
                                </div>
                            </div>

                            {/* Features */}
                            <div className="space-y-2">
                                <p className="text-xs text-brand-light/40 uppercase font-bold">Incluye:</p>
                                {plan.features.map((feature, idx) => (
                                    <div key={idx} className="flex items-center gap-2 text-sm text-brand-light/60">
                                        <div className={`w-1.5 h-1.5 rounded-full bg-${plan.color}-400`} />
                                        {feature}
                                    </div>
                                ))}
                            </div>
                        </Card>
                    );
                })}
            </div>

            {/* Current Config Info */}
            <Card className="p-4">
                <h4 className="font-bold text-brand-light mb-2">Configuración Actual</h4>
                <pre className="text-xs text-brand-light/60 bg-black/40 p-3 rounded-lg overflow-x-auto">
                    {`// src/config/masterAdminConfig.js
export const PRICING = {
    pro: ${PRICING.pro},
    teams: ${PRICING.teams},
    socios: ${PRICING.socios},
    owner: ${PRICING.owner}
};`}
                </pre>
            </Card>
        </div>
    );
};

export default SettingsTab;
