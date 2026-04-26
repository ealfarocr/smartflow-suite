// Analizar valores únicos de la columna ESTADO en BASE COMPLETA
const XLSX = require('xlsx');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');

// Buscar hoja BASE COMPLETA
const targetSheet = workbook.SheetNames.find(name =>
    name.toUpperCase().includes('BASE') || name.toUpperCase().includes('COMPLETA')
);

console.log('Hoja:', targetSheet);

const ws = workbook.Sheets[targetSheet];
const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

// Headers
const headers = rawData[0];
console.log('Headers:', headers);

// Encontrar columna ESTADO
let estadoCol = -1;
headers.forEach((h, idx) => {
    if (String(h || '').toUpperCase().includes('ESTADO')) {
        estadoCol = idx;
    }
});

console.log('Columna ESTADO:', estadoCol);
if (estadoCol === -1) {
    console.log('Buscando última columna con contenido...');
    // Tal vez la última columna es el estado
    estadoCol = headers.length - 1;
}

// Contar valores únicos de ESTADO
const estadoCounts = {};
for (let i = 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row || row.length === 0) continue;

    // Verificar que tenga nombre (columna B según la imagen = índice 2 en BASE COMPLETA)
    // En la imagen de BASE COMPLETA: A=ID, B=INGRESO, C=NOMBRE
    const nombre = row[2] ? String(row[2]).trim() : '';
    if (!nombre) continue;

    const estado = row[estadoCol] ? String(row[estadoCol]).trim() : '(vacío)';
    estadoCounts[estado] = (estadoCounts[estado] || 0) + 1;
}

console.log('\n=== VALORES ÚNICOS DE ESTADO ===');
Object.entries(estadoCounts).sort((a, b) => b[1] - a[1]).forEach(([estado, count]) => {
    console.log(`"${estado}": ${count}`);
});

console.log('\nTotal leads con nombre:', Object.values(estadoCounts).reduce((a, b) => a + b, 0));
