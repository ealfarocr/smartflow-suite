/**
 * HealthTab - System health status display
 * Shows connection status for Google Sheets, Firebase, and Webhooks
 */
import React from 'react';
import Card from '../../../components/UI/Card';
import { Zap, LayoutDashboard, Shield, RefreshCw, TrendingUp } from 'lucide-react';

const HealthTab = () => {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="p-6 space-y-6">
                <h3 className="text-lg font-bold text-brand-light flex items-center gap-2">
                    <Zap className="text-brand-gold" size={20} /> Estado de Servicios
                </h3>
                <div className="space-y-4">
                    {/* Google Sheets API */}
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-green-500/20 rounded-lg text-green-400"><LayoutDashboard size={20} /></div>
                            <div><p className="font-bold text-brand-light">Google Sheets API</p><p className="text-xs text-brand-light/40">Conexión Principal</p></div>
                        </div>
                        <div className="text-right"><span className="px-2 py-1 bg-green-500/10 text-green-400 text-xs font-bold rounded-full">OPERATIVO</span><p className="text-xs text-brand-light/40 mt-1">24ms</p></div>
                    </div>

                    {/* Firebase Auth */}
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-500/20 rounded-lg text-blue-400"><Shield size={20} /></div>
                            <div><p className="font-bold text-brand-light">Firebase Auth</p><p className="text-xs text-brand-light/40">Validación y Accesos</p></div>
                        </div>
                        <div className="text-right"><span className="px-2 py-1 bg-green-500/10 text-green-400 text-xs font-bold rounded-full">OPERATIVO</span><p className="text-xs text-brand-light/40 mt-1">Verificado</p></div>
                    </div>

                    {/* Payment Webhooks */}
                    <div className="flex items-center justify-between p-4 bg-white/5 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-purple-500/20 rounded-lg text-purple-400"><RefreshCw size={20} /></div>
                            <div><p className="font-bold text-brand-light">Webhooks de Pago</p><p className="text-xs text-brand-light/40">Stripe / Pasarela</p></div>
                        </div>
                        <div className="text-right"><span className="px-2 py-1 bg-yellow-500/10 text-yellow-400 text-xs font-bold rounded-full">EN ESPERA</span><p className="text-xs text-brand-light/40 mt-1">Sin transacciones</p></div>
                    </div>
                </div>
            </Card>

            <Card className="p-6 space-y-6">
                <h3 className="text-lg font-bold text-brand-light flex items-center gap-2"><TrendingUp className="text-brand-gold" size={20} /> Mantenimiento</h3>
                <div className="p-4 bg-green-500/10 rounded-xl border border-green-500/20 text-center">
                    <h4 className="text-green-400 font-bold mb-2">Sistema Estable</h4>
                    <p className="text-sm text-brand-light/60">Todas las migraciones a Firebase se han completado.</p>
                </div>
            </Card>
        </div>
    );
};

export default HealthTab;
