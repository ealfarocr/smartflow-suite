/**
 * ChangelogTab - Version history and updates
 * Shows all system updates and changes
 */
import React from 'react';
import Card from '../../../components/UI/Card';
import { History, Tag, Sparkles, Bug, Zap, ArrowRight } from 'lucide-react';
import { CHANGELOG } from '../data/demoData';

const ChangelogTab = () => {
    const getVersionBadge = (type) => {
        switch (type) {
            case 'major':
                return { color: 'bg-green-500/20 text-green-400 border-green-500/30', icon: Sparkles };
            case 'minor':
                return { color: 'bg-blue-500/20 text-blue-400 border-blue-500/30', icon: Zap };
            case 'patch':
                return { color: 'bg-gray-500/20 text-gray-400 border-gray-500/30', icon: Bug };
            default:
                return { color: 'bg-white/10 text-white/60', icon: Tag };
        }
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString('es-ES', {
            day: 'numeric', month: 'long', year: 'numeric'
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex items-center gap-3">
                <div className="p-2 bg-brand-gold/20 rounded-lg">
                    <History size={20} className="text-brand-gold" />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-brand-light">Historial de Cambios</h3>
                    <p className="text-xs text-brand-light/40">Actualizaciones y mejoras del sistema</p>
                </div>
            </div>

            {/* Current Version */}
            <Card className="p-4 border-brand-gold/30 bg-brand-gold/5">
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-xs text-brand-gold uppercase font-bold">Versión Actual</span>
                        <p className="text-2xl font-bold text-white mt-1">{CHANGELOG[0]?.version}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-sm text-brand-light/60">{formatDate(CHANGELOG[0]?.date)}</p>
                        <p className="text-xs text-brand-gold">{CHANGELOG[0]?.title}</p>
                    </div>
                </div>
            </Card>

            {/* Timeline */}
            <div className="space-y-4">
                {CHANGELOG.map((release, idx) => {
                    const badge = getVersionBadge(release.type);
                    const Icon = badge.icon;

                    return (
                        <Card key={idx} className="p-0 overflow-hidden">
                            {/* Version Header */}
                            <div className="p-4 border-b border-white/5 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <span className={`px-2 py-1 rounded border text-sm font-mono font-bold ${badge.color}`}>
                                        v{release.version}
                                    </span>
                                    <h4 className="font-bold text-brand-light">{release.title}</h4>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Icon size={14} className={badge.color.split(' ')[1]} />
                                    <span className="text-xs text-brand-light/40">{formatDate(release.date)}</span>
                                </div>
                            </div>

                            {/* Changes List */}
                            <div className="p-4">
                                <ul className="space-y-2">
                                    {release.changes.map((change, changeIdx) => (
                                        <li key={changeIdx} className="flex items-start gap-2 text-sm text-brand-light/70">
                                            <ArrowRight size={14} className="text-brand-gold flex-shrink-0 mt-0.5" />
                                            {change}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
};

export default ChangelogTab;
