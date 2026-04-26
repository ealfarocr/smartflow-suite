/**
 * Script de diagnóstico para analizar el Excel
 */
import * as XLSX from 'xlsx';

const EXCEL_PATH = 'leads_signature_new.xlsx';

console.log('📊 Analizando Excel...\n');

const workbook = XLSX.readFile(EXCEL_PATH);

console.log('📁 Hojas encontradas:', workbook.SheetNames);

workbook.SheetNames.forEach((sheetName) => {
    const ws = workbook.Sheets[sheetName];

    // Obtener rango de datos
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    console.log(`\n📋 Hoja: "${sheetName}"`);
    console.log(`   Rango: ${ws['!ref']}`);
    console.log(`   Filas: ${range.e.r + 1}, Columnas: ${range.e.c + 1}`);

    // Convertir a JSON con headers
    const data = XLSX.utils.sheet_to_json(ws);
    console.log(`   Registros (con headers): ${data.length}`);

    // Obtener datos raw
    const rawData = XLSX.utils.sheet_to_json(ws, { header: 1 });
    console.log(`   Filas raw totales: ${rawData.length}`);

    // Contar filas no vacías
    const nonEmpty = rawData.filter(row => row && row.length > 0 && row.some(cell => cell != null && cell !== '')).length;
    console.log(`   Filas no vacías: ${nonEmpty}`);

    // Mostrar headers
    if (rawData.length > 0) {
        console.log(`\n   Headers:`, rawData[0]);
        console.log(`\n   Primera fila de datos:`, rawData[1]);
        console.log(`   Segunda fila de datos:`, rawData[2]);
    }
});

process.exit(0);
