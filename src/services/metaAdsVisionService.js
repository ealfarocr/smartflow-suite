/**
 * Meta Ads Vision Service
 * Uses AI Vision to extract campaign metrics from screenshots
 */

const GEMINI_API_KEY = 'AIzaSyDpGBRLW9H9SJMheb5l4NMhCwf_Y97FvaY'; // Gemini Pro AI Studio key

/**
 * Analyzes a Meta Ads screenshot using Gemini Vision
 * @param {string} imageBase64 - Base64 encoded image data (with or without data URL prefix)
 * @returns {Promise<{campaigns: Array, currency: string, dateRange: string, success: boolean}>}
 */
export const analyzeMetaAdsScreenshot = async (imageBase64) => {
    console.log("🚀 Meta Vision Service v3.0 (2.0 Flash) Initialized");
    // Prompt mejorado y estructurado para mayor precisión en la detección de estado y números
    const prompt = `Actúa como un experto en analítica de Meta Ads. Analiza esta captura de pantalla de Meta Ads Manager.

TAREA PRINCIPAL: Extraer TODAS las campañas visibles en la tabla, identificando claramente si están ACTIVAS o INACTIVAS.

ESTRUCTURA DE LA IMAGEN:
La tabla suele tener estas columnas (de izquierda a derecha):
1. Casilla/Interruptor (Switch):
   - Si el interruptor es AZUL o VERDE = "Active"
   - Si el interruptor es GRIS = "Inactive"
2. Nombre de la Campaña (Texto)
3. Presupuesto (Moneda)
4. Resultados / Conversaciones (Número)
5. Alcance (Número)
6. Impresiones (Número)
7. Costo por Resultado (Moneda)
8. Importe Gastado (Moneda)
... y otras columnas de métricas.

REGLAS CRÍTICAS:
1. DETECTAR ESTADO: Debes mirar el interruptor (toggle) a la izquierda del nombre. Azul/Verde es ACTIVO. Gris es INACTIVO.
2. NÚMEROS:
   - Formato Europeo: 1.234,56 (Punto mil, Coma decimal) -> Conviértelo a 1234.56
   - Formato US: 1,234.56 (Coma mil, Punto decimal) -> Conviértelo a 1234.56
   - Si una celda tiene un guion "-" o está vacía, devuelve 0.
3. MONEDA: Detecta el símbolo ($, €, ₡, MXN). Si no está claro, asume USD.
4. FECHAS: Busca el rango de fechas en la esquina superior derecha (ej: "1 oct 2024 - 31 oct 2024").

Devuelve SOLAMENTE un JSON válido con este formato exacto:
{
    "currency": "USD",
    "dateRange": "Ej: 1 oct - 31 oct",
    "campaigns": [
        {
            "name": "Nombre exacto",
            "status": "Active" o "Inactive",
            "budget": 10.00,
            "reach": 1500,
            "impressions": 3000,
            "clicks": 50,
            "ctr": 1.5,
            "conversations": 10,
            "costPerConversation": 2.50,
            "spent": 25.00
        }
    ]
}`;

    try {
        // Handle both raw base64 and data URL formats
        let base64Data = imageBase64;
        let mimeType = 'image/png';

        if (imageBase64.startsWith('data:')) {
            const match = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
            if (match) {
                mimeType = match[1];
                base64Data = match[2];
            }
        }

        console.log("📸 Enviando imagen a Gemini Vision...");
        console.log("📊 Tamaño imagen:", Math.round(base64Data.length / 1024), "KB");

        // Retry logic for 429 errors
        let retryCount = 0;
        const maxRetries = 3;
        let response;
        let data;

        const sleep = (ms) => new Promise(r => setTimeout(r, ms));

        while (retryCount < maxRetries) {
            try {
                response = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
                    {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            contents: [{
                                parts: [
                                    { text: prompt },
                                    {
                                        inlineData: {
                                            mimeType: mimeType,
                                            data: base64Data
                                        }
                                    }
                                ]
                            }],
                            generationConfig: {
                                temperature: 0.1,
                                maxOutputTokens: 8192,
                                topP: 1,
                                topK: 1,
                                responseMimeType: "application/json"
                            }
                        })
                    }
                );

                if (response.status === 429) {
                    const retryTime = 5000 * (retryCount + 1); // 5s, 10s, 15s
                    console.warn(`⏳ Quota exceeded (429). Retrying in ${retryTime / 1000}s... (Attempt ${retryCount + 1}/${maxRetries})`);
                    await sleep(retryTime);
                    retryCount++;
                    continue;
                }

                if (!response.ok) {
                    const errorText = await response.text();
                    console.error("❌ Gemini API Error:", response.status, errorText);
                    throw new Error(`Gemini API error: ${response.status}`);
                }

                data = await response.json();
                break; // Success

            } catch (err) {
                if (retryCount === maxRetries - 1) throw err;
                console.warn(`⚠️ Request failed. Retrying... (${retryCount + 1})`);
                retryCount++;
                await sleep(2000);
            }
        }

        if (!data) {
            throw new Error('Failed to get response from AI after multiple retries.');
        }

        // Check for blocked content or errors
        if (data.candidates?.[0]?.finishReason === 'SAFETY') {
            throw new Error('Content blocked by safety filters');
        }

        const textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

        console.log("🤖 AI Vision Raw Response:", textResponse);

        if (!textResponse) {
            throw new Error('Empty response from Gemini');
        }

        // Clean and parse JSON response
        let jsonStr = textResponse.trim();

        // Remove markdown code blocks if present
        if (jsonStr.startsWith('```')) {
            jsonStr = jsonStr.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
        }

        // Try to find JSON object
        const jsonMatch = jsonStr.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            jsonStr = jsonMatch[0];
        }

        let result;
        try {
            result = JSON.parse(jsonStr);
        } catch (parseError) {
            console.error("❌ JSON Parse Error:", parseError);
            console.error("Raw text:", jsonStr);
            throw new Error('Failed to parse AI response as JSON');
        }

        // Validate and normalize the result
        if (!result.campaigns || !Array.isArray(result.campaigns)) {
            throw new Error('Invalid response structure: missing campaigns array');
        }

        const campaigns = result.campaigns.map((c, index) => ({
            id: `meta_${Date.now()}_${index}`,
            name: String(c.name || 'Campaña Desconocida').trim(),
            status: (c.status && c.status.toLowerCase() === 'active') ? 'Active' : 'Inactive',
            budget: parseNumber(c.budget),
            reach: parseNumber(c.reach),
            impressions: parseNumber(c.impressions),
            clicks: parseNumber(c.clicks),
            ctr: parseNumber(c.ctr),
            conversations: parseNumber(c.conversations),
            costPerConversation: parseNumber(c.costPerConversation),
            spent: parseNumber(c.spent),
            dateRange: result.dateRange || '',
            sourceCurrency: result.currency || 'USD',
            importedAt: new Date().toISOString()
        }));

        console.log(`✅ ${campaigns.length} campañas procesadas correctamente`);

        return {
            campaigns,
            currency: result.currency || 'USD',
            dateRange: result.dateRange || '',
            success: true,
            rawResponse: textResponse
        };

    } catch (error) {
        console.error("❌ AI Vision Error:", error);
        return {
            campaigns: [],
            currency: 'USD',
            dateRange: '',
            success: false,
            error: error.message
        };
    }
};

