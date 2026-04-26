/**
 * SupportTab - Customer support ticket management
 * Shows open tickets, in-progress, and resolved issues
 */
import React, { useState } from 'react';
import Card from '../../../components/UI/Card';
import { MessageSquare, Search, AlertTriangle, Clock, CheckCircle, Circle, ChevronRight, User } from 'lucide-react';
import { DEMO_TICKETS } from '../data/demoData';

const SupportTab = ({ realTickets = [] }) => {
    const [showDemo, setShowDemo] = useState(true);
    const [filter, setFilter] = useState('all');
    const [selectedTicket, setSelectedTicket] = useState(null);

    const tickets = showDemo ? DEMO_TICKETS : realTickets;

    // Filter tickets
    const filteredTickets = filter === 'all'
        ? tickets
        : tickets.filter(t => t.status === filter);

    // Count by status
    const openCount = tickets.filter(t => t.status === 'open').length;
    const inProgressCount = tickets.filter(t => t.status === 'in_progress').length;
    const closedCount = tickets.filter(t => t.status === 'closed').length;

    const getStatusIcon = (status) => {
        switch (status) {
            case 'open': return <Circle size={14} className="text-yellow-400" />;
            case 'in_progress': return <Clock size={14} className="text-blue-400" />;
            case 'closed': return <CheckCircle size={14} className="text-green-400" />;
            default: return <Circle size={14} className="text-gray-400" />;
        }
    };

    const getPriorityBadge = (priority) => {
        const colors = {
            high: 'bg-red-500/20 text-red-400 border-red-500/30',
            medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
            low: 'bg-green-500/20 text-green-400 border-green-500/30'
        };
        return colors[priority] || colors.low;
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return 'Sin respuesta';
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 60) return `Hace ${diffMins}m`;
        if (diffHours < 24) return `Hace ${diffHours}h`;
        if (diffDays < 7) return `Hace ${diffDays}d`;
        return date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Demo Toggle */}
            {showDemo && (
                <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-yellow-400" />
                        <span className="text-sm text-yellow-400 font-medium">
                            Mostrando tickets de demostración
                        </span>
                    </div>
                    <button
                        onClick={() => setShowDemo(false)}
                        className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs font-bold rounded-lg hover:bg-yellow-500/30 transition-colors"
                    >
                        Ocultar Demo
                    </button>
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4">
                <Card
                    className={`p-4 cursor-pointer transition-all ${filter === 'open' ? 'border-yellow-500/50 bg-yellow-500/5' : ''}`}
                    onClick={() => setFilter(filter === 'open' ? 'all' : 'open')}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-yellow-500/20 rounded-lg">
                            <Circle size={20} className="text-yellow-400" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">{openCount}</p>
                            <p className="text-xs text-brand-light/40">Abiertos</p>
                        </div>
                    </div>
                </Card>

                <Card
                    className={`p-4 cursor-pointer transition-all ${filter === 'in_progress' ? 'border-blue-500/50 bg-blue-500/5' : ''}`}
                    onClick={() => setFilter(filter === 'in_progress' ? 'all' : 'in_progress')}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-500/20 rounded-lg">
                            <Clock size={20} className="text-blue-400" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">{inProgressCount}</p>
                            <p className="text-xs text-brand-light/40">En Progreso</p>
                        </div>
                    </div>
                </Card>

                <Card
                    className={`p-4 cursor-pointer transition-all ${filter === 'closed' ? 'border-green-500/50 bg-green-500/5' : ''}`}
                    onClick={() => setFilter(filter === 'closed' ? 'all' : 'closed')}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-500/20 rounded-lg">
                            <CheckCircle size={20} className="text-green-400" />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-white">{closedCount}</p>
                            <p className="text-xs text-brand-light/40">Resueltos</p>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Ticket List */}
            <Card className="p-0 overflow-hidden">
                <div className="p-4 border-b border-white/5 flex items-center justify-between">
                    <h3 className="font-bold text-brand-light flex items-center gap-2">
                        <MessageSquare size={18} className="text-brand-gold" />
                        Tickets de Soporte
                    </h3>
                    {filter !== 'all' && (
                        <button
                            onClick={() => setFilter('all')}
                            className="text-xs text-brand-gold hover:underline"
                        >
                            Ver todos
                        </button>
                    )}
                </div>

                <div className="divide-y divide-white/5">
                    {filteredTickets.length === 0 ? (
                        <div className="p-8 text-center text-brand-light/40">
                            No hay tickets {filter !== 'all' ? `con estado "${filter}"` : ''}
                        </div>
                    ) : (
                        filteredTickets.map(ticket => (
                            <div
                                key={ticket.id}
                                className="p-4 hover:bg-white/5 cursor-pointer transition-colors flex items-center gap-4"
                                onClick={() => setSelectedTicket(ticket)}
                            >
                                {/* Status Icon */}
                                <div className="flex-shrink-0">
                                    {getStatusIcon(ticket.status)}
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <h4 className="font-medium text-brand-light truncate">
                                            {ticket.subject}
                                        </h4>
                                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${getPriorityBadge(ticket.priority)}`}>
                                            {ticket.priority.toUpperCase()}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-brand-light/40">
                                        <span className="flex items-center gap-1">
                                            <User size={12} />
                                            {ticket.customer}
                                        </span>
                                        <span>•</span>
                                        <span>{ticket.messages} mensaje{ticket.messages > 1 ? 's' : ''}</span>
                                        <span>•</span>
                                        <span>{formatDate(ticket.createdAt)}</span>
                                    </div>
                                </div>

                                {/* Arrow */}
                                <ChevronRight size={16} className="text-brand-light/20" />
                            </div>
                        ))
                    )}
                </div>
            </Card>

            {/* Empty state for real data */}
            {!showDemo && tickets.length === 0 && (
                <div className="flex flex-col items-center justify-center p-12 text-center">
                    <MessageSquare size={48} className="text-brand-light/20 mb-4" />
                    <h3 className="text-xl font-bold text-brand-light mb-2">Sin tickets</h3>
                    <p className="text-brand-light/60 mb-4">
                        No hay tickets de soporte registrados aún.
                    </p>
                    <button
                        onClick={() => setShowDemo(true)}
                        className="px-4 py-2 bg-brand-gold text-brand-deep rounded-lg font-bold hover:bg-brand-gold/90 transition-colors"
                    >
                        Ver Datos de Demo
                    </button>
                </div>
            )}
        </div>
    );
};

export default SupportTab;
