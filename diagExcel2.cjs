// Diagnóstico mejorado del Excel
const XLSX = require('xlsx');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');
console.log('Hojas:', workbook.SheetNames);
console.log('');

const ws = workbook.Sheets[workbook.SheetNames[0]];
console.log('Ref:', ws['!ref']);

// Obtener datos sin filtrar
const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });

console.log('Total filas raw:', rawData.length);

// Contar filas con contenido
let rowsWithContent = 0;
let rowsWithName = 0;

for (let i = 0; i < rawData.length; i++) {
    const row = rawData[i];
    if (row && row.some(cell => cell != null && cell !== '')) {
        rowsWithContent++;
        // Columna C (índice 2) es el nombre
        if (row[2] && String(row[2]).trim() !== '' && i > 0) { // Saltar header
            rowsWithName++;
        }
    }
}

console.log('Filas con contenido:', rowsWithContent);
console.log('Filas con nombre (data):', rowsWithName);
console.log('');

// Mostrar header
console.log('HEADERS (fila 0):');
console.log(rawData[0]);

// Mostrar algunas filas de datos
console.log('\nMUESTRA DE DATOS:');
for (let i = 1; i < Math.min(6, rawData.length); i++) {
    console.log(`Fila ${i}:`, rawData[i]);
}