/**
 * Helper to parse numbers that might be strings with European formatting
 */
const parseNumber = (value) => {
    if (value === null || value === undefined || value === '' || value === '-') return 0;
    if (typeof value === 'number') return value;

    // Convert string to number, handling European format (comma as decimal)
    let str = String(value).trim();

    // Remove currency symbols and spaces
    str = str.replace(/[$€₡£¥\s]/g, '');

    // Check if it uses European format (comma as decimal, period as thousands)
    const hasComma = str.includes(',');
    const hasDot = str.includes('.');

    if (hasComma && hasDot) {
        // Both present: determine which is decimal
        if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
            // European: 1.234,56
            str = str.replace(/\./g, '').replace(',', '.');
        } else {
            // US: 1,234.56
            str = str.replace(/,/g, '');
        }
    } else if (hasComma) {
        // Only comma: assume European decimal
        str = str.replace(',', '.');
    }

    // Remove percentage sign
    str = str.replace('%', '');

    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
};

/**
 * Converts amount from source currency to target currency
 */
export const convertCurrency = (amount, fromCurrency, toCurrency) => {
    if (fromCurrency === toCurrency) return amount;

    const rates = {
        'USD': 1,
        'EUR': 0.92,
        'CRC': 520,
        'MXN': 17.5,
        'GBP': 0.79,
        'CAD': 1.36
    };

    const inUSD = amount / (rates[fromCurrency] || 1);
    const inTarget = inUSD * (rates[toCurrency] || 1);

    return Number(inTarget.toFixed(2));
};

/**
 * Converts all monetary values in campaigns to target currency
 */
export const convertCampaignsCurrency = (campaigns, targetCurrency) => {
    return campaigns.map(c => ({
        ...c,
        budget: convertCurrency(c.budget, c.sourceCurrency, targetCurrency),
        costPerConversation: convertCurrency(c.costPerConversation, c.sourceCurrency, targetCurrency),
        spent: convertCurrency(c.spent, c.sourceCurrency, targetCurrency),
        convertedTo: targetCurrency
    }));
};

/**
 * Generates AI recommendations based on campaign performance
 */
export const generateMetaRecommendations = (campaigns, leads, salesTotal) => {
    const totalSpent = campaigns.reduce((acc, c) => acc + c.spent, 0);
    const totalConversations = campaigns.reduce((acc, c) => acc + c.conversations, 0);
    const avgCTR = campaigns.length > 0
        ? campaigns.reduce((acc, c) => acc + c.ctr, 0) / campaigns.length
        : 0;

    const recommendations = [];

    const roas = totalSpent > 0 ? (salesTotal / totalSpent) : 0;
    if (roas < 1 && totalSpent > 0) {
        recommendations.push({
            type: 'warning',
            title: 'ROAS Bajo',
            message: `Retorno de ${roas.toFixed(2)}x. Optimiza campañas o aumenta ticket promedio.`
        });
    } else if (roas > 5) {
        recommendations.push({
            type: 'success',
            title: 'ROAS Excelente',
            message: `ROAS de ${roas.toFixed(2)}x. Considera escalar inversión.`
        });
    }

    if (avgCTR < 1 && campaigns.length > 0) {
        recommendations.push({
            type: 'warning',
            title: 'CTR Bajo',
            message: 'CTR < 1%. Revisa creativos y segmentación.'
        });
    }

    if (campaigns.length > 1) {
        const bestCampaign = [...campaigns].sort((a, b) =>
            (b.conversations / (b.spent || 1)) - (a.conversations / (a.spent || 1))
        )[0];

        if (bestCampaign && bestCampaign.conversations > 0) {
            recommendations.push({
                type: 'tip',
                title: 'Campaña Estrella',
                message: `"${bestCampaign.name.substring(0, 30)}..." tiene mejor rendimiento.`
            });
        }
    }

    return recommendations;
};
