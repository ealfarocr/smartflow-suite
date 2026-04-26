/**
 * Reminder Service - Browser notifications and scheduled reminders
 */

// Check if browser supports notifications
export const isNotificationSupported = () => {
    return 'Notification' in window;
};

// Request notification permission
export const requestNotificationPermission = async () => {
    if (!isNotificationSupported()) {
        return { granted: false, reason: 'Navegador no soporta notificaciones' };
    }

    try {
        const permission = await Notification.requestPermission();
        return {
            granted: permission === 'granted',
            reason: permission === 'granted' ? 'Permiso concedido' : 'Permiso denegado'
        };
    } catch (error) {
        return { granted: false, reason: error.message };
    }
};

// Get current notification permission status
export const getNotificationPermission = () => {
    if (!isNotificationSupported()) return 'unsupported';
    return Notification.permission;
};

/**
 * Show a browser notification
 */
/**
 * Show a browser notification (SW-enhanced)
 */
export const showNotification = async (title, options = {}) => {
    if (!isNotificationSupported() || Notification.permission !== 'granted') {
        console.warn('Notifications not available or not permitted');
        return null;
    }

    const defaultOptions = {
        icon: '/sfs-logo-new.png',
        badge: '/sfs-logo-new.png',
        tag: 'smartflow-reminder',
        requireInteraction: false,
        vibrate: [200, 100, 200], // Mobile vibration
        ...options
    };

    try {
        // Try Service Worker First (Better for Mobile)
        if ('serviceWorker' in navigator) {
            const registration = await navigator.serviceWorker.ready;
            if (registration) {
                // Determine actions if needed (SW doesn't support direct onclick callbacks passed here)
                // We rely on sw.js 'notificationclick' listener.
                await registration.showNotification(title, defaultOptions);
                return true;
            }
        }

        // Fallback to Desktop API
        const notification = new Notification(title, defaultOptions);
        notification.onclick = () => {
            window.focus();
            if (options.onClick) options.onClick();
            notification.close();
        };
        return notification;
    } catch (error) {
        console.error('Error showing notification:', error);
        // Last resort fallback
        try {
            return new Notification(title, defaultOptions);
        } catch (e) { return null; }
    }
};

/**
 * Schedule a reminder for an appointment
 * Returns a timeout ID that can be used to cancel
 */
export const scheduleAppointmentReminder = (appointment, lead = null, hoursBeforeArray = [24, 1]) => {
    const timeoutIds = [];
    const appointmentDate = new Date(`${appointment.date}T${appointment.time || '12:00'}`);
    const now = new Date();

    hoursBeforeArray.forEach(hoursBefore => {
        const reminderTime = new Date(appointmentDate.getTime() - (hoursBefore * 60 * 60 * 1000));
        const msUntilReminder = reminderTime.getTime() - now.getTime();

        if (msUntilReminder > 0) {
            const timeoutId = setTimeout(() => {
                const timeLabel = hoursBefore >= 24 ? `${Math.floor(hoursBefore / 24)} día(s)` : `${hoursBefore} hora(s)`;

                showNotification(`📅 Cita en ${timeLabel}`, {
                    body: `${appointment.title || 'Cita programada'}${lead ? ` con ${lead.nombre}` : ''}\n${appointment.time} - ${appointment.location || ''}`,
                    tag: `appointment-${appointment.id}-${hoursBefore}h`,
                    requireInteraction: hoursBefore <= 1,
                    onClick: () => {
                        // Navigate to agenda
                        window.location.href = '/agenda';
                    }
                });
            }, msUntilReminder);

            timeoutIds.push({
                id: timeoutId,
                appointmentId: appointment.id,
                hoursBefore,
                scheduledFor: reminderTime
            });
        }
    });

    return timeoutIds;
};

/**
 * Get appointments that need reminders scheduled
 */
export const getUpcomingAppointmentsForReminders = (appointments, hoursAhead = 48) => {
    const now = new Date();
    const cutoff = new Date(now.getTime() + (hoursAhead * 60 * 60 * 1000));

    return appointments.filter(app => {
        const appDate = new Date(`${app.date}T${app.time || '12:00'}`);
        return appDate > now && appDate <= cutoff;
    });
};

// ========== LOCAL STORAGE FOR REMINDER PREFERENCES ==========

const REMINDER_PREFS_KEY = 'smartflow_reminder_prefs';

export const getReminderPreferences = () => {
    try {
        const prefs = localStorage.getItem(REMINDER_PREFS_KEY);
        return prefs ? JSON.parse(prefs) : {
            enabled: true,
            browserNotifications: true,
            emailReminders: false,
            reminderTimes: [24, 1] // hours before
        };
    } catch {
        return {
            enabled: true,
            browserNotifications: true,
            emailReminders: false,
            reminderTimes: [24, 1]
        };
    }
};

export const saveReminderPreferences = (prefs) => {
    localStorage.setItem(REMINDER_PREFS_KEY, JSON.stringify(prefs));
};

// ========== REMINDER MANAGER ==========

// Store active timeouts
let activeReminders = new Map();

/**
 * Initialize reminders for all upcoming appointments
 */
export const initializeReminders = (appointments, leads = []) => {
    // Clear existing reminders
    clearAllReminders();

    const prefs = getReminderPreferences();
    if (!prefs.enabled || !prefs.browserNotifications) {
        console.log('Reminders disabled by user preference');
        return { scheduled: 0 };
    }

    // Check permission
    if (getNotificationPermission() !== 'granted') {
        console.log('Notification permission not granted');
        return { scheduled: 0, reason: 'permission_denied' };
    }

    const upcoming = getUpcomingAppointmentsForReminders(appointments, 48);
    let scheduledCount = 0;

    upcoming.forEach(appointment => {
        const lead = leads.find(l => String(l.id) === String(appointment.clientId));
        const timeoutIds = scheduleAppointmentReminder(appointment, lead, prefs.reminderTimes);

        if (timeoutIds.length > 0) {
            activeReminders.set(appointment.id, timeoutIds);
            scheduledCount += timeoutIds.length;
        }
    });

    console.log(`✅ Scheduled ${scheduledCount} reminders for ${upcoming.length} appointments`);
    return { scheduled: scheduledCount, appointments: upcoming.length };
};

/**
 * Clear all scheduled reminders
 */
export const clearAllReminders = () => {
    activeReminders.forEach((timeoutIds) => {
        timeoutIds.forEach(t => clearTimeout(t.id));
    });
    activeReminders.clear();
};

/**
 * Clear reminders for a specific appointment
 */
export const clearAppointmentReminders = (appointmentId) => {
    const timeoutIds = activeReminders.get(appointmentId);
    if (timeoutIds) {
        timeoutIds.forEach(t => clearTimeout(t.id));
        activeReminders.delete(appointmentId);
    }
};

/**
 * Get status of reminder system
 */
export const getReminderStatus = () => {
    const prefs = getReminderPreferences();
    const permission = getNotificationPermission();

    return {
        supported: isNotificationSupported(),
        permission,
        enabled: prefs.enabled,
        browserNotificationsEnabled: prefs.browserNotifications,
        emailRemindersEnabled: prefs.emailReminders,
        activeRemindersCount: Array.from(activeReminders.values()).flat().length,
        reminderTimes: prefs.reminderTimes
    };
};
