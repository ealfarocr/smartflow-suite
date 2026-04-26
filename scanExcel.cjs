// Escaneo completo del Excel para encontrar todos los leads
const XLSX = require('xlsx');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');

// Revisar todas las hojas
for (const sheetName of workbook.SheetNames) {
    console.log(`\n===== HOJA: "${sheetName}" =====\n`);

    const ws = workbook.Sheets[sheetName];
    console.log('Ref:', ws['!ref']);

    const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    console.log('Total filas:', rawData.length);

    // Buscar filas con datos que parezcan leads (nombre, teléfono)
    let leadsFound = [];

    for (let i = 0; i < rawData.length; i++) {
        const row = rawData[i];
        if (!row || row.length === 0) continue;

        // Buscar celdas que tengan un número de teléfono (8 dígitos)
        for (let j = 0; j < row.length; j++) {
            const cell = String(row[j] || '');
            // Si es un teléfono (7-8 dígitos)
            if (/^\d{7,8}$/.test(cell.replace(/\D/g, ''))) {
                leadsFound.push({
                    row: i,
                    col: j,
                    phone: cell,
                    rowData: row.slice(0, Math.min(9, row.length))
                });
                break;
            }
        }
    }

    console.log(`\nLeads encontrados por teléfono: ${leadsFound.length}`);

    if (leadsFound.length > 0) {
        console.log('\nPrimeros 5 leads:');
        for (let i = 0; i < Math.min(5, leadsFound.length); i++) {
            const l = leadsFound[i];
            console.log(`  Fila ${l.row}: Tel=${l.phone}`, l.rowData);
        }

        console.log('\nÚltimos 5 leads:');
        for (let i = Math.max(0, leadsFound.length - 5); i < leadsFound.length; i++) {
            const l = leadsFound[i];
            console.log(`  Fila ${l.row}: Tel=${l.phone}`, l.rowData);
        }
    }
}
