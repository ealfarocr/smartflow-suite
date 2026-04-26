
// Mock XLSX and File System for local testing
// const XLSX = require('xlsx'); // Commented out for now as we are testing logic only

// Copy of mapping and processing logic from metaAdsCsvService.js
const MAPPINGS = [
    { key: 'costPerResult', patterns: ['coste por conversación', 'coste por conversacion', 'costo por conversación', 'costo por conversacion', 'coste por resultado', 'costo por resultado', 'cost per result', 'cost per messaging', 'coste por conv', 'costo por conv', 'coste por conversacion de mensajes', 'costo por conversacion de mensajes'] },
    { key: 'results', patterns: ['conversaciones con mensajes', 'conversaciones con', 'conversación con', 'conversacion con', 'messaging conversations started', 'conversaciones de mensajes', 'resultados', 'results', 'conversaciones'] },
    { key: 'status', patterns: ['entrega de la campaña', 'entrega de la campa', 'campaign delivery', 'activa', 'status', 'estado'] },
    { key: 'amountSpent', patterns: ['importe gastado', 'amount spent', 'gasto', 'cantidad gastada'] },
    { key: 'budgetType', patterns: ['tipo de presupuesto'] },
    { key: 'budget', patterns: ['presupuesto del conjunto de anuncios', 'presupuesto del conjunto', 'presupuesto diario', 'presupuesto', 'budget', 'daily budget'] },
    { key: 'clicks', patterns: ['clics únicos en el enlace', 'clics unicos en el enlace', 'link clicks', 'clics (todos)', 'clics en el enlace', 'clics', 'clicks'] },
    { key: 'ctr', patterns: ['ctr único', 'ctr unico', 'ctr (tasa', 'tasa de clics', 'ctr'] },
    { key: 'reach', patterns: ['alcance', 'reach'] },
    { key: 'impressions', patterns: ['impresiones', 'impressions'] },
    { key: 'name', patterns: ['nombre de la campaña', 'nombre de la campa', 'campaign name', 'campaña'] },
    { key: 'starts', patterns: ['inicio del informe', 'reporting starts', 'inicio'] },
    { key: 'ends', patterns: ['fin del informe', 'reporting ends', 'fin'] },
    { key: 'currency', patterns: ['divisa', 'moneda', 'currency'] }
];

const parseCsvNumber = (val) => {
    if (typeof val === 'number') return Math.round(val * 100) / 100;
    if (!val) return 0;
    let str = String(val).trim();
    str = str.replace(/[$€₡\s]/g, '');
    str = str.replace(/[^\d.,-]/g, '');
    if (str.includes(',') && !str.includes('.')) {
        str = str.replace(',', '.');
    } else {
        str = str.replace(/,/g, '');
    }
    const result = parseFloat(str) || 0;
    return Math.round(result * 100) / 100;
};

const mapKeyToField = (key) => {
    switch (key) {
        case 'results': return 'conversations';
        case 'amountSpent': return 'spent';
        case 'costPerResult': return 'costPerConversation';
        default: return key;
    }
};

const testRows = [
    ["Nombre de la campaña", "Entrega de la campaña", "Presupuesto", "Resultados", "Alcance", "Impresiones", "Costo por resultado", "Importe gastado"],
    ["Camp 1", "Activa", "10,00 $", "5", "100", "200", "2,00 $", "10,00 $"],
    ["Camp 2", "Desactivada", "5,00 €", "0", "50", "150", "-", "0,00 €"],
    ["Campaña de mensajes", "Activa", "15,50 ₡", "12", "500", "1000", "1,29 ₡", "15,48 ₡"],
    ["Total", "", "", "17", "650", "1350", "", "25,48 $"]
];

const processData = (rows) => {
    let headerRowIndex = -1;
    const headers = [];
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const row = rows[i];
        const rowStr = row.map(c => String(c).toLowerCase()).join(' ');
        if (rowStr.includes('campaña') || rowStr.includes('campaign')) {
            headerRowIndex = i;
            row.forEach((col, index) => {
                const colStr = String(col).toLowerCase().trim();
                for (const mapping of MAPPINGS) {
                    if (mapping.patterns.some(p => colStr.includes(p))) {
                        headers[index] = mapping.key;
                        break;
                    }
                }
            });
            break;
        }
    }

    const campaigns = [];
    for (let i = headerRowIndex + 1; i < rows.length; i++) {
        const row = rows[i];
        const campaign = { name: "Sin Nombre", status: "Inactive" };
        let hasData = false;
        headers.forEach((key, colIndex) => {
            if (key) {
                const val = row[colIndex];
                hasData = true;
                if (key === 'name') campaign.name = String(val).trim();
                else if (key === 'status') campaign.status = String(val).toLowerCase() === 'activa' ? 'Active' : 'Inactive';
                else campaign[mapKeyToField(key)] = parseCsvNumber(val);
            }
        });
        if (hasData && campaign.name !== "Sin Nombre" && !campaign.name.toLowerCase().includes('total')) {
            campaigns.push(campaign);
        }
    }
    return campaigns;
};

const results = processData(testRows);
console.log(JSON.stringify(results, null, 2));
