import React, { createContext, useContext, useState, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import Toast from '../components/UI/Toast';

const NotificationContext = createContext();

export const useNotification = () => {
    const context = useContext(NotificationContext);
    if (!context) {
        throw new Error('useNotification must be used within a NotificationProvider');
    }
    return context;
};

export const NotificationProvider = ({ children }) => {
    const [notifications, setNotifications] = useState([]);

    const notify = useCallback(({ type = 'info', message, duration = 4000 }) => {
        const id = Date.now() + Math.random();
        setNotifications(prev => [...prev, { id, type, message, duration }]);
        return id;
    }, []);

    // Convenience methods
    const success = (message, duration) => notify({ type: 'success', message, duration });
    const error = (message, duration) => notify({ type: 'error', message, duration });
    const warning = (message, duration) => notify({ type: 'warning', message, duration });
    const info = (message, duration) => notify({ type: 'info', message, duration });

    const removeNotification = useCallback((id) => {
        setNotifications(prev => prev.filter(n => n.id !== id));
    }, []);

    return (
        <NotificationContext.Provider value={{ notify, success, error, warning, info, removeNotification }}>
            {children}

            {/* Notification Container */}
            <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 w-full max-w-sm pointer-events-none">
                <AnimatePresence mode="popLayout">
                    {notifications.map(notification => (
                        <Toast
                            key={notification.id}
                            notification={notification}
                            onClose={removeNotification}
                        />
                    ))}
                </AnimatePresence>
            </div>
        </NotificationContext.Provider>
    );
};
