/**
 * ActivationAlert - Shows a notification when a client activates their license
 */
import { useState } from 'react';
import { FiBell, FiX, FiUser, FiCheckCircle } from 'react-icons/fi';
import './ActivationAlert.css';

const ActivationAlert = ({ activations = [] }) => {
    const [dismissed, setDismissed] = useState(new Set());

    if (activations.length === 0) return null;

    const visibleActivations = activations.filter(a => !dismissed.has(a.id));
    if (visibleActivations.length === 0) return null;

    const dismiss = (id) => {
        setDismissed(prev => new Set([...prev, id]));
    };

    const dismissAll = () => {
        setDismissed(new Set(activations.map(a => a.id)));
    };

    const formatTimeAgo = (dateStr) => {
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now - date;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMins = Math.floor(diffMs / (1000 * 60));

        if (diffHours >= 24) {
            return `hace ${Math.floor(diffHours / 24)} día(s)`;
        } else if (diffHours >= 1) {
            return `hace ${diffHours}h`;
        } else {
            return `hace ${diffMins} min`;
        }
    };

    return (
        <div className="activation-alert-container">
            <div className="activation-alert">
                <div className="activation-alert-header">
                    <div className="activation-alert-title">
                        <FiBell className="bell-icon pulse" />
                        <span>
                            {visibleActivations.length === 1
                                ? '¡Nuevo cliente activó su licencia!'
                                : `¡${visibleActivations.length} clientes activaron su licencia!`}
                        </span>
                    </div>
                    {visibleActivations.length > 1 && (
                        <button className="dismiss-all-btn" onClick={dismissAll}>
                            Descartar todo
                        </button>
                    )}
                </div>

                <div className="activation-list">
                    {visibleActivations.map(activation => (
                        <div key={activation.id} className="activation-item">
                            <div className="activation-icon">
                                <FiCheckCircle />
                            </div>
                            <div className="activation-info">
                                <div className="activation-name">
                                    <FiUser className="user-icon" />
                                    <strong>{activation.name}</strong>
                                </div>
                                <div className="activation-details">
                                    <span className="activation-plan">
                                        Plan {activation.plan?.toUpperCase()}
                                    </span>
                                    <span className="activation-time">
                                        {formatTimeAgo(activation.activatedAt)}
                                    </span>
                                </div>
                            </div>
                            <button
                                className="dismiss-btn"
                                onClick={() => dismiss(activation.id)}
                                title="Descartar"
                            >
                                <FiX />
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default ActivationAlert;
