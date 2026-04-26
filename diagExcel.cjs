// Diagnóstico detallado del Excel
const XLSX = require('xlsx');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');
console.log('Hojas:', workbook.SheetNames);

const ws = workbook.Sheets[workbook.SheetNames[0]];
const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

console.log('Total filas raw:', rawData.length);
console.log('');

// Mostrar primeras 10 filas
console.log('PRIMERAS 10 FILAS:');
for (let i = 0; i < Math.min(10, rawData.length); i++) {
    console.log(`Fila ${i}:`, rawData[i].slice(0, 5)); // Solo columnas A-E
}

console.log('');
console.log('ÚLTIMAS 10 FILAS (alrededor de 200-211):');
for (let i = Math.max(0, 200); i < Math.min(212, rawData.length); i++) {
    const row = rawData[i];
    if (row && row.length > 0) {
        console.log(`Fila ${i}:`, row.slice(0, 5));
    }
}

// Contar filas con nombre (columna C = índice 2)
let countWithName = 0;
for (let i = 1; i < rawData.length; i++) {
    const row = rawData[i];
    if (row && row[2] && String(row[2]).trim() !== '') {
        countWithName++;
    }
}
console.log('');
console.log('Total filas con nombre en columna C:', countWithName);

// Verificar si la primera fila son headers
console.log('');
console.log('Primera fila (headers?):', rawData[0]);
