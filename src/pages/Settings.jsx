import React, { useState, useEffect } from 'react';
import { useUser } from '../context/UserContext';
import { useData } from '../context/DataContext';
import { useTheme } from '../context/ThemeContext';
import { useFirebase } from '../context/FirebaseContext';
import { useGoogle } from '../context/GoogleContext';
import Card from '../components/UI/Card';
import Button from '../components/UI/Button';
import Input from '../components/UI/Input';
import { LogOut, Upload, Image, Settings as SettingsIcon, Palette, RotateCcw, Building2, AlertCircle, RefreshCw, DollarSign, ArrowRightLeft, Database, Search } from 'lucide-react';
import { extractBrandColors } from '../utils/colorUtils';
import { compressImage } from '../utils/imageUtils';
import { CURRENCY_OPTIONS } from '../utils/formatUtils';
import { testConnection, getApiKey, isConfigured as isEmailConfigured } from '../services/emailService';
import { Mail, CheckCircle, XCircle } from 'lucide-react';


const Settings = () => {
    const { currentUser: user, logout, updateUser } = useUser();
    const { data, updateSettings, updateCurrencySettings } = useData();
    const { brandColors, updateBrandColor, resetTheme } = useTheme();
    const { saveSetting, nukeSystem, bulkUpdateLeads, bulkUpdateProperties, bulkUpdateAppointments } = useFirebase();
    const { consolidateDatabase, isConnected, connect, disconnect, fetchLeads: fetchGoogleLeads, fetchProperties: fetchGoogleProperties, fetchAppointments: fetchGoogleAppointments } = useGoogle();

    const [logo, setLogo] = useState(null);
    const [companyName, setCompanyName] = useState(localStorage.getItem('companyName') || '');
    const [customId, setCustomId] = useState(localStorage.getItem('crm_spreadsheet_id') || '');
    const [currency, setCurrency] = useState(data.currency || 'USD');
    const [exchangeRate, setExchangeRate] = useState(data.exchangeRate || 1);

    const [showNukeModal, setShowNukeModal] = useState(false);
    const [nukeConfirmation, setNukeConfirmation] = useState('');
    const [isNuking, setIsNuking] = useState(false);

    const handleNuke = async () => {
        if (nukeConfirmation !== 'DELETE') return;
        setIsNuking(true);
        await nukeSystem();
        // Page reloads automatically in nukeSystem
    };

    useEffect(() => {
        setCurrency(data.currency || 'USD');
        setExchangeRate(data.exchangeRate || 1);
    }, [data.currency, data.exchangeRate]);

    useEffect(() => {
        // Initial Check
        const storedLogo = localStorage.getItem("companyLogo");
        if (storedLogo) setLogo(storedLogo);

        // Listen for Updates (e.g., from ThemeContext async fetch)
        const handleLogoUpdate = () => {
            const newLogo = localStorage.getItem("companyLogo");
            if (newLogo) setLogo(newLogo);
        };

        window.addEventListener('logoUpdated', handleLogoUpdate);
        return () => window.removeEventListener('logoUpdated', handleLogoUpdate);
    }, []);

    const [detectedColors, setDetectedColors] = useState(null);

    const handleLogoUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // Compress Logo to ensure it fits in Firestore (Max 1MB doc limit)
        // High quality (0.8), decent width (400px) is enough for a logo.
        compressImage(file, 400, 0.8).then(async (result) => {
            try {
                // 1. Optimistic Local Update
                setLogo(result);
                localStorage.setItem("companyLogo", result);

                // 2. Cloud Save (Critical)
                console.log("Subiendo logo a la nube...");
                await saveSetting('companyLogo', result);
                console.log("Logo subido correctamente.");

                window.dispatchEvent(new Event('logoUpdated'));

                // 3. Color Extraction Logic
                try {
                    const extractedColors = await extractBrandColors(result);
                    if (extractedColors) {
                        setDetectedColors(extractedColors);
                    }
                } catch (err) {
                    console.warn("Color extraction failed (non-critical):", err);
                }

                alert("✅ Logo guardado correctamente en la nube.");

            } catch (e) {
                console.error("Error saving logo to cloud:", e);
                alert("❌ Error: El logo se guardó localmente pero FALLÓ al subir a la nube. Puede que no lo veas si recargas.");
            }
        }).catch(err => {
            console.error("Error compressing logo:", err);
            alert("Error al procesar el logo. Intenta con una imagen más pequeña.");
        });
    };

    const applyDetectedColors = () => {
        if (!detectedColors) return;

        // Update State
        updateBrandColor('deep', detectedColors.deep);
        updateBrandColor('soft', detectedColors.soft);
        updateBrandColor('gold', detectedColors.gold);

        // Save to Cloud & Local
        const newColors = {
            ...brandColors,
            deep: detectedColors.deep,
            soft: detectedColors.soft,
            gold: detectedColors.gold
        };
        saveSetting('brandColors', JSON.stringify(newColors));

        // Trigger update
        localStorage.setItem('brandColors', JSON.stringify(newColors));
        window.dispatchEvent(new Event('themeUpdated'));

        alert("¡Colores aplicados exitosamente!");
        setDetectedColors(null);
    };

    const discardDetectedColors = () => {
        setDetectedColors(null);
    };

    // ... (rest of code)

    {/* Logo Upload - Available for all users */ }
    <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
        <div className="flex items-center gap-4 mb-4">
            <div className="p-2 bg-brand-gold/10 text-brand-gold rounded-lg">
                <Image size={24} />
            </div>
            <div>
                <h4 className="font-semibold text-brand-light">Logotipo de la Empresa</h4>
                <p className="text-sm text-brand-light/60">Sube tu logo para personalizar el menú lateral.</p>
            </div>
        </div>

        <div className="flex items-center gap-6">
            {logo ? (
                <div className="bg-white/5 p-2 rounded-lg">
                    <img src={logo} alt="Logo Actual" className="h-16 w-auto object-contain" />
                </div>
            ) : (
                <div className="h-16 w-32 bg-white/5 rounded-lg flex items-center justify-center text-xs text-brand-light/40 border border-dashed border-white/10">
                    Sin Logo
                </div>
            )}

            <label className="cursor-pointer bg-brand-gold hover:bg-brand-gold/80 text-brand-deep px-4 py-2 rounded-lg font-bold transition-colors shadow-lg shadow-brand-gold/10 flex items-center gap-2">
                <Upload size={18} />
                <span>Subir Logotipo</span>
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
            </label>
        </div>

        {/* DETECTED COLORS PROMPT */}
        {detectedColors && (
            <div className="mt-6 p-4 bg-brand-soft/50 rounded-xl border border-brand-gold/30 animate-in fade-in slide-in-from-top-2">
                <h5 className="font-bold text-brand-light mb-2 flex items-center gap-2">
                    <Palette size={16} className="text-brand-gold" />
                    Colores Detectados
                </h5>
                <p className="text-sm text-brand-light/70 mb-4">
                    Hemos detectado estos colores en tu logo. ¿Te gustaría aplicarlos al tema?
                </p>
                <div className="flex items-center gap-4 mb-4">
                    <div className="flex flex-col items-center gap-1">
                        <div className="w-8 h-8 rounded-full border border-white/10 shadow-lg" style={{ backgroundColor: detectedColors.deep }}></div>
                        <span className="text-[10px] text-brand-light/50">Fondo</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                        <div className="w-8 h-8 rounded-full border border-white/10 shadow-lg" style={{ backgroundColor: detectedColors.soft }}></div>
                        <span className="text-[10px] text-brand-light/50">Ui</span>
                    </div>
                    <div className="flex flex-col items-center gap-1">
                        <div className="w-8 h-8 rounded-full border border-white/10 shadow-lg" style={{ backgroundColor: detectedColors.gold }}></div>
                        <span className="text-[10px] text-brand-light/50">Acento</span>
                    </div>
                </div>
                <div className="flex gap-3">
                    <Button onClick={applyDetectedColors} className="bg-brand-gold text-brand-deep hover:bg-brand-gold/90 border-none text-sm py-1.5">
                        Sí, Aplicar Colores
                    </Button>
                    <Button onClick={discardDetectedColors} variant="secondary" className="text-sm py-1.5 border-white/10 hover:bg-white/5">
                        No, Mantener Actuales
                    </Button>
                </div>
            </div>
        )}
    </div>

    const handleAvatarUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const compressedImage = await compressImage(file, 300, 0.7); // Resize to 300px, 70% quality
            updateUser(user.id, { avatar: compressedImage });
        } catch (error) {
            console.error("Error compressing image:", error);
            alert("Error al procesar la imagen.");
        }
    };

    const handleInvertTheme = () => {
        const newColors = {
            ...brandColors,
            deep: brandColors.soft,
            soft: brandColors.deep,
            // Optional: Swap light/gold if needed? No, usually just swapping backgrounds does the trick for Light/Dark mode toggling.
        };
        // Update individual state
        updateBrandColor('deep', newColors.deep);
        updateBrandColor('soft', newColors.soft);

        // Save to Cloud & Local
        saveSetting('brandColors', JSON.stringify(newColors));
        localStorage.setItem('brandColors', JSON.stringify(newColors));
    };

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-10">
            <div className="flex items-center gap-3 text-brand-gold">
                <SettingsIcon size={32} />
                <div>
                    <h2 className="text-2xl font-bold text-brand-light">Configuración del Sistema</h2>
                    <p className="text-brand-light/60 text-sm">Personaliza tu experiencia Signature CRM</p>
                </div>
            </div>

            <Card>
                {/* Profile Section */}
                <div className="flex items-center gap-6 mb-8 border-b border-white/10 pb-8">
                    <div className="relative group">
                        <div className="w-24 h-24 rounded-full bg-brand-deep border-4 border-brand-gold/20 flex items-center justify-center overflow-hidden relative">
                            {user?.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt="Perfil"
                                    className="w-full h-full object-cover"
                                />
                            ) : (
                                <span className="text-3xl font-bold text-brand-light/40">
                                    {user?.name?.charAt(0).toUpperCase() || 'U'}
                                </span>
                            )}

                            {/* Overlay with Icon */}
                            <div className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                <Upload size={24} className="text-white" />
                            </div>

                            {/* Actual Input on top of everything */}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarUpload}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                                title="Cambiar foto de perfil"
                            />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-xl font-bold text-brand-light">{user?.name}</h3>
                        <p className="text-brand-light/60">{user?.email}</p>
                        <span className="inline-block mt-2 px-3 py-1 bg-brand-gold/10 text-brand-gold rounded-full text-xs font-bold uppercase">
                            {user?.role}
                        </span>
                    </div>
                </div>

                <div className="space-y-8">

                    {/* Email Settings */}
                    <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="p-2 bg-brand-gold/10 text-brand-gold rounded-lg">
                                <Mail size={24} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-brand-light">Notificaciones por Email</h4>
                                <p className="text-sm text-brand-light/60">Configura y prueba el envío de correos (Resend.com).</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-black/20 border border-white/5">
                                {isEmailConfigured() ? (
                                    <CheckCircle size={18} className="text-green-400" />
                                ) : (
                                    <XCircle size={18} className="text-red-400" />
                                )}
                                <span className="text-sm text-brand-light">
                                    Estado: {isEmailConfigured() ? 'Configurado ✅' : 'No configurado ❌'}
                                </span>
                                {isEmailConfigured() && (
                                    <span className="text-xs text-brand-light/40 font-mono ml-auto">
                                        Key: {getApiKey().substring(0, 6)}...
                                    </span>
                                )}
                            </div>

                            <div className="flex gap-3">
                                <Button
                                    onClick={async () => {
                                        // 1. Try Test
                                        alert("Iniciando prueba...");
                                        const apiKey = getApiKey();
                                        const result = await testConnection(apiKey);

                                        // 2. Handle Auth Error
                                        if (result.needsAuth) {
                                            const confirmFix = confirm("⚠️ Faltan permisos de Gmail.\n\nPara enviar correos, Google necesita tu autorización.\n\n¿Quieres abrir la ventana para aceptar (Solo un clic)?");
                                            if (confirmFix) {
                                                // Trigger login flow from Context
                                                // We need to access connect() from useGoogle, but we can't use hooks inside onClick.
                                                // We must assume the user component will handle this or we force a reload/re-trigger.
                                                // Actually, we can't assume 'connect' is available here easily without refactoring the whole page to pass it down 
                                                // or using the hook in the component body.
                                                // FORTUNATELY, Settings component ALREADY uses useGoogle!
                                                // We just need to make sure we are using 'connect' from it.
                                                document.getElementById('hidden-connect-trigger')?.click();
                                            }
                                        } else if (result.success) {
                                            alert(`✅ Éxito: ${result.message}`);
                                        } else {
                                            alert(`❌ Error: ${result.message}`);
                                        }
                                    }}
                                    className="bg-brand-gold text-brand-deep hover:bg-brand-gold/90 text-sm py-2"
                                >
                                    Enviar Email de Prueba
                                </Button>

                                {/* Hidden Trigger for Clean Authorization */}
                                <button
                                    id="hidden-connect-trigger"
                                    className="hidden"
                                    onClick={() => {
                                        disconnect(); // Disconnect first to force prompt
                                        setTimeout(() => {
                                            connect().then(() => {
                                                alert("¡Conectado! Ahora intenta enviar el email de prueba de nuevo.");
                                            }).catch(err => {
                                                alert("Error al conectar: " + err.message);
                                            });
                                        }, 500);
                                    }}
                                ></button>

                                <Button
                                    onClick={async () => {
                                        const key = prompt("Ingresa tu Resend API Key (re_...):");
                                        if (key && key.startsWith('re_')) {
                                            // 1. Save locally
                                            localStorage.setItem('resend_api_key', key.trim());

                                            // 2. Save to Cloud (Settings)
                                            await saveSetting('resend_api_key', key.trim());

                                            alert("Guardado en la nube. Recarga la página.");
                                            window.location.reload();
                                        }
                                    }}
                                    variant="secondary"
                                    className="text-sm py-2 border-white/10"
                                >
                                    Configurar Manualmente
                                </Button>

                                <Button
                                    onClick={() => {
                                        localStorage.removeItem('resend_api_key');
                                        alert("Configuración manual eliminada. Se usará la llave global (.env). Recarga para aplicar.");
                                        window.location.reload();
                                    }}
                                    variant="secondary"
                                    className="text-sm py-2 border-red-500/30 text-red-300 hover:bg-red-500/10"
                                >
                                    Resetear Config
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Currency Settings */}
                    <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="p-2 bg-brand-gold/10 text-brand-gold rounded-lg">
                                <DollarSign size={24} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-brand-light">Moneda del Sistema</h4>
                                <p className="text-sm text-brand-light/60">Selecciona la moneda para mostrar precios y comisiones.</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-brand-light/80 mb-2">Moneda Principal</label>
                                <select
                                    value={currency}
                                    onChange={(e) => {
                                        const newCurrency = e.target.value;
                                        setCurrency(newCurrency);
                                        updateCurrencySettings(newCurrency, exchangeRate);
                                        // DataContext handles cloud persistence automatically
                                    }}
                                    className="w-full px-4 py-2 rounded-lg border transition-all bg-brand-soft text-brand-light placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50"
                                >
                                    {CURRENCY_OPTIONS.map((option) => (
                                        <option key={option.code} value={option.code}>
                                            {option.label} ({option.code} - {option.symbol})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-brand-light/80 mb-2">Tipo de Cambio (1 USD = ? {String(currency)})</label>
                                <div className="relative">
                                    <span className="absolute left-3 top-2 text-gray-400">$ 1 USD = </span>
                                    <input
                                        type="number"
                                        value={exchangeRate}
                                        onChange={(e) => {
                                            const newRate = parseFloat(e.target.value) || 1;
                                            setExchangeRate(newRate);
                                            updateCurrencySettings(currency, newRate);
                                            setExchangeRate(newRate);
                                            updateCurrencySettings(currency, newRate);
                                        }}
                                        className="w-full pl-20 px-4 py-2 rounded-lg border transition-all bg-brand-soft text-brand-light placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-brand-gold focus:border-brand-gold border-brand-light/10 hover:border-brand-gold/50"
                                    />
                                </div>
                                <p className="text-xs text-brand-light/40 mt-1">Usado para convertir montos ingresados en moneda local a USD.</p>
                            </div>
                        </div>
                    </div>

                    {/* Logo Upload - Available for all users */}
                    <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="p-2 bg-brand-gold/10 text-brand-gold rounded-lg">
                                <Image size={24} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-brand-light">Logotipo de la Empresa</h4>
                                <p className="text-sm text-brand-light/60">Sube tu logo para personalizar el menú lateral.</p>
                            </div>
                        </div>

                        <div className="flex items-center gap-6">
                            {logo ? (
                                <div className="bg-white/5 p-2 rounded-lg">
                                    <img src={logo} alt="Logo Actual" className="h-16 w-auto object-contain" />
                                </div>
                            ) : (
                                <div className="h-16 w-32 bg-white/5 rounded-lg flex items-center justify-center text-xs text-brand-light/40 border border-dashed border-white/10">
                                    Sin Logo
                                </div>
                            )}

                            <label className="cursor-pointer bg-brand-gold hover:bg-brand-gold/80 text-brand-deep px-4 py-2 rounded-lg font-bold transition-colors shadow-lg shadow-brand-gold/10 flex items-center gap-2">
                                <Upload size={18} />
                                <span>Subir Logotipo</span>
                                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                            </label>
                        </div>
                    </div>

                    {/* Admin Only Settings */}
                    {user?.role === 'admin' && (
                        <>

                            {/* Company Name Configuration */}
                            <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
                                <div className="flex items-center gap-4 mb-4">
                                    <div className="p-2 bg-brand-gold/10 text-brand-gold rounded-lg">
                                        <Building2 size={24} />
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-brand-light">Nombre de la Empresa</h4>
                                        <p className="text-sm text-brand-light/60">Define el nombre que aparecerá en la barra lateral.</p>
                                    </div>
                                </div>
                                <Input
                                    label="Nombre de la Empresa"
                                    placeholder="Ej. Mi Inmobiliaria"
                                    value={companyName}
                                    onChange={(e) => {
                                        setCompanyName(e.target.value);
                                        localStorage.setItem('companyName', e.target.value);
                                        saveSetting('companyName', e.target.value);
                                        window.dispatchEvent(new Event('companyNameUpdated'));
                                    }}
                                />
                            </div>

                            {/* Brand Customization */}
                            <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
                                <div className="flex items-center justify-between mb-6">
                                    <div className="flex items-center gap-4">
                                        <div className="p-2 bg-purple-500/20 text-purple-400 rounded-lg">
                                            <Palette size={24} />
                                        </div>
                                        <div>
                                            <h4 className="font-semibold text-brand-light">Personalización de Marca</h4>
                                            <p className="text-sm text-brand-light/60">Ajusta los colores del CRM a tu identidad corporativa.</p>
                                        </div>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button onClick={handleInvertTheme} variant="secondary" className="text-xs flex items-center gap-2" title="Intercambiar Fondo y Paneles">
                                            <ArrowRightLeft size={14} /> Invertir Fondo
                                        </Button>
                                        <Button onClick={resetTheme} variant="secondary" className="text-xs flex items-center gap-2">
                                            <RotateCcw size={14} /> Restaurar
                                        </Button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-medium text-brand-light/80 mb-2">Fondo Principal (Deep)</label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                type="color"
                                                value={brandColors.deep}
                                                onChange={(e) => {
                                                    updateBrandColor('deep', e.target.value);
                                                    saveSetting('brandColors', JSON.stringify({ ...brandColors, deep: e.target.value }));
                                                }}
                                                className="w-10 h-10 rounded cursor-pointer border-none bg-transparent"
                                            />
                                            <span className="text-brand-light font-mono text-sm">{brandColors.deep}</span>
                                        </div>
                                        <p className="text-xs text-brand-light/40 mt-1">Color de fondo general de la aplicación.</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-brand-light/80 mb-2">Paneles y Sidebar (Soft)</label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                type="color"
                                                value={brandColors.soft}
                                                onChange={(e) => {
                                                    updateBrandColor('soft', e.target.value);
                                                    saveSetting('brandColors', JSON.stringify({ ...brandColors, soft: e.target.value }));
                                                }}
                                                className="w-10 h-10 rounded cursor-pointer border-none bg-transparent"
                                            />
                                            <span className="text-brand-light font-mono text-sm">{brandColors.soft}</span>
                                        </div>
                                        <p className="text-xs text-brand-light/40 mt-1">Color de tarjetas y barra lateral.</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-brand-light/80 mb-2">Acentos y Botones (Gold)</label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                type="color"
                                                value={brandColors.gold}
                                                onChange={(e) => {
                                                    updateBrandColor('gold', e.target.value);
                                                    saveSetting('brandColors', JSON.stringify({ ...brandColors, gold: e.target.value }));
                                                }}
                                                className="w-10 h-10 rounded cursor-pointer border-none bg-transparent"
                                            />
                                            <span className="text-brand-light font-mono text-sm">{brandColors.gold}</span>
                                        </div>
                                        <p className="text-xs text-brand-light/40 mt-1">Color principal para botones y destacados.</p>
                                    </div>

                                    <div>
                                        <label className="block text-sm font-medium text-brand-light/80 mb-2">Texto Principal (Light)</label>
                                        <div className="flex items-center gap-3">
                                            <input
                                                type="color"
                                                value={brandColors.light}
                                                onChange={(e) => {
                                                    updateBrandColor('light', e.target.value);
                                                    saveSetting('brandColors', JSON.stringify({ ...brandColors, light: e.target.value }));
                                                }}
                                                className="w-10 h-10 rounded cursor-pointer border-none bg-transparent"
                                            />
                                            <span className="text-brand-light font-mono text-sm">{brandColors.light}</span>
                                        </div>
                                        <p className="text-xs text-brand-light/40 mt-1">Color para el texto general.</p>
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {/* WhatsApp Connector Sync - Helpful for connection issues */}
                    <div className="p-6 bg-brand-deep rounded-xl border border-white/10">
                        <div className="flex items-center gap-4 mb-4">
                            <div className="p-2 bg-green-500/10 text-green-500 rounded-lg">
                                <RefreshCw size={24} />
                            </div>
                            <div>
                                <h4 className="font-semibold text-brand-light">Conexión con WhatsApp</h4>
                                <p className="text-sm text-brand-light/60">Si la extensión no detecta tu sesión, usa este botón para sincronizar manual.</p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <Button
                                onClick={() => {
                                    if (window.syncExtension) {
                                        window.syncExtension();
                                        alert("🔄 Sincronización enviada a la extensión. Revisa si ya aparece conectado en WhatsApp Web.");
                                    } else {
                                        alert("❌ Error: Función de sincronización no disponible.");
                                    }
                                }}
                                className="bg-green-600 text-white hover:bg-green-500 text-sm py-2"
                            >
                                Solucionar Conexión
                            </Button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between mb-4">
                        <h4 className="font-bold text-brand-gold flex items-center gap-2">
                            <Database size={20} /> Opciones de Cuenta
                        </h4>
                    </div>

                    <div className="p-4 rounded-xl border border-red-500/20 bg-red-500/5">
                        <h5 className="font-bold text-red-200 mb-2">Cerrar Sesión</h5>
                        <p className="text-xs text-red-200/60 mb-4">Cierra tu sesión actual de forma segura.</p>
                        <Button variant="secondary" className="w-full text-red-300 border-red-500/30 hover:bg-red-500/10" onClick={logout}>
                            <LogOut size={16} className="mr-2" /> Cerrar Sesión
                        </Button>
                    </div>
                </div>
            </Card>
        </div>
    );
};

export default Settings;
