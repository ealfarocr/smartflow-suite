// Escribir análisis de estados a archivo
const XLSX = require('xlsx');
const fs = require('fs');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');

let output = '';
output += 'Hojas: ' + workbook.SheetNames.join(', ') + '\n\n';

const targetSheet = workbook.SheetNames.find(name =>
    name.toUpperCase().includes('BASE') && name.toUpperCase().includes('COMPLETA')
) || workbook.SheetNames.find(name => name.toUpperCase().includes('BASE'));

output += 'Hoja seleccionada: ' + targetSheet + '\n\n';

const ws = workbook.Sheets[targetSheet];
const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

const headers = rawData[0];
output += 'Headers:\n';
headers.forEach((h, i) => {
    output += `  [${i}] ${h}\n`;
});

// La última columna con contenido probablemente es ESTADO
let estadoCol = headers.findIndex(h => String(h || '').toUpperCase().includes('ESTADO'));
output += '\nColumna ESTADO: ' + estadoCol + '\n';

// Contar valores únicos
const estadoCounts = {};
for (let i = 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row || row.length === 0) continue;

    const hasNombre = row[2] && String(row[2]).trim() !== '';
    if (!hasNombre) continue;

    let estado = estadoCol >= 0 ? (row[estadoCol] || '') : '';
    estado = String(estado).trim();
    if (!estado) estado = '(vacío)';

    estadoCounts[estado] = (estadoCounts[estado] || 0) + 1;
}

output += '\n=== VALORES ÚNICOS DE ESTADO ===\n';
Object.entries(estadoCounts).sort((a, b) => b[1] - a[1]).forEach(([estado, count]) => {
    output += `  "${estado}": ${count}\n`;
});

output += '\nTotal: ' + Object.values(estadoCounts).reduce((a, b) => a + b, 0) + '\n';

fs.writeFileSync('estados_analysis.txt', output, 'utf8');
console.log('Análisis guardado en estados_analysis.txt');
