import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import { useNavigate } from 'react-router-dom';
import { Search, ChevronLeft, User, Building2, Phone, MapPin, ArrowRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const MobileSearch = () => {
    const { t } = useTranslation();
    const { leads, properties } = useData();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState({ leads: [], properties: [] });
    const inputRef = useRef(null);

    // Auto-focus input on mount
    useEffect(() => {
        setTimeout(() => inputRef.current?.focus(), 100);
    }, []);

    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults({ leads: [], properties: [] });
            return;
        }

        const query = searchQuery.toLowerCase();

        // Lead Search
        const filteredLeads = (leads || []).filter(lead =>
            (lead.nombre && lead.nombre.toLowerCase().includes(query)) ||
            (lead.telefono && lead.telefono.includes(query)) ||
            (lead.email && String(lead.email).toLowerCase().includes(query)) ||
            (lead.id && String(lead.id).includes(query))
        ).slice(0, 10);

        // Property Search
        const filteredProperties = (properties || []).map(prop => {
            const nameMatch = prop.name && prop.name.toLowerCase().includes(query);
            const locationMatch = prop.location && prop.location.toLowerCase().includes(query);

            // Basic Unit Match Logic
            let matchedUnit = null;
            if (prop.units && Array.isArray(prop.units)) {
                matchedUnit = prop.units.find(u => u.name && u.name.toLowerCase().includes(query));
            }
            if (!matchedUnit && prop.description && prop.description.startsWith('{')) {
                try {
                    const meta = JSON.parse(prop.description);
                    if (meta.units) matchedUnit = meta.units.find(u => u.name && u.name.toLowerCase().includes(query));
                } catch (e) { }
            }

            if (nameMatch || locationMatch || matchedUnit) {
                return { ...prop, matchedUnit: matchedUnit ? matchedUnit.name : null };
            }
            return null;
        }).filter(Boolean).slice(0, 10);

        setSearchResults({ leads: filteredLeads, properties: filteredProperties });
    }, [searchQuery, leads, properties]);

    return (
        <div className="flex flex-col h-full bg-brand-deep min-h-safe pb-safe">
            {/* Search Header */}
            <div className="px-4 py-4 border-b border-white/5 flex items-center gap-3 bg-brand-deep sticky top-0 z-10 pt-safe">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 rounded-full bg-white/5 text-white/70 hover:text-white"
                >
                    <ChevronLeft size={24} />
                </button>
                <div className="flex-1 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={18} />
                    <input
                        ref={inputRef}
                        type="search" // Shows 'Search' keyboard on mobile
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder="Buscar leads, propiedades..."
                        className="w-full bg-brand-soft border border-white/10 rounded-xl py-3 pl-10 pr-4 text-white placeholder-white/30 focus:border-brand-gold focus:outline-none"
                    />
                </div>
            </div>

            {/* Results */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
                {!searchQuery && (
                    <div className="text-center py-20 text-white/20">
                        <Search size={48} className="mx-auto mb-4 opacity-50" />
                        <p>Escribe para comenzar a buscar</p>
                    </div>
                )}

                {/* Leads Section */}
                <AnimatePresence>
                    {searchResults.leads.length > 0 && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                            <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <User size={12} /> {t('header.prospects') || 'PROSPECTOS'}
                            </h3>
                            <div className="space-y-2">
                                {searchResults.leads.map(lead => (
                                    <div
                                        key={lead.id}
                                        onClick={() => navigate('/leads', { state: { openLeadId: lead.id } })}
                                        className="bg-white/5 p-4 rounded-xl flex items-center justify-between active:bg-white/10"
                                    >
                                        <div>
                                            <p className="font-bold text-white">{lead.nombre}</p>
                                            <div className="flex items-center gap-3 text-xs text-white/50 mt-1">
                                                {lead.telefono && <span className="flex items-center gap-1"><Phone size={10} /> {lead.telefono}</span>}
                                                {lead.propiedad && <span className="flex items-center gap-1 truncate max-w-[120px]"><Building2 size={10} /> {lead.propiedad}</span>}
                                            </div>
                                        </div>
                                        <ArrowRight size={16} className="text-white/20" />
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Properties Section */}
                <AnimatePresence>
                    {searchResults.properties.length > 0 && (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                            <h3 className="text-xs font-bold text-white/40 uppercase tracking-widest mb-3 flex items-center gap-2">
                                <Building2 size={12} /> {t('header.properties') || 'PROPIEDADES'}
                            </h3>
                            <div className="space-y-2">
                                {searchResults.properties.map(prop => (
                                    <div
                                        key={prop.id}
                                        onClick={() => navigate('/properties', { state: { highlightPropertyId: prop.id } })}
                                        className="bg-white/5 p-4 rounded-xl flex items-center justify-between active:bg-white/10"
                                    >
                                        <div>
                                            {prop.matchedUnit ? (
                                                <p className="text-brand-gold font-bold">{prop.matchedUnit} <span className="text-white/60 font-normal text-xs">en {prop.name}</span></p>
                                            ) : (
                                                <p className="font-bold text-white">{prop.name}</p>
                                            )}
                                            <div className="flex items-center gap-1 text-xs text-white/50 mt-1">
                                                <MapPin size={10} /> {prop.location}
                                            </div>
                                        </div>
                                        <ArrowRight size={16} className="text-white/20" />
                                    </div>
                                ))}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>

                {searchQuery && searchResults.leads.length === 0 && searchResults.properties.length === 0 && (
                    <div className="text-center py-10 text-white/30">
                        <p>No se encontraron resultados para "{searchQuery}"</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MobileSearch;
