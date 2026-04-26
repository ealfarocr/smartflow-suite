import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next'; // Import hook
import { useNavigate, useLocation } from 'react-router-dom';
import { parseCurrency, getCurrencySymbol, getIntentCategory } from '../utils/formatUtils';
import { useData } from '../context/DataContext';
import { useFirebase } from '../context/FirebaseContext';
import { useUser } from '../context/UserContext';
import { useNotification } from '../context/NotificationContext';
import { generateMessage } from '../services/cloudflareAIService';
import Card from '../components/UI/Card';
import CollapsibleCard from '../components/UI/CollapsibleCard';
import AdaptiveSection from '../components/UI/AdaptiveSection';
import Button from '../components/UI/Button';
import WhatsAppButton from '../components/UI/WhatsAppButton';
import Input from '../components/UI/Input';
import { Plus, Building, Home, DollarSign, Calendar, FileText, User, Target, Pencil, Trash2, RefreshCw, WifiOff, Ban, UserX, Undo, Zap, Briefcase, PhoneOff, Save, Edit, MessageCircle, ChevronDown, ArrowRight, Mail, Phone, Activity, Lock, X, Edit2, XOctagon, Sparkles, Loader2, Megaphone, AlertCircle, Clock } from 'lucide-react';

import { AnimatePresence, motion } from 'framer-motion';

