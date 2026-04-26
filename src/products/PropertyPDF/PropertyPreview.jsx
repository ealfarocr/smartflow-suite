import React from 'react';
import { Check } from 'lucide-react';

const PropertyPreview = ({ property, templateId = 1, primaryColor = '#4f46e5' }) => {
    // Default mock data if no property provided
    const data = property || {
        title: 'Lujoso Apartamento con Vista al Mar',
        price: '450000',
        location: 'Punta Pacífica, Ciudad de Panamá',
        description: 'Experimente el lujo en este espectacular apartamento de 3 recámaras con acabados de primera y vista panorámica al océano. Espacios abiertos, iluminación natural y una distribución pensada para el confort.',
        features: ['Piscina Infinity', 'Gimnasio', 'Seguridad 24/7', 'Área Social', 'Salón de Eventos', 'Sky Lounge'],
        specs: {
            beds: 3,
            baths: 3.5,
            parking: 2,
            area: 185
        },
        image: 'https://images.unsplash.com/photo-1628592102751-ba83b03bc67e?ixlib=rb-1.2.1&auto=format&fit=crop&w=1950&q=80'
    };

    const renderTemplate = () => {
        switch (templateId) {
            case 1: return <Template1 data={data} primaryColor={primaryColor} />;
            case 2: return <Template2 data={data} primaryColor={primaryColor} />;
            case 3: return <Template3 data={data} primaryColor={primaryColor} />;
            default: return <Template1 data={data} primaryColor={primaryColor} />;
        }
    };

    return (
        <div className="w-[794px] h-[1123px] bg-white shadow-2xl relative overflow-hidden" style={{ minWidth: '794px' }}>
            {renderTemplate()}
        </div>
    );
};

