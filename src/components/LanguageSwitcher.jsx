import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';

const LanguageSwitcher = ({ className = "" }) => {
    const { i18n } = useTranslation();

    const toggleLanguage = () => {
        const newLang = i18n.language === 'es' ? 'en' : 'es';
        i18n.changeLanguage(newLang);
    };

    return (
        <button
            onClick={toggleLanguage}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 transition-colors z-50 ${className}`}
            title="Change Language"
        >
            <Globe size={18} className="text-brand-gold" style={{ color: '#C5A059' }} />
            <span className="text-sm font-medium text-slate-200">
                {i18n.language === 'es' ? 'ES' : 'EN'}
            </span>
        </button>
    );
};

export default LanguageSwitcher;
