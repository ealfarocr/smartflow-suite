import React, { useState } from 'react';
import { Home, MapPin, DollarSign, Image as ImageIcon, List, Check, Palette, Layout } from 'lucide-react';

const InputGroup = ({ label, icon: Icon, children }) => (
    <div className="space-y-2">
        <label className="flex items-center gap-2 text-xs font-semibold text-indigo-300 uppercase tracking-wide">
            {Icon && <Icon size={14} />}
            {label}
        </label>
        {children}
    </div>
);

const PropertyEditor = ({ activeProperty, onChange, templateId, setTemplateId, primaryColor, setPrimaryColor }) => {
    // Local state for the form if no active property is selected
    const [formData, setFormData] = useState(activeProperty || {
        title: 'Lujoso Apartamento con Vista al Mar',
        price: '450000',
        location: 'Punta Pacífica, Ciudad de Panamá',
        description: 'Experimente el lujo en este espectacular apartamento de 3 recámaras con acabados de primera y vista panorámica al océano.',
        features: ['Piscina Infinity', 'Gimnasio', 'Seguridad 24/7', 'Área Social'],
        specs: {
            beds: 3,
            baths: 3.5,
            parking: 2,
            area: 185
        }
    });

    const handleChange = (field, value) => {
        const newData = { ...formData, [field]: value };
        setFormData(newData);
        if (onChange) onChange(newData);
    };

    const handleSpecChange = (spec, value) => {
        const newData = {
            ...formData,
            specs: { ...formData.specs, [spec]: value }
        };
        setFormData(newData);
        if (onChange) onChange(newData);
    };

    return (
        <div className="p-6 space-y-8">
            <div className="space-y-4 mb-8">
                <h2 className="text-xl font-bold text-white">Editar Propiedad</h2>
                <p className="text-sm text-white/40">Personaliza la información de tu ficha técnica.</p>
            </div>

            {/* Design & Branding */}
            <div className="space-y-6 bg-white/5 p-6 rounded-2xl border border-white/10">
                <InputGroup label="Diseño de Plantilla" icon={Layout}>
                    <div className="grid grid-cols-3 gap-3">
                        {[1, 2, 3].map(id => (
                            <button
                                key={id}
                                onClick={() => setTemplateId(id)}
                                className={`aspect-[3/4] rounded-lg border-2 transition-all overflow-hidden relative group ${templateId === id ? 'border-indigo-500 shadow-lg shadow-indigo-500/20' : 'border-white/10 hover:border-white/20'}`}
                            >
                                <div className={`absolute inset-0 bg-gradient-to-br transition-opacity ${id === 1 ? 'from-red-500/20' : id === 2 ? 'from-blue-500/20' : 'from-stone-500/20'} ${templateId === id ? 'opacity-100' : 'opacity-40'}`} />
                                <div className="absolute inset-0 flex items-center justify-center font-bold text-xs text-white/60">F-{id}</div>
                                {templateId === id && (
                                    <div className="absolute top-1 right-1 bg-indigo-500 rounded-full p-0.5">
                                        <Check size={10} className="text-white" />
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </InputGroup>

                <InputGroup label="Color de Marca" icon={Palette}>
                    <div className="flex flex-wrap gap-3">
                        {['#ef4444', '#3b82f6', '#10b981', '#4f46e5', '#f59e0b', '#000000'].map(color => (
                            <button
                                key={color}
                                onClick={() => setPrimaryColor(color)}
                                className={`w-8 h-8 rounded-full border-2 transition-transform hover:scale-110 ${primaryColor === color ? 'border-white scale-110' : 'border-transparent'}`}
                                style={{ backgroundColor: color }}
                            />
                        ))}
                        <input
                            type="color"
                            value={primaryColor}
                            onChange={(e) => setPrimaryColor(e.target.value)}
                            className="w-8 h-8 rounded-full bg-transparent border-none cursor-pointer p-0 overflow-hidden"
                        />
                    </div>
                </InputGroup>
            </div>

            {/* Basic Info */}
            <div className="space-y-4">
                <InputGroup label="Título de la Propiedad" icon={Home}>
                    <input
                        type="text"
                        value={formData.title}
                        onChange={(e) => handleChange('title', e.target.value)}
                        className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                        placeholder="Ej. Casa de Lujo en Costa del Este"
                    />
                </InputGroup>

                <div className="grid grid-cols-2 gap-4">
                    <InputGroup label="Precio (USD)" icon={DollarSign}>
                        <input
                            type="text"
                            value={formData.price}
                            onChange={(e) => handleChange('price', e.target.value)}
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors font-mono"
                        />
                    </InputGroup>
                    <InputGroup label="Ubicación" icon={MapPin}>
                        <input
                            type="text"
                            value={formData.location}
                            onChange={(e) => handleChange('location', e.target.value)}
                            className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors"
                        />
                    </InputGroup>
                </div>
            </div>

            {/* Images */}
            <div className="space-y-4">
                <InputGroup label="Galería de Imágenes" icon={ImageIcon}>
                    <div className="border-2 border-dashed border-white/10 rounded-xl p-8 text-center hover:border-indigo-500/50 hover:bg-indigo-500/5 transition-all cursor-pointer group">
                        <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                            <ImageIcon className="text-white/40 group-hover:text-indigo-400" />
                        </div>
                        <p className="text-sm text-white/60">Arrastra imágenes o haz clic para subir</p>
                        <p className="text-xs text-white/30 mt-2">Recomendado: 1920x1080px</p>
                    </div>
                </InputGroup>
            </div>

            {/* Specs */}
            <div className="space-y-4">
                <InputGroup label="Especificaciones" icon={List}>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="bg-[#0f172a] p-3 rounded-lg border border-white/5">
                            <label className="text-xs text-white/40 block mb-1">Recámaras</label>
                            <input
                                type="number"
                                value={formData.specs.beds}
                                onChange={(e) => handleSpecChange('beds', e.target.value)}
                                className="w-full bg-transparent text-white font-bold focus:outline-none"
                            />
                        </div>
                        <div className="bg-[#0f172a] p-3 rounded-lg border border-white/5">
                            <label className="text-xs text-white/40 block mb-1">Baños</label>
                            <input
                                type="number"
                                value={formData.specs.baths}
                                onChange={(e) => handleSpecChange('baths', e.target.value)}
                                className="w-full bg-transparent text-white font-bold focus:outline-none"
                            />
                        </div>
                        <div className="bg-[#0f172a] p-3 rounded-lg border border-white/5">
                            <label className="text-xs text-white/40 block mb-1">Parking</label>
                            <input
                                type="number"
                                value={formData.specs.parking}
                                onChange={(e) => handleSpecChange('parking', e.target.value)}
                                className="w-full bg-transparent text-white font-bold focus:outline-none"
                            />
                        </div>
                        <div className="bg-[#0f172a] p-3 rounded-lg border border-white/5">
                            <label className="text-xs text-white/40 block mb-1">Área (m²)</label>
                            <input
                                type="number"
                                value={formData.specs.area}
                                onChange={(e) => handleSpecChange('area', e.target.value)}
                                className="w-full bg-transparent text-white font-bold focus:outline-none"
                            />
                        </div>
                    </div>
                </InputGroup>
            </div>

            {/* Features */}
            <div className="space-y-4">
                <InputGroup label="Amenidades" icon={Check}>
                    <textarea
                        value={formData.features.join('\n')}
                        onChange={(e) => handleChange('features', e.target.value.split('\n'))}
                        className="w-full bg-[#0f172a] border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-500 transition-colors h-32"
                        placeholder="Una amenidad por línea"
                    />
                </InputGroup>
            </div>
        </div>
    );
};

export default PropertyEditor;