const Leads = () => {
    const { t } = useTranslation(); // Initialize
    const navigate = useNavigate();
    const location = useLocation();
    const { leads: rawLeads, setLeads, properties, appointments, data, addItem, updateItem, deleteItem, syncFromGoogle } = useData();
    const { isConnected, fetchUsers } = useFirebase();
    const { currentUser } = useUser();

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [firstColumnMode, setFirstColumnMode] = useState('FRIO');

    // TEAMS Feature: Team members for lead assignment
    const [teamUsers, setTeamUsers] = useState([]);
    const [assignedFilter, setAssignedFilter] = useState('ALL'); // 'ALL' | 'MINE' | specific email

    // Load team users on mount
    useEffect(() => {
        const loadTeamUsers = async () => {
            try {
                const users = await fetchUsers();
                if (users && users.length > 0) {
                    setTeamUsers(users.filter(u => u.email)); // Only users with email
                }
            } catch (err) {
                console.log('Could not load team users:', err);
            }
        };
        if (isConnected) {
            loadTeamUsers();
        }
    }, [isConnected, fetchUsers]);

    const initialLeadState = {
        nombre: '',
        empresa: '',
        telefono: '',
        email: '',
        propiedad: '',
        estado: 'FRIO',
        fechaIngreso: new Date().toISOString().split('T')[0],
        origen: 'Manual',
        precio: '',
        comision: '',
        broker: false,
        referral: false,
        observaciones: '',
        comentarios: '',
        unitType: '',        // Type of interest (QUINTA/LOTE/APARTAMENTO)
        assignedUnitId: '',  // Specific unit ID (assigned after visit)
        assignedUnitName: '', // Specific unit name for display
        assignedTo: '',      // User ID of the assigned team member
        assignedToName: '',   // Display name of the assigned team member
        enero2026Info: '',    // New field from excel import (Column H)
        intentScore: 0,       // CRM Intelligence: 0-100
        externalSource: '',   // Future prep: Real Estate/Ads
        conversionData: {}    // Future prep: Conversion tracking
    };
    const [newLead, setNewLead] = useState(initialLeadState);
    // Safety check: Filter out null/undefined leads and normalize booleans
    const leads = Array.isArray(rawLeads) ? rawLeads.filter(l => l && typeof l === 'object').map(l => ({
        ...l,
        // Detect broker from: boolean field, string 'TRUE', OR estado === 'BROKER'
        broker: l.broker === true || String(l.broker).toUpperCase() === 'TRUE' || (l.estado && l.estado.toUpperCase() === 'BROKER'),
        referral: l.referral === true || String(l.referral).toUpperCase() === 'TRUE' || l.referido === true || String(l.referido).toUpperCase() === 'TRUE'
    })) : [];

    // TEAMS Feature: Apply user assignment filter
    const filteredLeads = leads.filter(l => {
        if (assignedFilter === 'ALL') return true;
        if (assignedFilter === 'MINE') return l.assignedTo === currentUser?.email;
        if (assignedFilter === 'UNASSIGNED') return !l.assignedTo;
        return l.assignedTo === assignedFilter; // Specific user email
    });

    // Handle opening lead from navigation state (e.g. from Search)
    // Handle opening lead from navigation state (e.g. from Search)
    useEffect(() => {
        // Prevent resetting if we are already editing a lead (avoids overwriting user input during background syncs)
        if (editingId) return;

        if (location.state?.openLeadId && leads.length > 0) {
            const leadToOpen = leads.find(l => l.id === location.state.openLeadId || String(l.id) === String(location.state.openLeadId));
            if (leadToOpen) {
                handleEditClick(leadToOpen);
                // Clear state properly to prevent reopening on leads update
                navigate(location.pathname, { replace: true, state: {} });
            }
        }
    }, [location.state, leads, navigate, location.pathname, editingId]);

    // Debug: Log unique statuses
    useEffect(() => {
        if (leads.length > 0) {
            const uniqueStatuses = [...new Set(leads.map(l => l.estado))];
            console.log("Unique Lead Statuses found:", uniqueStatuses);
            console.log("Sample Lead:", leads[0]);
        }
    }, [leads]);

    // const { isConnected, connect, wipeCloudData } = useFirebase(); // Removed to avoid duplicate

    // const { isConnected, connect, ensureSystemTabs, syncLead, debugSheet, sheetName } = useGoogle(); // Removed
    const { success, error, info } = useNotification();
    const [isPushing, setIsPushing] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);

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

    const handleDeepScan = async () => {
        alert("Escanear todo no es necesario en Firebase (Base de datos centralizada).");
    };



    const handleDragStart = (e, id) => {
        e.dataTransfer.setData('leadId', id);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
    };

    const handleDrop = (e, targetStatus) => {
        e.preventDefault();
        const leadId = e.dataTransfer.getData('leadId');
        if (leadId) {
            updateItem('leads', leadId, { estado: targetStatus });
        }
    };

    const handleEditClick = (lead) => {
        setEditingId(lead.id);

        // Auto-populate price/commission from property if lead doesn't have commission
        let enrichedLead = { ...lead };

        // Check if lead has a property but commission is missing/zero
        const needsCommissionEnrichment = lead.propiedad && (!lead.comision || lead.comision === 0 || lead.comision === '0');

        if (needsCommissionEnrichment) {
            const matchedProp = properties.find(p =>
                p.name && lead.propiedad &&
                p.name.toLowerCase().trim() === lead.propiedad.toLowerCase().trim()
            );

            if (matchedProp) {
                // Use lead's price if it has one, otherwise use property price
                const price = lead.precio || matchedProp.salePrice || matchedProp.rentPrice || 0;
                if (!lead.precio) {
                    enrichedLead.precio = price;
                }

                // Get commission type from property metadata
                let commissionType = 'DIRECT';
                let storedCommission = matchedProp.saleCommission || matchedProp.rentCommission || 0;

                try {
                    if (matchedProp.description && matchedProp.description.startsWith('{')) {
                        const metadata = JSON.parse(matchedProp.description);
                        commissionType = metadata.saleCommissionType || metadata.rentCommissionType || 'DIRECT';
                        storedCommission = metadata.saleCommission || metadata.rentCommission || storedCommission;
                    }
                } catch (e) {
                    console.log("Could not parse property metadata");
                }

                // Calculate commission based on type
                let calculatedCommission = 0;
                if (commissionType === 'DIRECT') {
                    calculatedCommission = Number(price) * 0.05;
                } else if (commissionType === 'SHARED') {
                    calculatedCommission = Number(price) * 0.025;
                } else if (commissionType === 'REFERRAL') {
                    calculatedCommission = Number(price) * 0.02;
                } else {
                    // CUSTOM - use stored value
                    calculatedCommission = Number(storedCommission) || 0;
                }

                enrichedLead.comision = calculatedCommission;
            }
        }

        setNewLead(enrichedLead);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        console.log("Closing modal...");
        setIsModalOpen(false);
        setNewLead(initialLeadState);
        setEditingId(null);
    };

    const handleSaveLead = async (e) => {
        e.preventDefault();
        console.log("Saving lead...", newLead);
        try {
            if (editingId) {
                await updateItem('leads', editingId, newLead);
                success('Prospecto actualizado correctamente');
            } else {
                await addItem('leads', newLead);
                success('Prospecto creado correctamente');
            }
            handleCloseModal();
        } catch (err) {
            console.error("Error saving lead:", err);
            const errMsg = err.message || err.result?.error?.message || (typeof err === 'object' ? JSON.stringify(err) : String(err));
            error("Error al guardar: " + errMsg);
        }
    };

    const handleMoveLead = async (id, newStatus) => {
        try {
            await updateItem('leads', id, { estado: newStatus });
            success(t('leads.statusUpdated') || 'Estado actualizado');
        } catch (err) {
            console.error(err);
            error(t('common.error') || 'Error');
        }
    };

    const handleDeleteLead = async (id) => {
        try {
            await deleteItem('leads', id);
            success(t('leads.leadDeleted') || 'Prospecto eliminado');
        } catch (err) {
            console.error(err);
            error(t('common.error') || 'Error');
        }
    };

    const handleGenerateDraft = async (e) => {
        if (e && e.stopPropagation) e.stopPropagation();

        if (isGeneratingAI) return; // Prevent double-clicks

        setIsGeneratingAI(true);

        try {
            const draft = await generateMessage(newLead, 'whatsapp');

            setNewLead(prev => ({
                ...prev,
                observaciones: prev.observaciones ? prev.observaciones + '\n\n--- Mensaje IA ---\n' + draft : draft
            }));

            success('✨ Mensaje generado con IA');
        } catch (err) {
            console.error('AI Error:', err);
            // Fallback to simple template if AI fails
            const property = newLead.propiedad || 'esa propiedad';
            const clientName = newLead.nombre ? newLead.nombre.split(' ')[0] : 'Hola';
            let draft = `Hola ${clientName}, gracias por tu interés en ${property}. ¿Tienes alguna consulta específica?`;

            setNewLead(prev => ({
                ...prev,
                observaciones: prev.observaciones ? prev.observaciones + '\n\n' + draft : draft
            }));

            info('Borrador generado (modo básico)');
        } finally {
            setIsGeneratingAI(false);
        }
    };

    const [availableUnits, setAvailableUnits] = useState([]);
    const [availableTypes, setAvailableTypes] = useState([]); // Unique types from project units
    const [selectedUnitIds, setSelectedUnitIds] = useState([]);
    const [isUnitListOpen, setIsUnitListOpen] = useState(false);

    const handlePropertyChange = (e) => {
        const propName = e.target.value;
        const selectedProp = properties.find(p => p.name === propName);

        // Parse units if available
        let units = [];
        if (selectedProp && selectedProp.description) {
            try {
                const metadata = JSON.parse(selectedProp.description);
                if (metadata && metadata.units) {
                    units = metadata.units; // Load all units to allow status management
                }
            } catch (err) {
                console.log("No structured metadata found for property");
            }
        }

        setAvailableUnits(units);
        setSelectedUnitIds([]); // Reset selections

        // Extract unique types with their average commission
        const typeMap = {};
        units.forEach(u => {
            if (u.type) {
                if (!typeMap[u.type]) {
                    typeMap[u.type] = { count: 0, totalCommission: 0, totalPrice: 0 };
                }
                typeMap[u.type].count += 1;
                typeMap[u.type].totalCommission += Number(u.commission) || 0;
                typeMap[u.type].totalPrice += Number(u.price) || 0;
            }
        });
        const uniqueTypes = Object.entries(typeMap).map(([type, data]) => ({
            type,
            avgCommission: data.count > 0 ? Math.round(data.totalCommission / data.count) : 0,
            avgPrice: data.count > 0 ? Math.round(data.totalPrice / data.count) : 0,
            count: data.count
        }));
        setAvailableTypes(uniqueTypes);

        setNewLead(prev => ({
            ...prev,
            propiedad: propName,
            unidad: '',
            unitType: '',           // Reset type when property changes
            assignedUnitId: '',
            assignedUnitName: '',
            precio: selectedProp ? Number(selectedProp.salePrice ?? selectedProp.rentPrice ?? 0) : prev.precio,
            comision: selectedProp ? Number(selectedProp.saleCommission ?? selectedProp.rentCommission ?? 0) : prev.comision
        }));
    };

    // Handler for when user selects a TYPE of interest (before specific unit)
    const handleTypeChange = (selectedType) => {
        const typeInfo = availableTypes.find(t => t.type === selectedType);
        setNewLead(prev => ({
            ...prev,
            unitType: selectedType,
            // Pre-fill commission from the average of that type
            comision: typeInfo ? typeInfo.avgCommission : prev.comision,
            // Optionally pre-fill price
            precio: typeInfo && typeInfo.avgPrice > 0 ? typeInfo.avgPrice : prev.precio
        }));
    };


    const handleUnitToggle = (unitId) => {
        let newSelectedIds;
        if (selectedUnitIds.includes(unitId)) {
            newSelectedIds = selectedUnitIds.filter(id => id !== unitId);
        } else {
            newSelectedIds = [...selectedUnitIds, unitId];
        }
        setSelectedUnitIds(newSelectedIds);

        // Summation Logic
        if (newSelectedIds.length > 0) {
            const selectedUnits = availableUnits.filter(u => newSelectedIds.includes(u.id));

            const totalPrice = selectedUnits.reduce((sum, u) => sum + Number(String(u.price).replace(/,/g, '') || 0), 0);
            const totalCommission = selectedUnits.reduce((sum, u) => sum + Number(String(u.commission).replace(/,/g, '') || 0), 0);
            const unitNames = selectedUnits.map(u => u.name).join(', ');

            setNewLead(prev => ({
                ...prev,
                unidad: unitNames,
                precio: totalPrice,
                comision: totalCommission
            }));
        } else {
            // Revert to base property price if no units selected
            const selectedProp = properties.find(p => p.name === newLead.propiedad);
            setNewLead(prev => ({
                ...prev,
                unidad: '',
                precio: selectedProp ? selectedProp.salePrice || selectedProp.rentPrice || '' : '',
                comision: selectedProp ? (selectedProp.saleCommission || selectedProp.rentCommission || '') : ''
            }));
        }
    };

    const handleUnitStatusChange = (unitId, newStatus) => {
        const selectedProp = properties.find(p => p.name === newLead.propiedad);
        if (!selectedProp) return;

        let currentUnits = [];
        let metadata = {};
        try {
            metadata = JSON.parse(selectedProp.description || '{}');
            currentUnits = metadata.units || [];
        } catch (e) {
            console.error("Error parsing units", e);
            return;
        }

        const unitIndex = currentUnits.findIndex(u => u.id === unitId);
        if (unitIndex === -1) return;

        // Update local state first for responsiveness
        const updatedLocalUnits = availableUnits.map(u =>
            u.id === unitId ? { ...u, status: newStatus } : u
        );
        setAvailableUnits(updatedLocalUnits);

        // Update Global Property
        currentUnits[unitIndex].status = newStatus;
        const updatedMetadata = { ...metadata, units: currentUnits };
        updateItem('properties', selectedProp.id, { description: JSON.stringify(updatedMetadata) });
    };


    const handleForcePush = async () => {
        if (!isConnected) {
            error("No hay conexión con Firebase.");
            return;
        }
        // Not really needed in Firebase as we have sync, but keeping logic
        await syncFromGoogle();
        success("Sincronzación forzada completada.");
    };

    const handleRepairSheet = async () => {
        // Not needed for Firebase
        success("Estructura verificada (Firebase).");
    };

    const columns = [
        { id: 'FRIO', title: t('leads.cold'), borderColor: 'border-blue-500/50', textColor: 'text-blue-400' },
        { id: 'CONTACTADO', title: 'Contactado', borderColor: 'border-cyan-500/50', textColor: 'text-cyan-400' },
        { id: 'CALIENTE', title: t('leads.hot'), borderColor: 'border-red-500/50', textColor: 'text-red-400' },
        { id: 'CIERRE', title: 'Cierre', borderColor: 'border-green-500/50', textColor: 'text-green-400' },
        { id: 'PERDIDO', title: 'Perdido', borderColor: 'border-gray-500/50', textColor: 'text-gray-400' }
    ];



    return (
        <div className="h-full flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3 text-brand-gold">
                    <Target size={32} />
                    <div>
                        <h2 className="text-2xl font-bold text-brand-light flex items-center gap-3">
                            {t('leads.title')}
                        </h2>
                        <p className="text-brand-light/60 text-sm">{t('leads.subtitle')}</p>
                    </div>
                </div>
                <div className="flex gap-3">
                    {/* Force Push Button */}
                    {/* DEBUG BUTTONS - HIDDEN PER USER REQUEST 
                    <Button
                        onClick={handleForcePush}
                        variant="secondary"
                        disabled={isPushing || !isConnected}
                        className="border-brand-gold/30 text-brand-gold hover:bg-brand-gold/10"
                        title="Forzar guardado de todos los prospectos en la nube"
                    >
                        {isPushing ? <RefreshCw size={20} className="animate-spin" /> : <Save size={20} />}
                        <span className="hidden sm:inline ml-2">{isPushing ? 'Guardando...' : 'Guardar Todo'}</span>
                    </Button>

                    <Button
                        onClick={() => {
                            const currentId = localStorage.getItem('crm_spreadsheet_id') || 'DESCONOCIDO';
                            // ... Reset Local Logic ...
                        }}
                        // ...
                    >
                        <Trash2 size={20} />
                        <span className="hidden sm:inline ml-2">Reset Local</span>
                    </Button>
                    */}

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
                            {isSyncing ? 'Sincronizando...' : (!isConnected ? 'Conectar' : 'Actualizar')}
                        </span>
                    </Button>

                    {/* Export Button - Admin/Owner Only */}
                    {['admin', 'owner', 'master'].includes(currentUser?.role) && (
                        <div className="relative group">
                            <Button
                                variant="secondary"
                                className="border-brand-gold/30 text-brand-gold hover:bg-brand-gold/10"
                                title="Exportar leads"
                            >
                                <FileText size={20} />
                                <span className="hidden sm:inline ml-2">Exportar</span>
                            </Button>
                            <div className="absolute right-0 top-full mt-1 bg-brand-deep border border-white/10 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 min-w-[160px]">
                                <button
                                    onClick={() => {
                                        if (leads.length === 0) { alert('No hay leads para exportar.'); return; }
                                        import('../services/exportService').then(({ exportLeadsToExcel }) => exportLeadsToExcel(leads));
                                    }}
                                    className="w-full px-4 py-2 text-left text-sm text-white hover:bg-brand-gold/20 flex items-center gap-2 rounded-t-lg"
                                >
                                    <FileText size={16} /> Exportar Excel
                                </button>
                                <button
                                    onClick={() => {
                                        if (leads.length === 0) { alert('No hay leads para exportar.'); return; }
                                        import('../services/exportService').then(({ exportLeadsToCSV }) => exportLeadsToCSV(leads));
                                    }}
                                    className="w-full px-4 py-2 text-left text-sm text-white hover:bg-brand-gold/20 flex items-center gap-2 rounded-b-lg"
                                >
                                    <FileText size={16} /> Exportar CSV
                                </button>
                            </div>
                        </div>
                    )}

                    <Button onClick={() => { setEditingId(null); setNewLead(initialLeadState); setIsModalOpen(true); }} className="bg-brand-gold hover:bg-brand-gold/80 text-brand-deep font-bold">
                        <Plus size={20} /> {t('leads.newLead')}
                    </Button>
                </div>
            </div >

            {/* TEAMS Feature: Filter by Assigned User */}
            {teamUsers.length > 1 && (
                <div className="flex items-center gap-2 mb-4 px-2">
                    <span className="text-xs text-white/40 uppercase tracking-wide flex items-center gap-1">
                        <User size={12} className="text-cyan-400" />
                        Filtrar:
                    </span>
                    <div className="flex gap-1 bg-black/30 rounded-lg p-1 border border-white/5">
                        <button
                            onClick={() => setAssignedFilter('ALL')}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${assignedFilter === 'ALL' ? 'bg-brand-gold text-brand-deep shadow-sm' : 'text-white/50 hover:text-white hover:bg-white/5'}`}
                        >
                            Todos ({leads.length})
                        </button>
                        {currentUser?.email && (
                            <button
                                onClick={() => setAssignedFilter('MINE')}
                                className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all flex items-center gap-1 ${assignedFilter === 'MINE' ? 'bg-cyan-500 text-white shadow-sm' : 'text-white/50 hover:text-cyan-400 hover:bg-white/5'}`}
                            >
                                Mis Leads ({leads.filter(l => l.assignedTo === currentUser.email).length})
                            </button>
                        )}
                        <button
                            onClick={() => setAssignedFilter('UNASSIGNED')}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${assignedFilter === 'UNASSIGNED' ? 'bg-gray-500 text-white shadow-sm' : 'text-white/50 hover:text-gray-400 hover:bg-white/5'}`}
                        >
                            Sin Asignar ({leads.filter(l => !l.assignedTo).length})
                        </button>
                    </div>
                    {/* Dropdown for specific team member */}
                    {assignedFilter !== 'ALL' && assignedFilter !== 'MINE' && assignedFilter !== 'UNASSIGNED' && (
                        <span className="text-xs text-cyan-400 bg-cyan-500/10 px-2 py-1 rounded border border-cyan-500/20">
                            {teamUsers.find(u => u.email === assignedFilter)?.name || assignedFilter}
                        </span>
                    )}
                    <select
                        value={assignedFilter !== 'ALL' && assignedFilter !== 'MINE' && assignedFilter !== 'UNASSIGNED' ? assignedFilter : ''}
                        onChange={e => {
                            if (e.target.value) {
                                setAssignedFilter(e.target.value);
                            }
                        }}
                        className="ml-2 appearance-none bg-black/30 text-white/70 border border-white/10 rounded-lg px-3 py-1.5 text-xs focus:border-cyan-500/50 outline-none cursor-pointer hover:bg-black/50 transition-colors"
                    >
                        <option value="">Ver por usuario...</option>
                        {teamUsers.map(u => (
                            <option key={u.email} value={u.email}>
                                {u.name || u.displayName || u.email.split('@')[0]} ({leads.filter(l => l.assignedTo === u.email).length})
                            </option>
                        ))}
                    </select>
                </div>
            )}

            <div className="flex-1 overflow-hidden">
                <div className="flex gap-4 w-full h-full pb-4 px-4 overflow-x-auto snap-x snap-mandatory md:overflow-visible md:snap-none">
                    {columns.map(col => {
                        const isDiscardedMode = col.id === 'FRIO' && firstColumnMode === 'PERDIDO';
                        const isNoResponseMode = col.id === 'FRIO' && firstColumnMode === 'SIN_RESPONDER';
                        const isBrokerMode = col.id === 'FRIO' && firstColumnMode === 'BROKER';

                        let columnClasses = "flex-none w-[85vw] md:flex-1 md:w-auto md:min-w-0 snap-center bg-white/5 border border-white/5 rounded-xl p-3 flex flex-col min-h-[500px] transition-colors duration-500";
                        if (isDiscardedMode) {
                            columnClasses = "flex-none w-[85vw] md:flex-1 md:w-auto md:min-w-0 snap-center bg-gradient-to-b from-red-900/20 to-transparent border border-red-500/30 rounded-xl p-3 flex flex-col min-h-[500px] transition-colors duration-500";
                        } else if (isNoResponseMode) {
                            columnClasses = "flex-none w-[85vw] md:flex-1 md:w-auto md:min-w-0 snap-center bg-gradient-to-b from-gray-700/20 to-transparent border border-gray-500/30 rounded-xl p-3 flex flex-col min-h-[500px] transition-colors duration-500";
                        } else if (isBrokerMode) {
                            columnClasses = "flex-none w-[85vw] md:flex-1 md:w-auto md:min-w-0 snap-center bg-gradient-to-b from-yellow-700/20 to-transparent border border-yellow-500/30 rounded-xl p-3 flex flex-col min-h-[500px] transition-colors duration-500";
                        }

                        return (
                            <div
                                key={col.id}
                                className={columnClasses}
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, col.id)}
                            >
                                <div className={`flex justify-between items-center mb-4 pb-2 border-b-2 ${isDiscardedMode ? 'border-red-500/50' : (isNoResponseMode ? 'border-gray-500/50' : (isBrokerMode ? 'border-yellow-500/50' : col.borderColor))}`}>
                                    {col.id === 'FRIO' ? (
                                        <div className="flex bg-black/30 rounded-lg p-1 gap-1">
                                            <button
                                                onClick={() => setFirstColumnMode('FRIO')}
                                                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${firstColumnMode === 'FRIO' ? 'bg-brand-gold text-brand-deep shadow-sm' : 'text-brand-light/50 hover:text-brand-light hover:bg-white/5'}`}
                                            >
                                                {t('leads.cold')} ({filteredLeads.filter(l => (l.estado === 'FRIO' || l.estado === 'NUEVO') && !l.broker).length})
                                            </button>
                                            <button
                                                onClick={() => setFirstColumnMode('PERDIDO')}
                                                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${firstColumnMode === 'PERDIDO' ? 'bg-red-500 text-white shadow-sm' : 'text-brand-light/50 hover:text-red-400 hover:bg-white/5'}`}
                                            >
                                                Perdido ({filteredLeads.filter(l => l.estado === 'PERDIDO' || l.estado === 'DESCARTADO').length})
                                            </button>
                                            <button
                                                onClick={() => setFirstColumnMode('SIN_RESPONDER')}
                                                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${firstColumnMode === 'SIN_RESPONDER' ? 'bg-gray-500 text-white shadow-sm' : 'text-brand-light/50 hover:text-gray-400 hover:bg-white/5'}`}
                                            >
                                                {t('leads.noResponse')} ({filteredLeads.filter(l => l.estado === 'SIN_RESPONDER' && !l.broker).length})
                                            </button>
                                            <button
                                                onClick={() => setFirstColumnMode('BROKER')}
                                                className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${firstColumnMode === 'BROKER' ? 'bg-yellow-600 text-white shadow-sm' : 'text-brand-light/50 hover:text-yellow-500 hover:bg-white/5'}`}
                                            >
                                                {t('leads.broker')} ({filteredLeads.filter(l => l.broker || l.agente).length})
                                            </button>
                                        </div>
                                    ) : (
                                        <h3 className="font-semibold text-brand-light">
                                            {col.title}
                                        </h3>
                                    )}
                                    <span className={`px-2 py-1 rounded text-xs font-bold bg-white/10 ${col.textColor}`}>
                                        {filteredLeads.filter(l => {
                                            if (col.id === 'CIERRE') return l.estado === 'CIERRE' || l.estado === 'VENTA' || l.estado === 'GANADO';
                                            if (col.id === 'FRIO') {
                                                return (l.broker || l.agente) || ['FRIO', 'NUEVO', 'PERDIDO', 'DESCARTADO', 'SIN_RESPONDER'].includes(l.estado);
                                            }
                                            return l.estado === col.id && (!l.broker && !l.agente);
                                        }).length}
                                    </span>
                                </div>

                                <div className="space-y-3 flex-1 overflow-y-auto custom-scrollbar pr-2">
                                    <AnimatePresence>
                                        {filteredLeads.filter(l => {
                                            if (col.id === 'FRIO') {
                                                if (firstColumnMode === 'BROKER') return (l.broker || l.agente);
                                                if (firstColumnMode === 'FRIO') return (l.estado === 'FRIO' || l.estado === 'NUEVO') && (!l.broker && !l.agente);
                                                if (firstColumnMode === 'PERDIDO') return (l.estado === 'PERDIDO' || l.estado === 'DESCARTADO') && (!l.broker && !l.agente);
                                                return l.estado === firstColumnMode && (!l.broker && !l.agente);
                                            }
                                            if (col.id === 'CIERRE') return l.estado === 'CIERRE' || l.estado === 'VENTA' || l.estado === 'GANADO';
                                            return l.estado === col.id && (!l.broker && !l.agente);
                                        })
                                            .sort((a, b) => (Number(b.intentScore) || 0) - (Number(a.intentScore) || 0) || (a.nombre || '').localeCompare(b.nombre || ''))
                                            .map(lead => {
                                                const hasVisited = appointments.some(a =>
                                                    (String(a.clientId) === String(lead.id) || a.clientName?.trim() === lead.nombre?.trim()) &&
                                                    (a.status === 'Completada' || a.status === 'Realizada' || a.status === 'Visitó') &&
                                                    (a.type === 'Visita' || a.title?.toLowerCase().includes('visita'))
                                                );

                                                const getGlassStyle = (status) => {
                                                    const baseGlass = "backdrop-blur-md bg-opacity-60 border transition-all duration-300";
                                                    switch (status) {
                                                        case 'FRIO':
                                                        case 'NUEVO':
                                                            return `${baseGlass} bg-slate-900/40 border-white/5 hover:border-blue-400/50 hover:shadow-[0_0_15px_rgba(59,130,246,0.15)] hover:bg-slate-800/60`;
                                                        case 'CONTACTADO':
                                                        case 'TIBIO':
                                                            return `${baseGlass} bg-slate-900/40 border-white/5 hover:border-cyan-400/50 hover:shadow-[0_0_15px_rgba(34,211,238,0.15)] hover:bg-slate-800/60`;
                                                        case 'CALIENTE':
                                                            return `${baseGlass} bg-slate-900/40 border-white/5 hover:border-red-500/50 hover:shadow-[0_0_15px_rgba(239,68,68,0.15)] hover:bg-slate-800/60`;
                                                        case 'CIERRE':
                                                        case 'VENTA':
                                                        case 'GANADO':
                                                            return `${baseGlass} bg-slate-900/40 border-emerald-500/20 hover:border-emerald-400/50 hover:shadow-[0_0_15px_rgba(16,185,129,0.15)] hover:bg-slate-800/60`;
                                                        case 'PERDIDO':
                                                        case 'DESCARTADO':
                                                            return `${baseGlass} bg-slate-950/40 border-white/5 grayscale opacity-60 hover:opacity-100 hover:border-red-900/30`;
                                                        case 'SIN_RESPONDER':
                                                            return `${baseGlass} bg-slate-950/40 border-white/5 grayscale opacity-70 hover:opacity-100 hover:border-gray-500/30`;
                                                        default:
                                                            return `${baseGlass} bg-slate-900/40 border-white/5 hover:border-brand-gold/30`;
                                                    }
                                                };

                                                return (
                                                    <motion.div
                                                        key={lead.id}
                                                        layout
                                                        initial={{ opacity: 0, y: 20 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.95 }}
                                                        draggable
                                                        onDragStart={(e) => handleDragStart(e, lead.id)}
                                                        className={`group relative rounded-xl transition-all duration-300 border backdrop-blur-md min-h-[140px] flex flex-col justify-between overflow-hidden hover:shadow-2xl hover:-translate-y-1 ${(lead.estado === 'DESCARTADO' || lead.estado === 'PERDIDO') ? 'bg-gray-900/80 border-white/5 grayscale opacity-60 hover:opacity-100' :
                                                            lead.estado === 'SIN_RESPONDER' ? 'bg-gray-900/80 border-white/5 opacity-70 hover:opacity-100' :
                                                                hasVisited ? 'bg-green-500/20 border-green-400 shadow-[0_0_20px_rgba(74,222,128,0.3)] hover:bg-green-500/30 hover:border-green-300 hover:shadow-[0_0_30px_rgba(74,222,128,0.5)]' :
                                                                    'bg-brand-soft border-brand-light/10 hover:border-brand-gold/50 hover:shadow-brand-gold/10'
                                                            } ${lead.broker ? 'ring-1 ring-brand-gold/30' : ''}`}
                                                        onClick={() => handleEditClick(lead)}
                                                    >
                                                        {/* Status Stripe */}
                                                        <div className={`absolute left-0 top-0 bottom-0 w-1 transition-colors ${lead.estado === 'CALIENTE' ? 'bg-gradient-to-b from-red-500 to-red-600' :
                                                            (lead.estado === 'CONTACTADO' || lead.estado === 'TIBIO') ? 'bg-gradient-to-b from-cyan-500 to-cyan-600' :
                                                                (lead.estado === 'CIERRE' || lead.estado === 'VENTA' || lead.estado === 'GANADO') ? 'bg-gradient-to-b from-green-500 to-emerald-600' :
                                                                    (lead.estado === 'PERDIDO' || lead.estado === 'DESCARTADO') ? 'bg-zinc-700' :
                                                                        lead.estado === 'SIN_RESPONDER' ? 'bg-slate-700' :
                                                                            'bg-gradient-to-b from-blue-500 to-blue-600'
                                                            }`} />

                                                        <div className="p-4 pl-5 flex flex-col h-full relative z-10">
                                                            {/* Original Row 1: Badges & Financials */}
                                                            <div className="flex justify-between items-start mb-2">
                                                                <div className="flex flex-wrap gap-1">
                                                                    {lead.broker && (
                                                                        <span className="px-1.5 py-0.5 rounded text-[8px] font-black bg-brand-gold text-black uppercase tracking-widest shrink-0">
                                                                            Broker
                                                                        </span>
                                                                    )}
                                                                    {lead.estado === 'CALIENTE' && (
                                                                        <span className="text-[8px] text-red-500 font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-red-500/10 border border-red-500/20 uppercase tracking-widest">
                                                                            <Zap size={8} fill="currentColor" /> HOT
                                                                        </span>
                                                                    )}
                                                                    {hasVisited && (
                                                                        <span className="text-[8px] text-emerald-400 font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 uppercase tracking-widest">
                                                                            <Target size={8} /> YA VISITÓ
                                                                        </span>
                                                                    )}
                                                                    {lead._stale && (
                                                                        <span className="text-[8px] text-amber-400 font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 uppercase tracking-widest animate-pulse">
                                                                            <AlertCircle size={8} /> {lead._stale_days}d SIN ACTIVIDAD
                                                                        </span>
                                                                    )}
                                                                    {lead.intentScore > 0 && (() => {
                                                                        const cat = getIntentCategory(lead.intentScore);
                                                                        return (
                                                                            <span className={`text-[8px] ${cat.color} font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-full ${cat.bg} border ${cat.border} uppercase tracking-widest`}>
                                                                                <Sparkles size={8} fill="currentColor" /> {cat.label} ({lead.intentScore})
                                                                            </span>
                                                                        );
                                                                    })()}
                                                                    {(() => {
                                                                        const score = Number(lead.intentScore) || 0;
                                                                        const status = (lead.estado || '').toUpperCase();
                                                                        const isNew = status === 'FRIO' || status === 'NUEVO';
                                                                        const createdAt = new Date(lead.createdAt || lead.fechaIngreso).getTime();
                                                                        const hoursOpen = (Date.now() - createdAt) / (1000 * 60 * 60);

                                                                        if (score >= 75 && isNew && hoursOpen > 2) {
                                                                            return (
                                                                                <span className="text-[8px] text-red-600 font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white border border-red-500 animate-bounce uppercase tracking-widest shadow-[0_0_10px_rgba(239,68,68,0.5)]">
                                                                                    <AlertCircle size={8} /> CONTACTO URGENTE
                                                                                </span>
                                                                            );
                                                                        }

                                                                        const lastDate = lead.updatedAt || lead.createdAt || lead.fechaIngreso;
                                                                        const daysInactive = Math.floor((Date.now() - new Date(lastDate).getTime()) / 86400000);
                                                                        if (score >= 50 && score < 75 && daysInactive >= 7) {
                                                                            return (
                                                                                <span className="text-[8px] text-amber-500 font-black flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/20 uppercase tracking-widest">
                                                                                    <Activity size={8} /> RIESGO ENFRIAMIENTO
                                                                                </span>
                                                                            );
                                                                        }
                                                                        return null;
                                                                    })()}
                                                                </div>

                                                                {/* Financials directly in header */}
                                                                <div className="flex flex-col items-end">
                                                                    {lead.precio && (
                                                                        <div className="text-[11px] font-black text-white leading-none">
                                                                            <span className="text-[9px] text-white/30 mr-0.5 font-bold">{getCurrencySymbol(data?.currency)}</span>
                                                                            {parseCurrency(lead.precio)}
                                                                        </div>
                                                                    )}
                                                                    {(() => {
                                                                        // Logic fix preserved
                                                                        let displayCommission = lead.comision;
                                                                        if ((!lead.comision || lead.comision === 0 || lead.comision === '0') && lead.propiedad && lead.precio) {
                                                                            const matchedProp = properties.find(p => p.name && lead.propiedad && p.name.toLowerCase().trim() === lead.propiedad.toLowerCase().trim());
                                                                            if (matchedProp) {
                                                                                let commissionType = 'DIRECT';
                                                                                let storedCommission = matchedProp.saleCommission || 0;
                                                                                try {
                                                                                    if (matchedProp.description && matchedProp.description.startsWith('{')) {
                                                                                        const metadata = JSON.parse(matchedProp.description);
                                                                                        commissionType = metadata.saleCommissionType || 'DIRECT';
                                                                                        storedCommission = metadata.saleCommission || storedCommission;
                                                                                    }
                                                                                } catch (e) { }
                                                                                const price = Number(lead.precio) || 0;
                                                                                if (commissionType === 'DIRECT') displayCommission = price * 0.05;
                                                                                else if (commissionType === 'SHARED') displayCommission = price * 0.025;
                                                                                else if (commissionType === 'REFERRAL') displayCommission = price * 0.02;
                                                                                else displayCommission = Number(storedCommission) || 0;
                                                                            }
                                                                        }
                                                                        if (displayCommission > 0) {
                                                                            return (
                                                                                <div className="text-[9px] font-black text-emerald-400 mt-1 flex items-center gap-0.5">
                                                                                    <span className="text-emerald-500/30 font-bold">+</span>
                                                                                    {parseCurrency(displayCommission)}
                                                                                </div>
                                                                            );
                                                                        }
                                                                        return null;
                                                                    })()}
                                                                </div>
                                                            </div>

                                                            <div className="mb-3">
                                                                <h3 className="font-bold text-base text-white group-hover:text-brand-gold transition-colors truncate">
                                                                    {lead.nombre}
                                                                </h3>
                                                                {/* Phone number - visible on card */}
                                                                {lead.telefono && (
                                                                    <div className="flex items-center gap-1.5 text-[11px] text-emerald-400/80 mt-1 font-medium">
                                                                        <Phone size={10} className="text-emerald-500" />
                                                                        <span>{lead.telefono}</span>
                                                                    </div>
                                                                )}
                                                                <div className="flex items-center gap-2 text-[10px] text-white/40 mt-0.5">
                                                                    {lead.empresa ? (
                                                                        <span className="flex items-center gap-1 truncate max-w-[120px]"><Building size={10} /> {lead.empresa}</span>
                                                                    ) : (
                                                                        <span className="text-white/20 italic">Particular</span>
                                                                    )}
                                                                    {lead.assignedTo && (
                                                                        <span className="flex items-center gap-1 text-cyan-400 font-bold shrink-0">
                                                                            <User size={8} />
                                                                            {(lead.assignedToName || lead.assignedTo.split('@')[0]).substring(0, 8)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            <div className="flex-1 space-y-2">
                                                                {/* Property */}
                                                                <div className="flex items-center gap-2 text-xs group/prop bg-white/5 rounded-lg p-2 border border-transparent hover:border-white/10 transition-all">
                                                                    <div className={`p-1.5 rounded-md shrink-0 ${lead.propiedad ? 'bg-brand-gold/20 text-brand-gold border border-brand-gold/30' : 'bg-white/5 text-white/20'}`}>
                                                                        <Home size={12} />
                                                                    </div>
                                                                    <div className="min-w-0">
                                                                        <span className={`block truncate text-[11px] font-bold ${lead.propiedad ? 'text-white/90' : 'text-white/30 italic'}`}>
                                                                            {lead.propiedad || t('leads.noProperty')}
                                                                        </span>
                                                                        {lead.unidad && (
                                                                            <div className="flex items-center gap-1.5 mt-0.5">
                                                                                <span className="text-[9px] font-black text-brand-gold/60 uppercase tracking-tighter">Unidad</span>
                                                                                <span className="text-[10px] font-black text-brand-gold leading-none">{lead.unidad}</span>
                                                                                {(() => {
                                                                                    const prop = properties.find(p => p.name && lead.propiedad && p.name.toLowerCase().trim() === lead.propiedad.toLowerCase().trim());
                                                                                    if (!prop) return null;
                                                                                    const units = JSON.parse(prop.description || '{}').units || [];
                                                                                    const myUnit = units.find(u => u.name && lead.unidad.includes(u.name));
                                                                                    if (myUnit && myUnit.status === 'SOLD') return <span className="bg-red-500 w-1.5 h-1.5 rounded-full ring-2 ring-red-500/20"></span>;
                                                                                    if (myUnit && myUnit.status === 'RESERVED') return <span className="bg-yellow-500 w-1.5 h-1.5 rounded-full ring-2 ring-yellow-500/20"></span>;
                                                                                    return null;
                                                                                })()}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>

                                                                {/* Appointment Warning */}
                                                                {(() => {
                                                                    const leadAppt = appointments.find(a =>
                                                                        a.status !== 'Cancelada' && a.status !== 'Completada' &&
                                                                        ((a.clientId && String(a.clientId) === String(lead.id)) ||
                                                                            (a.clientName?.toLowerCase().trim() === lead.nombre?.toLowerCase().trim()))
                                                                    );
                                                                    if (leadAppt) {
                                                                        const isToday = new Date(leadAppt.date).toDateString() === new Date().toDateString();
                                                                        return (
                                                                            <div className={`flex items-center gap-2 text-[10px] px-2.5 py-1.5 rounded-lg border shadow-sm transition-all ${isToday ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-blue-500/10 border-blue-500/20 text-blue-300'}`}>
                                                                                <Calendar size={11} className={isToday ? 'animate-pulse text-amber-400' : 'text-blue-400'} />
                                                                                <span className="font-black uppercase tracking-widest text-[9px] shrink-0">
                                                                                    {isToday ? 'Hoy' : new Date(leadAppt.date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}
                                                                                </span>
                                                                                <span className="opacity-60 truncate font-bold text-[9px]">@{leadAppt.time}</span>
                                                                            </div>
                                                                        );
                                                                    }
                                                                    return null;
                                                                })()}
                                                            </div>

                                                            <div className="mt-4 pt-3 border-t border-white/5 flex justify-between items-center text-[10px] text-white/30">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="flex items-center gap-1 uppercase tracking-wider font-bold text-[9px] text-white/50">
                                                                        <Calendar size={10} />
                                                                        <span>{lead.fechaIngreso || 'N/A'}</span>
                                                                    </div>
                                                                    {lead.campana && (
                                                                        <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-purple-300/80 font-bold text-[8px]">
                                                                            <Megaphone size={8} />
                                                                            <span>C{lead.campana}</span>
                                                                        </div>
                                                                    )}
                                                                    {(() => {
                                                                        const lastDate = lead.updatedAt || lead.createdAt || lead.fechaIngreso;
                                                                        if (!lastDate) return null;
                                                                        const days = Math.floor((Date.now() - new Date(lastDate).getTime()) / 86400000);
                                                                        if (days < 1) return null;
                                                                        const color = days > 7 ? 'text-red-400 bg-red-500/10 border-red-500/20' : days > 3 ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' : 'text-white/40 bg-white/5 border-white/5';
                                                                        return (
                                                                            <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded border font-bold text-[8px] ${color}`}>
                                                                                <Clock size={8} />
                                                                                <span>{days}d</span>
                                                                            </div>
                                                                        );
                                                                    })()}
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    <div className="font-mono font-black text-[10px] text-brand-gold/40">
                                                                        #{String(lead.id).slice(-4)}
                                                                    </div>
                                                                    <div className="flex items-center gap-1">
                                                                        {lead.telefono && (
                                                                            <button
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    const cleanPhone = String(lead.telefono).replace(/[\s\-\(\)]/g, '');
                                                                                    window.open(`https://wa.me/${cleanPhone}`, '_blank');
                                                                                }}
                                                                                className="p-1.5 rounded hover:bg-emerald-500/20 text-emerald-500 transition-colors"
                                                                            >
                                                                                <MessageCircle size={12} />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 sm:p-1 rounded-lg transition-opacity duration-300 group-hover:opacity-100 z-30">
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleEditClick(lead); }}
                                                                className="p-2 rounded-lg bg-black/60 backdrop-blur-md text-brand-gold hover:bg-brand-gold hover:text-black transition-all border border-white/10 shadow-lg"
                                                                title={t('common.edit')}
                                                            >
                                                                <Edit2 size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    navigate('/agenda', { state: { createForLead: lead } });
                                                                }}
                                                                className="p-2 rounded-lg bg-black/60 backdrop-blur-md text-blue-400 hover:bg-blue-500 hover:text-white transition-all border border-white/10 shadow-lg"
                                                                title={t('leads.schedule')}
                                                            >
                                                                <Calendar size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleMoveLead(lead.id, 'SIN_RESPONDER'); }}
                                                                className="p-2 rounded-lg bg-black/60 backdrop-blur-md text-white/50 hover:bg-white hover:text-black transition-all border border-white/10 shadow-lg"
                                                                title={t('leads.noResponse')}
                                                            >
                                                                <PhoneOff size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); handleMoveLead(lead.id, 'DESCARTADO'); }}
                                                                className="p-2 rounded-lg bg-black/60 backdrop-blur-md text-red-400/70 hover:bg-red-500 hover:text-white transition-all border border-white/10 shadow-lg"
                                                                title={t('leads.discard')}
                                                            >
                                                                <XOctagon size={14} />
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (window.confirm(t('common.confirmDelete'))) handleDeleteLead(lead.id);
                                                                }}
                                                                className="p-2 rounded-lg bg-black/60 backdrop-blur-md text-red-500 hover:bg-red-600 hover:text-white transition-all border border-white/10 shadow-lg"
                                                                title={t('common.delete')}
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </motion.div>

                                                );
                                            })}
                                    </AnimatePresence>
                                </div>
                            </div>
                        );
                    })}
                </div>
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
                            className="w-full max-w-[1600px] h-auto max-h-[85vh] flex flex-col relative"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="bg-brand-deep rounded-3xl border border-brand-light/10 shadow-2xl shadow-black/80 flex flex-col h-full overflow-hidden">

                                {/* Header */}
                                <div className="px-8 py-6 bg-brand-deep border-b border-brand-light/5 flex justify-between items-center shrink-0 relative overflow-hidden">
                                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-gold/50 to-transparent opacity-30"></div>

                                    <div className="flex items-center gap-6 relative z-10">
                                        <div className="p-4 bg-gradient-to-br from-brand-gold/20 to-brand-gold/5 rounded-2xl border border-brand-gold/10 text-brand-gold shadow-lg shadow-brand-gold/5">
                                            {editingId ? <Edit size={28} /> : <Plus size={28} />}
                                        </div>
                                        <div>
                                            <h3 className="text-3xl font-bold text-white tracking-tight flex items-center gap-3">
                                                {editingId ? t('leads.editLead') : t('leads.newLead')}
                                                {editingId && <span className="text-xs font-mono bg-white/5 px-2 py-1 rounded text-white/30 border border-white/5">#{String(newLead.id).slice(-6)}</span>}
                                            </h3>
                                            <p className="text-white/40 text-sm font-medium mt-1">Configure los detalles y seguimiento del prospecto</p>
                                        </div>
                                    </div>

                                    <button
                                        onClick={handleCloseModal}
                                        className="group p-2 rounded-full hover:bg-white/5 transition-all duration-300"
                                    >
                                        <div className="w-10 h-10 flex items-center justify-center rounded-full border border-white/10 text-white/50 group-hover:text-white group-hover:border-white/30 transition-all">
                                            <X size={20} />
                                        </div>
                                    </button>
                                </div>

                                {/* Content Grid */}
                                <form onSubmit={handleSaveLead} className="flex-1 overflow-hidden flex flex-col">
                                    <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
                                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-20">

                                            {/* COLUMN 1: IDENTITY & CONTACT (4 Cols) */}
                                            <div className="lg:col-span-4 space-y-6">
                                                {/* Card: Profile */}
                                                <AdaptiveSection title="Perfil del Prospecto" icon={User} defaultOpen={false}>
                                                    {/* Visited Badge */}
                                                    {(() => {
                                                        const hasVisited = appointments.some(a =>
                                                            (String(a.clientId) === String(newLead.id) || a.clientName?.trim() === newLead.nombre?.trim()) &&
                                                            (a.status === 'Completada' || a.status === 'Realizada' || a.status === 'Visitó') &&
                                                            (a.type === 'Visita' || a.type === 'visit' || a.title?.toLowerCase().includes('visita'))
                                                        );
                                                        if (hasVisited) {
                                                            return (
                                                                <div className="mb-4 flex">
                                                                    <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1.5 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 shadow-[0_0_10px_rgba(16,185,129,0.2)] animate-pulse w-fit">
                                                                        <Target size={12} /> CLIENTE YA HA REALIZADO VISITAS
                                                                    </span>
                                                                </div>
                                                            );
                                                        }
                                                        return null;
                                                    })()}
                                                    <div className="space-y-5">
                                                        <Input
                                                            label={t('leads.form.name')}
                                                            placeholder="Nombre Completo"
                                                            value={newLead.nombre}
                                                            onChange={e => setNewLead({ ...newLead, nombre: e.target.value })}
                                                            className="glass-input !rounded-xl !text-sm !py-3 font-medium placeholder:text-white/20"
                                                        />
                                                        <Input
                                                            label={t('leads.form.company')}
                                                            placeholder="Organización / Empresa"
                                                            value={newLead.empresa}
                                                            onChange={e => setNewLead({ ...newLead, empresa: e.target.value })}
                                                            className="glass-input !rounded-xl !text-sm !py-3 placeholder:text-white/20"
                                                        />

                                                        <div className="pt-2 grid grid-cols-1 gap-4">
                                                            <div className="relative group/input">
                                                                <Phone className="absolute top-9 left-4 text-white/20 group-focus-within/input:text-brand-gold/70 transition-colors pointer-events-none" size={16} />
                                                                <Input
                                                                    label={t('leads.form.phone')}
                                                                    placeholder="+506 0000 0000"
                                                                    value={newLead.telefono}
                                                                    onChange={e => setNewLead({ ...newLead, telefono: e.target.value })}
                                                                    className="glass-input !rounded-xl !pl-10 !pr-10 !text-sm !py-3 placeholder:text-white/20"
                                                                />
                                                                {newLead.telefono && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            const cleanPhone = String(newLead.telefono).replace(/[\s\-\(\)]/g, '');
                                                                            window.open(`https://wa.me/${cleanPhone}`, '_blank');
                                                                        }}
                                                                        className="absolute top-[34px] right-3 text-green-500 hover:text-green-400 p-1 hover:bg-green-500/10 rounded-md transition-all"
                                                                        title="Abrir Chat de WhatsApp"
                                                                    >
                                                                        <MessageCircle size={18} />
                                                                    </button>
                                                                )}
                                                            </div>
                                                            <div className="relative group/input">
                                                                <Mail className="absolute top-9 left-4 text-white/20 group-focus-within/input:text-brand-gold/70 transition-colors pointer-events-none" size={16} />
                                                                <Input
                                                                    label={t('leads.form.email')}
                                                                    placeholder="correo@ejemplo.com"
                                                                    value={newLead.email}
                                                                    onChange={e => setNewLead({ ...newLead, email: e.target.value })}
                                                                    className="glass-input !rounded-xl !pl-10 !text-sm !py-3 placeholder:text-white/20"
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </AdaptiveSection>

                                                {/* Card: Status */}
                                                <AdaptiveSection title="Estado & Pipeline" icon={Target} defaultOpen={false}>
                                                    <div className="space-y-6">
                                                        <div className="relative">
                                                            <label className="block text-xs font-medium text-white/50 mb-2 uppercase tracking-wide">Fase Actual</label>
                                                            <div className="relative">
                                                                <select
                                                                    value={newLead.estado}
                                                                    onChange={e => setNewLead({ ...newLead, estado: e.target.value })}
                                                                    className="w-full appearance-none bg-[#0f1218] text-white border border-brand-light/10 rounded-xl px-4 py-3 font-medium text-sm focus:border-brand-gold/50 focus:ring-0 focus:ring-offset-0 outline-none transition-all hover:bg-black/30 placeholder-white"
                                                                >
                                                                    {columns.map(col => (
                                                                        <option key={col.id} value={col.id} className="bg-brand-deep text-white">{col.title}</option>
                                                                    ))}
                                                                    <option value="DESCARTADO" className="bg-brand-deep text-white">Descartado</option>
                                                                    <option value="SIN_RESPONDER" className="bg-brand-deep text-white">Sin Responder</option>
                                                                </select>
                                                                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none" size={20} />
                                                            </div>
                                                        </div>

                                                        {/* TEAMS Feature: Assign to Team Member */}
                                                        {teamUsers.length > 1 && (
                                                            <div className="relative">
                                                                <label className="block text-xs font-medium text-white/50 mb-2 uppercase tracking-wide flex items-center gap-2">
                                                                    <User size={12} className="text-cyan-400" />
                                                                    Asignar Responsable
                                                                </label>
                                                                <div className="relative">
                                                                    <select
                                                                        value={newLead.assignedTo || ''}
                                                                        onChange={e => {
                                                                            const selectedUser = teamUsers.find(u => u.email === e.target.value);
                                                                            setNewLead({
                                                                                ...newLead,
                                                                                assignedTo: e.target.value,
                                                                                assignedToName: selectedUser?.name || selectedUser?.displayName || e.target.value.split('@')[0]
                                                                            });
                                                                        }}
                                                                        className="w-full appearance-none bg-[#0f1218] text-white border border-cyan-500/20 rounded-xl px-4 py-3 font-medium text-sm focus:border-cyan-500/50 focus:ring-0 outline-none transition-all hover:bg-black/30"
                                                                    >
                                                                        <option value="" className="bg-brand-deep text-white">Sin asignar</option>
                                                                        {teamUsers.map(u => (
                                                                            <option key={u.email} value={u.email} className="bg-brand-deep text-white">
                                                                                {u.name || u.displayName || u.email.split('@')[0]}
                                                                            </option>
                                                                        ))}
                                                                    </select>
                                                                    <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-cyan-400/50 pointer-events-none" size={20} />
                                                                </div>
                                                                {newLead.assignedTo && (
                                                                    <div className="mt-2 text-[10px] flex items-center gap-1 text-cyan-400/70 bg-cyan-500/10 px-2 py-1 rounded-lg border border-cyan-500/20">
                                                                        <User size={10} />
                                                                        <span>Responsable: {newLead.assignedToName || newLead.assignedTo}</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        <div className="flex flex-col gap-3 pt-2">
                                                            <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${newLead.broker ? 'bg-brand-gold/10 border-brand-gold/30' : 'bg-black/20 border-white/5 hover:border-white/10'}`}>
                                                                <input
                                                                    type="checkbox"
                                                                    className="w-5 h-5 text-brand-gold rounded border-white/10 bg-black/40 focus:ring-brand-gold focus:ring-offset-0"
                                                                    checked={newLead.broker}
                                                                    onChange={(e) => {
                                                                        const isBroker = e.target.checked;
                                                                        setNewLead({ ...newLead, broker: isBroker, propiedad: isBroker ? '' : newLead.propiedad });
                                                                    }}
                                                                />
                                                                <div className="ml-3">
                                                                    <span className={`block text-sm font-bold ${newLead.broker ? 'text-brand-gold' : 'text-white'}`}>Es Corredor / Colega</span>
                                                                    <span className="block text-xs text-white/40 mt-0.5">Mover a lista de partners</span>
                                                                </div>
                                                            </label>

                                                            <label className={`flex items-center p-3 rounded-xl border transition-all cursor-pointer ${newLead.referral ? 'bg-brand-gold/10 border-brand-gold/30' : 'bg-black/20 border-white/5 hover:border-white/10'}`}>
                                                                <input
                                                                    type="checkbox"
                                                                    className="w-5 h-5 text-brand-gold rounded border-white/10 bg-black/40 focus:ring-brand-gold focus:ring-offset-0"
                                                                    checked={newLead.referral}
                                                                    onChange={(e) => setNewLead({ ...newLead, referral: e.target.checked })}
                                                                />
                                                                <div className="ml-3">
                                                                    <span className={`block text-sm font-bold ${newLead.referral ? 'text-brand-gold' : 'text-white'}`}>Es Referido</span>
                                                                    <span className="block text-xs text-white/40 mt-0.5">Cliente recomendado</span>
                                                                </div>
                                                            </label>
                                                        </div>
                                                    </div>
                                                </AdaptiveSection>
                                            </div>

                                            {/* COLUMN 2: PROPERTY INTERESTS (4 Cols) */}
                                            <div className="lg:col-span-4 space-y-6">
                                                <AdaptiveSection title="Interés en Propiedad" icon={Home} defaultOpen={false}>
                                                    <div className="space-y-6 flex-1 overflow-y-auto custom-scrollbar pr-2">
                                                        <div className="relative">
                                                            <label className="block text-xs font-medium text-white/50 mb-2 uppercase tracking-wide">{t('leads.form.propertyInterest')}</label>
                                                            <div className="relative group">
                                                                <select
                                                                    value={newLead.propiedad || ''}
                                                                    onChange={handlePropertyChange}
                                                                    className="w-full appearance-none bg-[#0f1218] text-white border border-brand-light/10 rounded-xl px-4 py-3 font-medium text-sm focus:border-brand-gold/50 focus:ring-0 outline-none transition-all hover:bg-black/30 placeholder-white"
                                                                >
                                                                    <option value="" className="bg-brand-deep text-white">{t('leads.placeholders.selectProperty')}</option>
                                                                    {[...properties].sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(p => (
                                                                        <option key={p.id} value={p.name} className="bg-brand-deep text-white">{p.name}</option>
                                                                    ))}
                                                                </select>
                                                                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 pointer-events-none group-hover:text-white/50 transition-colors" size={20} />
                                                            </div>
                                                        </div>

                                                        {/* TYPE OF INTEREST SELECTOR - Shows when project has typed units */}
                                                        {availableTypes.length > 0 && (
                                                            <div className="bg-gradient-to-r from-brand-gold/5 to-transparent p-4 rounded-xl border border-brand-gold/20 animate-in fade-in slide-in-from-top-2 duration-300">
                                                                <div className="flex items-center justify-between mb-3">
                                                                    <label className="text-xs font-bold text-brand-gold uppercase tracking-wider flex items-center gap-2">
                                                                        <Target size={12} /> Tipo de Interés
                                                                    </label>
                                                                    <span className="text-[10px] text-white/40">Selecciona antes de asignar unidad específica</span>
                                                                </div>
                                                                <div className="flex flex-wrap gap-2">
                                                                    {availableTypes.map(t => (
                                                                        <button
                                                                            key={t.type}
                                                                            type="button"
                                                                            onClick={() => handleTypeChange(t.type)}
                                                                            className={`px-4 py-2 rounded-lg text-xs font-bold border transition-all flex items-center gap-2 ${newLead.unitType === t.type
                                                                                ? 'bg-brand-gold border-brand-gold text-black shadow-lg shadow-brand-gold/20'
                                                                                : 'border-white/10 text-white/60 hover:bg-white/5 hover:border-white/20'
                                                                                }`}
                                                                        >
                                                                            <span>{t.type}</span>
                                                                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${newLead.unitType === t.type ? 'bg-black/20 text-black/70' : 'bg-white/10 text-white/40'
                                                                                }`}>
                                                                                {t.count} disp.
                                                                            </span>
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                                {newLead.unitType && (
                                                                    <div className="mt-3 text-[11px] text-green-400/80 flex items-center gap-1 bg-green-500/10 px-2 py-1.5 rounded-lg border border-green-500/20">
                                                                        <DollarSign size={10} />
                                                                        <span>Comisión pre-asignada según tipo seleccionado</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {availableUnits.length > 0 && (
                                                            <div className="bg-black/20 p-4 rounded-xl border border-white/5 animate-in fade-in slide-in-from-top-2 duration-300">
                                                                <div className="flex items-center justify-between mb-3">
                                                                    <label className="text-xs font-bold text-brand-gold uppercase tracking-wider flex items-center gap-2">
                                                                        <Activity size={12} /> Unidades Disponibles
                                                                    </label>
                                                                    <span className="text-[10px] bg-white/10 px-2 py-0.5 rounded-full text-white/50">{availableUnits.length}</span>
                                                                </div>
                                                                <div className="max-h-[200px] overflow-y-auto custom-scrollbar space-y-2">
                                                                    {availableUnits.map(u => {
                                                                        const isSelected = selectedUnitIds.includes(u.id);
                                                                        return (
                                                                            <div
                                                                                key={u.id}
                                                                                className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all border ${isSelected ? 'bg-brand-gold/10 border-brand-gold/40 shadow-[0_0_15px_-3px_rgba(212,175,55,0.2)]' : 'bg-transparent border-transparent hover:bg-white/5'}`}
                                                                                onClick={() => handleUnitToggle(u.id)}
                                                                            >
                                                                                <div className="flex flex-col">
                                                                                    <span className={`text-xs font-bold ${isSelected ? 'text-brand-gold' : 'text-white/80'}`}>{u.name}</span>
                                                                                    <span className="text-[10px] text-white/40">{u.type || 'Unidad'}</span>
                                                                                </div>
                                                                                <span className="text-[11px] font-mono bg-black/40 px-2 py-1 rounded text-white/60 border border-white/5">
                                                                                    {getCurrencySymbol(data?.currency)}{Number(String(u.price).replace(/,/g, '')).toLocaleString()}
                                                                                </span>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div className="relative group/curr">
                                                                <span className="absolute left-4 top-[38px] text-white/30 text-sm font-medium z-10">$</span>
                                                                <Input
                                                                    label="Presupuesto Max"
                                                                    value={newLead.precio}
                                                                    onChange={e => setNewLead({ ...newLead, precio: e.target.value })}
                                                                    className="glass-input !rounded-xl !pl-7 !font-mono !text-sm !py-3 placeholder:text-white/20"
                                                                    placeholder="0.00"
                                                                />
                                                            </div>
                                                            <div className="relative group/curr">
                                                                <span className="absolute left-4 top-[38px] text-brand-gold/50 text-sm font-medium z-10">$</span>
                                                                <Input
                                                                    label="Comisión Est."
                                                                    value={newLead.comision}
                                                                    onChange={e => setNewLead({ ...newLead, comision: e.target.value })}
                                                                    className="glass-input !rounded-xl !pl-7 !font-mono !text-sm !py-3 !text-brand-gold placeholder:text-white/20"
                                                                    placeholder="0.00"
                                                                />
                                                            </div>
                                                        </div>

                                                        <div className="pt-2">
                                                            <label className="block text-xs font-medium text-white/50 mb-2 uppercase tracking-wide">Origen del Lead</label>
                                                            <div className="flex flex-wrap gap-2">
                                                                {['WhatsApp', 'Instagram', 'Facebook', 'Website', 'Walk-in', 'Referido', 'Otro'].map(src => (
                                                                    <button
                                                                        key={src}
                                                                        type="button"
                                                                        onClick={() => setNewLead({ ...newLead, origen: src })}
                                                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${newLead.origen === src ? 'bg-brand-gold text-brand-deep border-brand-gold font-bold shadow-lg shadow-brand-gold/20' : 'bg-transparent text-brand-light/40 border-brand-light/10 hover:border-brand-light/30 hover:text-brand-light'}`}
                                                                    >
                                                                        {src}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </AdaptiveSection>
                                            </div>

                                            {/* COLUMN 3: INTELLIGENCE & ACTIONS (4 Cols) */}
                                            <div className="lg:col-span-4 space-y-6 flex flex-col">

                                                {/* AI Intelligence Card */}
                                                <AdaptiveSection title="Smart Intelligence" icon={Zap} defaultOpen={false}>
                                                    <div className="bg-gradient-to-br from-indigo-950/80 to-brand-deep rounded-2xl p-1 border border-indigo-500/20 shadow-lg shadow-indigo-900/10 relative overflow-hidden">
                                                        <div className="absolute -right-10 -top-10 w-40 h-40 bg-indigo-600/20 blur-[50px] rounded-full pointer-events-none"></div>

                                                        <div className="bg-[#13161c]/80 backdrop-blur-sm rounded-xl p-5 h-full">
                                                            <div className="flex items-center gap-2 mb-4">
                                                                <div className="p-1.5 bg-indigo-500/20 rounded-lg text-indigo-400">
                                                                    <Zap size={16} fill="currentColor" />
                                                                </div>
                                                                <div>
                                                                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">Smart Intelligence</h3>
                                                                    <p className="text-[10px] text-indigo-200/50">Análisis predictivo del lead</p>
                                                                </div>
                                                            </div>

                                                            <div className="space-y-4">
                                                                <div className="bg-indigo-900/20 rounded-lg p-3 border border-indigo-500/10">
                                                                    <div className="flex justify-between items-center mb-2">
                                                                        <p className="text-[10px] uppercase tracking-widest text-indigo-300/60">Intent Score</p>
                                                                        {newLead.intentScore > 0 && (() => {
                                                                            const cat = getIntentCategory(newLead.intentScore);
                                                                            return <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${cat.bg} ${cat.color} border ${cat.border}`}>{cat.label}</span>
                                                                        })()}
                                                                    </div>
                                                                    <div className="flex items-center gap-4">
                                                                        <input
                                                                            type="range"
                                                                            min="0"
                                                                            max="100"
                                                                            value={newLead.intentScore || 0}
                                                                            onChange={e => setNewLead({ ...newLead, intentScore: parseInt(e.target.value) })}
                                                                            className="flex-1 accent-indigo-500 h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
                                                                        />
                                                                        <span className="text-xl font-black text-white w-8">{newLead.intentScore || 0}</span>
                                                                    </div>
                                                                </div>

                                                                <div className="bg-indigo-900/20 rounded-lg p-3 border border-indigo-500/10">
                                                                    <p className="text-[10px] uppercase tracking-widest text-indigo-300/60 mb-1">Recomendación</p>
                                                                    <div className="flex items-center gap-2 text-indigo-100 font-medium text-sm">
                                                                        <MessageCircle size={14} />
                                                                        <span>{newLead.intentScore >= 75 ? 'Agendar Visita Prioritaria' : (newLead.intentScore < 50 ? 'Enviar Campaña Reactivación' : 'Realizar Seguimiento WhatsApp')}</span>
                                                                    </div>
                                                                </div>

                                                                <button
                                                                    type="button"
                                                                    onClick={handleGenerateDraft}
                                                                    className="w-full bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg p-3 cursor-pointer transition-all flex justify-between items-center group shadow-md shadow-indigo-900/20"
                                                                >
                                                                    <span className="font-bold text-xs">Generar Respuesta con IA</span>
                                                                    <div className="w-6 h-6 bg-white/20 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                                                                        <Zap size={12} fill="currentColor" />
                                                                    </div>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </AdaptiveSection>



                                                {/* Appointment History */}
                                                <AdaptiveSection title="Agenda & Eventos" icon={Calendar} defaultOpen={true}>
                                                    <div className="space-y-3 max-h-[250px] overflow-y-auto custom-scrollbar pr-1">
                                                        {(() => {
                                                            const leadAppointments = appointments.filter(a =>
                                                                (a.clientId && String(a.clientId) === String(newLead.id)) ||
                                                                (a.clientName && newLead.nombre && a.clientName.trim().toLowerCase() === newLead.nombre.trim().toLowerCase())
                                                            ).sort((a, b) => new Date(b.date) - new Date(a.date));

                                                            if (leadAppointments.length === 0) {
                                                                return (
                                                                    <div className="p-4 rounded-xl border border-dashed border-white/10 text-center">
                                                                        <p className="text-xs text-white/30">No hay eventos registrados</p>
                                                                    </div>
                                                                );
                                                            }

                                                            return leadAppointments.map(apt => (
                                                                <div key={apt.id} className="bg-white/5 border border-white/5 p-3 rounded-xl flex justify-between items-center hover:bg-white/10 transition-colors">
                                                                    <div className="flex items-center gap-3">
                                                                        <div className="flex flex-col items-center justify-center bg-white/5 w-10 h-10 rounded-lg border border-white/5">
                                                                            <span className="text-[9px] font-bold text-white/50 uppercase">{new Date(apt.date).toLocaleDateString('es-ES', { month: 'short' })}</span>
                                                                            <span className="text-sm font-bold text-white">{new Date(apt.date).getDate()}</span>
                                                                        </div>
                                                                        <div>
                                                                            <h4 className="text-xs font-bold text-white">{apt.title}</h4>
                                                                            <div className="flex items-center gap-2 text-[10px] text-white/50 mt-0.5">
                                                                                <span>{apt.time}</span>
                                                                                {apt.location && <span>• {apt.location}</span>}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex flex-col items-end gap-1">
                                                                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${apt.type === 'visit' || apt.type === 'Visita' ? 'bg-purple-500/20 text-purple-400' :
                                                                            apt.type === 'call' ? 'bg-blue-500/20 text-blue-400' : 'bg-white/10 text-white/50'
                                                                            }`}>
                                                                            {apt.type}
                                                                        </span>
                                                                        <span className={`text-[9px] font-bold ${apt.status === 'Completada' || apt.status === 'Realizada' ? 'text-green-400' :
                                                                            apt.status === 'Cancelada' ? 'text-red-400' : 'text-amber-400'
                                                                            }`}>
                                                                            {apt.status || 'Programada'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            ));
                                                        })()}
                                                    </div>
                                                </AdaptiveSection>

                                                {/* Notes Area */}
                                                <AdaptiveSection title="Notas & Bitácora" icon={FileText} defaultOpen={false} className="flex-1 flex flex-col relative text-white">
                                                    <div className="flex-1 flex flex-col gap-4 min-h-0">
                                                        {/* Contexto Enero-2026 Box */}
                                                        {newLead.enero2026Info && (
                                                            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-4 animate-in fade-in slide-in-from-top-2">
                                                                <h4 className="text-amber-400 text-xs font-bold uppercase tracking-wider mb-2 flex items-center gap-2">
                                                                    <Calendar size={12} /> Contexto Enero-2026
                                                                </h4>
                                                                <p className="text-amber-100/90 text-sm leading-relaxed font-medium">
                                                                    {newLead.enero2026Info}
                                                                </p>
                                                            </div>
                                                        )}

                                                        <textarea
                                                            value={newLead.observaciones}
                                                            onChange={(e) => setNewLead({ ...newLead, observaciones: e.target.value })}
                                                            className="flex-1 w-full bg-black/20 border border-white/5 rounded-xl p-4 text-white text-sm focus:border-brand-gold/50 outline-none resize-none leading-relaxed placeholder:text-white/20 hover:bg-black/30 transition-colors min-h-[150px]"
                                                            placeholder="Ingrese detalles de la conversación, requerimientos específicos o notas importantes..."
                                                        ></textarea>

                                                        <div className="relative">
                                                            <div className="absolute top-3 left-3 flex items-center gap-1.5 text-[10px] font-bold text-white/30 uppercase tracking-wider">
                                                                <Lock size={10} /> Privado
                                                            </div>
                                                            <textarea
                                                                className="w-full bg-black/40 border border-white/5 rounded-xl p-4 pt-8 text-xs text-white/70 focus:border-brand-gold/30 outline-none resize-none h-24 placeholder:text-white/10"
                                                                placeholder="Comentarios internos solo visibles para el equipo..."
                                                                value={newLead.comentarios}
                                                                onChange={(e) => setNewLead({ ...newLead, comentarios: e.target.value })}
                                                            ></textarea>
                                                        </div>
                                                    </div>
                                                </AdaptiveSection>

                                                {/* Sticky Actions */}
                                                <div className="grid grid-cols-2 gap-3 pt-2">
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
                                                        {editingId ? t('common.saveChanges') : t('leads.newLead')}
                                                    </Button>
                                                </div>

                                            </div>

                                        </div>
                                    </div>
                                </form>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div >
    );
};

export default Leads;

