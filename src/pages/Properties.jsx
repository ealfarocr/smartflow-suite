import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import { useFirebase } from '../context/FirebaseContext';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import { askAI } from '../services/cloudflareAIService';
import { Building2, Plus, Search, Edit, Trash2, Users, RefreshCw, WifiOff, Zap, Activity, Home, Save, Check, DollarSign, ArrowUp, ArrowDown, AlignCenter, Percent, Sparkles, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { compressImage } from '../utils/imageUtils';
import { getCurrencySymbol, CURRENCY_OPTIONS } from '../utils/formatUtils';
import DiscoveryChat from '../components/AI/DiscoveryChat';
import CollapsibleCard from '../components/UI/CollapsibleCard';
import AdaptiveSection from '../components/UI/AdaptiveSection';

const Properties = () => {
    const { t } = useTranslation();
    const { properties, leads, addItem, updateItem, deleteItem, syncFromGoogle, data } = useData();
    const { isConnected } = useFirebase();

    const currency = data?.currency || 'USD';
    const currencySymbol = getCurrencySymbol(currency);
    // const { isConnected, connect } = useGoogle(); // Removed connect, handled globally/auto
    const navigate = useNavigate();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [newProperty, setNewProperty] = useState({ name: '', salePrice: '', saleCommission: '', rentPrice: '', rentCommission: '', image: null, imagePosition: 'center', description: '', units: [] });
    const [saleCommissionType, setSaleCommissionType] = useState('DIRECT'); // DIRECT, SHARED, REFERRAL, CUSTOM
    const [rentCommissionType, setRentCommissionType] = useState('DIRECT');
    const [customCommissionPartner1, setCustomCommissionPartner1] = useState('');
    const [customCommissionPartner2, setCustomCommissionPartner2] = useState('');
    const [customCommissionPartner1Type, setCustomCommissionPartner1Type] = useState('PERCENT'); // PERCENT, FIXED
    const [customCommissionPartner2Type, setCustomCommissionPartner2Type] = useState('PERCENT');
    const [customCommissionPartner3, setCustomCommissionPartner3] = useState('');
    const [customCommissionPartner3Type, setCustomCommissionPartner3Type] = useState('PERCENT'); // PERCENT, FIXED
    const [showPartner3, setShowPartner3] = useState(false);
    const [isCompressing, setIsCompressing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [propertyType, setPropertyType] = useState('INDIVIDUAL'); // INDIVIDUAL, PROJECT
    const [propertyCurrency, setPropertyCurrency] = useState('USD'); // Moneda individual de la propiedad
    const [isGeneratingDescription, setIsGeneratingDescription] = useState(false);

    // Símbolo de moneda para la propiedad actual (no el global)
    const propertyCurrencySymbol = getCurrencySymbol(propertyCurrency);

    // AI Description Generator
    const handleGenerateDescription = async () => {
        if (isGeneratingDescription || !newProperty.name) return;

        setIsGeneratingDescription(true);
        try {
            const prompt = `Genera una descripción atractiva y profesional en español para una propiedad inmobiliaria con las siguientes características:
            - Nombre: ${newProperty.name}
            - Tipo: ${propertyType === 'PROJECT' ? 'Proyecto inmobiliario' : 'Propiedad individual'}
            - Precio: ${propertyCurrencySymbol}${newProperty.salePrice || 'No especificado'}
            ${newProperty.description ? `- Notas actuales: ${newProperty.description}` : ''}
            
            La descripción debe ser persuasiva, destacar beneficios y usar un tono profesional de bienes raíces. Máximo 3-4 oraciones.`;

            const description = await askAI(prompt, { type: 'property_description' });

            setNewProperty(prev => ({
                ...prev,
                description: description
            }));
        } catch (err) {
            console.error('AI Description Error:', err);
            alert('Error al generar descripción. Intenta de nuevo.');
        } finally {
            setIsGeneratingDescription(false);
        }
    };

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

    const filteredProperties = (properties || [])
        .filter(property => (property.name ? String(property.name).toLowerCase() : '').includes(searchTerm.toLowerCase()))
        .sort((a, b) => (b.cantidadLeads || 0) - (a.cantidadLeads || 0));

    const handleEditClick = (property) => {
        let parsedUnits = [];
        let parsedDescription = property.description || '';
        let sComm = property.saleCommission;
        let rPrice = property.rentPrice;
        let rComm = property.rentCommission;
        let sType = property.saleCommissionType;
        let rType = property.rentCommissionType;
        let cPartner1 = '';
        let cPartner2 = '';
        let cPartner3 = '';
        let cPartner1Type = 'PERCENT';
        let cPartner2Type = 'PERCENT';
        let cPartner3Type = 'PERCENT';

        try {
            if (property.description && property.description.startsWith('{')) {
                const metadata = JSON.parse(property.description);
                parsedUnits = metadata.units || [];
                parsedDescription = metadata.description || '';
                sComm = metadata.saleCommission || sComm;
                rPrice = metadata.rentPrice || rPrice;
                rComm = metadata.rentCommission || rComm;
                sType = metadata.saleCommissionType || sType;
                rType = metadata.rentCommissionType || rType;
                if (metadata.propertyType) setPropertyType(metadata.propertyType);
                else setPropertyType('INDIVIDUAL');
                // Cargar moneda de la propiedad
                if (metadata.currency) setPropertyCurrency(metadata.currency);
                else setPropertyCurrency('USD');

                // Extracción de comisiones de socios
                cPartner1 = metadata.customCommissionPartner1 || '';
                cPartner2 = metadata.customCommissionPartner2 || '';
                cPartner3 = metadata.customCommissionPartner3 || '';
                cPartner1Type = metadata.customCommissionPartner1Type || 'PERCENT';
                cPartner2Type = metadata.customCommissionPartner2Type || 'PERCENT';
                cPartner3Type = metadata.customCommissionPartner3Type || 'PERCENT';
            } else if (property.description && property.description.startsWith('[')) {
                parsedUnits = JSON.parse(property.description);
            }
        } catch (e) {
            console.error("Error parsing property metadata:", e);
        }

        const metaPos = (property.description && property.description.startsWith('{')) ? JSON.parse(property.description).imagePosition : 'center';

        // Determine Sale Commission Type
        if (!sType) {
            sType = 'CUSTOM';
            const sPrice = Number(property.salePrice) || 0;
            const comm = Number(sComm) || 0;
            if (sPrice > 0) {
                const ratio = comm / sPrice;
                if (Math.abs(ratio - 0.05) < 0.001) sType = 'DIRECT';
                else if (Math.abs(ratio - 0.025) < 0.001) sType = 'SHARED';
                else if (Math.abs(ratio - 0.02) < 0.001) sType = 'REFERRAL';
            } else {
                sType = 'DIRECT';
            }
        }

        // Determine Rent Commission Type
        if (!rType) {
            rType = 'CUSTOM';
            const price = Number(rPrice) || 0;
            const comm = Number(rComm) || 0;
            if (price > 0) {
                const ratio = comm / price;
                if (Math.abs(ratio - 0.05) < 0.001) rType = 'DIRECT';
                else if (Math.abs(ratio - 0.025) < 0.001) rType = 'SHARED';
                else if (Math.abs(ratio - 0.02) < 0.001) rType = 'REFERRAL';
            } else {
                rType = 'DIRECT';
            }
        }

        setNewProperty({
            name: property.name,
            salePrice: property.salePrice || '',
            // FIX: Preserve custom commission values including 0 - only default to 5% if truly undefined
            saleCommission: sComm !== undefined && sComm !== null && sComm !== '' ? sComm : (property.salePrice ? (property.salePrice * 0.05).toFixed(2) : ''),
            rentPrice: rPrice || '',
            rentCommission: rComm !== undefined && rComm !== null && rComm !== '' ? rComm : (rPrice ? (rPrice * 0.05).toFixed(2) : ''),
            image: property.image || null,
            imagePosition: metaPos || 'center',
            description: parsedDescription,
            units: parsedUnits
        });
        setSaleCommissionType(sType);
        setRentCommissionType(rType);

        // Restaurar valores de socios
        setCustomCommissionPartner1(cPartner1);
        setCustomCommissionPartner2(cPartner2);
        setCustomCommissionPartner1Type(cPartner1Type);
        setCustomCommissionPartner2Type(cPartner2Type);
        setCustomCommissionPartner3(cPartner3);
        setCustomCommissionPartner3Type(cPartner3Type);
        setShowPartner3(!!cPartner3);

        setEditingId(property.id);
        setIsModalOpen(true);
    };

    const handleImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            setIsCompressing(true);
            let compressedBase64 = await compressImage(file, 300, 0.5);

            // Check if image fits in Google Sheets cell (approx 50k chars limit)
            if (compressedBase64.length > 45000) {
                console.warn(`Image too large (${compressedBase64.length} chars), trying aggressive compression...`);
                compressedBase64 = await compressImage(file, 250, 0.3);
            }

            if (compressedBase64.length > 48000) {
                alert("⚠️ La imagen es demasiado compleja incluso comprimida. Podría no sincronizarse con Google Sheets. Intenta con una imagen más simple o pequeña.");
            }

            setNewProperty(prev => ({ ...prev, image: compressedBase64 }));
        } catch (error) {
            console.error("Error compressing image:", error);
            alert("Error al procesar la imagen. Intenta con una más pequeña.");
        } finally {
            setIsCompressing(false);
        }
    };

    const location = useLocation();

    useEffect(() => {
        if (location.state?.highlightPropertyId && properties.length > 0) {
            const propId = location.state.highlightPropertyId;
            const propertyToHighlight = properties.find(p => String(p.id) === String(propId));

            if (propertyToHighlight) {
                handleEditClick(propertyToHighlight);
                // Optional: Scroll to top or filter
                // setSearchTerm(propertyToHighlight.name); 

                // Clear state to prevent reopening on refresh
                navigate(location.pathname, { replace: true, state: {} });
            }
        }
    }, [location.state, properties, navigate]);

    const parseFormattedNumber = (val) => {
        if (!val) return 0;
        return Number(String(val).replace(/,/g, '')) || 0;
    };

    const handleSaveProperty = async (e) => {
        e.preventDefault();
        if (isSaving) return;
        setIsSaving(true);

        try {
            // Serialize extended metadata to description
            const metadata = {
                description: newProperty.description,
                units: newProperty.units,
                saleCommission: newProperty.saleCommission,
                rentPrice: newProperty.rentPrice,
                rentCommission: newProperty.rentCommission,
                saleCommissionType,
                rentCommissionType,
                propertyType,
                currency: propertyCurrency,
                imagePosition: newProperty.imagePosition || 'center',
                // Guardar porcentajes de socios
                customCommissionPartner1,
                customCommissionPartner2,
                customCommissionPartner3,
                customCommissionPartner1Type,
                customCommissionPartner2Type,
                customCommissionPartner3Type
            };
            const descriptionJSON = JSON.stringify(metadata);

            const propertyData = {
                ...newProperty,
                salePrice: parseFormattedNumber(newProperty.salePrice),
                saleCommission: parseFormattedNumber(newProperty.saleCommission),
                rentPrice: parseFormattedNumber(newProperty.rentPrice),
                rentCommission: parseFormattedNumber(newProperty.rentCommission),
                saleCommissionType,
                rentCommissionType,
                description: descriptionJSON
            };

            if (editingId) {
                await updateItem('properties', editingId, propertyData);
            } else {
                // Add initial fields for new properties
                const newPropertyData = {
                    ...propertyData,
                    createdAt: new Date().toISOString(),
                    cantidadLeads: 0,
                    leadsAsociados: []
                };
                await addItem('properties', newPropertyData);
            }

            handleCloseModal();
        } catch (error) {
            console.error("Error saving property:", error);
            alert("Error al guardar: " + error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setNewProperty({ name: '', salePrice: '', saleCommission: '', rentPrice: '', rentCommission: '', image: null, imagePosition: 'center', description: '', units: [] });
        setSaleCommissionType('DIRECT');
        setRentCommissionType('DIRECT');
        setPropertyType('INDIVIDUAL');
        setPropertyCurrency('USD');
        setCustomCommissionPartner1('');
        setCustomCommissionPartner2('');
        setCustomCommissionPartner1Type('PERCENT');
        setCustomCommissionPartner2Type('PERCENT');
        setCustomCommissionPartner3('');
        setCustomCommissionPartner3Type('PERCENT');
        setShowPartner3(false);
        setEditingId(null);
    };

    return (
        <div className="space-y-6 h-[calc(100vh-100px)] overflow-hidden flex flex-col">
            <DiscoveryChat properties={properties} />
            {/* Header Section */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
                <div className="flex items-center gap-3 text-brand-gold">
                    <Building2 size={32} />
                    <div>
                        <div className="flex items-center gap-3">
                            <h2 className="text-2xl font-bold text-brand-light">{t('properties.title')}</h2>
                            <span className="bg-brand-gold/20 text-brand-gold text-xs font-bold px-2 py-1 rounded-full border border-brand-gold/30">
                                {properties.length}
                            </span>
                        </div>
                        <div className="flex gap-3 text-xs text-brand-light/60 mt-1">
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span> {t('properties.counts.sale')}: {properties.filter(p => p.salePrice > 0).length}</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-500"></span> {t('properties.counts.rent')}: {properties.filter(p => p.rentPrice > 0).length}</span>
                        </div>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Button
                        onClick={handleSync}
                        variant="secondary"
                        disabled={isSyncing}
                        className={`border-white/10 ${!isConnected ? 'text-red-400 border-red-500/30 bg-red-500/10 hover:bg-red-500/20 cursor-pointer' : 'text-brand-light'}`}
                        title={!isConnected ? "Click para conectar con Google Sheets" : "Sincronizar datos"}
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
                    <Button onClick={() => {
                        setEditingId(null);
                        setNewProperty({ name: '', salePrice: '', saleCommission: '', rentPrice: '', rentCommission: '', image: null, description: '', units: [] });
                        setSaleCommissionType('DIRECT');
                        setRentCommissionType('DIRECT');
                        setIsModalOpen(true);
                    }} className="bg-brand-gold hover:bg-brand-gold/80 text-brand-deep font-bold">
                        <Plus size={20} /> {t('properties.newProperty')}
                    </Button>
                </div>
            </div>

            {/* Search Bar */}
            <div className="flex items-center gap-4 bg-brand-soft p-4 rounded-xl shadow-sm border border-brand-light/10 shrink-0">
                <Search className="text-brand-light/50" size={20} />
                <input
                    type="text"
                    placeholder={t('properties.searchPlaceholder')}
                    className="bg-transparent border-none focus:ring-0 w-full text-brand-light placeholder-brand-light/30 outline-none"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>

            {/* Property Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-y-auto custom-scrollbar pb-20">
                {filteredProperties.map(property => (
                    <motion.div
                        key={property.id}
                        layout
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                    >
                        <Card className="hover:shadow-2xl transition-all duration-300 h-full flex flex-col justify-between hover:border-brand-gold/50 hover:shadow-brand-gold/10 hover:-translate-y-1 overflow-hidden relative group">
                            <div>
                                <div className="relative h-48 -mx-6 -mt-6 mb-4 bg-brand-deep/50 group">
                                    {property.image ? (
                                        <img
                                            src={property.image}
                                            alt={property.name}
                                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                                            style={{ objectPosition: (() => { try { return JSON.parse(property.description).imagePosition || 'center' } catch (e) { return 'center' } })() }}
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-brand-gold/20">
                                            <Building2 size={64} />
                                        </div>
                                    )}
                                    <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 p-1 rounded-lg backdrop-blur-sm">
                                        <button
                                            onClick={() => handleEditClick(property)}
                                            className="text-white/80 hover:text-brand-gold transition-colors p-1"
                                        >
                                            <Edit size={16} />
                                        </button>
                                        <button onClick={() => deleteItem('properties', property.id)} className="text-white/80 hover:text-red-500 transition-colors p-1"><Trash2 size={16} /></button>
                                    </div>
                                </div>

                                {/* Logic to determine Project vs Individual inside the loop */}
                                {(() => {
                                    let isProject = false;
                                    let units = [];
                                    let propCurrency = 'USD'; // Default currency
                                    try {
                                        if (property.description && property.description.startsWith('{')) {
                                            const meta = JSON.parse(property.description);
                                            isProject = meta.propertyType === 'PROJECT';
                                            units = meta.units || [];
                                            propCurrency = meta.currency || 'USD';
                                        }
                                    } catch (e) { }

                                    const propSymbol = getCurrencySymbol(propCurrency);

                                    return (
                                        <>
                                            <div className="absolute top-2 left-2 z-10">
                                                {isProject && (
                                                    <span className="bg-brand-gold text-brand-deep text-[10px] font-black px-2 py-1 rounded shadow-md uppercase tracking-wider">
                                                        {t('properties.card.projectTag')}
                                                    </span>
                                                )}
                                            </div>

                                            <h3 className="font-bold text-lg text-brand-light mb-1 mt-2">{property.name}</h3>

                                            {/* Price and Commission Display */}
                                            <div className="mt-3 space-y-2">
                                                {/* Sale Price */}
                                                <div className="flex justify-between items-center text-sm">
                                                    <span className="text-brand-light/60">{isProject ? t('properties.card.priceFrom') : t('properties.card.sale')}</span>
                                                    <span className="font-bold text-brand-light">
                                                        {property.salePrice ? `${propSymbol}${Number(property.salePrice).toLocaleString()}` : <span className="text-xs italic text-brand-light/40">--</span>}
                                                    </span>
                                                </div>

                                                {isProject ? (
                                                    <div className="flex justify-between items-center text-sm pt-1 border-t border-white/5">
                                                        <span className="text-brand-light/60">{t('properties.card.inventory')}</span>
                                                        <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px]">
                                                            <span className="text-green-400 font-bold">{units.filter(u => !u.status || u.status === 'AVAILABLE').length} {t('properties.card.available')}</span>
                                                            <span className="text-yellow-400 font-bold">{units.filter(u => u.status === 'RESERVED').length} {t('properties.card.reserved')}</span>
                                                            <span className="text-red-400 font-bold">{units.filter(u => u.status === 'SOLD').length} {t('properties.card.sold')}</span>
                                                            <span className="text-brand-light/40 font-medium">/ {units.length} {t('properties.card.total')}</span>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <>
                                                        {property.salePrice > 0 && (
                                                            <div className="flex justify-between items-center text-sm">
                                                                <span className="text-brand-gold/80">{t('properties.card.commission')}</span>
                                                                <span className="font-bold text-brand-gold">
                                                                    {propSymbol}{property.saleCommission ? Number(property.saleCommission).toLocaleString() : (Number(property.salePrice) * 0.05).toLocaleString()}
                                                                </span>
                                                            </div>
                                                        )}

                                                        {/* Rent Price */}
                                                        <div className="flex justify-between items-center text-sm pt-1 border-t border-white/5">
                                                            <span className="text-brand-light/60">{t('properties.card.rent')}</span>
                                                            <span className="font-bold text-brand-light">
                                                                {property.rentPrice ? `${propSymbol}${Number(property.rentPrice).toLocaleString()}` : <span className="text-xs italic text-brand-light/40">--</span>}
                                                            </span>
                                                        </div>
                                                        {property.rentPrice > 0 && (
                                                            <div className="flex justify-between items-center text-sm">
                                                                <span className="text-brand-gold/80">{t('properties.card.commission')}</span>
                                                                <span className="font-bold text-brand-gold">
                                                                    {propSymbol}{property.rentCommission ? Number(property.rentCommission).toLocaleString() : (Number(property.rentPrice) * 0.05).toLocaleString()}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </>
                                    );
                                })()}

                                <Link
                                    to={`/properties/${property.id}/leads`}
                                    className="flex items-center justify-between mt-4 pt-4 border-t border-white/10 cursor-pointer group hover:bg-white/5 transition-colors rounded-b-lg px-2 -mx-2"
                                >
                                    <div className="flex items-center gap-2 text-brand-light/60 group-hover:text-brand-gold transition-colors">
                                        <Users size={16} />
                                        <span className="text-sm font-medium">{t('properties.card.leads')}</span>
                                    </div>
                                    <span className="text-brand-gold font-bold text-lg group-hover:scale-110 transition-transform">
                                        {property.cantidadLeads || 0}
                                    </span>
                                </Link>
                            </div>
                        </Card>
                    </motion.div>
                ))}
            </div>

            <AnimatePresence>
                {isModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-[#000000]/90 flex items-center justify-center z-[100] p-4 backdrop-blur-md"
                        onClick={handleCloseModal}
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 20, opacity: 0 }}
                            animate={{ scale: 1, y: 0, opacity: 1 }}
                            exit={{ scale: 0.95, y: 20, opacity: 0 }}
                            transition={{ type: "spring", damping: 25, stiffness: 300 }}
                            className="w-full max-w-[1700px] h-[90vh] flex flex-col relative"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="!bg-gradient-to-br !from-[#0c2e26]/95 !to-[#061a15]/95 !backdrop-blur-xl !border-[0.5px] !border-brand-gold/20 !shadow-2xl shadow-green-900/20 rounded-3xl flex flex-col h-full overflow-hidden">

                                {/* Header */}
                                <div className="px-8 py-6 bg-transparent border-b border-white/5 flex justify-between items-center shrink-0 relative overflow-hidden">
                                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-gold/50 to-transparent opacity-30"></div>

                                    <div className="flex items-center gap-6 relative z-10">
                                        <div className="p-4 bg-gradient-to-br from-brand-gold/20 to-brand-gold/5 rounded-2xl border border-brand-gold/10 text-brand-gold shadow-lg shadow-brand-gold/5">
                                            {editingId ? <Edit size={28} /> : <Plus size={28} />}
                                        </div>
                                        <div>
                                            <h3 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
                                                {editingId ? t('properties.editProperty') : t('properties.newProperty')}
                                                {editingId && <span className="text-xs font-mono bg-white/5 px-2 py-1 rounded text-white/30 border border-white/5">#{String(editingId).slice(-4)}</span>}
                                            </h3>
                                            <p className="text-white/40 text-sm font-medium mt-1">Gestión completa de inventario y valores financieros</p>
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleCloseModal}
                                        className="group p-2 rounded-full hover:bg-white/5 transition-all duration-300"
                                    >
                                        <div className="w-10 h-10 flex items-center justify-center rounded-full border border-white/10 text-white/50 group-hover:text-white group-hover:border-white/30 transition-all">
                                            <Activity size={20} className="rotate-45" />
                                        </div>
                                    </button>
                                </div>

                                <form onSubmit={handleSaveProperty} className="flex-1 overflow-hidden flex flex-col">
                                    <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-20">

                                            {/* COLUMN 1: VISUAL & IDENTITY (4 Cols) */}
                                            <div className="lg:col-span-4 space-y-6">

                                                {/* Image Upload Big Card */}
                                                <div className="bg-[#13161c] rounded-2xl p-6 border border-white/5 shadow-lg group hover:border-white/10 transition-colors">
                                                    <label className="block text-xs font-bold uppercase tracking-[0.2em] text-white/40 mb-4 flex items-center gap-2">
                                                        <Building2 size={16} className="text-brand-gold" /> {t('properties.form.imageLabel')}
                                                    </label>

                                                    <div className="w-full aspect-video rounded-xl bg-black/40 border-2 border-dashed border-white/10 flex flex-col items-center justify-center relative overflow-hidden group/image transition-all hover:border-brand-gold/30 hover:bg-black/20">
                                                        {newProperty.image ? (
                                                            <>
                                                                <img
                                                                    src={newProperty.image}
                                                                    alt="Preview"
                                                                    className="w-full h-full object-cover transition-transform duration-700 group-hover/image:scale-105"
                                                                    style={{ objectPosition: newProperty.imagePosition || 'center' }}
                                                                />
                                                                <div className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center opacity-0 group-hover/image:opacity-100 transition-all backdrop-blur-sm gap-4 z-20">
                                                                    <div className="flex gap-2 bg-black/50 p-2 rounded-lg border border-white/10" onClick={e => e.stopPropagation()}>
                                                                        <button type="button" onClick={(e) => { e.stopPropagation(); setNewProperty(prev => ({ ...prev, imagePosition: 'top' })); }} className={`p-2 rounded hover:bg-white/10 ${newProperty.imagePosition === 'top' ? 'text-brand-gold bg-white/10' : 'text-white/50'}`} title="Alinear Arriba"><ArrowUp size={20} /></button>
                                                                        <button type="button" onClick={(e) => { e.stopPropagation(); setNewProperty(prev => ({ ...prev, imagePosition: 'center' })); }} className={`p-2 rounded hover:bg-white/10 ${!newProperty.imagePosition || newProperty.imagePosition === 'center' ? 'text-brand-gold bg-white/10' : 'text-white/50'}`} title="Centrar"><AlignCenter size={20} /></button>
                                                                        <button type="button" onClick={(e) => { e.stopPropagation(); setNewProperty(prev => ({ ...prev, imagePosition: 'bottom' })); }} className={`p-2 rounded hover:bg-white/10 ${newProperty.imagePosition === 'bottom' ? 'text-brand-gold bg-white/10' : 'text-white/50'}`} title="Alinear Abajo"><ArrowDown size={20} /></button>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setNewProperty({ ...newProperty, image: null })}
                                                                        className="flex items-center gap-2 px-4 py-2 bg-red-500/20 text-red-500 rounded-xl hover:bg-red-500 hover:text-white transition-all transform hover:scale-105 border border-red-500/30"
                                                                    >
                                                                        <Trash2 size={20} />
                                                                        <span className="font-bold text-sm">Eliminar Imagen</span>
                                                                    </button>
                                                                </div>
                                                            </>
                                                        ) : (
                                                            <div className="flex flex-col items-center gap-3 p-6 text-center">
                                                                <div className="p-4 bg-white/5 rounded-full mb-1 group-hover/image:scale-110 transition-transform duration-300">
                                                                    <Plus size={32} className="text-white/20 group-hover/image:text-brand-gold transition-colors" />
                                                                </div>
                                                                <div>
                                                                    <p className="text-brand-gold font-bold text-lg">Subir Fotografía</p>
                                                                    <p className="text-white/30 text-xs mt-1">Recomendado: 1200x800px (Max 5MB)</p>
                                                                </div>
                                                            </div>
                                                        )}
                                                        {!newProperty.image && (
                                                            <input type="file" accept="image/*" onChange={handleImageUpload} className="absolute inset-0 cursor-pointer opacity-0 z-10" disabled={isCompressing} />
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Core Details */}
                                                <AdaptiveSection
                                                    title={t('properties.form.detailsTitle') || "Detalles de la Propiedad"}
                                                    icon={Building2}
                                                    defaultOpen={false}
                                                    className="border border-brand-gold/10"
                                                >
                                                    <div className="space-y-5">
                                                        <Input
                                                            label={propertyType === 'PROJECT' ? t('properties.form.nameProject') : t('properties.form.nameProperty')}
                                                            placeholder="Ej: Penthouse Luxury Ocean View"
                                                            required
                                                            value={newProperty.name}
                                                            onChange={e => setNewProperty({ ...newProperty, name: e.target.value })}
                                                            className="!bg-black/20 !border-white/5 focus:!border-brand-gold/50 !rounded-xl !text-xl !py-4 font-bold tracking-tight"
                                                        />

                                                        <div>
                                                            <label className="block text-xs font-bold uppercase tracking-[0.2em] text-white/40 mb-3">{t('properties.propertyType')}</label>
                                                            <div className="grid grid-cols-2 gap-3">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPropertyType('INDIVIDUAL')}
                                                                    className={`py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 border ${propertyType === 'INDIVIDUAL' ? 'bg-brand-gold text-black border-brand-gold shadow-lg shadow-brand-gold/20' : 'bg-black/20 text-white/40 border-white/5 hover:border-white/20 hover:text-white'}`}
                                                                >
                                                                    <Home size={16} /> {t('properties.types.individual')}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPropertyType('PROJECT')}
                                                                    className={`py-3 px-4 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 border ${propertyType === 'PROJECT' ? 'bg-brand-gold text-black border-brand-gold shadow-lg shadow-brand-gold/20' : 'bg-black/20 text-white/40 border-white/5 hover:border-white/20 hover:text-white'}`}
                                                                >
                                                                    <Building2 size={16} /> {t('properties.types.project')}
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <label className="block text-xs font-bold uppercase tracking-[0.2em] text-white/40 mb-3">Descripción / Detalles</label>
                                                            <textarea
                                                                placeholder="Ingrese características, amenidades y detalles importantes..."
                                                                value={newProperty.description || ''}
                                                                onChange={e => setNewProperty({ ...newProperty, description: e.target.value })}
                                                                className="w-full bg-black/20 border border-white/5 rounded-xl p-4 text-sm text-white focus:border-brand-gold/50 outline-none h-32 resize-none placeholder:text-white/20 leading-relaxed hover:bg-black/30 transition-colors"
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={handleGenerateDescription}
                                                                disabled={isGeneratingDescription || !newProperty.name}
                                                                className="mt-2 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition-all border bg-purple-500/10 border-purple-500/30 text-purple-400 hover:bg-purple-500/20 hover:border-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed"
                                                            >
                                                                {isGeneratingDescription ? (
                                                                    <>
                                                                        <Loader2 size={16} className="animate-spin" />
                                                                        Generando...
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <Sparkles size={16} />
                                                                        Generar Descripción con IA
                                                                    </>
                                                                )}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </AdaptiveSection>
                                            </div>

                                            {/* COLUMN 2: FINANCIALS (4 Cols) */}
                                            <div className="lg:col-span-4 space-y-6">
                                                <AdaptiveSection
                                                    title="Estructura Financiera"
                                                    icon={DollarSign}
                                                    defaultOpen={false}
                                                    className="border border-brand-gold/10"
                                                >
                                                    <div className="space-y-8 flex-1 overflow-y-auto custom-scrollbar pr-2">

                                                        {/* VENTA BLOCK */}
                                                        <div className="space-y-4">
                                                            <div className="flex items-center justify-between mb-2">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-brand-gold"></span>
                                                                    <h5 className="text-sm font-bold text-white/70 uppercase tracking-widest">Venta</h5>
                                                                </div>
                                                                {/* Selector de Moneda */}
                                                                <div className="flex items-center gap-1 bg-black/30 p-1 rounded-lg border border-white/10">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setPropertyCurrency('USD')}
                                                                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${propertyCurrency === 'USD' ? 'bg-green-500 text-white shadow-lg' : 'text-white/40 hover:text-white hover:bg-white/10'}`}
                                                                    >
                                                                        $ USD
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setPropertyCurrency('CRC')}
                                                                        className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${propertyCurrency === 'CRC' ? 'bg-blue-500 text-white shadow-lg' : 'text-white/40 hover:text-white hover:bg-white/10'}`}
                                                                    >
                                                                        ₡ CRC
                                                                    </button>
                                                                </div>
                                                            </div>
                                                            {/* Campos de Precio y Comisión - cambia según tipo */}
                                                            {/* Campos de Precio y Comisión - cambia según tipo */}
                                                            {saleCommissionType === 'MANUAL' ? (
                                                                // Vista MANUAL
                                                                <div className="space-y-4" key="view-manual">
                                                                    {/* Precio Venta */}
                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-white/30 text-lg font-medium z-10 pointer-events-none">{propertyCurrencySymbol}</span>
                                                                        <Input
                                                                            label={`Precio Venta`}
                                                                            type="text" placeholder="0"
                                                                            value={newProperty.salePrice || ''}
                                                                            onChange={e => {
                                                                                const raw = String(e.target.value).replace(/,/g, '');
                                                                                if (isNaN(raw)) return;
                                                                                setNewProperty(prev => ({ ...prev, salePrice: raw }));
                                                                            }}
                                                                            className="!bg-black/20 !border-white/5 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono font-bold"
                                                                        />
                                                                    </div>

                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-brand-gold/50 text-lg font-medium z-10 pointer-events-none">{propertyCurrencySymbol}</span>
                                                                        <div className="space-y-1">
                                                                            <label className="block text-sm font-medium text-gray-300">
                                                                                Comisión Manual Total
                                                                            </label>
                                                                            <input
                                                                                key="manual-comm-input-native"
                                                                                type="text"
                                                                                placeholder="0"
                                                                                value={newProperty.saleCommission || ''}
                                                                                onChange={e => {
                                                                                    const raw = String(e.target.value).replace(/,/g, '');
                                                                                    if (isNaN(raw)) return;
                                                                                    setNewProperty(prev => ({ ...prev, saleCommission: raw }));
                                                                                }}
                                                                                className="glass-input w-full px-4 py-2 rounded-lg !bg-brand-gold/5 !border-brand-gold/10 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono !text-brand-gold font-bold"
                                                                            />
                                                                        </div>
                                                                        <div className="absolute top-0 right-0 text-[10px] bg-brand-gold/10 text-brand-gold/60 px-2 py-1 rounded">
                                                                            {((Number(newProperty.saleCommission) || 0) / (Number(newProperty.salePrice) || 1) * 100).toFixed(2)}%
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ) : saleCommissionType === 'CUSTOM' ? (
                                                                // Vista PERSONALIZADA: Precio + Socio 1 + Socio 2
                                                                <div className="space-y-4" key="view-custom">
                                                                    {/* Precio Venta */}
                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-white/30 text-lg font-medium z-10 pointer-events-none">{propertyCurrencySymbol}</span>
                                                                        <Input
                                                                            label={`Precio Venta`}
                                                                            type="text" placeholder="0"
                                                                            value={newProperty.salePrice || ''}
                                                                            onChange={e => {
                                                                                const raw = String(e.target.value).replace(/,/g, '');
                                                                                if (isNaN(raw)) return;

                                                                                // Calculate new total based on types
                                                                                const p1Val = Number(customCommissionPartner1) || 0;
                                                                                const p2Val = Number(customCommissionPartner2) || 0;
                                                                                const p3Val = Number(customCommissionPartner3) || 0;
                                                                                const price = Number(raw) || 0;

                                                                                const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                const p3Amt = customCommissionPartner3Type === 'PERCENT' ? (price * p3Val / 100) : p3Val;

                                                                                const totalComm = (p1Amt + p2Amt + p3Amt).toFixed(2);
                                                                                setNewProperty(prev => ({ ...prev, salePrice: raw, saleCommission: totalComm }));
                                                                            }}
                                                                            className="!bg-black/20 !border-white/5 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono font-bold"
                                                                        />
                                                                        {newProperty.salePrice > 0 && (
                                                                            <div className="absolute top-0 right-0 text-[10px] bg-white/5 px-2 py-1 rounded text-white/30">
                                                                                Precio Lista
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {/* Comisiones por Socio - DISEÑO 10/10 MEJORADO */}
                                                                    <div className="flex justify-between items-end mb-2">
                                                                        <label className="text-[10px] font-bold text-white/30 uppercase tracking-wider">
                                                                            Distribución de Socios
                                                                        </label>
                                                                        {showPartner3 ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setShowPartner3(false);
                                                                                    setCustomCommissionPartner3('');
                                                                                    // Recalculate
                                                                                    const p1Val = Number(customCommissionPartner1) || 0;
                                                                                    const p2Val = Number(customCommissionPartner2) || 0;
                                                                                    const price = Number(newProperty.salePrice) || 0;
                                                                                    const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                    const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                    setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt).toFixed(2) }));
                                                                                }}
                                                                                className="text-[10px] text-red-400 hover:text-red-300 font-bold uppercase tracking-wider flex items-center gap-1 bg-red-500/10 px-2 py-1 rounded hover:bg-red-500/20 transition-all border border-red-500/20"
                                                                            >
                                                                                <Trash2 size={10} /> Quitar Socio 3
                                                                            </button>
                                                                        ) : (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setShowPartner3(true)}
                                                                                className="text-[10px] text-purple-400 hover:text-purple-300 font-bold uppercase tracking-wider flex items-center gap-1 bg-purple-500/10 px-2 py-1 rounded hover:bg-purple-500/20 transition-all border border-purple-500/20"
                                                                            >
                                                                                <Plus size={10} /> Agregar Socio 3
                                                                            </button>
                                                                        )}
                                                                    </div>

                                                                    <div className={`grid ${showPartner3 ? 'grid-cols-3' : 'grid-cols-2'} gap-4 transition-all duration-300`}>
                                                                        {/* Socio 1 */}
                                                                        <div className="bg-[#0c2e26]/50 border border-green-500/20 rounded-2xl p-4 flex flex-col gap-4 shadow-lg shadow-green-900/10 relative overflow-hidden group hover:border-green-500/40 transition-colors">
                                                                            {/* Header */}
                                                                            <div className="flex justify-between items-center z-10 gap-2">
                                                                                <label className="text-[10px] font-black text-green-400 uppercase tracking-widest flex items-center gap-2 whitespace-nowrap">
                                                                                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></div>
                                                                                    Socio 1
                                                                                </label>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        const newType = customCommissionPartner1Type === 'PERCENT' ? 'FIXED' : 'PERCENT';
                                                                                        setCustomCommissionPartner1Type(newType);
                                                                                        // Recalculate logic preserved
                                                                                        const p1Val = Number(customCommissionPartner1) || 0;
                                                                                        const p2Val = Number(customCommissionPartner2) || 0;
                                                                                        const p3Val = Number(customCommissionPartner3) || 0;
                                                                                        const price = Number(newProperty.salePrice) || 0;
                                                                                        const p1Amt = newType === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                        const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                        const p3Amt = customCommissionPartner3Type === 'PERCENT' ? (price * p3Val / 100) : p3Val;
                                                                                        setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt + p3Amt).toFixed(2) }));
                                                                                    }}
                                                                                    className="text-[9px] font-bold bg-green-500/10 hover:bg-green-500/20 text-green-400 px-2 py-1 rounded-full border border-green-500/30 transition-all uppercase tracking-wider truncate"
                                                                                >
                                                                                    {customCommissionPartner1Type === 'PERCENT' ? '% Porcent' : '$ Fijo'}
                                                                                </button>
                                                                            </div>

                                                                            {/* Input Area */}
                                                                            <div className="relative z-10 px-0">
                                                                                <div className="relative flex items-center justify-center">
                                                                                    <input
                                                                                        type="text"
                                                                                        placeholder="0"
                                                                                        value={customCommissionPartner1 || ''}
                                                                                        onChange={e => {
                                                                                            // Logic preserved
                                                                                            const val = e.target.value.replace(/[^0-9.]/g, '');
                                                                                            setCustomCommissionPartner1(val);
                                                                                            const p1Val = Number(val) || 0;
                                                                                            const p2Val = Number(customCommissionPartner2) || 0;
                                                                                            const p3Val = Number(customCommissionPartner3) || 0;
                                                                                            const price = Number(newProperty.salePrice) || 0;
                                                                                            const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                            const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                            const p3Amt = customCommissionPartner3Type === 'PERCENT' ? (price * p3Val / 100) : p3Val;
                                                                                            setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt + p3Amt).toFixed(2) }));
                                                                                        }}
                                                                                        className="w-full bg-transparent border-b-2 border-green-500/30 text-2xl font-bold text-center text-white focus:border-green-500 outline-none py-2 placeholder-green-900/50 transition-colors"
                                                                                    />
                                                                                    <span className="absolute right-0 top-1/2 -translate-y-1/2 text-green-500/50 text-sm font-bold pointer-events-none">
                                                                                        {customCommissionPartner1Type === 'PERCENT' ? '%' : ''}
                                                                                    </span>
                                                                                    {customCommissionPartner1Type === 'FIXED' && (
                                                                                        <span className="absolute left-0 top-1/2 -translate-y-1/2 text-green-500/50 text-sm font-bold pointer-events-none">
                                                                                            {propertyCurrencySymbol}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>

                                                                            {/* Result Display Box */}
                                                                            <div className="mt-auto bg-black/40 rounded-xl p-2 border border-white/5 flex flex-col items-center justify-center min-h-[50px] z-10 w-full overflow-hidden">
                                                                                <span className="text-[8px] text-white/30 uppercase tracking-widest font-bold mb-0.5 whitespace-nowrap">
                                                                                    {customCommissionPartner1Type === 'PERCENT' ? 'Monto Calc.' : 'Equiv. %'}
                                                                                </span>
                                                                                <span className={`font-bold text-green-400 text-center leading-tight whitespace-nowrap ${showPartner3 ? 'text-xs' : 'text-lg'}`}>
                                                                                    {customCommissionPartner1Type === 'PERCENT' ? (
                                                                                        `${propertyCurrencySymbol}${((Number(newProperty.salePrice) || 0) * (Number(customCommissionPartner1) || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
                                                                                    ) : (
                                                                                        `${((Number(customCommissionPartner1) || 0) / (Number(newProperty.salePrice) || 1) * 100).toFixed(2)}%`
                                                                                    )}
                                                                                </span>
                                                                            </div>

                                                                            {/* Background Decoration */}
                                                                            <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-green-500/5 rounded-full blur-3xl pointer-events-none"></div>
                                                                        </div>

                                                                        {/* Socio 2 */}
                                                                        <div className="bg-[#0c1a2e]/50 border border-blue-500/20 rounded-2xl p-4 flex flex-col gap-4 shadow-lg shadow-blue-900/10 relative overflow-hidden group hover:border-blue-500/40 transition-colors">
                                                                            {/* Header */}
                                                                            <div className="flex justify-between items-center z-10 gap-2">
                                                                                <label className="text-[10px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2 whitespace-nowrap">
                                                                                    <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></div>
                                                                                    Socio 2
                                                                                </label>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => {
                                                                                        const newType = customCommissionPartner2Type === 'PERCENT' ? 'FIXED' : 'PERCENT';
                                                                                        setCustomCommissionPartner2Type(newType);
                                                                                        // Recalculate logic preserved
                                                                                        const p1Val = Number(customCommissionPartner1) || 0;
                                                                                        const p2Val = Number(customCommissionPartner2) || 0;
                                                                                        const p3Val = Number(customCommissionPartner3) || 0;
                                                                                        const price = Number(newProperty.salePrice) || 0;
                                                                                        const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                        const p2Amt = newType === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                        const p3Amt = customCommissionPartner3Type === 'PERCENT' ? (price * p3Val / 100) : p3Val;
                                                                                        setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt + p3Amt).toFixed(2) }));
                                                                                    }}
                                                                                    className="text-[9px] font-bold bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full border border-blue-500/30 transition-all uppercase tracking-wider truncate"
                                                                                >
                                                                                    {customCommissionPartner2Type === 'PERCENT' ? '% Porcent' : '$ Fijo'}
                                                                                </button>
                                                                            </div>

                                                                            {/* Input Area */}
                                                                            <div className="relative z-10 px-0">
                                                                                <div className="relative flex items-center justify-center">
                                                                                    <input
                                                                                        type="text"
                                                                                        placeholder="0"
                                                                                        value={customCommissionPartner2 || ''}
                                                                                        onChange={e => {
                                                                                            // Logic preserved
                                                                                            const val = e.target.value.replace(/[^0-9.]/g, '');
                                                                                            setCustomCommissionPartner2(val);
                                                                                            const p1Val = Number(customCommissionPartner1) || 0;
                                                                                            const p2Val = Number(val) || 0;
                                                                                            const p3Val = Number(customCommissionPartner3) || 0;
                                                                                            const price = Number(newProperty.salePrice) || 0;
                                                                                            const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                            const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                            const p3Amt = customCommissionPartner3Type === 'PERCENT' ? (price * p3Val / 100) : p3Val;
                                                                                            setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt + p3Amt).toFixed(2) }));
                                                                                        }}
                                                                                        className="w-full bg-transparent border-b-2 border-blue-500/30 text-2xl font-bold text-center text-white focus:border-blue-500 outline-none py-2 placeholder-blue-900/50 transition-colors"
                                                                                    />
                                                                                    <span className="absolute right-0 top-1/2 -translate-y-1/2 text-blue-500/50 text-sm font-bold pointer-events-none">
                                                                                        {customCommissionPartner2Type === 'PERCENT' ? '%' : ''}
                                                                                    </span>
                                                                                    {customCommissionPartner2Type === 'FIXED' && (
                                                                                        <span className="absolute left-0 top-1/2 -translate-y-1/2 text-blue-500/50 text-sm font-bold pointer-events-none">
                                                                                            {propertyCurrencySymbol}
                                                                                        </span>
                                                                                    )}
                                                                                </div>
                                                                            </div>

                                                                            {/* Result Display Box */}
                                                                            <div className="mt-auto bg-black/40 rounded-xl p-2 border border-white/5 flex flex-col items-center justify-center min-h-[50px] z-10 w-full overflow-hidden">
                                                                                <span className="text-[8px] text-white/30 uppercase tracking-widest font-bold mb-0.5 whitespace-nowrap">
                                                                                    {customCommissionPartner2Type === 'PERCENT' ? 'Monto Calc.' : 'Equiv. %'}
                                                                                </span>
                                                                                <span className={`font-bold text-blue-400 text-center leading-tight whitespace-nowrap ${showPartner3 ? 'text-xs' : 'text-lg'}`}>
                                                                                    {customCommissionPartner2Type === 'PERCENT' ? (
                                                                                        `${propertyCurrencySymbol}${((Number(newProperty.salePrice) || 0) * (Number(customCommissionPartner2) || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
                                                                                    ) : (
                                                                                        `${((Number(customCommissionPartner2) || 0) / (Number(newProperty.salePrice) || 1) * 100).toFixed(2)}%`
                                                                                    )}
                                                                                </span>
                                                                            </div>

                                                                            {/* Background Decoration */}
                                                                            <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-blue-500/5 rounded-full blur-3xl pointer-events-none"></div>
                                                                        </div>

                                                                        {/* Socio 3 (Optional) */}
                                                                        {showPartner3 && (
                                                                            <div className="bg-[#1a0c2e]/50 border border-purple-500/20 rounded-2xl p-4 flex flex-col gap-4 shadow-lg shadow-purple-900/10 relative overflow-hidden group hover:border-purple-500/40 transition-colors">
                                                                                {/* Header */}
                                                                                <div className="flex justify-between items-center z-10 gap-2">
                                                                                    <label className="text-[10px] font-black text-purple-400 uppercase tracking-widest flex items-center gap-2 whitespace-nowrap">
                                                                                        <div className="w-2 h-2 rounded-full bg-purple-500 animate-pulse"></div>
                                                                                        Socio 3
                                                                                    </label>
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => {
                                                                                            const newType = customCommissionPartner3Type === 'PERCENT' ? 'FIXED' : 'PERCENT';
                                                                                            setCustomCommissionPartner3Type(newType);
                                                                                            // Recalculate logic preserved
                                                                                            const p1Val = Number(customCommissionPartner1) || 0;
                                                                                            const p2Val = Number(customCommissionPartner2) || 0;
                                                                                            const p3Val = Number(customCommissionPartner3) || 0;
                                                                                            const price = Number(newProperty.salePrice) || 0;
                                                                                            const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                            const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                            const p3Amt = newType === 'PERCENT' ? (price * p3Val / 100) : p3Val;
                                                                                            setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt + p3Amt).toFixed(2) }));
                                                                                        }}
                                                                                        className="text-[9px] font-bold bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 px-2 py-1 rounded-full border border-purple-500/30 transition-all uppercase tracking-wider truncate"
                                                                                    >
                                                                                        {customCommissionPartner3Type === 'PERCENT' ? '% Porcent' : '$ Fijo'}
                                                                                    </button>
                                                                                </div>

                                                                                {/* Input Area */}
                                                                                <div className="relative z-10 px-0">
                                                                                    <div className="relative flex items-center justify-center">
                                                                                        <input
                                                                                            type="text"
                                                                                            placeholder="0"
                                                                                            value={customCommissionPartner3 || ''}
                                                                                            onChange={e => {
                                                                                                // Logic preserved
                                                                                                const val = e.target.value.replace(/[^0-9.]/g, '');
                                                                                                setCustomCommissionPartner3(val);
                                                                                                const p1Val = Number(customCommissionPartner1) || 0;
                                                                                                const p2Val = Number(customCommissionPartner2) || 0;
                                                                                                const p3Val = Number(val) || 0;
                                                                                                const price = Number(newProperty.salePrice) || 0;
                                                                                                const p1Amt = customCommissionPartner1Type === 'PERCENT' ? (price * p1Val / 100) : p1Val;
                                                                                                const p2Amt = customCommissionPartner2Type === 'PERCENT' ? (price * p2Val / 100) : p2Val;
                                                                                                const p3Amt = customCommissionPartner3Type === 'PERCENT' ? (price * p3Val / 100) : p3Val;
                                                                                                setNewProperty(prev => ({ ...prev, saleCommission: (p1Amt + p2Amt + p3Amt).toFixed(2) }));
                                                                                            }}
                                                                                            className="w-full bg-transparent border-b-2 border-purple-500/30 text-2xl font-bold text-center text-white focus:border-purple-500 outline-none py-2 placeholder-purple-900/50 transition-colors"
                                                                                        />
                                                                                        <span className="absolute right-0 top-1/2 -translate-y-1/2 text-purple-500/50 text-sm font-bold pointer-events-none">
                                                                                            {customCommissionPartner3Type === 'PERCENT' ? '%' : ''}
                                                                                        </span>
                                                                                        {customCommissionPartner3Type === 'FIXED' && (
                                                                                            <span className="absolute left-0 top-1/2 -translate-y-1/2 text-purple-500/50 text-sm font-bold pointer-events-none">
                                                                                                {propertyCurrencySymbol}
                                                                                            </span>
                                                                                        )}
                                                                                    </div>
                                                                                </div>

                                                                                {/* Result Display Box */}
                                                                                <div className="mt-auto bg-black/40 rounded-xl p-2 border border-white/5 flex flex-col items-center justify-center min-h-[50px] z-10 w-full overflow-hidden">
                                                                                    <span className="text-[8px] text-white/30 uppercase tracking-widest font-bold mb-0.5 whitespace-nowrap">
                                                                                        {customCommissionPartner3Type === 'PERCENT' ? 'Monto Calc.' : 'Equiv. %'}
                                                                                    </span>
                                                                                    <span className={`font-bold text-purple-400 text-center leading-tight whitespace-nowrap ${showPartner3 ? 'text-xs' : 'text-lg'}`}>
                                                                                        {customCommissionPartner3Type === 'PERCENT' ? (
                                                                                            `${propertyCurrencySymbol}${((Number(newProperty.salePrice) || 0) * (Number(customCommissionPartner3) || 0) / 100).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
                                                                                        ) : (
                                                                                            `${((Number(customCommissionPartner3) || 0) / (Number(newProperty.salePrice) || 1) * 100).toFixed(2)}%`
                                                                                        )}
                                                                                    </span>
                                                                                </div>

                                                                                {/* Background Decoration */}
                                                                                <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-purple-500/5 rounded-full blur-3xl pointer-events-none"></div>
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    {/* Total */}
                                                                    <div className="bg-brand-gold/10 border border-brand-gold/20 rounded-xl p-3 flex justify-between items-center">
                                                                        <span className="text-[10px] font-bold text-white/40 uppercase tracking-wider">Total Comisión</span>
                                                                        <div className="text-right">
                                                                            <span className="text-brand-gold font-bold text-lg">{propertyCurrencySymbol}{Number(newProperty.saleCommission || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                                            <span className="text-white/30 text-xs ml-2">
                                                                                {/* Approx % Total */}
                                                                                ({((Number(newProperty.saleCommission) || 0) / (Number(newProperty.salePrice) || 1) * 100).toFixed(2)}%)
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                // Vista DEFAULT (DIRECTA, COMPARTIDA, REFERIDA)
                                                                <div className="grid grid-cols-2 gap-5">
                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-white/30 text-lg font-medium z-10">{propertyCurrencySymbol}</span>
                                                                        <Input
                                                                            label={`Precio Venta`}
                                                                            type="text" placeholder="0"
                                                                            value={newProperty.salePrice || ''}
                                                                            onChange={e => {
                                                                                const raw = String(e.target.value).replace(/,/g, '');
                                                                                if (isNaN(raw)) return;
                                                                                setNewProperty(prev => {
                                                                                    const newState = { ...prev, salePrice: raw };
                                                                                    let multiplier = 0.05;
                                                                                    if (saleCommissionType === 'SHARED') multiplier = 0.025;
                                                                                    if (saleCommissionType === 'REFERRAL') multiplier = 0.02;
                                                                                    newState.saleCommission = (Number(raw) * multiplier).toFixed(2);
                                                                                    return newState;
                                                                                });
                                                                            }}
                                                                            className="!bg-black/20 !border-white/5 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono font-bold"
                                                                        />
                                                                        {newProperty.salePrice > 0 && (
                                                                            <div className="absolute top-0 right-0 text-[10px] bg-white/5 px-2 py-1 rounded text-white/30">
                                                                                Precio Lista
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-brand-gold/50 text-lg font-medium z-10">{propertyCurrencySymbol}</span>
                                                                        <Input
                                                                            label={`Comisión`}
                                                                            type="text" placeholder="0"
                                                                            value={newProperty.saleCommission || ''}
                                                                            onChange={e => {
                                                                                const raw = String(e.target.value).replace(/,/g, '');
                                                                                if (isNaN(raw)) return;
                                                                                setNewProperty({ ...newProperty, saleCommission: raw });
                                                                                if (Math.abs(Number(raw) - (Number(newProperty.salePrice) * 0.05)) > 1) {
                                                                                    setSaleCommissionType('CUSTOM');
                                                                                }
                                                                            }}
                                                                            className="!bg-brand-gold/5 !border-brand-gold/10 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono !text-brand-gold font-bold"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            )}

                                                            <div className="bg-black/20 p-4 rounded-xl border border-white/5">
                                                                <label className="block text-[10px] font-bold text-white/30 mb-3 uppercase tracking-wider">Tipo de Comisión</label>
                                                                <div className="grid grid-cols-2 gap-2">
                                                                    <button type="button" onClick={() => { setSaleCommissionType('DIRECT'); const p = Number(newProperty.salePrice) || 0; setNewProperty(prev => ({ ...prev, saleCommission: (p * 0.05).toFixed(2) })); }}
                                                                        className={`p-3 rounded-lg text-xs font-bold border transition-all ${saleCommissionType === 'DIRECT' ? 'bg-brand-gold border-brand-gold text-black' : 'border-white/5 text-white/40 hover:bg-white/5'}`}>
                                                                        DIRECTA (5%)
                                                                    </button>
                                                                    <button type="button" onClick={() => { setSaleCommissionType('SHARED'); const p = Number(newProperty.salePrice) || 0; setNewProperty(prev => ({ ...prev, saleCommission: (p * 0.025).toFixed(2) })); }}
                                                                        className={`p-3 rounded-lg text-xs font-bold border transition-all ${saleCommissionType === 'SHARED' ? 'bg-blue-500/20 border-blue-500/50 text-blue-400' : 'border-white/5 text-white/40 hover:bg-white/5'}`}>
                                                                        COMPARTIDA (2.5%)
                                                                    </button>
                                                                    <button type="button" onClick={() => { setSaleCommissionType('REFERRAL'); const p = Number(newProperty.salePrice) || 0; setNewProperty(prev => ({ ...prev, saleCommission: (p * 0.02).toFixed(2) })); }}
                                                                        className={`p-3 rounded-lg text-xs font-bold border transition-all ${saleCommissionType === 'REFERRAL' ? 'bg-purple-500/20 border-purple-500/50 text-purple-400' : 'border-white/5 text-white/40 hover:bg-white/5'}`}>
                                                                        REFERIDA (2%)
                                                                    </button>
                                                                    <button type="button" onClick={() => setSaleCommissionType('CUSTOM')}
                                                                        className={`p-3 rounded-lg text-xs font-bold border transition-all ${saleCommissionType === 'CUSTOM' ? 'bg-white border-white text-black' : 'border-white/5 text-white/40 hover:bg-white/5'}`}>
                                                                        PERSONALIZADA
                                                                    </button>
                                                                </div>
                                                                <button type="button" onClick={() => setSaleCommissionType('MANUAL')}
                                                                    className={`w-full mt-2 p-3 rounded-lg text-xs font-bold border transition-all ${saleCommissionType === 'MANUAL' ? 'bg-orange-500/20 border-orange-500/50 text-orange-400' : 'border-white/5 text-white/40 hover:bg-white/5'}`}>
                                                                    MANUAL (Monto Fijo)
                                                                </button>
                                                            </div>
                                                        </div>

                                                        {/* RENT BLOCK */}
                                                        {propertyType === 'INDIVIDUAL' && (
                                                            <div className="space-y-4 pt-6 border-t border-white/5">
                                                                <div className="flex items-center gap-2 mb-2">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                                                    <h5 className="text-sm font-bold text-white/70 uppercase tracking-widest">Renta / Alquiler</h5>
                                                                </div>
                                                                <div className="grid grid-cols-2 gap-5">
                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-white/30 text-lg font-medium z-10">{currencySymbol}</span>
                                                                        <Input
                                                                            label={`Precio Renta`}
                                                                            type="text" placeholder="0"
                                                                            value={newProperty.rentPrice || ''}
                                                                            onChange={e => {
                                                                                const raw = String(e.target.value).replace(/,/g, '');
                                                                                if (isNaN(raw)) return;
                                                                                setNewProperty(prev => {
                                                                                    const newState = { ...prev, rentPrice: raw };
                                                                                    if (rentCommissionType !== 'CUSTOM') {
                                                                                        newState.rentCommission = (Number(raw) * 0.05).toFixed(2);
                                                                                    }
                                                                                    return newState;
                                                                                });
                                                                            }}
                                                                            className="!bg-black/20 !border-white/5 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono font-bold"
                                                                        />
                                                                    </div>
                                                                    <div className="relative group/input">
                                                                        <span className="absolute left-4 top-[42px] text-brand-gold/50 text-lg font-medium z-10">{currencySymbol}</span>
                                                                        <Input
                                                                            label={`Comisión Renta`}
                                                                            type="text" placeholder="0"
                                                                            value={newProperty.rentCommission || ''}
                                                                            onChange={e => {
                                                                                const raw = String(e.target.value).replace(/,/g, '');
                                                                                if (isNaN(raw)) return;
                                                                                setNewProperty({ ...newProperty, rentCommission: raw });
                                                                                setRentCommissionType('CUSTOM');
                                                                            }}
                                                                            className="!bg-brand-gold/5 !border-brand-gold/10 focus:!border-brand-gold/50 !rounded-xl !pl-8 !text-xl !py-3 !font-mono !text-brand-gold font-bold"
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}

                                                    </div>
                                                </AdaptiveSection>
                                            </div>

                                            <div className="lg:col-span-4 space-y-6 flex flex-col">
                                                <AdaptiveSection
                                                    title={propertyType === 'PROJECT' ? 'Inventario & Unidades' : 'Unidades Disponibles'}
                                                    icon={Activity}
                                                    defaultOpen={false}
                                                    className="flex-1 flex flex-col relative overflow-hidden border border-brand-gold/10"
                                                    headerRight={
                                                        <Button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const newUnit = { id: Date.now(), name: '', price: '', commission: '', size: '', status: 'AVAILABLE', isSelected: false };
                                                                const updatedUnits = [...(newProperty.units || []), newUnit];
                                                                setNewProperty(prev => ({ ...prev, units: updatedUnits }));
                                                            }}
                                                            className="bg-brand-gold text-brand-deep font-bold hover:bg-brand-gold/80 hover:scale-105 transition-all text-xs px-4 py-2 h-auto rounded-lg shadow-lg shadow-brand-gold/10"
                                                        >
                                                            <Plus size={14} className="mr-1" /> Añadir
                                                        </Button>
                                                    }
                                                >
                                                    <div className="space-y-4">

                                                        <div className="flex-1 bg-black/30 rounded-xl border border-white/5 overflow-hidden flex flex-col">
                                                            {/* Table Header */}
                                                            <div className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr_1fr_auto] gap-3 p-4 bg-white/5 text-xs uppercase font-bold text-white/40 tracking-wider shrink-0 border-b border-white/5">
                                                                <div className="w-6 text-center">#</div>
                                                                <div>Identificador</div>
                                                                <div className="text-right">Valor</div>
                                                                <div className="text-right">Comisión</div>
                                                                <div className="text-center">Tipo</div>
                                                                <div className="text-center">Metros</div>
                                                                <div className="text-center">Estado</div>
                                                                <div className="w-6"></div>
                                                            </div>

                                                            {/* Table Body */}
                                                            <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
                                                                {(newProperty.units || []).length === 0 ? (
                                                                    <div className="h-full flex flex-col items-center justify-center text-white/20">
                                                                        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4">
                                                                            <Building2 size={32} opacity={0.5} />
                                                                        </div>
                                                                        <p className="font-bold text-lg">Sin Unidades</p>
                                                                        <p className="text-sm mt-1">Añada unidades o lotes para comenzar</p>
                                                                    </div>
                                                                ) : (
                                                                    (newProperty.units || []).map((unit, index) => (
                                                                        <div key={unit.id} className="grid grid-cols-[auto_1fr_1fr_1fr_1fr_1fr_1fr_auto] gap-3 items-center bg-[#0f1218] p-3 rounded-lg border border-white/5 hover:border-brand-gold/30 hover:bg-white/5 transition-all group/row">
                                                                            <div className="flex justify-center">
                                                                                <input
                                                                                    type="checkbox"
                                                                                    checked={unit.isSelected}
                                                                                    onChange={(e) => {
                                                                                        const updatedUnits = [...newProperty.units];
                                                                                        updatedUnits[index].isSelected = e.target.checked;
                                                                                        if (!e.target.checked) updatedUnits[index].status = 'AVAILABLE';
                                                                                        const total = updatedUnits.filter(u => u.isSelected).reduce((sum, u) => sum + (Number(u.price) || 0), 0);

                                                                                        setNewProperty(prev => {
                                                                                            const ns = { ...prev, units: updatedUnits };
                                                                                            // Sum prices from selected units
                                                                                            const totalPrice = updatedUnits.filter(u => u.isSelected).reduce((sum, u) => sum + (Number(u.price) || 0), 0);
                                                                                            ns.salePrice = totalPrice;

                                                                                            // Sum INDIVIDUAL COMMISSIONS from selected units (for custom per-unit commissions)
                                                                                            const totalCommission = updatedUnits.filter(u => u.isSelected).reduce((sum, u) => sum + (Number(u.commission) || 0), 0);
                                                                                            if (totalCommission > 0) {
                                                                                                ns.saleCommission = totalCommission;
                                                                                                setSaleCommissionType('CUSTOM');
                                                                                            } else {
                                                                                                // Fallback to 5% if no individual commissions set
                                                                                                ns.saleCommission = totalPrice > 0 ? (totalPrice * 0.05).toFixed(0) : 0;
                                                                                            }

                                                                                            return ns;
                                                                                        });
                                                                                    }}
                                                                                    className="accent-brand-gold w-4 h-4 cursor-pointer"
                                                                                />
                                                                            </div>
                                                                            <input
                                                                                type="text"
                                                                                value={unit.name}
                                                                                placeholder="Ej: A-101"
                                                                                onChange={(e) => {
                                                                                    const updated = [...newProperty.units];
                                                                                    updated[index].name = e.target.value;
                                                                                    setNewProperty({ ...newProperty, units: updated });
                                                                                }}
                                                                                className="bg-transparent border-b border-transparent focus:border-brand-gold outline-none text-sm font-bold text-white w-full placeholder:text-white/20"
                                                                            />
                                                                            <input
                                                                                type="text"
                                                                                value={unit.price || ''}
                                                                                placeholder="$0"
                                                                                onChange={(e) => {
                                                                                    const raw = e.target.value.replace(/[^0-9.]/g, '');
                                                                                    const updated = [...newProperty.units];
                                                                                    updated[index].price = raw;
                                                                                    setNewProperty({ ...newProperty, units: updated });
                                                                                }}
                                                                                className="bg-transparent border-b border-transparent focus:border-brand-gold outline-none text-sm text-brand-gold font-mono text-right w-full placeholder:text-white/20"
                                                                            />

                                                                            {/* Commission Column - Custom per unit */}
                                                                            <input
                                                                                type="text"
                                                                                value={unit.commission || ''}
                                                                                placeholder="0"
                                                                                onChange={(e) => {
                                                                                    const raw = e.target.value.replace(/[^0-9.]/g, '');
                                                                                    const updated = [...newProperty.units];
                                                                                    updated[index].commission = raw;
                                                                                    setNewProperty({ ...newProperty, units: updated });
                                                                                }}
                                                                                className="bg-transparent border-b border-transparent focus:border-green-500 outline-none text-sm text-green-500 font-mono text-right w-full placeholder:text-white/20"
                                                                            />

                                                                            {/* TIPO Column - Unit Type */}
                                                                            <select
                                                                                value={unit.type || ''}
                                                                                onChange={(e) => {
                                                                                    const updated = [...newProperty.units];
                                                                                    updated[index].type = e.target.value;
                                                                                    setNewProperty({ ...newProperty, units: updated });
                                                                                }}
                                                                                className="bg-transparent border-b border-white/10 focus:border-brand-gold outline-none text-xs text-white/60 text-center w-full cursor-pointer"
                                                                            >
                                                                                <option value="" className="bg-[#0f1218]">Tipo...</option>
                                                                                <option value="QUINTA" className="bg-[#0f1218]">QUINTA</option>
                                                                                <option value="LOTE" className="bg-[#0f1218]">LOTE</option>
                                                                                <option value="APARTAMENTO" className="bg-[#0f1218]">APTO</option>
                                                                                <option value="OTRO" className="bg-[#0f1218]">OTRO</option>
                                                                            </select>

                                                                            {/* Metros Column */}
                                                                            <input
                                                                                type="text"
                                                                                value={unit.size || ''}
                                                                                placeholder="M²"
                                                                                onChange={(e) => {
                                                                                    const updated = [...newProperty.units];
                                                                                    updated[index].size = e.target.value;
                                                                                    setNewProperty({ ...newProperty, units: updated });
                                                                                }}
                                                                                className="bg-transparent border-b border-transparent focus:border-brand-gold outline-none text-xs text-brand-light text-center w-full placeholder:text-white/20 font-mono"
                                                                            />

                                                                            <div>
                                                                                {propertyType === 'PROJECT' ? (
                                                                                    <select
                                                                                        value={unit.status || 'AVAILABLE'}
                                                                                        onChange={(e) => {
                                                                                            const updated = [...newProperty.units];
                                                                                            updated[index].status = e.target.value;
                                                                                            setNewProperty({ ...newProperty, units: updated });
                                                                                        }}
                                                                                        className={`w-full text-[10px] font-bold rounded-md px-2 py-1.5 border-none outline-none uppercase tracking-wider cursor-pointer ${unit.status === 'SOLD' ? 'bg-red-500/20 text-red-500' :
                                                                                            unit.status === 'RESERVED' ? 'bg-yellow-500/20 text-yellow-500' :
                                                                                                'bg-green-500/20 text-green-500'
                                                                                            }`}
                                                                                    >
                                                                                        <option value="AVAILABLE" className="bg-[#0f1218] text-green-500">Disp.</option>
                                                                                        <option value="RESERVED" className="bg-[#0f1218] text-yellow-500">Rsrv.</option>
                                                                                        <option value="SOLD" className="bg-[#0f1218] text-red-500">Vend.</option>
                                                                                    </select>
                                                                                ) : (
                                                                                    <span className="text-xs text-white/30 text-center block">--</span>
                                                                                )}
                                                                            </div>
                                                                            <button type="button" onClick={() => {
                                                                                const updated = newProperty.units.filter((_, i) => i !== index);
                                                                                setNewProperty({ ...newProperty, units: updated });
                                                                            }} className="text-white/10 hover:text-red-500 transition-colors p-1.5 rounded-md hover:bg-white/5">
                                                                                <Trash2 size={14} />
                                                                            </button>
                                                                        </div>
                                                                    ))
                                                                )}
                                                            </div>
                                                        </div>

                                                        {/* Summary Footer for Units */}
                                                        <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-3 gap-4">
                                                            <div className="bg-green-500/10 rounded-xl p-3 flex flex-col items-center">
                                                                <span className="text-green-500 font-bold text-lg">{(newProperty.units || []).filter(u => !u.status || u.status === 'AVAILABLE').length}</span>
                                                                <span className="text-[10px] uppercase text-green-500/50 font-bold tracking-wider">Disponibles</span>
                                                            </div>
                                                            <div className="bg-yellow-500/10 rounded-xl p-3 flex flex-col items-center">
                                                                <span className="text-yellow-500 font-bold text-lg">{(newProperty.units || []).filter(u => u.status === 'RESERVED').length}</span>
                                                                <span className="text-[10px] uppercase text-yellow-500/50 font-bold tracking-wider">Reservadas</span>
                                                            </div>
                                                            <div className="bg-red-500/10 rounded-xl p-3 flex flex-col items-center">
                                                                <span className="text-red-500 font-bold text-lg">{(newProperty.units || []).filter(u => u.status === 'SOLD').length}</span>
                                                                <span className="text-[10px] uppercase text-red-500/50 font-bold tracking-wider">Vendidas</span>
                                                            </div>
                                                        </div>

                                                    </div>
                                                </AdaptiveSection>

                                                {/* Action Buttons */}
                                                <div className="grid grid-cols-2 gap-4 mt-auto">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        onClick={handleCloseModal}
                                                        className="w-full border border-white/10 text-white/50 hover:bg-white/5 hover:text-white hover:border-white/20 py-4 h-auto rounded-xl font-medium"
                                                    >
                                                        {t('common.cancel')}
                                                    </Button>
                                                    <Button
                                                        type="submit"
                                                        className="w-full bg-gradient-to-r from-brand-gold to-[#b8952b] text-black font-bold hover:shadow-lg hover:shadow-brand-gold/20 hover:scale-[1.02] py-4 h-auto rounded-xl flex items-center justify-center gap-2 transition-all duration-300"
                                                    >
                                                        <Save size={18} />
                                                        {editingId ? t('common.saveChanges') : t('properties.newProperty')}
                                                    </Button>
                                                </div>
                                            </div>

                                        </div>
                                    </div>
                                </form>
                            </div>
                        </motion.div >
                    </motion.div >
                )
                }
            </AnimatePresence >
        </div >
    );
};

export default Properties;
