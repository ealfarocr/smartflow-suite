import React from 'react';
import CollapsibleCard from './CollapsibleCard';
import useMediaQuery from '../../hooks/useMediaQuery';

const AdaptiveSection = ({ title, icon: Icon, children, defaultOpen = true, className = '' }) => {
    // Check if screen width is LG (1024px) or larger
    const isDesktop = useMediaQuery('(min-width: 1024px)');

    if (isDesktop) {
        return (
            <div className={`glass-panel rounded-2xl p-6 ${className}`}>
                <div className="flex items-center gap-3 mb-6">
                    {Icon && <Icon size={20} className="text-brand-gold" />}
                    <h3 className="font-bold text-brand-light text-sm uppercase tracking-wider">{title}</h3>
                </div>
                {children}
            </div>
        );
    }

    return (
        <CollapsibleCard
            title={title}
            icon={Icon}
            defaultOpen={defaultOpen}
            className={className}
        >
            {children}
        </CollapsibleCard>
    );
};

export default AdaptiveSection;
