import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useData } from '../context/DataContext';
import { useNavigate } from 'react-router-dom';
import { Bell, Calendar, Clock, MapPin, ChevronLeft } from 'lucide-react';
import { motion } from 'framer-motion';

const MobileNotifications = () => {
    const { t } = useTranslation();
    const { appointments } = useData();
    const navigate = useNavigate();
    const [upcomingAppointments, setUpcomingAppointments] = useState([]);

    useEffect(() => {
        if (!appointments) return;
        const now = new Date();
        const upcoming = appointments
            .filter(app => {
                if (!app.date || !app.time) return false;
                const appDate = new Date(`${app.date}T${app.time}`);
                return appDate > now;
            })
            .sort((a, b) => {
                const dateA = new Date(`${a.date}T${a.time}`);
                const dateB = new Date(`${b.date}T${b.time}`);
                return dateA - dateB;
            });
        setUpcomingAppointments(upcoming);
    }, [appointments]);

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const date = new Date(dateStr + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const diffTime = date - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return t('header.today') || 'Hoy';
        if (diffDays === 1) return t('header.tomorrow') || 'Mañana';

        return date.toLocaleDateString('es-CR', { day: 'numeric', month: 'short' });
    };

    return (
        <div className="flex flex-col h-full bg-brand-deep min-h-safe pb-safe">
            {/* Header */}
            <div className="px-4 py-4 border-b border-white/5 flex items-center gap-4 bg-brand-deep sticky top-0 z-10 pt-safe">
                <button
                    onClick={() => navigate(-1)}
                    className="p-2 rounded-full bg-white/5 text-white/70 hover:text-white"
                >
                    <ChevronLeft size={24} />
                </button>
                <h1 className="text-xl font-bold text-white flex items-center gap-2">
                    <Bell className="text-brand-gold" size={20} />
                    Notificaciones
                </h1>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
                {upcomingAppointments.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-white/30 text-center">
                        <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4">
                            <Bell size={32} />
                        </div>
                        <p className="text-lg font-medium">Sin recordatorios pendientes</p>
                        <p className="text-sm mt-1">Estás al día con tu agenda</p>
                    </div>
                ) : (
                    upcomingAppointments.map((app, index) => (
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            key={app.id}
                            onClick={() => navigate('/agenda')}
                            className="bg-white/5 border border-white/5 p-4 rounded-xl active:bg-white/10 active:scale-[0.98] transition-all"
                        >
                            <div className="flex justify-between items-start mb-2">
                                <h3 className="font-bold text-white text-base">{app.title}</h3>
                                <span className={`text-[10px] px-2 py-1 rounded font-bold uppercase ${formatDate(app.date) === 'Hoy' || formatDate(app.date) === 'Today' ? 'bg-red-500/20 text-red-400' :
                                        formatDate(app.date) === 'Mañana' || formatDate(app.date) === 'Tomorrow' ? 'bg-orange-500/20 text-orange-400' :
                                            'bg-brand-gold/20 text-brand-gold'
                                    }`}>
                                    {formatDate(app.date)}
                                </span>
                            </div>

                            <div className="flex items-center gap-4 text-sm text-white/60">
                                <div className="flex items-center gap-1.5">
                                    <Clock size={14} className="text-brand-gold" />
                                    <span>{app.time}</span>
                                </div>
                                {app.location && (
                                    <div className="flex items-center gap-1.5 truncate">
                                        <MapPin size={14} className="text-brand-gold" />
                                        <span className="truncate">{app.location}</span>
                                    </div>
                                )}
                            </div>

                            {app.notes && (
                                <p className="mt-3 text-xs text-white/40 italic line-clamp-2 pl-2 border-l-2 border-white/10">
                                    "{app.notes}"
                                </p>
                            )}
                        </motion.div>
                    ))
                )}
            </div>
        </div>
    );
};

export default MobileNotifications;
