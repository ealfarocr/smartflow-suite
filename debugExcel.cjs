const XLSX = require('xlsx');

const workbook = XLSX.readFile('./leads_signature_new.xlsx');
const targetSheet = workbook.SheetNames.find(name =>
    name.toUpperCase().includes('BASE') || name.toUpperCase().includes('COMPLETA')
);
const ws = workbook.Sheets[targetSheet];
const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

const headers = rawData[0];
console.log('Headers:', headers);

headers.forEach((h, idx) => {
    console.log(`HEADER [${idx}]: "${h}"`);
});

const manuelRow = rawData.find(r => r && String(r).includes('Manuel Castro'));
if (manuelRow) {
    console.log('--- DATA FOR MANUEL CASTRO ---');
    manuelRow.forEach((val, idx) => {
        console.log(`DATA [${idx}]: "${val}"`);
    });
}
