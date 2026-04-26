import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import { useFirebase } from '../context/FirebaseContext';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import WhatsAppButton from '../components/UI/WhatsAppButton';
import { User, Building2, Mail, Phone, Search, Plus, Edit, Trash2, DollarSign, RefreshCw, WifiOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getLeadValue, getLeadCommission, getCurrencySymbol } from '../utils/formatUtils';

const Clients = () => {
    const { t } = useTranslation();
    const { leads, properties, updateItem, deleteItem, syncFromGoogle, data } = useData();
    const { isConnected } = useFirebase();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [newClient, setNewClient] = useState({
        nombre: '',
        empresa: '',
        email: '',
        telefono: '',
        propiedad: '',
        precio: '',
        comision: ''
    });

    const currencySymbol = getCurrencySymbol(data?.currency);

    const handleSync = async () => {
        if (!isConnected) {
            alert("No estás conectado a Firebase.");
            return;
        }
        setIsSyncing(true);
        // syncFromGoogle in DataContext now actually calls Firebase fetch functions
        await syncFromGoogle();
        setIsSyncing(false);
    };

    // Filter leads to show only those with status 'GANADO' or 'VENTA' (Clients)
    const clients = leads.filter(lead => lead.estado === 'GANADO' || lead.estado === 'VENTA');

    const filteredClients = clients.filter(client =>
        (client.nombre || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (client.empresa || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleEditClick = (client) => {
        setNewClient({
            nombre: client.nombre || '',
            empresa: client.empresa || '',
            email: client.email || '',
            telefono: client.telefono || '',
            propiedad: client.propiedad || '',
            precio: getLeadValue(client, properties), // Use helper for initial value
            comision: getLeadCommission(client, properties) // Use helper for initial value
        });
        setEditingId(client.id);
        setIsModalOpen(true);
    };

    const handleSaveClient = (e) => {
        e.preventDefault();
        const clientData = {
            ...newClient,
            presupuesto: newClient.precio, // Map back to presupuesto
            estado: 'GANADO' // Ensure it stays as a client
        };

        if (editingId) {
            updateItem('leads', editingId, clientData);
        } else {
            // In a real scenario, adding a client might be different from adding a lead,
            // but here we treat them as leads with a specific status.
            // addItem('leads', { ...clientData, id: Date.now(), fechaIngreso: new Date().toLocaleDateString() });
            // For now, we might restrict adding clients directly or just add them as leads.
            // Let's assume we update the existing lead logic or just add it.
            updateItem('leads', Date.now(), clientData); // Placeholder if we were adding new
        }

        setIsModalOpen(false);
        setNewClient({ nombre: '', empresa: '', email: '', telefono: '', propiedad: '', precio: '', comision: '' });
        setEditingId(null);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setNewClient({ nombre: '', empresa: '', email: '', telefono: '', propiedad: '', precio: '', comision: '' });
        setEditingId(null);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-3 text-brand-gold">
                    <User size={32} />
                    <div>
                        <div>
                            <h2 className="text-2xl font-bold text-brand-light">{t('clients.title')}</h2>
                            <p className="text-brand-light/60 text-sm">{t('clients.subtitle')}</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <Button
                            onClick={handleSync}
                            variant="secondary"
                            disabled={isSyncing}
                            className={`border-white/10 ${!isConnected ? 'text-red-400 border-red-500/30 bg-red-500/10' : 'text-brand-light'}`}
                            title={!isConnected ? "Desconectado de Google Sheets" : "Sincronizar datos"}
                        >
                            {isSyncing ? (
                                <RefreshCw size={20} className="animate-spin" />
                            ) : !isConnected ? (
                                <WifiOff size={20} />
                            ) : (
                                <RefreshCw size={20} />
                            )}
                            <span className="hidden sm:inline ml-2">
                                {isSyncing ? 'Sincronizando...' : (!isConnected ? 'Desconectado' : 'Actualizar')}
                            </span>
                        </Button>
                        {/* <Button onClick={() => { setEditingId(null); setNewClient({ nombre: '', empresa: '', email: '', telefono: '', propiedad: '', precio: '', comision: '' }); setIsModalOpen(true); }} className="bg-brand-gold hover:bg-brand-gold/80 text-brand-deep font-bold">
                        <Plus size={20} /> Nuevo Cliente
                    </Button> */}
                    </div>
                </div>

                <div className="flex items-center gap-4 bg-brand-soft p-4 rounded-xl shadow-sm border border-white/10">
                    <Search className="text-brand-light/50" size={20} />
                    <input
                        type="text"
                        placeholder={t('clients.searchPlaceholder')}
                        className="bg-transparent border-none focus:ring-0 w-full text-brand-light placeholder-brand-light/30 outline-none"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>


            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredClients.length === 0 ? (
                    <div className="col-span-full text-center py-10 text-brand-light/40 italic">
                        {t('clients.noClients')}
                    </div>
                ) : (
                    filteredClients.map(client => (
                        <motion.div
                            key={client.id}
                            layout
                            initial={{ opacity: 0, scale: 0.9 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.9 }}
                            transition={{ duration: 0.2 }}
                        >
                            <Card className="relative overflow-hidden hover:shadow-2xl transition-all duration-300 h-full flex flex-col justify-between hover:-translate-y-1 hover:border-brand-gold/50 hover:shadow-brand-gold/10 bg-brand-soft border-brand-light/10">
                                {/* Status Stripe */}
                                <div className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${client.estado === 'VENTA' ? 'from-emerald-400 to-green-600' : 'from-brand-gold to-yellow-600'}`} />

                                <div className="relative z-10">
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-brand-soft border border-white/10 shadow-inner flex items-center justify-center text-brand-gold font-bold">
                                                {client.nombre ? client.nombre.charAt(0).toUpperCase() : <User size={18} />}
                                            </div>
                                            <div className="min-w-0">
                                                <h3 className="font-bold text-brand-light truncate pr-2">{client.nombre}</h3>
                                                {client.empresa && (
                                                    <div className="flex items-center gap-1 text-xs text-brand-light/60">
                                                        <Building2 size={10} />
                                                        <span className="truncate">{client.empresa}</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => handleEditClick(client)} className="p-1.5 rounded-lg hover:bg-white/5 text-brand-light/40 hover:text-brand-gold transition-colors">
                                                <Edit size={16} />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-3 text-sm text-brand-light/80">
                                        {(client.email || client.telefono) && (
                                            <div className="space-y-1 bg-brand-deep/30 p-2.5 rounded-lg border border-white/5">
                                                {client.email && (
                                                    <div className="flex items-center gap-2">
                                                        <Mail size={12} className="text-brand-gold/50" />
                                                        <a href={`mailto:${client.email}`} className="text-xs hover:text-brand-gold transition-colors truncate">{client.email}</a>
                                                    </div>
                                                )}
                                                {client.telefono && (
                                                    <div className="flex items-center gap-2">
                                                        <Phone size={12} className="text-brand-gold/50" />
                                                        <a href={`tel:${client.telefono}`} className="text-xs hover:text-brand-gold transition-colors">{client.telefono}</a>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {client.propiedad && (
                                            <div className="flex items-center gap-2 pt-1 px-1">
                                                <Building2 size={14} className="text-brand-gold" />
                                                <span className="truncate font-medium text-brand-light/90">{client.propiedad}</span>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-2 gap-2 pt-2">
                                            <div className="bg-brand-deep/50 p-2 rounded-lg border border-white/5">
                                                <span className="block text-[10px] uppercase tracking-wider text-brand-light/40 mb-0.5">{t('clients.price')}</span>
                                                <span className="font-bold text-brand-light text-sm">{currencySymbol}{getLeadValue(client, properties).toLocaleString()}</span>
                                            </div>
                                            <div className="bg-brand-gold/10 p-2 rounded-lg border border-brand-gold/20">
                                                <span className="block text-[10px] uppercase tracking-wider text-brand-gold/60 mb-0.5">{t('clients.commission')}</span>
                                                <span className="font-bold text-brand-gold text-sm">{currencySymbol}{getLeadCommission(client, properties).toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center bg-brand-deep/30 -mx-6 -mb-6 px-6 py-3">
                                    <div className="text-[10px] uppercase font-bold tracking-wider text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
                                        {client.estado === 'VENTA' ? 'Venta Cerrada' : 'Cliente Ganado'}
                                    </div>
                                    <WhatsAppButton
                                        phoneNumber={client.telefono}
                                        message={`Hola ${client.nombre}, espero que estés disfrutando de tu nueva propiedad.`}
                                        target="client"
                                        targetId={client.id}
                                        className="!py-1.5 !px-3 !text-xs"
                                    />
                                </div>
                            </Card>
                        </motion.div>
                    ))
                )}
            </div>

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
                            className="w-full max-w-md"
                        >
                            <Card>
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="text-xl font-bold text-brand-light">{editingId ? t('clients.editClient') : t('clients.newClient')}</h3>
                                    <button onClick={handleCloseModal} className="text-brand-light/50 hover:text-red-500">
                                        <span className="text-2xl">&times;</span>
                                    </button>
                                </div>
                                <form onSubmit={handleSaveClient} className="space-y-4">
                                    <Input label={t('clients.form.name')} value={newClient.nombre} onChange={e => setNewClient({ ...newClient, nombre: e.target.value })} required />
                                    <Input label={t('clients.form.company')} value={newClient.empresa} onChange={e => setNewClient({ ...newClient, empresa: e.target.value })} />
                                    <Input label={t('clients.form.email')} type="email" value={newClient.email} onChange={e => setNewClient({ ...newClient, email: e.target.value })} />
                                    <Input label={t('clients.form.phone')} type="tel" value={newClient.telefono} onChange={e => setNewClient({ ...newClient, telefono: e.target.value })} />
                                    <Input label={t('clients.form.property')} value={newClient.propiedad} onChange={e => setNewClient({ ...newClient, propiedad: e.target.value })} />
                                    <div className="grid grid-cols-2 gap-4">
                                        <Input label={`${t('clients.form.price')} (${currencySymbol})`} type="number" value={newClient.precio} onChange={e => setNewClient({ ...newClient, precio: e.target.value })} />
                                        <Input label={`${t('clients.form.commission')} (${currencySymbol})`} type="number" value={newClient.comision} onChange={e => setNewClient({ ...newClient, comision: e.target.value })} />
                                    </div>

                                    <div className="flex justify-end gap-3 mt-6">
                                        <Button type="button" variant="secondary" onClick={handleCloseModal}>{t('clients.actions.cancel')}</Button>
                                        <Button type="submit" className="bg-brand-gold hover:bg-brand-gold/80 text-brand-deep">
                                            {editingId ? t('clients.actions.saveChanges') : t('clients.actions.save')}
                                        </Button>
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

export default Clients;
