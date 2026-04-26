import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { parseCurrency } from '../utils/formatUtils';
import { useData } from '../context/DataContext';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import WhatsAppButton from '../components/UI/WhatsAppButton';
import Input from '../components/UI/Input';
import { ArrowLeft, Building2, Phone, Mail, Calendar, DollarSign, Pencil, Trash2, User, FileText, Home, Building, LayoutGrid, List } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const PropertyLeads = () => {
    const { t } = useTranslation();
    const { propertyId } = useParams();
    const navigate = useNavigate();
    const { properties, leads, updateItem, deleteItem } = useData();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [activeTab, setActiveTab] = useState('FRIO'); // Default tab

    const property = properties.find(p => String(p.id) === String(propertyId));

    const initialLeadState = {
        nombre: '',
        empresa: '',
        telefono: '',
        email: '',
        propiedad: property ? property.name : '',
        observaciones: '',
        comentarios: '',
        precio: '',
        comision: '',
        estado: 'FRIO',
        origen: 'Manual',
        fechaIngreso: new Date().toISOString().split('T')[0]
    };
    const [newLead, setNewLead] = useState(initialLeadState);

    if (!property) {
        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-brand-light">
                <h2 className="text-2xl font-bold mb-2">Propiedad no encontrada</h2>
                <Button onClick={() => navigate('/properties')} variant="secondary">
                    Volver a Propiedades
                </Button>
            </div>
        );
    }

    const propertyLeads = leads.filter(lead =>
        lead.propiedad && lead.propiedad.toLowerCase().trim() === (property.name || '').toLowerCase().trim()
    );

    const tabs = [
        { id: 'FRIO', title: 'Frío', color: 'text-blue-400', border: 'border-blue-500' },
        { id: 'TIBIO', title: 'Tibio', color: 'text-yellow-400', border: 'border-yellow-500' },
        { id: 'CALIENTE', title: 'Caliente', color: 'text-red-400', border: 'border-red-500' },
        { id: 'VENTA', title: 'Venta / Ganado', color: 'text-green-400', border: 'border-green-500' },
        { id: 'SIN_RESPONDER', title: 'Sin Responder', color: 'text-gray-400', border: 'border-gray-500' },
        { id: 'DESCARTADO', title: 'Descartado', color: 'text-red-900/50', border: 'border-red-900/50' },
        { id: 'BROKER', title: 'Broker', color: 'text-purple-400', border: 'border-purple-500' },
    ];

    const getLeadsByStatus = (status) => {
        return propertyLeads.filter(lead => {
            if (status === 'VENTA') return lead.estado === 'VENTA' || lead.estado === 'GANADO';
            if (status === 'BROKER') return (lead.estado === 'BROKER' || lead.broker === true || String(lead.broker) === 'true');
            return (lead.estado || 'FRIO').toUpperCase() === status;
        });
    };

    const handleEditClick = (lead) => {
        let formattedDate = '';
        if (lead.fechaIngreso) {
            if (lead.fechaIngreso.includes('/')) {
                const parts = lead.fechaIngreso.split('/');
                if (parts.length === 3) {
                    formattedDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                }
            } else {
                formattedDate = lead.fechaIngreso.split('T')[0];
            }
        }

        const price = lead.precio || '';
        let commission = lead.comision || '';
        if (price && !commission) {
            commission = (parseFloat(price) * 0.05).toFixed(2);
        }

        setNewLead({
            ...lead,
            precio: price,
            comision: commission,
            fechaIngreso: formattedDate || new Date().toISOString().split('T')[0]
        });
        setEditingId(lead.id);
        setIsModalOpen(true);
    };

    const handleSaveLead = (e) => {
        e.preventDefault();
        const leadData = {
            ...newLead,
            precio: parseCurrency(newLead.precio),
            comision: parseCurrency(newLead.comision)
        };

        if (editingId) {
            updateItem('leads', editingId, leadData);
        }

        setIsModalOpen(false);
        setNewLead(initialLeadState);
        setEditingId(null);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setNewLead(initialLeadState);
        setEditingId(null);
    };

    const activeLeads = getLeadsByStatus(activeTab);

    return (
        <div className="space-y-6 h-[calc(100vh-140px)] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <Link to="/properties" className="text-brand-light/60 hover:text-brand-gold p-2 hover:bg-white/5 rounded-lg transition-colors">
                        <ArrowLeft size={24} />
                    </Link>
                    <div className="flex items-center gap-3 text-brand-gold">
                        <Building2 size={32} />
                        <div>
                            <h2 className="text-2xl font-bold text-brand-light">{property.name}</h2>
                            <p className="text-brand-light/60 text-sm">
                                Expediente de Prospectos
                            </p>
                        </div>
                    </div>
                </div>
                <div className="bg-white/5 px-4 py-2 rounded-lg border border-white/10">
                    <span className="text-brand-light/60 text-sm font-medium">Total: </span>
                    <span className="text-brand-gold font-bold text-lg">{propertyLeads.length}</span>
                </div>
            </div>

            {/* Tabs Navigation */}
            <div className="flex border-b border-white/10">
                {tabs.map(tab => {
                    const count = getLeadsByStatus(tab.id).length;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center gap-2 px-6 py-3 text-sm font-medium transition-all relative ${isActive
                                ? `text-brand-light`
                                : 'text-brand-light/40 hover:text-brand-light/70 hover:bg-white/5'
                                }`}
                        >
                            <span className={isActive ? tab.color : ''}>{tab.title}</span>
                            <span className={`px-2 py-0.5 rounded-full text-xs ${isActive ? 'bg-white/10 text-brand-light' : 'bg-black/20 text-brand-light/40'}`}>
                                {count}
                            </span>
                            {isActive && (
                                <motion.div
                                    layoutId="activeTab"
                                    className={`absolute bottom-0 left-0 right-0 h-0.5 ${tab.color.replace('text-', 'bg-')}`}
                                />
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Grid Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-1">
                {activeLeads.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        <AnimatePresence mode='popLayout'>
                            {activeLeads.map(lead => {
                                const getGradient = (status) => {
                                    switch (status) {
                                        case 'FRIO': return 'from-brand-deep to-blue-900/10 border-blue-500/20 hover:border-blue-500/50';
                                        case 'TIBIO': return 'from-brand-deep to-yellow-900/10 border-yellow-500/20 hover:border-yellow-500/50';
                                        case 'CALIENTE': return 'from-brand-deep to-red-900/10 border-red-500/20 hover:border-red-500/50';
                                        case 'VENTA':
                                        case 'GANADO': return 'from-brand-deep to-green-900/10 border-green-500/20 hover:border-green-500/50';
                                        default: return 'from-brand-deep to-brand-deep border-white/5';
                                    }
                                };

                                return (
                                    <motion.div
                                        key={lead.id}
                                        layout
                                        initial={{ opacity: 0, scale: 0.9 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0.9 }}
                                        onClick={() => handleEditClick(lead)} // Open modal on card click
                                        className={`p-4 rounded-xl shadow-sm hover:shadow-lg transition-all border group relative bg-gradient-to-br cursor-pointer ${getGradient(lead.estado)}`}
                                    >
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <span className="font-bold text-brand-light block text-lg truncate pr-2">{lead.nombre}</span>
                                                {lead.empresa && (
                                                    <span className="text-xs text-brand-light/60 flex items-center gap-1 mt-1">
                                                        <Building size={12} /> {lead.empresa}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex gap-1 items-center" onClick={e => e.stopPropagation()}>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); navigate('/agenda', { state: { createForLead: lead } }); }}
                                                    className="p-1.5 bg-blue-500/10 text-blue-400 rounded-lg hover:bg-blue-500 hover:text-white transition-all opacity-0 group-hover:opacity-100"
                                                    title="Agendar Cita"
                                                >
                                                    <Calendar size={16} />
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleEditClick(lead); }}
                                                    className="p-1.5 bg-brand-gold/10 text-brand-gold rounded-lg hover:bg-brand-gold hover:text-brand-deep transition-all"
                                                    title="Editar"
                                                >
                                                    <Pencil size={16} />
                                                </button>
                                                <div onClick={e => e.stopPropagation()} className="flex">
                                                    <WhatsAppButton
                                                        phoneNumber={lead.telefono}
                                                        target="lead"
                                                        targetId={lead.id}
                                                        className="bg-green-500/10 text-green-400 hover:bg-green-500 hover:text-white !p-1.5 !rounded-lg !shadow-none transition-all"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-2 mb-3">
                                            {lead.precio > 0 && (
                                                <div className="flex items-center justify-between bg-black/20 p-2 rounded-lg">
                                                    <div className="flex items-center gap-2 text-sm text-brand-light/80">
                                                        <DollarSign size={14} className="text-brand-gold" />
                                                        <span className="font-mono font-semibold">${Number(lead.precio).toLocaleString()}</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex justify-between items-center pt-2 border-t border-white/5">
                                            <div className="flex items-center gap-2">
                                                <div className="flex items-center gap-1 text-xs text-brand-light/40">
                                                    <Calendar size={12} />
                                                    <span>{lead.fechaIngreso || 'Sin fecha'}</span>
                                                </div>
                                                <div className="text-xs font-mono font-bold text-brand-gold/70 bg-black/40 px-2 py-0.5 rounded border border-brand-gold/20">
                                                    ID: {lead.id}
                                                </div>
                                            </div>
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (window.confirm(t('common.confirmDelete'))) {
                                                        deleteItem('leads', lead.id);
                                                    }
                                                }}
                                                className="text-white/20 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                                                title="Eliminar"
                                            >
                                                <Trash2 size={14} />
                                            </button>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center h-64 text-brand-light/20 border-2 border-dashed border-white/5 rounded-2xl">
                        <User size={48} className="mb-4 opacity-50" />
                        <p className="text-lg font-medium">No hay prospectos en esta categoría</p>
                    </div>
                )}
            </div>

            {/* Modal - Same as Leads.jsx */}
            <AnimatePresence>
                {isModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm"
                    >
                        <motion.div
                            initial={{ scale: 0.9, y: 20 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.9, y: 20 }}
                            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar"
                        >
                            <Card className="!bg-gradient-to-br !from-[#0c2e26]/95 !to-[#061a15]/95 !backdrop-blur-xl !border-[0.5px] !border-brand-gold/20 !shadow-2xl shadow-green-900/20">
                                <div className="flex justify-between items-center mb-6 border-b border-white/10 pb-4">
                                    <h3 className="text-xl font-bold text-brand-light">Editar Prospecto</h3>
                                    <button onClick={handleCloseModal} className="text-brand-light/50 hover:text-red-500 transition-colors">
                                        <span className="text-2xl">&times;</span>
                                    </button>
                                </div>

                                <form onSubmit={handleSaveLead} className="space-y-6">
                                    {/* ... Form fields identical to previous version ... */}
                                    <div>
                                        <h4 className="text-sm font-bold text-brand-gold uppercase tracking-wider mb-3 flex items-center gap-2">
                                            <User size={16} /> Información de Contacto
                                        </h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="md:col-span-2">
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">ID</label>
                                                <Input
                                                    value={newLead.id || ''}
                                                    disabled
                                                    className="font-mono font-bold opacity-50 cursor-not-allowed"
                                                    style={{ color: '#d4bb7a' }}
                                                />
                                            </div>
                                            <Input
                                                label="Nombre Completo" placeholder="Ej. Juan Pérez" required
                                                value={newLead.nombre} onChange={e => setNewLead({ ...newLead, nombre: e.target.value })}
                                            />
                                            <Input
                                                label="Empresa" placeholder="Ej. Inversiones S.A."
                                                value={newLead.empresa} onChange={e => setNewLead({ ...newLead, empresa: e.target.value })}
                                            />
                                            <Input
                                                label="Teléfono" placeholder="Ej. 50688888888" required
                                                value={newLead.telefono} onChange={e => setNewLead({ ...newLead, telefono: e.target.value })}
                                            />
                                            <Input
                                                label="Email" type="email" placeholder="juan@ejemplo.com"
                                                value={newLead.email} onChange={e => setNewLead({ ...newLead, email: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-brand-gold uppercase tracking-wider mb-3 flex items-center gap-2">
                                            <Home size={16} /> Interés y Estado
                                        </h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">Propiedad de Interés</label>
                                                <select
                                                    value={newLead.propiedad}
                                                    onChange={(e) => {
                                                        const pName = e.target.value;
                                                        const pObj = properties.find(p => p.name === pName);
                                                        setNewLead({
                                                            ...newLead,
                                                            propiedad: pName,
                                                            precio: pObj ? Number(pObj.salePrice ?? pObj.rentPrice ?? 0) : newLead.precio,
                                                            comision: pObj ? Number(pObj.saleCommission ?? pObj.rentCommission ?? 0) : newLead.comision
                                                        });
                                                    }}
                                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-[#0f1218] text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50"
                                                >
                                                    <option value="" className="bg-brand-deep text-white">Seleccionar Propiedad...</option>
                                                    {properties.map(p => (
                                                        <option key={p.id} value={p.name} className="bg-brand-deep text-white">{p.name}</option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">Estado</label>
                                                <select
                                                    value={newLead.estado}
                                                    onChange={e => setNewLead({ ...newLead, estado: e.target.value })}
                                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-[#0f1218] text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50"
                                                >
                                                    <option value="FRIO" className="bg-brand-deep text-white">Frío</option>
                                                    <option value="TIBIO" className="bg-brand-deep text-white">Tibio</option>
                                                    <option value="CALIENTE" className="bg-brand-deep text-white">Caliente</option>
                                                    <option value="VENTA" className="bg-brand-deep text-white">Venta</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">Fecha de Ingreso</label>
                                                <input
                                                    type="date"
                                                    value={newLead.fechaIngreso}
                                                    onChange={e => setNewLead({ ...newLead, fechaIngreso: e.target.value })}
                                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-brand-soft text-brand-light placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">Origen</label>
                                                <select
                                                    value={newLead.origen}
                                                    onChange={e => setNewLead({ ...newLead, origen: e.target.value })}
                                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-[#0f1218] text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50"
                                                >
                                                    <option value="Manual" className="bg-brand-deep text-white">Manual</option>
                                                    <option value="Facebook" className="bg-brand-deep text-white">Facebook</option>
                                                    <option value="Instagram" className="bg-brand-deep text-white">Instagram</option>
                                                    <option value="WhatsApp" className="bg-brand-deep text-white">WhatsApp</option>
                                                    <option value="Referido" className="bg-brand-deep text-white">Referido</option>
                                                    <option value="Web" className="bg-brand-deep text-white">Sitio Web</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-brand-gold uppercase tracking-wider mb-3 flex items-center gap-2">
                                            <DollarSign size={16} /> Detalles Económicos
                                        </h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <Input
                                                label="Presupuesto / Precio ($)" type="number" placeholder="0.00"
                                                value={newLead.precio}
                                                onChange={e => {
                                                    const price = e.target.value;
                                                    setNewLead({
                                                        ...newLead,
                                                        precio: price,
                                                        comision: (Number(price) * 0.05).toFixed(2)
                                                    });
                                                }}
                                            />
                                            <Input
                                                label="Comisión Estimada (5%)" type="number" placeholder="0.00"
                                                value={newLead.comision} onChange={e => setNewLead({ ...newLead, comision: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-sm font-bold text-brand-gold uppercase tracking-wider mb-3 flex items-center gap-2">
                                            <FileText size={16} /> Notas Adicionales
                                        </h4>
                                        <div className="space-y-4">
                                            <div>
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">Observaciones</label>
                                                <textarea
                                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-brand-soft text-brand-light placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50 min-h-[80px]"
                                                    placeholder="Detalles importantes sobre el cliente..."
                                                    value={newLead.observaciones}
                                                    onChange={e => setNewLead({ ...newLead, observaciones: e.target.value })}
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-sm font-medium text-brand-light/80 mb-1">Comentarios Internos</label>
                                                <textarea
                                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-brand-soft text-brand-light placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50 min-h-[80px]"
                                                    placeholder="Notas solo para uso interno..."
                                                    value={newLead.comentarios}
                                                    onChange={e => setNewLead({ ...newLead, comentarios: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                                        <Button type="button" variant="secondary" onClick={handleCloseModal}>{t('common.cancel')}</Button>
                                        <Button type="submit">{t('common.saveChanges')}</Button>
                                    </div>
                                </form>
                            </Card>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default PropertyLeads;
