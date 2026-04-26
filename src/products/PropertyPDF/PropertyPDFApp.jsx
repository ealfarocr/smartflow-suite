import React, { useState, useEffect } from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import PropertyEditor from './PropertyEditor';
import PropertyPreview from './PropertyPreview';
import { FileText, Layout, Download, Share2, ArrowLeft, ChevronDown } from 'lucide-react';
import { useData } from '../../context/DataContext';
import { generatePDF } from './pdfGenerator';

const PropertyPDFApp = () => {
    const navigate = useNavigate();
    const { properties } = useData();
    const [showSelector, setShowSelector] = useState(false);

    // Default template if no property selected
    const initialData = {
        title: 'Título de la Propiedad',
        price: '0',
        location: 'Ubicación',
        description: 'Descripción de la propiedad...',
        features: ['Característica 1', 'Característica 2'],
        specs: { beds: 3, baths: 2, parking: 1, area: 100 },
        image: 'https://via.placeholder.com/800x600'
    };

    const [currentData, setCurrentData] = useState(initialData);
    const [templateId, setTemplateId] = useState(1);
    const [primaryColor, setPrimaryColor] = useState('#4f46e5'); // Default indigo-600

    const mapPropertyToPdfSchema = (sfsProp) => {
        // Parse specs from description or use defaults if columns exist
        return {
            title: sfsProp.name || 'Sin Título',
            price: sfsProp.price || '0',
            location: sfsProp.location || sfsProp.direccion || 'Sin Ubicación',
            description: sfsProp.description || sfsProp.observaciones || '',
            features: sfsProp.amenities || ['Piscina', 'Seguridad', 'Area Social'], // Fallback mock features
            specs: {
                beds: sfsProp.bedrooms || 3,
                baths: sfsProp.bathrooms || 2,
                parking: sfsProp.parking || 1,
                area: sfsProp.area || 100
            },
            image: sfsProp.image || (sfsProp.images && sfsProp.images[0]) || 'https://via.placeholder.com/800x600'
        };
    };

    const handleSelectProperty = (prop) => {
        const mapped = mapPropertyToPdfSchema(prop);
        setCurrentData(mapped);
        setShowSelector(false);
    };

    const handleExport = async () => {
        try {
            const fileName = currentData.title
                ? `${currentData.title.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.pdf`
                : 'ficha-propiedad.pdf';

            await generatePDF('property-preview-container', fileName);
        } catch (error) {
            console.error("Export failed", error);
            alert("Error al exportar PDF. Intenta de nuevo.");
        }
    };

    return (
        <div className="min-h-screen bg-[#0f172a] text-white font-sans">
            {/* Top Bar */}
            <header className="h-16 border-b border-white/10 flex items-center justify-between px-6 bg-[#0f172a]/80 backdrop-blur-md sticky top-0 z-50">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="p-2 hover:bg-white/5 rounded-lg transition-colors text-white/60 hover:text-white"
                        title="Volver a SmartFlow Suite"
                    >
                        <ArrowLeft size={20} />
                    </button>
                    <div className="flex items-center gap-2">
                        <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-lg">
                            <FileText size={20} className="text-white" />
                        </div>
                        <div>
                            <h1 className="font-bold text-lg leading-tight">Creador PRO</h1>
                            <p className="text-[10px] text-white/40 font-medium uppercase tracking-wider">Fichas de Alta Conversión</p>
                        </div>
                    </div>

                    {/* Property Selector */}
                    <div className="relative ml-6">
                        <button
                            onClick={() => setShowSelector(!showSelector)}
                            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 text-sm font-medium transition-colors w-64 justify-between"
                        >
                            <span className="truncate">{currentData.title !== 'Título de la Propiedad' ? currentData.title : 'Seleccionar Propiedad...'}</span>
                            <ChevronDown size={14} className="opacity-50" />
                        </button>

                        {showSelector && (
                            <div className="absolute top-full left-0 mt-2 w-80 bg-[#1e293b] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50 max-h-96 overflow-y-auto custom-scrollbar">
                                <div className="p-2">
                                    <p className="text-xs text-white/40 uppercase tracking-wider font-bold px-2 py-1">Tus Propiedades ({properties?.length || 0})</p>
                                    {properties && properties.length > 0 ? (
                                        properties.map(p => (
                                            <button
                                                key={p.id}
                                                onClick={() => handleSelectProperty(p)}
                                                className="w-full text-left px-3 py-2 hover:bg-white/5 rounded-lg text-sm flex items-center gap-3 transition-colors"
                                            >
                                                <div className="w-8 h-8 rounded bg-white/10 flex-shrink-0 bg-cover bg-center" style={{ backgroundImage: `url(${p.image || 'https://via.placeholder.com/100'})` }}></div>
                                                <div className="min-w-0">
                                                    <p className="font-medium truncate">{p.name || 'Sin Nombre'}</p>
                                                    <p className="text-xs text-white/40">{p.location || 'Sin Ubicación'}</p>
                                                </div>
                                            </button>
                                        ))
                                    ) : (
                                        <div className="p-4 text-center text-xs text-white/40">
                                            No hay propiedades cargadas en SmartFlow.
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-all text-sm font-medium border border-white/5">
                        <Layout size={16} />
                        Templates
                    </button>
                    <button
                        onClick={handleExport}
                        className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-all text-sm font-bold shadow-lg shadow-indigo-500/20"
                    >
                        <Download size={16} />
                        Exportar PDF
                    </button>
                </div>
            </header>

            {/* Main Content */}
            <main className="h-[calc(100vh-64px)] overflow-hidden flex">
                {/* Left: Editor Panel */}
                <div className="w-[400px] border-r border-white/10 bg-[#1e293b]/50 h-full overflow-y-auto custom-scrollbar">
                    <PropertyEditor
                        activeProperty={currentData}
                        onChange={setCurrentData}
                        templateId={templateId}
                        setTemplateId={setTemplateId}
                        primaryColor={primaryColor}
                        setPrimaryColor={setPrimaryColor}
                    />
                </div>

                {/* Right: Real-time Preview */}
                <div className="flex-1 bg-[#0f172a] h-full overflow-y-auto flex items-center justify-center p-8 bg-grid-pattern">
                    <div id="property-preview-container" className="transform origin-top scale-90 transition-transform duration-300">
                        <PropertyPreview
                            property={currentData}
                            templateId={templateId}
                            primaryColor={primaryColor}
                        />
                    </div>
                </div>
            </main>
        </div>
    );
};

export default PropertyPDFApp;
