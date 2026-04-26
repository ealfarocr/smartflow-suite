/**
 * TeamViewModal - Modal to view team members of a business
 * Shows all users belonging to a license/company
 */
import React from 'react';
import { Users, XCircle, Trash2 } from 'lucide-react';

const TeamViewModal = ({
    license,
    allLicenses,
    onClose,
    onDeleteMember
}) => {
    if (!license) return null;

    // Find all members of this team
    const teamMembers = allLicenses
        .filter(u =>
            (u.spreadsheetId && u.spreadsheetId === license.spreadsheetId) ||
            (u.companyName && license.companyName && u.companyName === license.companyName)
        )
        .sort((a, b) => (a.role === 'owner' ? -1 : 1)); // Owner first

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-brand-deep border border-white/10 rounded-2xl w-full max-w-5xl p-6 shadow-2xl max-h-[85vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h3 className="text-xl font-bold text-brand-light flex items-center gap-2">
                            <Users className="text-brand-gold" size={24} />
                            {license.companyName || license.owner}
                        </h3>
                        <p className="text-sm text-brand-light/50">Miembros del equipo registrados</p>
                    </div>
                    <button onClick={onClose} className="text-brand-light/40 hover:text-white">
                        <XCircle size={24} />
                    </button>
                </div>

                {/* Members Table */}
                <div className="flex-1 overflow-auto bg-black/40 rounded-xl border border-white/5 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar]:h-1.5 [&::-webkit-scrollbar-thumb]:bg-white/10 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
                    <table className="w-full text-left">
                        <thead className="bg-brand-gold/10 text-brand-gold uppercase font-bold text-xs sticky top-0 bg-brand-deep z-10">
                            <tr>
                                <th className="p-4">Usuario</th>
                                <th className="p-4">Rol</th>
                                <th className="p-4">Email</th>
                                <th className="p-4 text-right">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/10">
                            {teamMembers.map((member, idx) => (
                                <tr key={idx} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${member.role === 'owner' || member.role === 'admin' ? 'bg-brand-gold text-brand-deep' : 'bg-white/10 text-brand-light'}`}>
                                                {(member.name || member.email || '?').charAt(0).toUpperCase()}
                                            </div>
                                            <span className="font-medium text-brand-light">{member.name || 'Sin Nombre'}</span>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded-full ${member.role === 'owner' ? 'bg-purple-500/20 text-purple-400' : (member.role === 'admin' ? 'bg-brand-gold/20 text-brand-gold' : 'bg-white/10 text-brand-light/60')}`}>
                                            {member.role || 'User'}
                                        </span>
                                    </td>
                                    <td className="p-4 text-sm text-brand-light/60">{member.email}</td>
                                    <td className="p-4 text-right">
                                        <button
                                            onClick={() => onDeleteMember(member)}
                                            className="p-1.5 bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white rounded-lg transition-colors"
                                            title="Eliminar Miembro"
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* Footer */}
                <div className="mt-4 pt-4 border-t border-white/10 flex justify-end">
                    <button onClick={onClose} className="px-4 py-2 bg-brand-soft hover:bg-brand-soft/80 text-brand-light rounded-lg transition-colors font-bold text-sm">
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
};

export default TeamViewModal;