// --- TEMPLATE 1: MODERN RED (IMPACT) ---
const Template1 = ({ data, primaryColor }) => (
    <div className="h-full flex flex-col font-sans text-gray-800">
        <div className="h-[45%] relative">
            <img src={data.image} alt="Main" className="w-full h-full object-cover" />
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-t from-black/60 to-transparent"></div>

            {/* Header Info */}
            <div className="absolute bottom-10 left-10 text-white">
                <h1 className="text-4xl font-extrabold mb-2 uppercase tracking-tight">{data.title}</h1>
                <p className="text-xl opacity-90">{data.location}</p>
            </div>
        </div>

        <div className="flex-1 flex">
            {/* Left Column: Price & Features */}
            <div className="w-[40%] p-10 flex flex-col justify-between">
                <div
                    className="p-8 text-white rounded-tr-[50px] -ml-10 mt-[-50px] relative z-10 shadow-xl"
                    style={{ backgroundColor: primaryColor }}
                >
                    <p className="text-sm uppercase tracking-widest mb-1 opacity-80">Precio Especial</p>
                    <p className="text-4xl font-black">${Number(data.price).toLocaleString()}</p>
                </div>

                <div className="py-8">
                    <h3 className="font-bold text-lg mb-4 border-b-2 pb-2" style={{ borderColor: primaryColor }}>Características</h3>
                    <ul className="space-y-3">
                        {data.features.slice(0, 6).map((f, i) => (
                            <li key={i} className="flex items-center gap-3 text-sm">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: primaryColor }}></span>
                                {f}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="pt-6 border-t border-gray-100 italic text-xs text-gray-400">
                    *Precios y disponibilidad sujetos a cambio sin previo aviso.
                </div>
            </div>

            {/* Right Column: Specs & Description */}
            <div className="flex-1 p-10 bg-gray-50">
                <div className="grid grid-cols-2 gap-4 mb-10">
                    {[
                        { label: 'Habitaciones', val: data.specs.beds, icon: '🛏️' },
                        { label: 'Baños', val: data.specs.baths, icon: '🚿' },
                        { label: 'Parking', val: data.specs.parking, icon: '🚗' },
                        { label: 'Área', val: `${data.specs.area}m²`, icon: '📐' }
                    ].map((s, i) => (
                        <div key={i} className="bg-white p-4 rounded-xl border border-gray-100 text-center shadow-sm">
                            <span className="text-2xl block mb-1">{s.icon}</span>
                            <p className="font-bold text-gray-900">{s.val}</p>
                            <p className="text-[10px] uppercase text-gray-400 font-bold">{s.label}</p>
                        </div>
                    ))}
                </div>

                <h3 className="font-bold text-lg mb-4">Descripción de la Propiedad</h3>
                <p className="text-sm leading-relaxed text-gray-600 text-justify mb-10">
                    {data.description}
                </p>

                <div className="bg-white p-6 rounded-2xl border-l-[6px] shadow-sm" style={{ borderLeftColor: primaryColor }}>
                    <p className="text-xs font-bold text-gray-400 uppercase mb-2">Contacto Directo</p>
                    <p className="text-xl font-black text-gray-800">SmartFlow Real Estate</p>
                    <p className="text-sm text-gray-500 font-mono">+507 6000-0000</p>
                </div>
            </div>
        </div>

        <div className="h-10 bg-gray-900 text-white flex items-center justify-between px-10 text-[10px] uppercase tracking-widest font-bold">
            <span>www.smartflow-suite.com</span>
            <span>Ref: SF-{Math.floor(Math.random() * 9000) + 1000}</span>
        </div>
    </div>
);

// --- TEMPLATE 2: CLEAN BLUE (ELEGANCE) ---
const Template2 = ({ data, primaryColor }) => (
    <div className="h-full flex flex-col font-serif text-slate-800">
        <div className="p-12 text-center">
            <div className="w-20 h-2 bg-slate-200 mx-auto mb-6" style={{ backgroundColor: primaryColor }} />
            <h1 className="text-5xl font-black mb-4 uppercase tracking-tighter" style={{ color: primaryColor }}>{data.title}</h1>
            <p className="text-xl text-slate-400 uppercase tracking-[.25em]">{data.location}</p>
        </div>

        <div className="h-[40%] px-12 relative">
            <div className="w-full h-full relative group">
                <img src={data.image} alt="Main" className="w-full h-full object-cover rounded-3xl" />
                <div className="absolute inset-0 border-[20px] border-white/20 rounded-3xl pointer-events-none" />
            </div>
            <div className="absolute -bottom-10 right-20 bg-white p-8 shadow-2xl rounded-2xl border border-slate-100 text-center min-w-[200px]">
                <p className="text-xs text-slate-400 uppercase font-bold mb-1">Precio de Venta</p>
                <p className="text-3xl font-black" style={{ color: primaryColor }}>${Number(data.price).toLocaleString()}</p>
            </div>
        </div>

        <div className="flex-1 mt-16 px-12 pb-12 flex gap-12">
            <div className="flex-1 space-y-10">
                <div className="grid grid-cols-4 border-y border-slate-100 py-6">
                    {[
                        { label: 'Hab.', val: data.specs.beds },
                        { label: 'Baños', val: data.specs.baths },
                        { label: 'Coch.', val: data.specs.parking },
                        { label: 'Const.', val: `${data.specs.area}m²` }
                    ].map((s, i) => (
                        <div key={i} className="text-center border-r last:border-0 border-slate-100">
                            <p className="text-xl font-bold">{s.val}</p>
                            <p className="text-[10px] text-slate-400 uppercase font-bold">{s.label}</p>
                        </div>
                    ))}
                </div>

                <p className="text-sm leading-8 text-slate-600 first-letter:text-5xl first-letter:font-bold first-letter:mr-3 first-letter:float-left indent-8">
                    {data.description}
                </p>
            </div>

            <div className="w-[30%] space-y-8">
                <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100">
                    <h4 className="font-bold mb-4 uppercase text-xs tracking-widest text-slate-400">Amenidades</h4>
                    <div className="space-y-3">
                        {data.features.slice(0, 5).map((f, i) => (
                            <div key={i} className="flex items-center gap-3 text-sm font-medium">
                                <Check size={14} style={{ color: primaryColor }} /> {f}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="text-center">
                    <div className="w-24 h-24 bg-slate-100 rounded-full mx-auto mb-4 border-4 p-1" style={{ borderColor: primaryColor }}>
                        <div className="w-full h-full rounded-full bg-slate-200" />
                    </div>
                    <p className="font-bold text-lg">Tu Asesor</p>
                    <p className="text-xs text-slate-400 mb-4 uppercase tracking-widest">Inmobiliaria SmartFlow</p>
                    <div className="px-4 py-2 rounded-full border text-sm font-bold" style={{ borderColor: primaryColor, color: primaryColor }}>
                        +507 6000-0000
                    </div>
                </div>
            </div>
        </div>
    </div>
);

// --- TEMPLATE 3: DREAM HOUSE (LIFESTYLE) ---
const Template3 = ({ data, primaryColor }) => (
    <div className="h-full bg-stone-50 flex flex-col font-sans text-stone-800">
        <div className="flex h-[55%]">
            <div className="w-[70%] h-full relative">
                <img src={data.image} alt="Main" className="w-full h-full object-cover" />
                <div className="absolute top-10 left-10 bg-white/90 backdrop-blur px-6 py-4 rounded-xl shadow-lg">
                    <p className="text-xs text-stone-500 uppercase font-bold mb-1">En Venta</p>
                    <h1 className="text-3xl font-black uppercase text-stone-900 leading-none">{data.title}</h1>
                </div>
            </div>
            <div className="w-[30%] h-full flex flex-col gap-2 p-2">
                {[1, 2, 3].map(i => (
                    <div key={i} className="flex-1 bg-stone-200 rounded-lg overflow-hidden">
                        <img src={`https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?q=80&w=400&auto=format&fit=crop`} alt="Interior" className="w-full h-full object-cover opacity-80" />
                    </div>
                ))}
            </div>
        </div>

        <div className="flex-1 grid grid-cols-12 relative">
            <div className="col-span-8 p-12">
                <div className="flex items-center gap-12 mb-8">
                    <div className="text-center">
                        <p className="text-3xl font-black text-stone-900">${Number(data.price).toLocaleString()}</p>
                        <p className="text-[10px] text-stone-400 uppercase font-black">Precio de Mercado</p>
                    </div>
                    <div className="h-10 w-px bg-stone-200" />
                    <div className="flex gap-6">
                        {[{ v: data.specs.beds, l: 'Hab.' }, { v: data.specs.baths, l: 'Baños' }, { v: `${data.specs.area}m²`, l: 'Lote' }].map((s, i) => (
                            <div key={i} className="text-center">
                                <p className="text-lg font-bold text-stone-700">{s.v}</p>
                                <p className="text-[10px] text-stone-400 uppercase font-bold">{s.l}</p>
                            </div>
                        ))}
                    </div>
                </div>

                <p className="text-sm leading-relaxed text-stone-500 mb-8 border-l-[3px] border-stone-200 pl-6 italic">
                    {data.description}
                </p>

                <div className="flex gap-3 flex-wrap">
                    {data.features.slice(0, 4).map((f, i) => (
                        <span key={i} className="px-4 py-2 bg-stone-200/50 rounded-full text-xs font-bold text-stone-600">
                            #{f.replace(/\s/g, '')}
                        </span>
                    ))}
                </div>
            </div>

            <div className="col-span-4 bg-stone-900 text-stone-100 flex flex-col items-center justify-center p-8 text-center">
                <div className="w-16 h-1 w-stone-700 mb-8" />
                <p className="text-xs uppercase tracking-[.3em] font-light mb-1">Tu Contacto</p>
                <p className="text-2xl font-black mb-6">SmartFlow Suite</p>
                <div className="w-full h-px bg-stone-800 mb-6" />
                <p className="text-sm font-mono mb-2">+507 6000-0000</p>
                <p className="text-xs text-stone-500">agente@smartflow-suite.com</p>
                <div className="mt-10 p-4 border rounded-xl" style={{ borderColor: primaryColor }}>
                    <p className="text-[10px] text-stone-500 uppercase font-bold mb-2">Visita la Web</p>
                    <div className="w-20 h-20 bg-stone-800 rounded flex items-center justify-center text-[10px] text-stone-600">QR CODE</div>
                </div>
            </div>
        </div>
    </div>
);

export default PropertyPreview;
