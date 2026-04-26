import * as XLSX from 'xlsx';

/**
 * Service to handle Meta Ads CSV/Excel import
 */

export const parseMetaAdsFile = async (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });

                // Assert there is at least one sheet
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];

                // Convert to JSON
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                if (jsonData.length < 2) {
                    throw new Error('El archivo parece estar vacío o no tiene formato correcto.');
                }

                resolve(processMetaAdsData(jsonData));
            } catch (error) {
                console.error("Error parsing Meta Ads file:", error);
                reject(error);
            }
        };

        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
    });
};

const processMetaAdsData = (rows) => {
    // 1. Find the header row
    let headerRowIndex = -1;
    const headers = [];

    // Common header mappings - Meta Ads Spanish export format
    // IMPORTANT: Order matters! More specific patterns first to avoid false matches.
    const MAPPINGS = [
        // Most specific first - cost per result/conversation patterns
        {
            key: 'costPerResult', patterns: [
                'coste por conversación', 'coste por conversacion',
                'costo por conversación', 'costo por conversacion',
                'coste por resultado', 'costo por resultado',
                'cost per result', 'cost per messaging',
                'coste por conv', 'costo por conv',
                'coste por conversacion de mensajes', 'costo por conversacion de mensajes'
            ]
        },
        // Conversation/results patterns
        {
            key: 'results', patterns: [
                'conversaciones con mensajes', 'conversaciones con',
                'conversación con', 'conversacion con',
                'messaging conversations started', 'conversaciones de mensajes',
                'resultados', 'results', 'conversaciones'
            ]
        },
        // Status & Delivery - PRIORITY over name to avoid "Entrega de la campaña" matching "campaña"
        { key: 'status', patterns: ['entrega de la campaña', 'entrega de la campa', 'campaign delivery', 'activa', 'status', 'estado'] },
        // Spending patterns
        { key: 'amountSpent', patterns: ['importe gastado', 'amount spent', 'gasto', 'cantidad gastada'] },
        // Budget TYPE patterns - must come BEFORE budget to avoid false match
        { key: 'budgetType', patterns: ['tipo de presupuesto'] },
        // Budget patterns
        {
            key: 'budget', patterns: [
                'presupuesto del conjunto de anuncios', 'presupuesto del conjunto',
                'presupuesto diario', 'presupuesto', 'budget', 'daily budget'
            ]
        },
        // Clicks patterns
        {
            key: 'clicks', patterns: [
                'clics únicos en el enlace', 'clics unicos en el enlace',
                'link clicks', 'clics (todos)', 'clics en el enlace', 'clics', 'clicks'
            ]
        },
        // CTR patterns
        { key: 'ctr', patterns: ['ctr único', 'ctr unico', 'ctr (tasa', 'tasa de clics', 'ctr'] },
        // Reach & impressions
        { key: 'reach', patterns: ['alcance', 'reach'] },
        { key: 'impressions', patterns: ['impresiones', 'impressions'] },
        // Campaign info - Generic "campaña" must be LAST to avoid matching "Entrega de la campaña"
        { key: 'name', patterns: ['nombre de la campaña', 'nombre de la campa', 'campaign name', 'campaña'] },
        // Dates
        { key: 'starts', patterns: ['inicio del informe', 'reporting starts', 'inicio'] },
        { key: 'ends', patterns: ['fin del informe', 'reporting ends', 'fin'] },
        { key: 'currency', patterns: ['divisa', 'moneda', 'currency'] }
    ];

    // Scan first 10 rows for headers - look for key indicators
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const rowStr = row.map(c => String(c).toLowerCase()).join(' ');

        // Key indicators of a header row (expanded for Meta Ads exports)
        if (rowStr.includes('campaña') || rowStr.includes('campaign') ||
            rowStr.includes('informe') || rowStr.includes('nombre') ||
            rowStr.includes('entrega') || rowStr.includes('delivery')) {
            headerRowIndex = i;

            // Map columns - check each column against mappings IN ORDER (most specific first)
            row.forEach((col, index) => {
                const colStr = String(col).toLowerCase().trim();

                // Find first matching mapping
                for (const mapping of MAPPINGS) {
                    if (mapping.patterns.some(p => colStr.includes(p))) {
                        headers[index] = mapping.key;
                        break; // Stop at first match to respect priority
                    }
                }
            });
            break;
        }
    }

    if (headerRowIndex === -1) {
        console.log("📊 CSV Rows preview:", rows.slice(0, 3));
        throw new Error('No se pudieron detectar los encabezados de Meta Ads. Asegúrate de exportar la tabla con encabezados.');
    }

    // Debug: Log each column and its mapping
    const headerRow = rows[headerRowIndex];
    console.log("📊 Header row found at index:", headerRowIndex);
    console.log("📊 Column Mapping Details:");
    headerRow.forEach((col, idx) => {
        console.log(`   [${idx}] "${col}" → ${headers[idx] || '(unmapped)'}`);
    });

    // 2. Process data rows
    const campaigns = [];

    for (let i = headerRowIndex + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const campaign = {
            id: `csv_${Date.now()}_${i}`,
            importedAt: new Date().toISOString()
        };

        // Extract data based on mapped headers
        let hasData = false;

        // Default values
        campaign.name = "Sin Nombre";
        campaign.status = "Inactive";
        campaign.budget = 0;
        campaign.spent = 0;
        campaign.reach = 0;
        campaign.impressions = 0;
        campaign.clicks = 0;
        campaign.ctr = 0;
        campaign.conversations = 0;
        campaign.costPerConversation = 0;

        headers.forEach((key, colIndex) => {
            if (key && row[colIndex] !== undefined) {
                const val = row[colIndex];
                hasData = true;

                switch (key) {
                    case 'name':
                        campaign.name = String(val).trim();
                        break;
                    case 'status':
                        const statusStr = String(val).toLowerCase();
                        campaign.status = (statusStr === 'active' || statusStr === 'activa') ? 'Active' : 'Inactive';
                        break;
                    case 'budget':
                    case 'reach':
                    case 'impressions':
                    case 'clicks':
                    case 'results':
                    case 'amountSpent':
                    case 'costPerResult':
                        // Handle numbers, currencies, etc.
                        campaign[mapKeyToField(key)] = parseCsvNumber(val);
                        break;
                    case 'ctr':
                        // Round CTR to 2 decimal places
                        campaign.ctr = Math.round(parseCsvNumber(val) * 100) / 100;
                        break;
                    case 'currency':
                        campaign.sourceCurrency = val;
                        break;
                }
            }
        });

        // Detect currency from monetary fields (budget, spent, costPerConversation)
        const monetaryFields = ['budget', 'spent', 'costPerConversation'];
        for (const field of monetaryFields) {
            const colIndex = headers.findIndex((h, idx) =>
                h === 'budget' || h === 'amountSpent' || h === 'costPerResult'
            );
            if (colIndex !== -1 && row[colIndex]) {
                const valStr = String(row[colIndex]);
                if (valStr.includes('$')) campaign.sourceCurrency = 'USD';
                else if (valStr.includes('€')) campaign.sourceCurrency = 'EUR';
                else if (valStr.includes('₡')) campaign.sourceCurrency = 'CRC';
                break;
            }
        }

        // Only add if it looks like a real campaign (has name and some metrics)
        if (hasData && campaign.name !== "Sin Nombre" && campaign.name !== "Total") {
            // Filter "Results" row which Meta exports sometimes
            if (!campaign.name.toLowerCase().includes('total')) {
                campaigns.push(campaign);
            }
        }
    }

    // Determine overall detected currency (from first campaign with currency)
    const detectedCurrency = campaigns.find(c => c.sourceCurrency)?.sourceCurrency || 'USD';

    // Set currency on all campaigns
    campaigns.forEach(c => {
        if (!c.sourceCurrency) c.sourceCurrency = detectedCurrency;
    });

    return {
        campaigns,
        success: true,
        count: campaigns.length,
        sourceCurrency: detectedCurrency  // Return detected source currency
    };
};

const mapKeyToField = (key) => {
    switch (key) {
        case 'results': return 'conversations';
        case 'amountSpent': return 'spent';
        case 'costPerResult': return 'costPerConversation';
        default: return key;
    }
};

const parseCsvNumber = (val) => {
    if (typeof val === 'number') return Math.round(val * 100) / 100;
    if (!val) return 0;

    let str = String(val).trim();

    // Remove currency symbols ($, €, etc.) but keep numbers, dots, commas
    str = str.replace(/[$€₡\s]/g, '');
    str = str.replace(/[^\d.,-]/g, '');

    // Handle "diario" suffix from Meta budget format (e.g., "3,00 $ diario")
    // The above regex already strips non-numeric parts

    // European format: comma as decimal (e.g., "3,00" -> 3.00)
    // US format: comma as thousands (e.g., "1,234.56" -> 1234.56)

    // If string has comma but NO dot, treat comma as decimal (European)
    if (str.includes(',') && !str.includes('.')) {
        str = str.replace(',', '.');
    } else {
        // Has both or only dot - remove commas (US thousands separator)
        str = str.replace(/,/g, '');
    }

    const result = parseFloat(str) || 0;
    return Math.round(result * 100) / 100; // Round to 2 decimals
};
