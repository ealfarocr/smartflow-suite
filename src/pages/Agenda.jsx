/* eslint-disable */
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import { useUser } from '../context/UserContext';
import { sendEmail, generateAppointmentReminderHTML, getApiKey } from '../services/emailService';
import {
    Calendar as CalendarIcon, Clock, MapPin, User, Home, Plus, X,
    ChevronLeft, ChevronRight, CheckCircle, AlertCircle, FileText,
    Users, Phone, DollarSign, ClipboardCheck, Zap, List, MessageCircle
} from 'lucide-react';
// Using standard HTML/Tailwind for UI components to ensure stability
// import Button from '../components/UI/Button'; 
// import Input from '../components/UI/Input';

const Agenda = () => {
    const { t } = useTranslation();
    const { appointments, leads, properties, addItem, updateItem, deleteItem } = useData();
    const { currentUser, users } = useUser();

    // State
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [isSaving, setIsSaving] = useState(false);
    const [viewMode, setViewMode] = useState('day'); // 'day' | 'all'

    // Initial state for new appointment
    const initialAppointmentState = {
        title: '',
        date: new Date().toISOString().split('T')[0],
        time: '10:00',
        duration: 60,
        type: 'meeting',
        status: 'Programada', // New Status Field
        clientId: '',
        clientName: '',
        propertyId: '',
        location: '',
        description: '',
        clientPhone: '',
        wa_reminder: false
    };

    const [newAppointment, setNewAppointment] = useState(initialAppointmentState);

    // Helpers
    const getDaysInMonth = (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    const getFirstDayOfMonth = (date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay();

    const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));

    const handleDayClick = (day) => {
        const newDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
        setSelectedDate(newDate);
    };

    const handleNewAppointment = () => {
        setEditingId(null);
        setNewAppointment({
            ...initialAppointmentState,
            date: selectedDate.toISOString().split('T')[0]
        });
        setIsModalOpen(true);
    };

    const handleEditAppointment = (apt) => {
        setEditingId(apt.id);
        setNewAppointment({
            title: apt.title || '',
            date: apt.date || '',
            time: apt.time || '',
            duration: apt.duration || 60,
            type: apt.type || 'meeting',
            status: apt.status || 'Programada',
            clientId: apt.clientId || '',
            clientName: apt.clientName || '',
            propertyId: apt.propertyId || '',
            location: apt.location || '',
            description: apt.description || '',
            clientPhone: apt.clientPhone || '',
            wa_reminder: apt.wa_reminder || false
        });
        setIsModalOpen(true);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            // Sanitize data to prevent Firestore "undefined" errors
            const sanitizedData = {
                ...newAppointment,
                clientId: newAppointment.clientId || null,
                propertyId: newAppointment.propertyId || null,
                clientName: newAppointment.clientName || '',
                clientPhone: newAppointment.clientPhone || '',
                location: newAppointment.location || '',
                description: newAppointment.description || '',
                updatedAt: new Date().toISOString(),
                updatedBy: currentUser?.email || 'system'
            };

            if (editingId) {
                await updateItem('appointments', editingId, sanitizedData);
            } else {
                await addItem('appointments', {
                    ...sanitizedData,
                    createdAt: new Date().toISOString(),
                    createdBy: currentUser?.email || 'system'
                });

                // Send Email Notification logic
                const apiKey = getApiKey();

                if (apiKey) {
                    const lead = leads.find(l => String(l.id) === String(sanitizedData.clientId));
                    const currentCompanyId = currentUser?.companyId || localStorage.getItem('crm_spreadsheet_id');

                    // 1. NOTIFY TEAM MEMBERS (Immediate + Scheduled Reminders)
                    // Strict Security: Only notify users who belong to THIS company
                    const teamMembers = (users || []).filter(u =>
                        u.companyId === currentCompanyId &&
                        u.status !== 'inactive' &&
                        u.email // Must have email
                    );

                    console.log(`📧 [NOTIFICATIONS] Found ${teamMembers.length} team members for Company ${currentCompanyId}`);

                    const reminderTimes = [
                        { label: '24h', hours: 24 },
                        { label: '6h', hours: 6 },
                        { label: '1h', hours: 1 }
                    ];

                    const appointmentDate = new Date(`${sanitizedData.date}T${sanitizedData.time}`);

                    // Iterate and send to each team member individually
                    for (const member of teamMembers) {
                        const html = generateAppointmentReminderHTML(sanitizedData, lead, member.name); // Personalize for recipient? Or sender? Sticking to Appointment details.
                        const subject = `📅 Nueva Cita: ${sanitizedData.title}`;

                        // A) IMMEDIATE SEND
                        try {
                            const result = await sendEmail({
                                to: member.email,
                                subject,
                                html
                            }, apiKey);
                            console.log(`✅ [EMAIL] Sent immediate notification to ${member.email}:`, result.success);
                        } catch (err) {
                            console.error(`❌ [EMAIL] Failed sending to ${member.email}:`, err);
                        }

                        // B) SCHEDULE REMINDERS
                        for (const rt of reminderTimes) {
                            const remindTime = new Date(appointmentDate.getTime() - (rt.hours * 60 * 60 * 1000));

                            // Only schedule if time is in the future (with 5 min buffer)
                            if (remindTime > new Date(Date.now() + 5 * 60000)) {
                                try {
                                    const scheduledSubject = `⏰ Recordatorio (${rt.label}): ${sanitizedData.title}`;
                                    await sendEmail({
                                        to: member.email,
                                        subject: scheduledSubject,
                                        html: generateAppointmentReminderHTML(sanitizedData, lead, member.name, `Recordatorio ${rt.label}`),
                                        scheduledAt: remindTime.toISOString()
                                    }, apiKey);
                                    console.log(`⏰ [EMAIL] Scheduled ${rt.label} reminder for ${member.email} at ${remindTime.toISOString()}`);
                                } catch (err) {
                                    console.error(`❌ [EMAIL] Failed scheduling ${rt.label} for ${member.email}:`, err);
                                }
                            }
                        }
                    }

                    // 2. NOTIFY LEAD (Existing Logic)
                    if (lead?.email && lead.email.includes('@')) {
                        try {
                            const leadHtml = generateAppointmentReminderHTML(sanitizedData, lead, lead.nombre);
                            const leadResult = await sendEmail({
                                to: lead.email,
                                subject: `📅 Confirmación de Cita: ${sanitizedData.title}`,
                                html: leadHtml
                            }, apiKey);
                            console.log("✅ [EMAIL] Sent confirmation to Lead:", lead.email);
                        } catch (emailErr) {
                            console.error("❌ [EMAIL] Failed to send lead email:", emailErr);
                        }
                    } else {
                        console.log("⚠️ [EMAIL DEBUG] Lead has no valid email:", lead?.email || 'N/A');
                    }
                } else {
                    console.warn("⚠️ [EMAIL DEBUG] No API Key configured - emails NOT sent. Configure in Settings → Email");
                }
            }
            setIsModalOpen(false);
        } catch (error) {
            console.error("Error saving appointment:", error);
            alert("Error al guardar la cita: " + error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id) => {
        if (window.confirm('¿Estás seguro de eliminar esta cita?')) {
            await deleteItem('appointments', id);
            if (editingId === id) setIsModalOpen(false);
        }
    };

    // Derived Data
    const daysInMonth = getDaysInMonth(currentDate);
    const firstDayOfMonth = getFirstDayOfMonth(currentDate);
    const blanks = Array(firstDayOfMonth).fill(null);
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

    const selectedDateStr = selectedDate.toISOString().split('T')[0];
    const daysEvents = (appointments || []).filter(a => a.date === selectedDateStr);

    // Grouping for "All" View
    const { pastEvents, presentEvents, futureEvents } = React.useMemo(() => {
        if (!appointments) return { pastEvents: [], presentEvents: [], futureEvents: [] };

        const today = new Date().toISOString().split('T')[0];

        const sortByDate = (arr, desc = false) => {
            return [...arr].sort((a, b) => {
                const d1 = new Date(`${a.date}T${a.time || '00:00'}`);
                const d2 = new Date(`${b.date}T${b.time || '00:00'}`);
                return desc ? d2 - d1 : d1 - d2;
            });
        };

        return {
            pastEvents: sortByDate(appointments.filter(a => a.date < today), true), // Descending (Newest past first)
            presentEvents: sortByDate(appointments.filter(a => a.date === today)), // Ascending
            futureEvents: sortByDate(appointments.filter(a => a.date > today)) // Ascending
        };
    }, [appointments]);

    // UI Helpers
    const getTypeColor = (type) => {
        switch (type) {
            case 'visit': return 'bg-purple-500/20 text-purple-400 border-purple-500/30';
            case 'call': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
            case 'meeting': return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
            default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'Completada': case 'Realizada': return 'bg-green-500 text-white';
            case 'Cancelada': return 'bg-red-500 text-white';
            case 'No Show': return 'bg-orange-500 text-white';
            default: return 'bg-blue-500 text-white'; // Programada
        }
    };

    // Navigation State Handling
    const location = useLocation();
    const processedLeadRef = React.useRef(null);

    useEffect(() => {
        if (location.state?.createForLead && processedLeadRef.current !== location.state.createForLead.id) {
            const lead = location.state.createForLead;
            processedLeadRef.current = lead.id; // Mark as processed
            setEditingId(null);

            // Try to find property ID if lead has property name
            let propId = '';
            let propLocation = '';
            if (lead.propiedad) {
                const foundProp = properties.find(p => p.name === lead.propiedad || p.title === lead.propiedad);
                if (foundProp) {
                    propId = foundProp.id;
                    propLocation = foundProp.address || '';
                }
            }

            setNewAppointment({
                ...initialAppointmentState,
                clientId: lead.id,
                clientName: lead.nombre,
                title: `Cita con ${lead.nombre}`,
                description: `Seguimiento para ${lead.nombre}${lead.empresa ? ` de ${lead.empresa}` : ''}`,
                propertyId: propId,
                location: propLocation
            });
            setIsModalOpen(true);
        }
    }, [location.state, properties]);

    // Helper Render Function
    // Helper Render Function
    const renderAppointmentCard = (apt, showDate = false) => {
        const isCompleted = ['Realizada', 'Completada', 'Visitó'].includes(apt.status);

        return (
            <div
                key={apt.id}
                onClick={() => handleEditAppointment(apt)}
                className={`group border p-3 rounded-xl flex justify-between items-center transition-all cursor-pointer 
                    ${isCompleted
                        ? 'bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20 hover:border-emerald-500/30'
                        : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-brand-gold/30'
                    }`}
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div className="flex flex-col items-center justify-center bg-white/5 w-12 h-12 rounded-xl border border-white/10 shrink-0 group-hover:bg-brand-gold/10 group-hover:border-brand-gold/20 transition-colors">
                        <span className="text-[10px] font-bold text-brand-gold uppercase">
                            {new Date(`${apt.date}T12:00:00`).toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}
                        </span>
                        <span className="text-lg font-black text-white">
                            {apt.date.split('-')[2]}
                        </span>
                    </div>
                    <div className="min-w-0">
                        <h4 className="text-sm font-bold text-white group-hover:text-brand-gold transition-colors truncate">
                            {apt.type === 'visit' || apt.type === 'Visita' ? 'Visita - ' :
                                apt.type === 'call' ? 'Llamada - ' : ''}
                            {apt.clientName || apt.title}
                        </h4>
                        <div className="flex items-center gap-2 text-[10px] text-white/40 mt-1 font-medium">
                            <span className="flex items-center gap-1 uppercase bg-white/5 px-1.5 py-0.5 rounded text-white/60"><Clock size={10} /> {apt.time}</span>
                            {apt.location && <span className="truncate flex items-center gap-1"><MapPin size={10} /> {apt.location}</span>}
                            {showDate && <span className="ml-1 text-brand-gold/70 border-l border-white/10 pl-2">{new Date(`${apt.date}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}</span>}
                        </div>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider ${apt.type === 'visit' || apt.type === 'Visita' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                        apt.type === 'call' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                            'bg-brand-gold/10 text-brand-gold border border-brand-gold/20'
                        }`}>
                        {apt.type === 'visit' || apt.type === 'Visita' ? 'VISITA' :
                            apt.type === 'call' ? 'LLAMADA' : 'CITA'}
                    </span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${apt.status === 'Completada' || apt.status === 'Realizada' || apt.status === 'Visitó' ? 'bg-emerald-500/10 text-emerald-400' :
                        apt.status === 'Cancelada' ? 'bg-red-500/10 text-red-400' :
                            'bg-amber-500/10 text-amber-400'
                        }`}>
                        {apt.status || 'Programada'}
                    </span>
                </div>
            </div>
        );
    };

    return (
        <div className="p-6 h-full flex flex-col lg:flex-row gap-6 text-brand-light max-w-[1600px] mx-auto overflow-hidden">
            {/* LEFT COLUMN: Calendar */}
            <div className="flex-1 flex flex-col gap-6 h-full overflow-hidden">
                {/* Header */}
                <div className="flex items-center justify-between p-4 bg-brand-dark/50 rounded-2xl border border-brand-gold/10 backdrop-blur-sm">
                    <h2 className="text-2xl font-bold bg-gradient-to-r from-brand-gold to-brand-cream bg-clip-text text-transparent">
                        {currentDate.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).toUpperCase()}
                    </h2>
                    <div className="flex items-center gap-2">
                        <button onClick={prevMonth} className="p-2 hover:bg-white/10 rounded-full transition-colors"><ChevronLeft /></button>
                        <button onClick={() => setCurrentDate(new Date())} className="px-3 py-1 text-xs border border-brand-gold/30 rounded-full hover:bg-brand-gold/10">HOY</button>
                        <button onClick={nextMonth} className="p-2 hover:bg-white/10 rounded-full transition-colors"><ChevronRight /></button>
                    </div>
                </div>

                {/* Calendar Grid */}
                <div className="flex-1 bg-brand-dark/30 rounded-3xl p-6 border border-brand-gold/5 backdrop-blur-md overflow-y-auto custom-scrollbar">
                    <div className="grid grid-cols-7 gap-4 mb-4 text-center text-brand-light/50 font-medium text-sm tracking-wider">
                        {['DOM', 'LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB'].map(d => <div key={d}>{d}</div>)}
                    </div>
                    <div className="grid grid-cols-7 gap-2">
                        {blanks.map((_, i) => <div key={`blank-${i}`} className="aspect-square"></div>)}
                        {days.map(day => {
                            const dateStr = new Date(currentDate.getFullYear(), currentDate.getMonth(), day).toISOString().split('T')[0];
                            const dayEvents = (appointments || []).filter(a => a.date === dateStr);
                            const isSelected = selectedDate.getDate() === day && selectedDate.getMonth() === currentDate.getMonth();
                            const isToday = new Date().getDate() === day && new Date().getMonth() === currentDate.getMonth() && new Date().getFullYear() === currentDate.getFullYear();

                            return (
                                <div
                                    key={day}
                                    onClick={() => handleDayClick(day)}
                                    className={`
                                        aspect-square rounded-2xl border p-2 cursor-pointer transition-all duration-200 flex flex-col justify-between relative group
                                        ${isSelected ? 'bg-brand-gold/20 border-brand-gold shadow-[0_0_15px_rgba(255,215,0,0.2)]' : 'bg-white/5 border-white/5 hover:border-brand-gold/30 hover:bg-white/10'}
                                    `}
                                >
                                    <div className={`text-sm font-bold w-6 h-6 flex items-center justify-center rounded-full ${isToday ? 'bg-brand-gold text-black' : ''}`}>
                                        {day}
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        {dayEvents.slice(0, 3).map((ev, idx) => (
                                            <div key={idx} className={`h-1.5 rounded-full w-full ${getTypeColor(ev.type).split(' ')[0]}`}></div>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* RIGHT COLUMN: Events List & Actions */}
            <div className="w-full lg:w-[400px] flex flex-col gap-6 h-full overflow-hidden">
                <div className="flex flex-col h-full">
                    <div className="flex justify-between items-center mb-6 pl-2">
                        <div>
                            <h3 className="text-xl font-bold text-white flex items-center gap-2">
                                <Clock className="text-brand-gold" size={20} />
                                {viewMode === 'day' ? 'Agenda & Eventos' : 'Todas las Citas'}
                            </h3>
                            <p className="text-xs text-brand-light/60 mt-1 uppercase tracking-wider font-medium">
                                {viewMode === 'day'
                                    ? selectedDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
                                    : 'Historial Completo'
                                }
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setViewMode(prev => prev === 'day' ? 'all' : 'day')}
                                className="bg-white/5 text-white p-2.5 rounded-xl hover:bg-white/10 transition-all border border-white/10"
                                title={viewMode === 'day' ? "Ver Todas" : "Ver Día"}
                            >
                                {viewMode === 'day' ? <List size={20} /> : <CalendarIcon size={20} />}
                            </button>
                            <button
                                onClick={handleNewAppointment}
                                className="bg-brand-gold text-black p-2.5 rounded-xl hover:bg-brand-gold/80 transition-all shadow-lg shadow-brand-gold/20"
                                title="Nueva Cita"
                            >
                                <Plus size={20} />
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-2">
                        {/* DAY VIEW */}
                        {viewMode === 'day' && (
                            daysEvents.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-60 text-brand-light/20 border border-white/5 bg-white/[0.02] rounded-2xl">
                                    <CalendarIcon size={48} strokeWidth={1} className="mb-3 opacity-30 text-brand-gold" />
                                    <p className="text-sm font-medium">No hay eventos para hoy</p>
                                    <button
                                        onClick={handleNewAppointment}
                                        className="mt-4 text-xs text-brand-gold hover:underline font-bold uppercase tracking-widest"
                                    >
                                        + Agendar ahora
                                    </button>
                                </div>
                            ) : (
                                daysEvents.map(apt => renderAppointmentCard(apt))
                            )
                        )}

                        {/* ALL VIEW */}
                        {viewMode === 'all' && (
                            <div className="space-y-6">
                                {/* TODAY */}
                                {presentEvents.length > 0 && (
                                    <div>
                                        <h4 className="text-xs font-bold text-brand-gold uppercase tracking-wider mb-3 sticky top-0 bg-[#0a0a0a] py-2 z-10 border-b border-white/10">Para Hoy</h4>
                                        <div className="space-y-3">
                                            {presentEvents.map(apt => renderAppointmentCard(apt, false))}
                                        </div>
                                    </div>
                                )}

                                {/* FUTURE */}
                                {futureEvents.length > 0 && (
                                    <div>
                                        <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-3 sticky top-0 bg-[#0a0a0a] py-2 z-10 border-b border-white/10">Próximas</h4>
                                        <div className="space-y-3">
                                            {futureEvents.map(apt => renderAppointmentCard(apt, true))}
                                        </div>
                                    </div>
                                )}

                                {/* PAST */}
                                {pastEvents.length > 0 && (
                                    <div>
                                        <h4 className="text-xs font-bold text-white/40 uppercase tracking-wider mb-3 sticky top-0 bg-[#0a0a0a] py-2 z-10 border-b border-white/10">Historial (Pasadas)</h4>
                                        <div className="space-y-3 opacity-60 hover:opacity-100 transition-opacity">
                                            {pastEvents.map(apt => renderAppointmentCard(apt, true))}
                                        </div>
                                    </div>
                                )}

                                {presentEvents.length === 0 && futureEvents.length === 0 && pastEvents.length === 0 && (
                                    <div className="flex flex-col items-center justify-center h-40 text-brand-light/20">
                                        <p className="text-sm font-medium">No hay citas registradas</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* MODAL */}
            {
                isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
                        <div className="bg-[#0a0a0a] w-full max-w-2xl rounded-2xl border border-brand-gold/20 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">

                            {/* Modal Header */}
                            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
                                <h2 className="text-2xl font-bold bg-gradient-to-r from-brand-gold to-white bg-clip-text text-transparent">
                                    {editingId ? 'Editar Cita' : 'Nueva Cita'}
                                </h2>
                                <button onClick={() => setIsModalOpen(false)} className="text-white/50 hover:text-white transition-colors">
                                    <X size={24} />
                                </button>
                            </div>

                            {/* Modal Body */}
                            <div className="p-6 overflow-y-auto custom-scrollbar space-y-6 flex-1">

                                {/* Title & Status Row */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="md:col-span-2">
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Título del Evento</label>
                                        <input
                                            type="text"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none transition-colors"
                                            placeholder="Ej: Reunión con cliente..."
                                            value={newAppointment.title}
                                            onChange={e => setNewAppointment({ ...newAppointment, title: e.target.value })}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Estado</label>
                                        <select
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none transition-colors cursor-pointer appearance-none"
                                            value={newAppointment.status}
                                            onChange={e => setNewAppointment({ ...newAppointment, status: e.target.value })}
                                        >
                                            <option value="Programada" className="bg-gray-900 text-white">📅 Programada</option>
                                            <option value="Realizada" className="bg-gray-900 text-white">✅ Completada</option>
                                            <option value="Cancelada" className="bg-gray-900 text-white">❌ Cancelada</option>
                                            <option value="No Show" className="bg-gray-900 text-white">👻 No Show</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Date & Time Row */}
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Fecha</label>
                                        <input
                                            type="date"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none"
                                            value={newAppointment.date}
                                            onChange={e => setNewAppointment({ ...newAppointment, date: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Hora</label>
                                        <input
                                            type="time"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none"
                                            value={newAppointment.time}
                                            onChange={e => setNewAppointment({ ...newAppointment, time: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Tipo</label>
                                        <select
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none"
                                            value={newAppointment.type}
                                            onChange={e => setNewAppointment({ ...newAppointment, type: e.target.value })}
                                        >
                                            <option value="meeting" className="bg-gray-900 text-white">Reunión</option>
                                            <option value="visit" className="bg-gray-900 text-white">Visita</option>
                                            <option value="call" className="bg-gray-900 text-white">Llamada</option>
                                            <option value="other" className="bg-gray-900 text-white">Otro</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Client & Property Row */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Cliente (Lead)</label>
                                        <select
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none"
                                            value={newAppointment.clientId}
                                            onChange={e => {
                                                const lead = leads.find(l => String(l.id) === e.target.value);
                                                setNewAppointment({
                                                    ...newAppointment,
                                                    clientId: e.target.value,
                                                    clientName: lead ? lead.nombre : '',
                                                    clientPhone: lead ? (lead.telefono || lead.phone || '') : ''
                                                });
                                            }}
                                        >
                                            <option value="" className="bg-gray-900 text-white">Seleccionar Lead...</option>
                                            {leads.map(l => (
                                                <option key={l.id} value={l.id} className="bg-gray-900 text-white">{l.nombre}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Propiedad</label>
                                        <select
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none"
                                            value={newAppointment.propertyId}
                                            onChange={e => {
                                                const prop = properties.find(p => String(p.id) === e.target.value);
                                                setNewAppointment({
                                                    ...newAppointment,
                                                    propertyId: e.target.value,
                                                    location: prop ? prop.address : newAppointment.location
                                                });
                                            }}
                                        >
                                            <option value="" className="bg-gray-900 text-white">Seleccionar Propiedad...</option>
                                            {properties.map(p => (
                                                <option key={p.id} value={p.id} className="bg-gray-900 text-white">{p.title || p.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* Description */}
                                <div>
                                    <label className="block text-xs font-bold uppercase text-brand-gold/70 mb-1">Notas / Descripción</label>
                                    <textarea
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:border-brand-gold focus:outline-none h-24 resize-none"
                                        placeholder="Detalles adicionales..."
                                        value={newAppointment.description}
                                        onChange={e => setNewAppointment({ ...newAppointment, description: e.target.value })}
                                    ></textarea>
                                </div>

                                {/* WhatsApp Reminder Toggle */}
                                <div className="flex items-center gap-3 p-4 bg-green-500/5 border border-green-500/20 rounded-xl">
                                    <label className="flex items-center gap-3 cursor-pointer flex-1">
                                        <input
                                            type="checkbox"
                                            checked={newAppointment.wa_reminder}
                                            onChange={e => setNewAppointment({ ...newAppointment, wa_reminder: e.target.checked })}
                                            className="w-5 h-5 rounded bg-white/10 border-white/20 text-green-500 focus:ring-green-500/30 cursor-pointer"
                                        />
                                        <div className="flex items-center gap-2">
                                            <MessageCircle size={16} className="text-green-500" />
                                            <span className="text-sm font-bold text-white">Recordatorio por WhatsApp</span>
                                        </div>
                                    </label>
                                    {newAppointment.wa_reminder && (
                                        <div className="flex gap-1.5">
                                            <span className="text-[10px] bg-green-500/10 text-green-400 px-2 py-0.5 rounded-full font-bold">24h</span>
                                            <span className="text-[10px] bg-green-500/10 text-green-400 px-2 py-0.5 rounded-full font-bold">2h</span>
                                            <span className="text-[10px] bg-green-500/10 text-green-400 px-2 py-0.5 rounded-full font-bold">15min</span>
                                        </div>
                                    )}
                                </div>
                                {newAppointment.wa_reminder && !newAppointment.clientPhone && (
                                    <p className="text-xs text-amber-400 flex items-center gap-1.5 -mt-2">
                                        <AlertCircle size={12} />
                                        Seleccione un cliente con teléfono para enviar recordatorio WA
                                    </p>
                                )}

                            </div>

                            {/* Modal Footer */}
                            <div className="p-6 border-t border-white/10 bg-white/5 flex justify-end gap-3">
                                {editingId && (
                                    <button
                                        onClick={() => handleDelete(editingId)}
                                        className="mr-auto text-red-400 hover:text-red-300 px-4 py-2 text-sm font-bold flex items-center gap-2"
                                    >
                                        <X size={16} /> Eliminar
                                    </button>
                                )}
                                <button
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-6 py-3 rounded-lg border border-white/10 hover:bg-white/5 transition-colors font-medium text-white/70"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handleSave}
                                    disabled={isSaving}
                                    className={`px-6 py-3 rounded-lg bg-brand-gold text-black font-bold hover:bg-brand-gold/80 transition-colors shadow-lg shadow-brand-gold/20 flex items-center gap-2 ${isSaving ? 'opacity-50 cursor-not-allowed' : ''}`}
                                >
                                    {isSaving ? 'Guardando...' : (
                                        <>
                                            <CheckCircle size={18} /> {editingId ? 'Guardar Cambios' : 'Agendar Cita'}
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default Agenda;
