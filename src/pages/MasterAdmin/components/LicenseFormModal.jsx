/**
 * LicenseFormModal - Modal for creating/editing licenses
 * Handles both new license creation and existing license updates
 */
import React, { useState, useEffect } from 'react';
import { XCircle, Zap, RefreshCw, Users, AlertTriangle } from 'lucide-react';
import { MASTER_ADMIN_EMAILS } from '../../../config/masterAdminConfig';

const LicenseFormModal = ({
    isOpen,
    editingLicense,
    onClose,
    onSubmit,
    isGoogleConnected,
    googleError,
    onGoogleConnect,
    createRemoteSheet,
    loading: externalLoading
}) => {
    const [loading, setLoading] = useState(false);
    const [isCreatingSheet, setIsCreatingSheet] = useState(false);
    const [autoCreateSheet, setAutoCreateSheet] = useState(false);

    const [formData, setFormData] = useState({
        owner: '',
        email: MASTER_ADMIN_EMAILS[0],
        plan: 'basic',
        status: 'active',
        spreadsheetId: '',
        isClient: true,
        companyName: ''
    });

    // Reset form when modal opens/closes or editing license changes
    useEffect(() => {
        if (editingLicense) {
            setFormData({
                owner: editingLicense.owner || '',
                email: editingLicense.email || '',
                plan: editingLicense.plan || 'basic',
                status: editingLicense.status || 'active',
                spreadsheetId: editingLicense.spreadsheetId || '',
                isClient: editingLicense.isClient !== undefined ? editingLicense.isClient : true,
                companyName: editingLicense.companyName || ''
            });
            setAutoCreateSheet(false);
        } else {
            setFormData({
                owner: '',
                email: MASTER_ADMIN_EMAILS[0],
                plan: 'basic',
                status: 'active',
                spreadsheetId: '',
                isClient: true,
                companyName: ''
            });
        }
    }, [editingLicense, isOpen]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);

        try {
            let finalSpreadsheetId = formData.spreadsheetId;

            // Auto-create sheet if enabled
            if (autoCreateSheet && !editingLicense) {
                try {
                    setIsCreatingSheet(true);
                    const sheetTitle = `SFS_DB_${formData.companyName || formData.owner}_${Date.now()}`;
                    const newSheetId = await createRemoteSheet(sheetTitle);
                    finalSpreadsheetId = newSheetId;
                    console.log("✅ Hoja creada exitosamente:", newSheetId);
                } catch (err) {
                    console.error("Error creando hoja:", err);
                    alert("Error al crear la hoja de Google: " + err.message);
                    setLoading(false);
                    setIsCreatingSheet(false);
                    return;
                } finally {
                    setIsCreatingSheet(false);
                }
            }

            await onSubmit({
                ...formData,
                spreadsheetId: finalSpreadsheetId,
                id: editingLicense?.id
            }, editingLicense);

        } catch (error) {
            console.error("Error in form:", error);
            alert("Error: " + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handlePlanChange = (e) => {
        const val = e.target.value;
        setFormData(prev => ({
            ...prev,
            plan: val,
            email: (val === 'socios' || val === 'owner') ? MASTER_ADMIN_EMAILS[0] : prev.email
        }));
    };

    const handleSpreadsheetChange = (e) => {
        const rawVal = e.target.value;
        let cleanVal = rawVal;
        if (rawVal.includes('/d/')) {
            cleanVal = rawVal.split('/d/')[1].split('/')[0];
        } else if (rawVal.includes('/edit')) {
            cleanVal = rawVal.split('/edit')[0];
        }
        setFormData(prev => ({ ...prev, spreadsheetId: cleanVal }));
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-brand-deep border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-brand-light">
                        {editingLicense ? 'Editar Licencia' : 'Registrar Nueva Venta'}
                    </h3>
                    <button onClick={onClose} className="text-brand-light/40 hover:text-white">
                        <XCircle size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Company Name */}
                    <div>
                        <label className="block text-xs font-bold text-brand-light/60 uppercase mb-1">Nombre de la Empresa</label>
                        <input
                            type="text"
                            value={formData.companyName}
                            onChange={e => setFormData(prev => ({ ...prev, companyName: e.target.value }))}
                            className="w-full bg-brand-soft border border-white/10 rounded-lg p-3 text-brand-light focus:border-brand-gold/50 outline-none"
                            placeholder="Ej. Inmobiliaria Gold"
                        />
                    </div>

                    {/* Email */}
                    <div>
                        <label className="block text-xs font-bold text-brand-light/60 uppercase mb-1">Email del Cliente</label>
                        <input
                            type="email"
                            required
                            value={formData.email}
                            onChange={e => setFormData(prev => ({ ...prev, email: e.target.value, owner: prev.owner || e.target.value }))}
                            className="w-full bg-brand-soft border border-white/10 rounded-lg p-3 text-brand-light focus:border-brand-gold/50 outline-none"
                            placeholder="cliente@empresa.com"
                        />
                    </div>

                    {/* Plan & Status */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-brand-light/60 uppercase mb-1">Plan</label>
                            <select
                                value={formData.plan}
                                onChange={handlePlanChange}
                                className="w-full bg-brand-soft border border-white/10 rounded-lg p-3 text-brand-light focus:border-brand-gold/50 outline-none"
                            >
                                <option value="owner">Cuenta Maestra (Owner)</option>
                                <option value="pro">Plan Pro (1 Persona)</option>
                                <option value="teams">Plan Teams</option>
                                <option value="socios">Plan Socios (Multi)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-brand-light/60 uppercase mb-1">Estado</label>
                            <select
                                value={formData.status}
                                onChange={e => setFormData(prev => ({ ...prev, status: e.target.value }))}
                                className="w-full bg-brand-soft border border-white/10 rounded-lg p-3 text-brand-light focus:border-brand-gold/50 outline-none"
                            >
                                <option value="active">Activo</option>
                                <option value="inactive">Inactivo</option>
                            </select>
                        </div>
                    </div>

                    {/* Is Client Checkbox */}
                    <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/10">
                        <input
                            type="checkbox"
                            checked={formData.isClient}
                            onChange={e => setFormData(prev => ({ ...prev, isClient: e.target.checked }))}
                            className="w-4 h-4 accent-brand-gold"
                        />
                        <div>
                            <span className="block text-sm font-bold text-brand-light">Es Cliente Directo</span>
                            <span className="block text-xs text-brand-light/50">Muestra este usuario en la lista principal.</span>
                        </div>
                    </div>

                    {/* Spreadsheet ID */}
                    <div>
                        <label className="block text-xs font-bold text-brand-light/60 uppercase mb-1">ID Hoja de Cálculo (Opcional)</label>
                        <div className="space-y-2">
                            <input
                                type="text"
                                disabled={autoCreateSheet}
                                value={autoCreateSheet ? 'Se generará automáticamente...' : formData.spreadsheetId}
                                onChange={handleSpreadsheetChange}
                                className={`w-full bg-brand-soft border border-white/10 rounded-lg p-3 text-brand-light focus:border-brand-gold/50 outline-none ${autoCreateSheet ? 'opacity-50 cursor-not-allowed italic' : ''}`}
                                placeholder="Si ya tiene una hoja creada..."
                            />

                            {!editingLicense && (
                                <div className="flex flex-col gap-2 mt-2">
                                    <div className="flex items-center gap-2 cursor-pointer" onClick={() => setAutoCreateSheet(!autoCreateSheet)}>
                                        <div className={`w-4 h-4 rounded border flex items-center justify-center ${autoCreateSheet ? 'bg-brand-gold border-brand-gold' : 'border-white/20'}`}>
                                            {autoCreateSheet && <Users size={12} className="text-brand-deep" />}
                                        </div>
                                        <span className="text-xs text-brand-gold font-bold select-none">
                                            Crear Hoja de Google Automáticamente
                                        </span>
                                    </div>

                                    {autoCreateSheet && !isGoogleConnected && (
                                        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg flex flex-col gap-2 animate-pulse">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2 text-red-400">
                                                    <AlertTriangle size={16} />
                                                    <span className="text-xs font-bold">Google Desconectado</span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.preventDefault();
                                                        onGoogleConnect();
                                                    }}
                                                    className="px-3 py-1 bg-red-500 text-white text-xs font-bold rounded hover:bg-red-600 transition-colors z-50 relative"
                                                >
                                                    Conectar Ahora
                                                </button>
                                            </div>
                                            {googleError && <p className="text-[10px] text-red-300 font-mono">{googleError}</p>}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Submit Button */}
                    <div className="pt-4">
                        <button
                            type="submit"
                            disabled={loading || externalLoading || isCreatingSheet}
                            className="w-full py-3 rounded-xl bg-brand-gold text-brand-deep font-bold hover:bg-brand-gold/90 transition-colors flex items-center justify-center gap-2"
                        >
                            {isCreatingSheet ? <RefreshCw size={18} className="animate-spin" /> : <Zap size={18} />}
                            {isCreatingSheet ? 'Creando Hoja...' : (editingLicense ? 'Guardar Cambios' : 'Confirmar Venta')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default LicenseFormModal;
