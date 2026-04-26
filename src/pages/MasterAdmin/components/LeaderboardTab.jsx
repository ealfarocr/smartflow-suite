/**
 * LeaderboardTab - Customer rankings
 * Shows top customers by leads, sales, and activity
 */
import React, { useState } from 'react';
import Card from '../../../components/UI/Card';
import { Trophy, Users, DollarSign, Activity, Medal, ArrowUp, ArrowDown, AlertTriangle } from 'lucide-react';
import { DEMO_LEADERBOARD } from '../data/demoData';

const LeaderboardTab = ({ realData }) => {
    const [showDemo, setShowDemo] = useState(true);
    const [activeBoard, setActiveBoard] = useState('byLeads');

    const data = showDemo ? DEMO_LEADERBOARD : realData;

    const getMedalIcon = (rank) => {
        switch (rank) {
            case 1: return <Medal size={20} className="text-yellow-400" />;
            case 2: return <Medal size={20} className="text-gray-300" />;
            case 3: return <Medal size={20} className="text-amber-600" />;
            default: return <span className="w-5 h-5 flex items-center justify-center text-xs text-brand-light/40">#{rank}</span>;
        }
    };

    const boards = [
        { key: 'byLeads', label: 'Por Leads', icon: Users, color: 'text-blue-400' },
        { key: 'bySales', label: 'Por Ventas', icon: DollarSign, color: 'text-green-400' },
        { key: 'byActivity', label: 'Por Actividad', icon: Activity, color: 'text-purple-400' }
    ];

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Demo Toggle */}
            {showDemo && (
                <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-yellow-400" />
                        <span className="text-sm text-yellow-400 font-medium">Mostrando rankings de demostración</span>
                    </div>
                    <button onClick={() => setShowDemo(false)} className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs font-bold rounded-lg">
                        Ocultar Demo
                    </button>
                </div>
            )}

            {/* Header */}
            <div className="flex items-center gap-3">
                <div className="p-3 bg-brand-gold/20 rounded-xl">
                    <Trophy size={24} className="text-brand-gold" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-brand-light">Leaderboard</h3>
                    <p className="text-sm text-brand-light/40">Ranking de clientes más activos</p>
                </div>
            </div>

            {/* Board Selector */}
            <div className="flex gap-2">
                {boards.map(board => {
                    const Icon = board.icon;
                    return (
                        <button
                            key={board.key}
                            onClick={() => setActiveBoard(board.key)}
                            className={`flex-1 p-4 rounded-xl border transition-all flex items-center justify-center gap-2 ${activeBoard === board.key
                                    ? 'bg-brand-gold/10 border-brand-gold/30 text-brand-gold'
                                    : 'bg-white/5 border-white/10 text-brand-light/60 hover:bg-white/10'
                                }`}
                        >
                            <Icon size={18} className={activeBoard === board.key ? board.color : ''} />
                            <span className="font-bold text-sm">{board.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* Leaderboard Table */}
            <Card className="p-0 overflow-hidden">
                <div className="divide-y divide-white/5">
                    {data?.[activeBoard]?.map((entry, idx) => (
                        <div
                            key={idx}
                            className={`p-4 flex items-center gap-4 ${entry.rank === 1 ? 'bg-yellow-500/5' :
                                    entry.rank === 2 ? 'bg-gray-400/5' :
                                        entry.rank === 3 ? 'bg-amber-600/5' : ''
                                }`}
                        >
                            {/* Rank */}
                            <div className="w-10 flex justify-center">
                                {getMedalIcon(entry.rank)}
                            </div>

                            {/* Company Info */}
                            <div className="flex-1">
                                <p className="font-bold text-brand-light">{entry.company}</p>
                                <p className="text-xs text-brand-light/40">{entry.owner}</p>
                            </div>

                            {/* Stats */}
                            <div className="text-right">
                                {activeBoard === 'byLeads' && (
                                    <>
                                        <p className="text-xl font-bold text-white">{entry.count}</p>
                                        <p className="text-xs text-green-400 flex items-center justify-end gap-1">
                                            <ArrowUp size={12} /> {entry.change} este mes
                                        </p>
                                    </>
                                )}
                                {activeBoard === 'bySales' && (
                                    <>
                                        <p className="text-xl font-bold text-green-400">${entry.amount.toLocaleString()}</p>
                                        <p className="text-xs text-brand-light/40">{entry.count} ventas cerradas</p>
                                    </>
                                )}
                                {activeBoard === 'byActivity' && (
                                    <>
                                        <p className="text-xl font-bold text-white">{entry.sessions}</p>
                                        <p className="text-xs text-brand-light/40">sesiones • {entry.avgTime}/sesión</p>
                                    </>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            </Card>

            {/* Legend */}
            <div className="flex items-center justify-center gap-6 text-xs text-brand-light/40">
                <span className="flex items-center gap-1"><Medal size={14} className="text-yellow-400" /> Oro</span>
                <span className="flex items-center gap-1"><Medal size={14} className="text-gray-300" /> Plata</span>
                <span className="flex items-center gap-1"><Medal size={14} className="text-amber-600" /> Bronce</span>
            </div>
        </div>
    );
};

export default LeaderboardTab;
