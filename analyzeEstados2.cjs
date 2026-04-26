// Analizar valores únicos de la columna ESTADO en BASE COMPLETA - versión detallada
const XLSX = require('xlsx');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');

const targetSheet = workbook.SheetNames.find(name =>
    name.toUpperCase().includes('BASE') && name.toUpperCase().includes('COMPLETA')
) || workbook.SheetNames.find(name => name.toUpperCase().includes('BASE'));

console.log('Hoja seleccionada:', targetSheet);
console.log('Todas las hojas:', workbook.SheetNames);

const ws = workbook.Sheets[targetSheet];
const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

const headers = rawData[0];
console.log('\nHeaders:');
headers.forEach((h, i) => console.log(`  [${i}] ${h}`));

// Encontrar columna que parece tener estados
let estadoCol = headers.findIndex(h => String(h || '').toUpperCase().includes('ESTADO'));

console.log('\nColumna ESTADO encontrada en índice:', estadoCol);

// Contar valores únicos
const estadoCounts = {};
let totalRows = 0;

for (let i = 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (!row || row.length === 0) continue;

    // Buscar nombre (probablemente columna C = índice 2)
    const hasNombre = row[2] && String(row[2]).trim() !== '';
    if (!hasNombre) continue;

    totalRows++;

    let estado = estadoCol >= 0 ? (row[estadoCol] || '') : '';
    estado = String(estado).trim();
    if (!estado) estado = '(vacío)';

    estadoCounts[estado] = (estadoCounts[estado] || 0) + 1;
}

console.log('\n=== VALORES ÚNICOS DE ESTADO ===');
Object.entries(estadoCounts).sort((a, b) => b[1] - a[1]).forEach(([estado, count]) => {
    console.log(`  "${estado}": ${count}`);
});

console.log('\nTotal filas con nombre:', totalRows);

// También mostrar los primeros 5 leads con cada estado
console.log('\n=== EJEMPLOS POR ESTADO ===');
const examples = {};
for (let i = 1; i < rawData.length && Object.keys(examples).length < 10; i++) {
    const row = rawData[i];
    if (!row || !row[2]) continue;

    let estado = estadoCol >= 0 ? String(row[estadoCol] || '').trim() : '';
    if (!estado) estado = '(vacío)';

    if (!examples[estado]) {
        examples[estado] = {
            nombre: row[2],
            telefono: row[4] || row[3],
            row: i
        };
    }
}

Object.entries(examples).forEach(([estado, data]) => {
    console.log(`  ${estado}: "${data.nombre}" (fila ${data.row})`);
});
