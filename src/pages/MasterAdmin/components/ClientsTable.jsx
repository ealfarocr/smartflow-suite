/**
 * ClientsTable - Table component for displaying and managing clients
 * Shows company, plan, status, revenue and actions
 */
import React from 'react';
import Card from '../../../components/UI/Card';
import { Search, Users, Edit, ArrowUpCircle, ExternalLink, Trash2, AlertTriangle, Crown, User, RefreshCw, Zap } from 'lucide-react';
import { PRICING } from '../../../config/masterAdminConfig';

/**
 * Returns the icon for a plan type
 */
const getPlanIcon = (plan) => {
    switch (plan?.toLowerCase().trim()) {
        case 'owner': return <Crown size={16} className="text-brand-gold" />;
        case 'socios': return <Users size={16} className="text-purple-400" />;
        case 'teams': return <Users size={16} className="text-blue-400" />;
        case 'pro': return <User size={16} className="text-brand-gold" />;
        case 'trial': return <Zap size={16} className="text-slate-400" />;
        case 'basic': return <User size={16} className="text-gray-400" />;
        default: return <User size={16} className="text-gray-400" />;
    }
};

/**
 * Returns human-readable plan name
 */
const getPlanName = (plan) => {
    switch (plan?.toLowerCase().trim()) {
        case 'owner': return 'Cuenta Maestra';
        case 'socios': return 'Plan Socios (Multi)';
        case 'teams': return 'Plan Teams';
        case 'pro': return 'Plan Pro (1 Persona)';
        case 'trial': return 'Prueba Gratis (7D)';
        case 'basic': return 'Plan Básico';
        default: return 'Plan Desconocido';
    }
};

