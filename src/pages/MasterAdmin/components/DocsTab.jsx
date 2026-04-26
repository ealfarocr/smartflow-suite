/**
 * DocsTab - Knowledge base and documentation
 * Quick access to help articles and tutorials
 */
import React from 'react';
import Card from '../../../components/UI/Card';
import { Book, ExternalLink, Play, FileText, HelpCircle, Lightbulb, Video } from 'lucide-react';

const DocsTab = () => {
    const docs = [
        {
            category: 'Primeros Pasos',
            icon: Lightbulb,
            color: 'amber',
            items: [
                { title: 'Guía de Inicio Rápido', type: 'article', time: '5 min' },
                { title: 'Configurar tu primera propiedad', type: 'video', time: '3 min' },
                { title: 'Importar leads desde Excel', type: 'article', time: '4 min' }
            ]
        },
        {
            category: 'CRM y Leads',
            icon: FileText,
            color: 'blue',
            items: [
                { title: 'Gestión de leads', type: 'article', time: '6 min' },
                { title: 'Estados y automatizaciones', type: 'article', time: '8 min' },
                { title: 'Asignar leads a agentes', type: 'video', time: '4 min' }
            ]
        },
        {
            category: 'Integraciones',
            icon: HelpCircle,
            color: 'purple',
            items: [
                { title: 'Conectar Google Sheets', type: 'article', time: '5 min' },
                { title: 'Configurar Hotmart', type: 'article', time: '10 min' },
                { title: 'WhatsApp Business API', type: 'article', time: '7 min' }
            ]
        }
    ];

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header */}
            <div className="flex items-center gap-3">
                <div className="p-2 bg-brand-gold/20 rounded-lg">
                    <Book size={20} className="text-brand-gold" />
                </div>
                <div>
                    <h3 className="text-lg font-bold text-brand-light">Base de Conocimiento</h3>
                    <p className="text-xs text-brand-light/40">Tutoriales y documentación</p>
                </div>
            </div>

            {/* Search */}
            <div className="relative">
                <input
                    type="text"
                    placeholder="Buscar en la documentación..."
                    className="w-full glass-input text-sm py-3 px-4"
                />
            </div>

            {/* Documentation Categories */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {docs.map((section, idx) => {
                    const Icon = section.icon;
                    return (
                        <Card key={idx} className="p-5">
                            <div className="flex items-center gap-2 mb-4">
                                <div className={`p-2 bg-${section.color}-500/20 rounded-lg`}>
                                    <Icon size={18} className={`text-${section.color}-400`} />
                                </div>
                                <h4 className="font-bold text-brand-light">{section.category}</h4>
                            </div>

                            <div className="space-y-3">
                                {section.items.map((item, itemIdx) => (
                                    <a
                                        key={itemIdx}
                                        href="#"
                                        className="flex items-center justify-between p-3 bg-white/5 rounded-lg hover:bg-white/10 transition-colors group"
                                    >
                                        <div className="flex items-center gap-3">
                                            {item.type === 'video' ? (
                                                <Play size={14} className="text-red-400" />
                                            ) : (
                                                <FileText size={14} className="text-brand-light/40" />
                                            )}
                                            <span className="text-sm text-brand-light/80 group-hover:text-white transition-colors">
                                                {item.title}
                                            </span>
                                        </div>
                                        <span className="text-xs text-brand-light/40">{item.time}</span>
                                    </a>
                                ))}
                            </div>
                        </Card>
                    );
                })}
            </div>

            {/* Help Card */}
            <Card className="p-6 border-cyan-500/30 bg-gradient-to-r from-cyan-500/5 to-transparent">
                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="font-bold text-brand-light mb-1">¿Necesitas ayuda?</h4>
                        <p className="text-sm text-brand-light/60">
                            Contacta a soporte si no encuentras lo que buscas
                        </p>
                    </div>
                    <a
                        href="mailto:soporte@smartflow-suite.com"
                        className="px-4 py-2 bg-cyan-500 text-white rounded-lg font-bold text-sm flex items-center gap-2 hover:bg-cyan-600 transition-colors"
                    >
                        <ExternalLink size={14} /> Contactar Soporte
                    </a>
                </div>
            </Card>
        </div>
    );
};

export default DocsTab;
