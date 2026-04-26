// Importación robusta de leads desde Excel
const XLSX = require('xlsx');
const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc, collection, getDocs, query, where } = require('firebase/firestore');

const firebaseConfig = {
    apiKey: "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs",
    authDomain: "smartflow-saas.firebaseapp.com",
    projectId: "smartflow-saas",
    storageBucket: "smartflow-saas.firebasestorage.app",
    messagingSenderId: "995650299250",
    appId: "1:995650299250:web:9c2aac62d52cf7089be9eb"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';

const STATUS_MAP = {
    'CALIENTE': 'CALIENTE',
    'TIBIO': 'TIBIO',
    'FRIO': 'FRIO',
    'SIN_RESPONDER': 'SIN_RESPONDER',
    'SIN RESPONDER': 'SIN_RESPONDER',
    'DESCARTADO': 'DESCARTADO',
    'CERRADO': 'CERRADO',
    'GANADO': 'GANADO',
    'BROKER': 'BROKER'
};

async function main() {
    console.log('\n📥 IMPORTANDO LEADS...\n');

    try {
        const workbook = XLSX.readFile('./leads_signature_new.xlsx');
        const ws = workbook.Sheets[workbook.SheetNames[0]];
        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

        console.log('Total filas raw:', rawData.length);

        // Detectar fila de headers - buscar una fila que tenga "NOMBRE" o "TELEFONO"
        let headerRow = -1;
        let colIndices = {};

        for (let i = 0; i < Math.min(20, rawData.length); i++) {
            const row = rawData[i];
            const rowStr = row.map(c => String(c || '').toUpperCase()).join('|');

            if (rowStr.includes('NOMBRE') || rowStr.includes('TELEFONO') || rowStr.includes('INGRES')) {
                headerRow = i;

                // Mapear columnas
                row.forEach((cell, idx) => {
                    const h = String(cell || '').toUpperCase().trim();
                    if (h.includes('ID') && !colIndices.id) colIndices.id = idx;
                    if (h.includes('INGRES') || h.includes('FECHA')) colIndices.fecha = idx;
                    if (h.includes('NOMBRE')) colIndices.nombre = idx;
                    if (h.includes('TELEFONO') || h.includes('TEL')) colIndices.telefono = idx;
                    if (h.includes('PROPIEDAD')) colIndices.propiedad = idx;
                    if (h.includes('PRODUCTO')) colIndices.producto = idx;
                    if (h.includes('NOTA') && !h.includes('OBSERV')) colIndices.notas = idx;
                    if (h.includes('OBSERV') || h.includes('COMENTARIO')) colIndices.observaciones = idx;
                    if (h.includes('ESTADO')) colIndices.estado = idx;
                });

                console.log(`Headers en fila ${i}:`, row);
                break;
            }
        }

        if (headerRow === -1) {
            console.log('No se encontró fila de headers, usando defaults');
            headerRow = 0;
            colIndices = { id: 0, fecha: 1, nombre: 2, telefono: 3, propiedad: 4, producto: 5, notas: 6, observaciones: 7, estado: 8 };
        }

        console.log('Header row:', headerRow);
        console.log('Column mapping:', colIndices);
        console.log('');

        // Procesar filas de datos
        let imported = 0;
        let skipped = 0;
        const timestamp = Date.now();

        for (let i = headerRow + 1; i < rawData.length; i++) {
            const row = rawData[i];
            if (!row || row.length === 0) {
                skipped++;
                continue;
            }

            // Extraer valores
            const nombre = String(row[colIndices.nombre] || '').trim();
            const telefono = String(row[colIndices.telefono] || '').trim();

            // Debe tener al menos nombre o teléfono válido
            if (!nombre && !telefono) {
                skipped++;
                continue;
            }

            // Validar que teléfono sea un número
            if (telefono && !/\d{5,}/.test(telefono.replace(/\D/g, ''))) {
                // Si no parece teléfono y no hay nombre, saltar
                if (!nombre) {
                    skipped++;
                    continue;
                }
            }

            let rawEstado = String(row[colIndices.estado] || 'SIN_RESPONDER').toUpperCase().trim();
            rawEstado = rawEstado.replace(/\s+/g, ' ');
            const estado = STATUS_MAP[rawEstado] || STATUS_MAP[rawEstado.replace(' ', '_')] || 'SIN_RESPONDER';

            const leadId = `lead_sig_${timestamp}_${imported + 1}`;
            const leadData = {
                id: imported + 1,
                nombre: nombre,
                telefono: telefono,
                propiedadInteres: String(row[colIndices.propiedad] || '').trim(),
                producto: String(row[colIndices.producto] || '').trim(),
                notas: String(row[colIndices.notas] || '').trim(),
                observaciones: String(row[colIndices.observaciones] || '').trim(),
                estado: estado,
                companyId: COMPANY_ID,
                fechaCreacion: new Date().toISOString(),
                fechaActualizacion: new Date().toISOString(),
                source: 'excel_import_2026-01-14'
            };

            await setDoc(doc(db, 'leads', leadId), leadData);
            imported++;

            if (imported % 25 === 0) {
                console.log(`   ✅ Importados: ${imported}`);
            }
        }

        console.log(`\n════════════════════════════════════════`);
        console.log(`✅ IMPORTACIÓN COMPLETADA`);
        console.log(`   - Importados: ${imported}`);
        console.log(`   - Saltados: ${skipped}`);
        console.log(`════════════════════════════════════════\n`);

        // Verificar
        const q = query(collection(db, 'leads'), where('companyId', '==', COMPANY_ID));
        const snap = await getDocs(q);
        console.log(`📊 Total leads en Firebase: ${snap.size}`);

        const statusCount = {};
        snap.forEach(d => {
            const e = d.data().estado || 'UNKNOWN';
            statusCount[e] = (statusCount[e] || 0) + 1;
        });
        console.log('📊 Por estado:', JSON.stringify(statusCount, null, 2));

    } catch (error) {
        console.error('❌ ERROR:', error);
    } finally {
        process.exit(0);
    }
}

main();