const ClientsTable = ({
    licenses,
    loading,
    error,
    searchTerm,
    onSearchChange,
    showTeamMembers,
    onShowTeamMembersChange,
    onViewTeam,
    onEditLicense,
    onAccess,
    onDelete,
    onRetry, // NEW: Retry function
    debugStats // NEW: Debug stats
}) => {
    const getProspects = () => licenses.filter(l => l.plan?.toLowerCase() === 'prospecto' || l.plan?.toLowerCase() === 'trial' || l.status === 'ACTIVE');

    return (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header with Search and Filter */}
            <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-brand-light">Gestión de Clientes</h3>
                <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 text-xs text-white/60 cursor-pointer select-none glass-panel px-3 py-1.5 rounded-lg hover:border-cyan-400/50 transition-all">
                        <input
                            type="checkbox"
                            checked={showTeamMembers}
                            onChange={(e) => onShowTeamMembersChange(e.target.checked)}
                            className="accent-brand-gold"
                        />
                        Mostrar Miembros de Equipo
                    </label>
                    <div className="relative w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light/40" size={16} />
                        <input
                            type="text"
                            placeholder="Buscar cliente..."
                            value={searchTerm}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className="w-full glass-input text-sm focus:border-cyan-400 py-2 pl-9 pr-4"
                        />
                    </div>
                </div>
            </div>

            {/* Table */}
            <Card className="overflow-hidden p-0 border border-white/5">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-brand-deep/50 border-b border-brand-light/5 text-xs uppercase text-brand-light/40">
                                <th className="p-4 font-bold">Empresa / Cliente</th>
                                <th className="p-4 font-bold">Plan Suscrito</th>
                                <th className="p-4 font-bold">Estado</th>
                                <th className="p-4 font-bold">Ingreso</th>
                                <th className="p-4 font-bold text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-light/5">
                            {loading ? (
                                <tr><td colSpan="5" className="p-8 text-center text-brand-light/40">Sincronizando datos de negocio...</td></tr>
                            ) : error ? (
                                <tr>
                                    <td colSpan="5" className="p-8 text-center text-red-400">
                                        <div className="flex flex-col items-center gap-3">
                                            <AlertTriangle size={24} />
                                            <p>{error}</p>
                                            {onRetry && (
                                                <button
                                                    onClick={onRetry}
                                                    className="mt-2 px-4 py-2 bg-brand-gold/20 hover:bg-brand-gold/40 text-brand-gold rounded-lg transition-colors flex items-center gap-2 font-bold"
                                                >
                                                    <RefreshCw size={16} /> Reintentar
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ) : licenses.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="p-8 text-center text-brand-light/40">
                                        <div className="flex flex-col items-center gap-3">
                                            <Users size={24} className="opacity-20" />
                                            <p>No se encontraron clientes.</p>
                                            <div className="text-[10px] text-brand-light/20 font-mono bg-black/20 p-2 rounded text-left">
                                                <p>Fetch: {debugStats?.usersFetched || 0} users, {debugStats?.hotmartFetched || 0} lic.</p>
                                                <p>Project: {debugStats?.projectId} | User: {debugStats?.authUid?.substring(0, 5)}...</p>
                                                {debugStats?.lastError && <p className="text-red-400 mt-1">{debugStats.lastError}</p>}
                                            </div>
                                            {onRetry && (
                                                <button
                                                    onClick={onRetry}
                                                    className="mt-2 text-xs text-brand-gold hover:underline flex items-center gap-1"
                                                >
                                                    <RefreshCw size={12} /> Reintentar Carga
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ) : (
                                licenses.map(license => (
                                    <tr key={license.id} className="hover:bg-brand-light/5 transition-colors group">
                                        {/* Company/Client */}
                                        <td className="p-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-lg font-bold shadow-lg ${license.isClient ? 'bg-gradient-to-br from-brand-gold/20 to-brand-deep border-brand-gold/20 text-brand-gold' : 'bg-white/5 border-white/10 text-brand-light/40'}`}>
                                                    {(license.companyName || license.owner || '?').charAt(0).toUpperCase()}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-brand-light text-base">{license.companyName || license.owner}</p>
                                                    <button
                                                        onClick={() => onViewTeam(license)}
                                                        className="text-xs text-brand-gold/60 hover:text-brand-gold flex items-center gap-1 mt-0.5 transition-colors"
                                                    >
                                                        <Users size={12} /> Ver Equipo ({license.memberCount})
                                                    </button>
                                                </div>
                                            </div>
                                        </td>

                                        {/* Plan */}
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                {getPlanIcon(license.plan)}
                                                <span className="text-sm text-brand-light/80 capitalize">{getPlanName(license.plan)}</span>
                                            </div>
                                        </td>

                                        {/* Status */}
                                        <td className="p-4">
                                            <span className={`text-xs font-bold px-2 py-1 rounded-full uppercase flex items-center gap-1 w-fit 
                                            ${['active', 'activa', 'activo'].includes((license.status || '').toLowerCase()) ? 'bg-green-500/10 text-green-400' :
                                                    (license.status === 'pending_activation' ? 'bg-yellow-500/10 text-yellow-400' : 'bg-red-500/10 text-red-400')}`}>
                                                <div className={`w-1.5 h-1.5 rounded-full 
                                                ${['active', 'activa', 'activo'].includes((license.status || '').toLowerCase()) ? 'bg-green-400' :
                                                        (license.status === 'pending_activation' ? 'bg-yellow-400' : 'bg-red-400')}`}></div>
                                                {['active', 'activa', 'activo'].includes((license.status || '').toLowerCase()) ? 'Activo' :
                                                    (license.status === 'pending_activation' ? 'Pendiente' : 'Inactivo')}
                                            </span>
                                        </td>

                                        {/* Revenue */}
                                        <td className="p-4 text-sm font-mono text-brand-light/60">
                                            {license.plan === 'socios' || license.plan === 'owner' || license.plan === 'trial' ? 'Gratis / Prueba' : `$${(PRICING[license.plan] || 0)}`}
                                        </td>

                                        {/* Actions */}
                                        <td className="p-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button onClick={() => onEditLicense(license)} className="p-1.5 text-brand-light/40 hover:text-brand-gold hover:bg-brand-gold/10 rounded-lg transition-colors" title="Editar Licencia">
                                                    <Edit size={16} />
                                                </button>
                                                {license.plan !== 'socios' && license.plan !== 'owner' && (
                                                    <button onClick={() => onEditLicense(license)} className="p-1.5 text-brand-light/40 hover:text-green-400 hover:bg-green-400/10 rounded-lg transition-colors" title="Hacer Upgrade de Plan">
                                                        <ArrowUpCircle size={16} />
                                                    </button>
                                                )}
                                                {(license.source !== 'hotmart' || ['socios', 'owner'].includes(license.plan)) && (
                                                    <button onClick={() => onAccess(license)} className="px-3 py-1.5 bg-brand-soft hover:bg-brand-gold/20 text-brand-light hover:text-brand-gold text-xs rounded-lg transition-all flex items-center gap-2 border border-white/5 hover:border-brand-gold/30">
                                                        <ExternalLink size={14} /> Entrar
                                                    </button>
                                                )}
                                                <button onClick={() => onDelete(license)} className="p-1.5 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-colors" title="Eliminar Usuario">
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

export default ClientsTable;
