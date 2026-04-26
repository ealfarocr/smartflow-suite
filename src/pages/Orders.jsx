import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import Tesseract from 'tesseract.js';
import { analyzeMetaAdsScreenshot, convertCampaignsCurrency, generateMetaRecommendations } from '../services/metaAdsVisionService';
import { useData } from '../context/DataContext';
import { useFirebase } from '../context/FirebaseContext';
import { useNotification } from '../context/NotificationContext';
import Button from '../components/UI/Button';
import {
    ShoppingCart, Search, DollarSign, User, Calendar, TrendingUp,
    BarChart2, MousePointer, Eye, Filter, Plus, Trash2,
    ChevronDown, ChevronUp, Upload, Loader2, RefreshCw, WifiOff,
    MessageCircle, Target, Zap, Save, CheckCircle, XCircle, PlayCircle, PauseCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { parseCurrency, getLeadValue, getLeadCommission, getCurrencySymbol, formatCurrency } from '../utils/formatUtils';
import { useTheme } from '../context/ThemeContext';

// Helper for Neon Cards
const NeonCard = ({ children, color = "blue", className = "" }) => {
    const { brandColors } = useTheme(); // Access dynamic theme
    const glowColors = {
        blue: "shadow-[0_0_20px_rgba(59,130,246,0.2)] border-blue-500/40",
        purple: "shadow-[0_0_20px_rgba(168,85,247,0.2)] border-purple-500/40",
        indigo: "shadow-[0_0_20px_rgba(99,102,241,0.2)] border-indigo-500/40",
        amber: "shadow-[0_0_20px_rgba(245,158,11,0.2)] border-amber-500/40",
        emerald: "shadow-[0_0_20px_rgba(16,185,129,0.2)] border-emerald-500/40",
        cyan: "shadow-[0_0_20px_rgba(6,182,212,0.2)] border-cyan-500/40",
    };

    return (
        <div
            className={`backdrop-blur-md border rounded-xl p-5 ${glowColors[color] || glowColors.blue} ${className}`}
            style={{ backgroundColor: `${brandColors.soft}E6` }} // 90% opacity brand-soft
        >
            {children}
        </div>
    );
};

// AI Scanning Overlay Component
const ScanningOverlay = ({ isVisible, debugText, t }) => {
    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
                >
                    <div className="relative w-full max-w-md p-8 bg-slate-800 border border-brand-gold/30 rounded-2xl shadow-[0_0_50px_rgba(251,191,36,0.2)] overflow-hidden">
                        {/* Scanning Line Animation */}
                        <motion.div
                            animate={{ top: ["0%", "100%", "0%"] }}
                            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                            className="absolute left-0 right-0 h-1 bg-brand-gold/50 shadow-[0_0_20px_rgba(251,191,36,0.8)] z-10"
                        />

                        <div className="flex flex-col items-center text-center relative z-20">
                            <div className="mb-6 relative">
                                <div className="absolute inset-0 bg-brand-gold/20 blur-xl rounded-full animate-pulse"></div>
                                <Target size={64} className="text-brand-gold relative z-10" />
                            </div>

                            <h3 className="text-2xl font-bold text-white mb-2 tracking-wider">🤖 Agente IA</h3>
                            <p className="text-brand-gold/80 text-sm font-mono mb-6">Analizando métricas de campañas...</p>

                            {/* Fake Terminal Output */}
                            <div className="w-full bg-black/50 rounded p-3 font-mono text-xs text-left text-green-400 h-24 overflow-hidden border border-white/10 flex flex-col justify-end">
                                <p className="opacity-50">Inicializando OCR...</p>
                                <p className="opacity-70">Mejorando imagen...</p>
                                <p className="opacity-90">Detectando campañas...</p>
                                <p className="animate-pulse">&gt; {debugText || 'Procesando...'}</p>
                            </div>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

const parseOCRData = (text) => {
    const lines = text.split('\n');
    const campaigns = [];
    let dateRangeFound = null;

    // Date Extraction Regex
    const specificDatePatterns = [
        /[A-Za-z]{3}\.?\s\d{1,2},?\s\d{4}\s-\s[A-Za-z]{3}\.?\s\d{1,2},?\s\d{4}/i,
        /\d{1,2}\s[A-Za-z]{3}\.?\s\d{4}\s-\s\d{1,2}\s[A-Za-z]{3}\.?\s\d{4}/i,
        /\d{1,2}\/\d{1,2}\/\d{4}\s-\s\d{1,2}\/\d{1,2}\/\d{4}/,
    ];

    const genericDatePatterns = [
        /Last\s\d+\sdays/i, /Últimos\s\d+\sdías/i,
        /Este\smes/i, /This\smonth/i,
        /Maximum/i, /Máximo/i
    ];

    // Helper to clean and parse numbers
    const parseNum = (str) => {
        if (!str) return NaN;
        if (/[\d]{1,2}[-/.][\d]{1,2}[-/.][\d]{2,4}/.test(str)) return NaN; // Date check

        let clean = str.replace(/[^\d.,%]/g, '');
        if (!clean) return NaN;

        const hasComma = clean.includes(',');
        const hasDot = clean.includes('.');
        let isEuropean = false;

        if (hasComma && hasDot) {
            const lastComma = clean.lastIndexOf(',');
            const lastDot = clean.lastIndexOf('.');
            if (lastComma > lastDot) isEuropean = true;
        } else if (hasComma) {
            isEuropean = true;
        } else if (hasDot) {
            const parts = clean.split('.');
            if (parts.length > 1 && parts[parts.length - 1].length === 3) {
                isEuropean = true;
            }
        }

        if (isEuropean) {
            clean = clean.replace(/\./g, '').replace(',', '.');
        } else {
            clean = clean.replace(/,/g, '');
        }

        clean = clean.replace('%', '');
        const val = parseFloat(clean);

        // Safety: Date-like numbers
        if (val > 1000000) {
            const strVal = Math.round(val).toString();
            if (strVal.endsWith('2023') || strVal.endsWith('2024') || strVal.endsWith('2025') || strVal.endsWith('2026')) {
                return NaN;
            }
        }
        return val;
    };

    const isDecimal = (str) => str.includes(',') || str.includes('.');

    const logs = [];
    logs.push(`--- INICIO ANÁLISIS INTELIGENTE (${lines.length} líneas) ---`);

    for (const line of lines) {
        let trimmedLine = line.trim();
        if (trimmedLine.length < 3) continue;
        if (/campaña|campaign|nombre|name|importe|amount|resultados|results|entrega|delivery/i.test(trimmedLine)) continue;

        // Date Range
        for (const pattern of specificDatePatterns) {
            const match = trimmedLine.match(pattern);
            if (match && (!dateRangeFound || !/\d/.test(dateRangeFound))) dateRangeFound = match[0];
        }
        if (!dateRangeFound) {
            for (const pattern of genericDatePatterns) {
                const match = trimmedLine.match(pattern);
                if (match) dateRangeFound = match[0];
            }
        }

        // Pre-cleaning
        trimmedLine = trimmedLine.replace(/\d{1,2}\s+[a-zA-Z]{3}\.?\s+\d{4}/g, '   ');
        trimmedLine = trimmedLine.replace(/\d{1,2}[-/.][\d]{1,2}[-/.][\d]{2,4}/g, '   ');
        trimmedLine = trimmedLine.replace(/(\d{1,3})\s+(\d{3})(?!\d)/g, '$1$2'); // Merge thousands

        if (trimmedLine.length < 10) continue;

        const tokens = trimmedLine.split(/\s+/);
        const numbers = [];
        const numberIndices = [];

        tokens.forEach((token, index) => {
            if (/[\d]/.test(token)) {
                const val = parseNum(token);
                if (!isNaN(val)) {
                    numbers.push({
                        val,
                        index,
                        text: token,
                        isPercentage: token.includes('%'),
                        isMoney: token.includes('$') || token.includes('€') || isDecimal(token)
                    });
                    numberIndices.push(index);
                }
            }
        });

        if (numbers.length >= 5) {
            // --- STRATEGY: REVERSE POSITIONAL MAPPING ---
            // Expected Order (End to Start): Spent, Cost/Conv, Conv, CTR, Clicks, Imp, Reach, Budget

            // 1. Identify Spent (Last Number)
            let spentObj = numbers[numbers.length - 1];
            let costObj = numbers[numbers.length - 2];
            let convObj = numbers[numbers.length - 3];
            let ctrObj = numbers[numbers.length - 4];
            let clicksObj = numbers[numbers.length - 5];
            let impObj = numbers.length >= 6 ? numbers[numbers.length - 6] : null;
            let reachObj = numbers.length >= 7 ? numbers[numbers.length - 7] : null;

            let spent = spentObj.val;
            let costPerConv = costObj.val;
            let conversations = convObj.val;
            let ctr = ctrObj.val;
            let clicks = clicksObj.val;
            let impressions = impObj ? impObj.val : 0;
            let reach = reachObj ? reachObj.val : 0;

            // Name
            const firstNumIndex = numberIndices[0];
            const nameTokens = tokens.slice(0, firstNumIndex);
            let cleanNameTokens = nameTokens.filter(t => {
                const lower = t.toLowerCase();
                return !['active', 'inactive', 'learning', 'off', 'on', 'completed', 'activa', 'inactiva', 'aprendizaje', 'cbo', 'open', 'signature', 'real', 'state', 'whatsapp'].includes(lower) && isNaN(parseNum(t));
            });
            if (cleanNameTokens.length > 0 && cleanNameTokens[0].length <= 1) cleanNameTokens.shift();
            const name = cleanNameTokens.join(' ').replace(/[^\w\s\/\-]/g, '').trim();

            // --- VALIDATION & CORRECTION ---

            // Helper: Try to fix a value to match a target
            const fixValue = (val, target) => {
                if (target === 0) return val;
                const candidates = [
                    val,
                    val / 10,
                    val / 100,
                    val / 1000,
                    // Try stripping last digit (artifact)
                    Math.floor(val / 10) / 100, // e.g. 161348 -> 16134 -> 161.34
                    Math.floor(val / 10)
                ];

                // Find candidate closest to target
                let best = val;
                let minDiff = Math.abs(val - target);

                for (const c of candidates) {
                    const diff = Math.abs(c - target);
                    if (diff < minDiff) {
                        minDiff = diff;
                        best = c;
                    }
                }
                // Only accept change if it significantly improves error (e.g. < 10% error vs huge error)
                if (minDiff / (target + 0.01) < 0.1) return best;
                return val;
            };

            // 1. Validate Spent using Conv * Cost
            if (conversations > 0 && costPerConv > 0) {
                const expectedSpent = conversations * costPerConv;
                const fixedSpent = fixValue(spent, expectedSpent);
                if (fixedSpent !== spent) {
                    logs.push(`[FIX] Spent corrected from ${spent} to ${fixedSpent} (Expected: ${expectedSpent.toFixed(2)})`);
                    spent = fixedSpent;
                }
            }

            // 2. Validate CTR using Clicks / Imp
            if (impressions > 0 && clicks > 0) {
                const expectedCTR = (clicks / impressions) * 100;
                const fixedCTR = fixValue(ctr, expectedCTR);
                if (fixedCTR !== ctr) {
                    logs.push(`[FIX] CTR corrected from ${ctr} to ${fixedCTR} (Expected: ${expectedCTR.toFixed(2)})`);
                    ctr = fixedCTR;
                }
            }

            // 3. Fallback: If CTR > 100, divide by 100
            if (ctr > 100) ctr = ctr / 100;

            // 5. If Cost > 1000, divide by 100 (likely missing decimal)
            if (costPerConv > 1000) costPerConv = costPerConv / 100;

            // 6. If Spent > 100000, try cleaning artifact
            if (spent > 100000) {
                const str = spent.toString();
                const lastChar = str.slice(-1);
                if (['5', '8', '6', '9', '3', '0'].includes(lastChar)) {
                    spent = parseInt(str.slice(0, -1), 10) / 100;
                }
            }

            if (name.length > 2) {
                campaigns.push({
                    id: Date.now() + Math.random(),
                    name: name || 'Campaña Detectada',
                    dateRange: dateRangeFound || '',
                    reach: reach || 0,
                    impressions: impressions || 0,
                    clicks: clicks || 0,
                    ctr: parseFloat(ctr.toFixed(2)),
                    conversations: conversations || 0,
                    costPerConversation: parseFloat(costPerConv.toFixed(2)),
                    spent: spent || 0,
                    status: 'Active'
                });
                logs.push(`[OK] ${name}: Spend=${spent}, Conv=${conversations}, Cost=${costPerConv}, CTR=${ctr.toFixed(2)}%`);
            }
        } else {
            // Fallback to old strategy if not enough numbers
            logs.push(`[SKIP] Line with < 5 numbers: ${trimmedLine}`);
        }
    }

    if (dateRangeFound) {
        campaigns.forEach(c => c.dateRange = dateRangeFound);
    }

    return { campaigns, dateRange: dateRangeFound, debugLog: logs.join('\n') };
};

const Orders = () => {
    const { t } = useTranslation();
    const {
        leads,
        properties,
        campaigns,
        addCampaign,
        deleteCampaign,
        syncFromGoogle,
        updateCampaignLocal,
        saveCampaign,
        data
    } = useData();
    const { isConnected, connect, fetchSettings } = useFirebase();
    // const { isConnected, spreadsheetId, ensureSystemTabs, connect } = useGoogle(); // Removed
    const { success, error, warning, info } = useNotification();
    const { brandColors } = useTheme(); // Theme Hook

    const [isSyncing, setIsSyncing] = useState(false);
    const [isProcessingImage, setIsProcessingImage] = useState(false);
    const fileInputRef = useRef(null);
    const [dateRange, setDateRange] = useState('Este Mes');
    const [ocrDebugText, setOcrDebugText] = useState('');
    const [showDebug, setShowDebug] = useState(false);

    // Auto-ensure tabs exist when entering this page
    // Auto-ensure tabs exist - Not needed for Firebase initially as collections are dynamic
    /*
    useEffect(() => {
        if (isConnected && spreadsheetId && ensureSystemTabs) {
            ensureSystemTabs().catch(err => console.error("Auto-ensure tabs failed:", err));
        }
    }, [isConnected, spreadsheetId]);
    */

    const handleRepairSheet = async () => {
        /*
        if (ensureSystemTabs) {
            try {
                await ensureSystemTabs();
                success("Hojas del sistema verificadas y creadas.");
            } catch (e) {
                error("Error creando hojas: " + e.message);
            }
        }
        */
        success(t('orders.sheetVerified'));
    };

    const handleSync = async () => {
        setIsSyncing(true);
        try {
            await syncFromGoogle();
            success(t('orders.syncSuccess'), 3000);
        } catch (err) {
            error(t('orders.syncError') + err.message);
        } finally {
            setIsSyncing(false);
        }
    };

    // --- PASTE SUPPORT ---
    useEffect(() => {
        const handlePaste = (e) => {
            const items = e.clipboardData.items;
            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const blob = items[i].getAsFile();
                    const fakeEvent = { target: { files: [blob] } };
                    handleImageUpload(fakeEvent);
                }
            }
        };
        window.addEventListener('paste', handlePaste);
        return () => window.removeEventListener('paste', handlePaste);
    }, []);

    // --- MANUAL ENTRY STATE ---
    const [newCampaign, setNewCampaign] = useState({
        name: '',
        budget: '',
        reach: '',
        impressions: '',
        clicks: '',
        ctr: '',
        conversations: '',
        costPerConversation: '',
        spent: '',
        status: 'Active'
    });

    // --- HELPER: GET CAMPAIGN SALES FROM CRM ---
    const getCampaignSales = (campaignName) => {
        if (!campaignName) return 0;
        const normalizedName = campaignName.toLowerCase().trim();
        return leads
            .filter(l => {
                const leadSource = (l.origen || '').toLowerCase().trim();
                // Relaxed matching: check if one contains the other to handle variations
                const match = leadSource && (leadSource.includes(normalizedName) || normalizedName.includes(leadSource));
                return match && (l.estado === 'GANADO' || l.estado === 'VENTA');
            })
            .reduce((acc, l) => acc + getLeadValue(l), 0);
    };

    const handleNewCampaignChange = (e) => {
        const { name, value } = e.target;
        setNewCampaign(prev => ({ ...prev, [name]: value }));
    };

    const handleAddManualCampaign = async () => {
        if (!newCampaign.name) {
            warning(t('orders.enterName'));
            return;
        }

        const campaignToAdd = {
            id: Date.now(),
            name: newCampaign.name,
            dateRange: dateRange || new Date().toLocaleDateString(),
            budget: Number(newCampaign.budget) || 0,
            reach: Number(newCampaign.reach) || 0,
            impressions: Number(newCampaign.impressions) || 0,
            clicks: Number(newCampaign.clicks) || 0,
            ctr: Number(newCampaign.ctr) || 0,
            spent: Number(newCampaign.spent) || 0,
            conversations: Number(newCampaign.conversations) || 0,
            costPerConversation: Number(newCampaign.costPerConversation) || 0,
            status: newCampaign.status || 'Active'
        };

        await addCampaign(campaignToAdd);
        success(t('orders.manualAdded'));
        setNewCampaign({
            name: '', budget: '', reach: '', impressions: '', clicks: '', spent: '',
            conversations: '', ctr: '', costPerConversation: '', status: 'Active'
        });
    };

    const handleRemoveCampaign = async (id) => {
        if (window.confirm(t('orders.deleteConfirm'))) {
            await deleteCampaign(id);
            info(t('orders.deleted'));
        }
    };

    const handleDeleteAll = async () => {
        if (window.confirm(t('orders.deleteAllConfirm'))) {
            for (const campaign of campaigns) {
                await deleteCampaign(campaign.id);
            }
            warning(t('orders.allDeleted'));
        }
    };

    const handleTableChange = (id, field, value) => {
        const campaign = campaigns.find(c => c.id === id);
        if (campaign) {
            updateCampaignLocal({ ...campaign, [field]: value });
        }
    };

    const handleTableBlur = async (id) => {
        const campaign = campaigns.find(c => c.id === id);
        if (campaign) {
            const toastId = info(t('orders.saving'), 0);
            try {
                // Include calculated CRM sales in the sync
                const currentSales = getCampaignSales(campaign.name);
                const campaignToSave = { ...campaign, sales: currentSales };

                await saveCampaign(campaignToSave);
                success(t('orders.saved'));
            } catch (e) {
                error(t('orders.saveError') + e.message);
            }
        }
    };

    // --- IMAGE PREPROCESSING ---
    const preprocessImage = (file) => {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                // Resize if too large (max 2000px width)
                let width = img.width;
                let height = img.height;
                if (width > 2000) {
                    height = Math.round(height * (2000 / width));
                    width = 2000;
                }

                canvas.width = width;
                canvas.height = height;

                // Draw image
                ctx.drawImage(img, 0, 0, width, height);

                // Get image data for pixel manipulation
                const imageData = ctx.getImageData(0, 0, width, height);
                const data = imageData.data;

                // Convert to Grayscale & Increase Contrast
                const contrast = 1.2;
                const intercept = 128 * (1 - contrast);

                for (let i = 0; i < data.length; i += 4) {
                    let gray = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
                    gray = (gray * contrast) + intercept;
                    gray = gray > 150 ? 255 : 0; // Binarization

                    data[i] = gray;     // R
                    data[i + 1] = gray; // G
                    data[i + 2] = gray; // B
                }

                ctx.putImageData(imageData, 0, 0);
                resolve(canvas.toDataURL('image/png'));
            };
            img.src = URL.createObjectURL(file);
        });
    };

    // --- IMAGE UPLOAD & AI VISION OCR ---
    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setIsProcessingImage(true);
        setOcrDebugText('📂 Procesando archivo...');

        try {
            let campaignsToAdd = [];
            let resultDateRange = '';
            let resultCurrency = '';

            // --- STRATEGY 1: EXCEL/CSV IMPORT ---
            if (file.name.endsWith('.csv') || file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
                setOcrDebugText('📊 Analizando estructura del archivo (CSV/Excel)...');
                const { parseMetaAdsFile } = await import('../services/metaAdsCsvService');
                const result = await parseMetaAdsFile(file);

                if (result.success) {
                    campaignsToAdd = result.campaigns;
                    setOcrDebugText(`✅ Archivo procesado. Detectadas ${campaignsToAdd.length} campañas de Meta Ads.`);
                    if (result.sourceCurrency) resultCurrency = result.sourceCurrency;
                }
            }
            // --- STRATEGY 2: IMAGE RECOGNITION (VisionAI / Tesseract) ---
            else if (file.type.startsWith('image/')) {
                setOcrDebugText('🤖 Iniciando análisis con IA...');

                // 1. Convert to Base64
                const base64 = await new Promise((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.readAsDataURL(file);
                });

                setOcrDebugText('📊 Analizando métricas de campañas...');

                // 2. Try Gemini Vision
                const result = await analyzeMetaAdsScreenshot(base64);

                if (result.success && result.campaigns.length > 0) {
                    campaignsToAdd = result.campaigns;
                    resultDateRange = result.dateRange;
                    resultCurrency = result.currency;
                } else {
                    // 3. Fallback to Tesseract
                    const errorMessage = result.error || 'Respuesta vacía o inválida de IA';
                    setOcrDebugText(`⚠️ Fallo IA (${errorMessage}). Intentando OCR tradicional...`);

                    const processedImageUrl = await preprocessImage(file);
                    const tesseractResult = await Tesseract.recognize(processedImageUrl, 'spa', {
                        logger: m => console.log(m)
                    });

                    const parsedOCR = parseOCRData(tesseractResult.data.text);
                    if (parsedOCR.campaigns.length > 0) {
                        campaignsToAdd = parsedOCR.campaigns;
                        resultDateRange = parsedOCR.dateRange;
                    } else {
                        throw new Error(`No se detectaron campañas. Error IA: ${errorMessage}`);
                    }
                }
            } else {
                throw new Error('Formato de archivo no soportado. Usa Imágenes, CSV o Excel.');
            }

            // --- COMMON: ADD CAMPAIGNS TO DATABASE ---
            if (campaignsToAdd.length > 0) {
                const businessCurrency = data?.currency || 'USD';

                // Convert currency if needed (and if detected/applicable)
                if (resultCurrency && resultCurrency !== businessCurrency) {
                    setOcrDebugText(`💱 Convirtiendo de ${resultCurrency} a ${businessCurrency}...`);
                    campaignsToAdd = convertCampaignsCurrency(campaignsToAdd, businessCurrency);
                }

                let activeCount = 0;
                let inactiveCount = 0;

                for (const camp of campaignsToAdd) {
                    await addCampaign(camp);
                    if (camp.status === 'Active') activeCount++;
                    else inactiveCount++;
                }

                const debugInfo = [
                    `✅ ${campaignsToAdd.length} campañas importadas`,
                    `🟢 Activas: ${activeCount} | ⚪ Inactivas: ${inactiveCount}`,
                    resultDateRange ? `📅 Período: ${resultDateRange}` : '',
                    '',
                    '--- Detalle ---',
                    ...campaignsToAdd.map(c =>
                        `• [${c.status === 'Active' ? 'ACTIVA' : 'INACTIVA'}] ${c.name}: ${c.conversations} conv, $${c.spent.toFixed(2)}`
                    )
                ].filter(Boolean).join('\n');

                setOcrDebugText(debugInfo);
                const successMsg = inactiveCount > 0
                    ? `✅ Importadas: ${activeCount} Activas, ${inactiveCount} Inactivas`
                    : `✅ ${activeCount} campañas activas importadas`;

                success(successMsg);
                if (resultDateRange) setDateRange(resultDateRange);
            } else {
                warning('No se encontraron campañas válidas en el archivo.');
            }

        } catch (err) {
            console.error("File Processing Error:", err);
            setOcrDebugText(`❌ Error: ${err.message}`);
            error(`Error al procesar el archivo: ${err.message || err}`);
        } finally {
            setIsProcessingImage(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    // --- DASHBOARD METRICS ---
    const dashboardMetrics = useMemo(() => {
        // User requested ALL campaigns to count for metrics, even inactive ones.
        const allCampaigns = campaigns;

        const totalSpent = allCampaigns.reduce((acc, c) => acc + (Number(c.spent) || 0), 0);
        const totalConversations = allCampaigns.reduce((acc, c) => acc + (Number(c.conversations) || 0), 0);
        const totalClicks = allCampaigns.reduce((acc, c) => acc + (Number(c.clicks) || 0), 0);
        const totalImpressions = allCampaigns.reduce((acc, c) => acc + (Number(c.impressions) || 0), 0);

        const totalCRMSales = leads
            .filter(l => l.estado === 'GANADO' || l.estado === 'VENTA')
            .reduce((acc, l) => acc + getLeadValue(l, properties), 0);

        // Calculate Commissions (Summation of Actual Commissions)
        const totalCommissions = leads
            .filter(l => l.estado === 'GANADO' || l.estado === 'VENTA')
            .reduce((acc, l) => acc + getLeadCommission(l, properties), 0);

        const costPerConversation = totalConversations > 0 ? (totalSpent / totalConversations).toFixed(2) : 0;
        const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : 0;

        // Calculate ROAS based on CRM Sales
        const roas = totalSpent > 0 ? (totalCRMSales / totalSpent).toFixed(2) : 0;
        const cpl = leads.length > 0 ? (totalSpent / leads.length).toFixed(2) : 0;

        return {
            spent: totalSpent,
            conversations: totalConversations,
            clicks: totalClicks,
            impressions: totalImpressions,
            costPerConversation,
            ctr,
            roas,
            cpl,
            totalCRMSales,
            totalCommissions
        };
    }, [campaigns, leads, properties]);

    const crmStats = useMemo(() => {
        // Funnel should also reflect ALL campaigns now
        const allCampaignNames = campaigns.map(c => (c.name || '').toLowerCase().trim());

        const matchedLeads = leads.filter(l => {
            const leadSource = (l.origen || '').toLowerCase().trim();
            const isMatch = allCampaignNames.some(name => leadSource.includes(name) || name.includes(leadSource));
            return isMatch && (l.estado === 'GANADO' || l.estado === 'VENTA');
        });

        const salesCount = matchedLeads.length;
        return { salesCount };
    }, [leads, campaigns]);

    const leadPerformanceData = useMemo(() => {
        const statusCounts = {
            'FRIO': 0,
            'TIBIO': 0,
            'CALIENTE': 0,
            'GANADO': 0
        };
        leads.forEach(lead => {
            const status = lead.estado ? lead.estado.toUpperCase() : 'FRIO';
            // Count VENTA as GANADO
            if (status === 'VENTA' || status === 'GANADO') {
                statusCounts['GANADO']++;
            } else if (statusCounts[status] !== undefined) {
                statusCounts[status]++;
            }
        });

        return [
            { name: t('orders.charts.cold'), value: statusCounts['FRIO'], color: '#94a3b8' },
            { name: t('orders.charts.warm'), value: statusCounts['TIBIO'], color: '#facc15' },
            { name: t('orders.charts.hot'), value: statusCounts['CALIENTE'], color: '#f97316' },
            { name: t('orders.charts.won'), value: statusCounts['GANADO'], color: '#10b981' }
        ];
    }, [leads]);

    return (
        <div className="p-6 space-y-6 pb-24">
            {/* AI SCANNING OVERLAY */}
            <ScanningOverlay isVisible={isProcessingImage} debugText={ocrDebugText} t={t} />

            {/* HEADER */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div className="flex items-center gap-3 text-brand-gold">
                    <BarChart2 size={32} className="drop-shadow-[0_0_8px_rgba(251,191,36,0.5)]" />
                    <div>
                        <h2 className="text-2xl font-bold text-white tracking-wide">{t('orders.dashboardTitle')}</h2>
                        <div className="flex items-center gap-2 text-slate-400 text-sm">
                            <span>{t('orders.dashboardSubtitle')}</span>
                            {dateRange && (
                                <span className="bg-brand-gold/10 text-brand-gold px-2 py-0.5 rounded text-xs border border-brand-gold/30 flex items-center gap-1">
                                    <Calendar size={12} /> {dateRange}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Button onClick={isConnected ? handleSync : connect} variant="secondary" disabled={isSyncing}
                        className={`border-white/10 backdrop-blur-sm ${!isConnected ? 'text-red-400 border-red-500/30 bg-red-500/10' : 'text-slate-200 hover:bg-white/10'}`}>
                        {isSyncing ? <RefreshCw size={18} className="animate-spin" /> : !isConnected ? <WifiOff size={18} /> : <RefreshCw size={18} />}
                        <span className="hidden sm:inline ml-2">{isSyncing ? t('orders.syncing') : (!isConnected ? t('orders.reconnect') : t('orders.update'))}</span>
                    </Button>

                    <div className="relative">
                        <input
                            type="file"
                            accept=".csv,.xlsx,.xls"
                            onChange={handleFileUpload}
                            className="hidden"
                            ref={fileInputRef}
                        />
                        <Button onClick={() => fileInputRef.current.click()} variant="primary" disabled={isProcessingImage} className="bg-brand-gold text-brand-deep hover:bg-brand-gold/90 shadow-[0_0_15px_rgba(251,191,36,0.4)] border-none">
                            {isProcessingImage ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}
                            <span className="hidden sm:inline ml-2">{isProcessingImage ? t('orders.analyzingBtn') : 'Subir Excel/CSV'}</span>
                        </Button>
                    </div>
                </div>
            </div>

            {/* DEBUG PANEL */}
            <AnimatePresence>
                {showDebug && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="bg-black/50 p-4 rounded-lg font-mono text-xs text-green-400 border border-white/10 max-h-60 overflow-y-auto whitespace-pre-wrap">
                            {ocrDebugText || t('orders.noDebug')}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* CAMPAIGN MANAGEMENT TABLE */}
            <div
                className="backdrop-blur-md border border-indigo-500/30 rounded-xl p-5 shadow-lg"
                style={{ backgroundColor: `${brandColors.soft}E6` }} // Dynamic Soft Bg
            >
                <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-2 text-indigo-400">
                        <Target size={20} />
                        <h3 className="font-bold text-white">{t('orders.campaignManagement')}</h3>
                    </div>
                    <Button onClick={handleDeleteAll} variant="danger" size="sm" className="bg-red-500/20 text-red-400 hover:bg-red-500/30 border-red-500/30">
                        <Trash2 size={14} className="mr-1" /> {t('orders.deleteAll')}
                    </Button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-400 uppercase bg-white/5">
                            <tr>
                                <th className="px-4 py-3 rounded-l-lg">{t('orders.table.status')}</th>
                                <th className="px-4 py-3">{t('orders.table.campaign')}</th>
                                <th className="px-4 py-3 text-center">Presup.</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.reach')}</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.impressions')}</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.clicks')}</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.ctr')}</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.conv')}</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.costPerConv')}</th>
                                <th className="px-4 py-3 text-center">{t('orders.table.spent')} ({getCurrencySymbol(data?.currency)})</th>
                                <th className="px-4 py-3 text-center rounded-r-lg">{t('orders.table.actions')}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                            {/* MANUAL ENTRY ROW */}
                            <tr className="bg-indigo-500/10 border-b border-indigo-500/20">
                                <td className="px-4 py-3 text-center">
                                    <div className="flex justify-center">
                                        <Plus size={16} className="text-indigo-400" />
                                    </div>
                                </td>
                                <td className="px-4 py-3">
                                    <input
                                        type="text"
                                        name="name"
                                        placeholder={t('orders.newCampaignPlaceholder')}
                                        value={newCampaign.name}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-indigo-500/30 rounded px-2 py-1 text-sm text-white w-full focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="budget"
                                        placeholder="0"
                                        value={newCampaign.budget || ''}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-16 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="reach"
                                        placeholder="0"
                                        value={newCampaign.reach}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-20 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="impressions"
                                        placeholder="0"
                                        value={newCampaign.impressions}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-20 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="clicks"
                                        placeholder="0"
                                        value={newCampaign.clicks}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-16 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="ctr"
                                        placeholder="0"
                                        value={newCampaign.ctr}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-16 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="conversations"
                                        placeholder="0"
                                        value={newCampaign.conversations}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-16 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="costPerConversation"
                                        placeholder="0"
                                        value={newCampaign.costPerConversation}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-20 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <input
                                        type="number"
                                        name="spent"
                                        placeholder="0"
                                        value={newCampaign.spent}
                                        onChange={handleNewCampaignChange}
                                        className="bg-black/30 border border-white/10 rounded px-2 py-1 text-sm text-white w-20 text-center focus:border-indigo-500 outline-none"
                                    />
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <Button onClick={handleAddManualCampaign} variant="primary" size="sm" className="bg-indigo-600 hover:bg-indigo-500">
                                        <Save size={14} className="mr-1" /> {t('orders.save')}
                                    </Button>
                                </td>
                            </tr>

                            {/* EXISTING CAMPAIGNS */}
                            {campaigns.length === 0 ? (
                                <tr>
                                    <td colSpan="11" className="px-4 py-8 text-center text-slate-500 italic">
                                        {t('orders.noCampaigns')}
                                    </td>
                                </tr>
                            ) : (
                                campaigns.map((campaign) => {
                                    const isActive = campaign.status !== 'Inactive';
                                    const rowClass = isActive ? 'hover:bg-white/5 transition-colors' : 'bg-slate-800/50 hover:bg-slate-800/70 transition-colors opacity-75';
                                    const textClass = isActive ? 'text-white' : 'text-slate-500';
                                    const numberClass = isActive ? 'text-slate-300' : 'text-slate-500';
                                    const accentClass = isActive ? 'text-emerald-400' : 'text-slate-500';
                                    const goldClass = isActive ? 'text-brand-gold' : 'text-slate-500';

                                    // Calculate Sales from CRM for this campaign
                                    const crmSales = getCampaignSales(campaign.name);

                                    return (
                                        <tr key={campaign.id} className={rowClass}>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    onClick={() => {
                                                        const newStatus = isActive ? 'Inactive' : 'Active';
                                                        handleTableChange(campaign.id, 'status', newStatus);
                                                        handleTableBlur(campaign.id);
                                                    }}
                                                    className={`p-1 rounded-full ${isActive ? 'text-emerald-400 bg-emerald-400/10' : 'text-slate-500 bg-slate-500/10'}`}
                                                    title={isActive ? t('orders.deactivate') : t('orders.activate')}
                                                >
                                                    {isActive ? <PlayCircle size={18} /> : <PauseCircle size={18} />}
                                                </button>
                                            </td>
                                            <td className={`px-4 py-3 font-medium max-w-[200px] truncate ${textClass}`} title={campaign.name}>
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="text"
                                                        value={campaign.name}
                                                        onChange={(e) => handleTableChange(campaign.id, 'name', e.target.value)}
                                                        onBlur={() => handleTableBlur(campaign.id)}
                                                        className={`bg-transparent w-full outline-none ${textClass}`}
                                                    />
                                                    {crmSales > 0 && (
                                                        <div title="Vinculado con Ventas SFS" className="shrink-0">
                                                            <CheckCircle size={14} className="text-emerald-400" />
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className={`px-4 py-3 text-center ${goldClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.budget || 0}
                                                    onChange={(e) => handleTableChange(campaign.id, 'budget', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-16 focus:bg-black/40 rounded outline-none ${goldClass} font-bold`}
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-center ${numberClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.reach}
                                                    onChange={(e) => handleTableChange(campaign.id, 'reach', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-20 focus:bg-black/40 rounded outline-none ${numberClass}`}
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-center ${numberClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.impressions}
                                                    onChange={(e) => handleTableChange(campaign.id, 'impressions', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-20 focus:bg-black/40 rounded outline-none ${numberClass}`}
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-center ${numberClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.clicks}
                                                    onChange={(e) => handleTableChange(campaign.id, 'clicks', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-16 focus:bg-black/40 rounded outline-none ${numberClass}`}
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-center font-bold ${accentClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.ctr}
                                                    onChange={(e) => handleTableChange(campaign.id, 'ctr', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-16 focus:bg-black/40 rounded outline-none ${accentClass}`}
                                                />%
                                            </td>
                                            <td className={`px-4 py-3 text-center font-bold ${goldClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.conversations}
                                                    onChange={(e) => handleTableChange(campaign.id, 'conversations', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-16 focus:bg-black/40 rounded outline-none ${goldClass}`}
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-center ${numberClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.costPerConversation}
                                                    onChange={(e) => handleTableChange(campaign.id, 'costPerConversation', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-20 focus:bg-black/40 rounded outline-none ${numberClass}`}
                                                />
                                            </td>
                                            <td className={`px-4 py-3 text-center font-bold ${accentClass}`}>
                                                <input
                                                    type="number"
                                                    value={campaign.spent}
                                                    onChange={(e) => handleTableChange(campaign.id, 'spent', Number(e.target.value))}
                                                    onBlur={() => handleTableBlur(campaign.id)}
                                                    className={`bg-transparent text-center w-20 focus:bg-black/40 rounded outline-none ${accentClass}`}
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <button
                                                    onClick={() => handleRemoveCampaign(campaign.id)}
                                                    className="text-slate-500 hover:text-red-400 transition-colors p-1"
                                                    title={t('orders.delete')}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* METRICS GRID */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <NeonCard color="emerald" className="relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <DollarSign size={48} />
                    </div>
                    <div className="relative z-10">
                        <p className="text-slate-400 text-sm font-medium mb-1">{t('orders.metrics.totalSales')}</p>
                        <h3 className="text-3xl font-bold text-white tracking-tight">
                            <span className="text-lg mr-1">{getCurrencySymbol(data.currency)}</span>
                            {formatCurrency(dashboardMetrics.totalCRMSales, data.currency).replace(/[^0-9.,]/g, '')}
                        </h3>
                        <div className="flex items-center mt-2 text-emerald-400 text-xs font-medium">
                            <TrendingUp size={14} className="mr-1" />
                            <span>{t('orders.metrics.calculatedFrom')}</span>
                        </div>
                    </div>
                </NeonCard>

                <NeonCard color="amber" className="relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <DollarSign size={48} />
                    </div>
                    <div className="relative z-10">
                        <p className="text-slate-400 text-sm font-medium mb-1">{t('orders.metrics.commissions')}</p>
                        <h3 className="text-3xl font-bold text-white tracking-tight">
                            <span className="text-lg mr-1">{getCurrencySymbol(data.currency)}</span>
                            {formatCurrency(dashboardMetrics.totalCommissions, data.currency).replace(/[^0-9.,]/g, '')}
                        </h3>
                        <div className="flex items-center mt-2 text-amber-400 text-xs font-medium">
                            <Target size={14} className="mr-1" />
                            <span>{t('orders.metrics.totalComm')}</span>
                        </div>
                    </div>

                </NeonCard>

                <NeonCard color="indigo" className="relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <DollarSign size={48} />
                    </div>
                    <div className="relative z-10">
                        <p className="text-slate-400 text-sm font-medium mb-1">{t('orders.metrics.investment')}</p>
                        <h3 className="text-3xl font-bold text-white tracking-tight">
                            <span className="text-lg mr-1">{getCurrencySymbol(data?.currency)}</span>
                            {dashboardMetrics.spent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </h3>
                        <div className="flex items-center mt-2 text-indigo-400 text-xs font-medium">
                            <TrendingUp size={14} className="mr-1" />
                            <span>{t('orders.metrics.budgetExecuted')}</span>
                        </div>
                    </div>
                </NeonCard>

                <NeonCard color="cyan" className="relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <MousePointer size={48} />
                    </div>
                    <div className="relative z-10">
                        <p className="text-slate-400 text-sm font-medium mb-1">{t('orders.metrics.roas')}</p>
                        <h3 className="text-3xl font-bold text-white tracking-tight">
                            {dashboardMetrics.roas}x
                        </h3>
                        <div className="flex items-center mt-2 text-cyan-400 text-xs font-medium">
                            <BarChart2 size={14} className="mr-1" />
                            <span>{t('orders.metrics.returnOnInv')}</span>
                        </div>
                    </div>
                </NeonCard>
            </div >

            {/* CHARTS ROW */}
            < div className="grid grid-cols-1 lg:grid-cols-2 gap-6" >
                {/* FUNNEL */}
                < NeonCard color="cyan" className="min-h-[400px] flex flex-col" >
                    <div className="flex items-center gap-2 mb-6">
                        <Filter size={18} className="text-cyan-400" />
                        <h3 className="font-bold text-white">{t('orders.charts.funnel')}</h3>
                    </div>
                    <div className="flex-1 flex flex-col justify-center items-center space-y-4 relative w-full px-4">
                        {/* Impressions */}
                        <div
                            className="w-full border rounded-lg p-4 text-center relative z-10"
                            style={{ backgroundColor: `${brandColors.deep}80`, borderColor: `${brandColors.light}20` }}
                        >
                            <div className="text-xs text-slate-300 uppercase font-bold mb-1">{t('orders.charts.impressions')}</div>
                            <div className="text-2xl font-bold text-white">{dashboardMetrics.impressions.toLocaleString()}</div>
                        </div>
                        <div className="h-6 w-0.5 bg-slate-600"></div>

                        {/* Clicks */}
                        <div
                            className="w-[90%] border rounded-lg p-4 text-center relative z-10"
                            style={{ backgroundColor: `${brandColors.deep}80`, borderColor: `${brandColors.light}20` }}
                        >
                            <div className="text-xs text-slate-300 uppercase font-bold mb-1">{t('orders.charts.clicks')}</div>
                            <div className="text-2xl font-bold text-blue-400">{dashboardMetrics.clicks.toLocaleString()}</div>
                        </div>
                        <div className="h-6 w-0.5 bg-slate-600"></div>

                        {/* Conversations */}
                        <div
                            className="w-[80%] border rounded-lg p-4 text-center relative z-10"
                            style={{ backgroundColor: `${brandColors.deep}80`, borderColor: `${brandColors.light}20` }}
                        >
                            <div className="text-xs text-slate-300 uppercase font-bold mb-1">{t('orders.charts.conversations')}</div>
                            <div className="text-2xl font-bold text-purple-400">{dashboardMetrics.conversations}</div>
                        </div>
                        <div className="h-6 w-0.5 bg-slate-600"></div>

                        {/* Sales */}
                        <div className="w-[70%] bg-brand-gold/20 border border-brand-gold/40 rounded-lg p-4 text-center relative z-10 shadow-[0_0_15px_rgba(251,191,36,0.15)]">
                            <div className="text-xs text-brand-gold uppercase font-bold mb-1">{t('orders.charts.sales')} (SFS)</div>
                            <div className="text-2xl font-bold text-white">{crmStats.salesCount}</div>
                        </div>
                    </div>
                </NeonCard >

                {/* LEAD PERFORMANCE */}
                < NeonCard color="indigo" className="h-[350px] flex flex-col" >
                    <div className="flex items-center gap-2 mb-6">
                        <BarChart2 size={18} className="text-indigo-400" />
                        <h3 className="font-bold text-white">{t('orders.charts.leadPerformance')}</h3>
                    </div>
                    <div className="flex-1 w-full min-h-0">
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={leadPerformanceData}>
                                <CartesianGrid strokeDasharray="3 3" stroke={brandColors.light} strokeOpacity={0.1} vertical={false} />
                                <XAxis dataKey="name" stroke={brandColors.light} strokeOpacity={0.6} fontSize={12} tickLine={false} axisLine={false} />
                                <YAxis stroke={brandColors.light} strokeOpacity={0.6} fontSize={12} tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: brandColors.soft, borderColor: brandColors.gold, color: brandColors.light }}
                                    itemStyle={{ color: brandColors.light }}
                                    cursor={{ fill: brandColors.light, opacity: 0.05 }}
                                />
                                <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                                    {leadPerformanceData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={entry.color} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </NeonCard >
            </div >
        </div >
    );
};

export default Orders;
