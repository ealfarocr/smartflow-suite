import React from 'react';
import { MessageCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { useData } from '../../context/DataContext';

const WhatsAppButton = ({
    phoneNumber,
    message = '',
    target = null,
    targetId = null,
    className = '',
    children
}) => {
    const { logActivity } = useData();

    const handleClick = (e) => {
        e.stopPropagation(); // Prevent triggering parent click events

        if (!phoneNumber) {
            alert('Error: No hay número de teléfono configurado para este contacto.');
            return;
        }

        // Clean phone number: remove non-numeric chars
        const cleanPhone = phoneNumber.replace(/\D/g, '');

        let url = `https://wa.me/${cleanPhone}`;
        if (message) {
            const encodedMessage = encodeURIComponent(message);
            url += `?text=${encodedMessage}`;
        }

        // Log activity
        if (target) {
            logActivity({
                type: 'whatsapp',
                target,
                targetId,
                message: `WhatsApp enviado a ${phoneNumber}: ${message.substring(0, 50)}...`
            });
        }

        window.open(url, '_blank');
    };

    return (
        <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={handleClick}
            className={`bg-green-500 hover:bg-green-600 text-white p-2 rounded-full shadow-lg flex items-center justify-center transition-colors ${className}`}
            title="Enviar mensaje por WhatsApp"
        >
            <MessageCircle size={20} />
            {children && <span className="ml-2">{children}</span>}
        </motion.button>
    );
};

export default WhatsAppButton;
