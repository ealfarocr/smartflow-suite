// CommonJS version for better compatibility
const XLSX = require('xlsx');
const fs = require('fs');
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
const EXCEL_PATH = './leads_signature_new.xlsx';

const STATUS_MAP = {
    'CALIENTE': 'CALIENTE',
    'TIBIO': 'TIBIO',
    'FRIO': 'FRIO',
    'SIN_RESPONDER': 'SIN_RESPONDER',
    'DESCARTADO': 'DESCARTADO',
    'CERRADO': 'CERRADO',
    'GANADO': 'GANADO',
    'BROKER': 'BROKER',
    'SIN RESPONDER': 'SIN_RESPONDER'
};

async function main() {
    console.log('\n📥 IMPORTANDO LEADS DESDE EXCEL...\n');

    try {
        // Check file exists
        if (!fs.existsSync(EXCEL_PATH)) {
            console.error('❌ Archivo no encontrado:', EXCEL_PATH);
            process.exit(1);
        }
        console.log('✅ Archivo encontrado:', EXCEL_PATH);

        // Read workbook
        const workbook = XLSX.readFile(EXCEL_PATH);
        console.log('📁 Hojas:', workbook.SheetNames);

        // Use first sheet
        const sheetName = workbook.SheetNames[0];
        const ws = workbook.Sheets[sheetName];

        // Get range
        const range = ws['!ref'];
        console.log('📊 Rango:', range);

        // Convert to array of arrays
        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1 });
        console.log('📊 Total filas raw:', rawData.length);

        // Filter non-empty rows
        const validRows = rawData.filter(row =>
            row && row.length > 2 && row[2] != null && String(row[2]).trim() !== ''
        );
        console.log('📊 Filas con nombre:', validRows.length);

        // Headers (first row) - based on what we saw: ID, INGRESO, NOMBRE, TELEFONO, PROPIEDAD, PRODUCTO, NOTAS, OBSERVACIONES, ESTADO
        //                                              0   1       2       3        4         5        6      7             8
        const headers = rawData[0];
        console.log('📋 Headers:', headers);

        // Data rows (skip header)
        const dataRows = validRows.slice(1);
        console.log('📊 Leads a importar:', dataRows.length);

        if (dataRows.length === 0) {
            console.log('⚠️ No hay leads para importar');
            process.exit(0);
        }

        let imported = 0;
        let errors = 0;
        const timestamp = Date.now();

        for (let i = 0; i < dataRows.length; i++) {
            const row = dataRows[i];

            try {
                // Extract values by position
                const nombre = row[2] ? String(row[2]).trim() : '';
                const telefono = row[3] ? String(row[3]).trim() : '';
                const propiedad = row[4] ? String(row[4]).trim() : '';
                const producto = row[5] ? String(row[5]).trim() : '';
                const notas = row[6] ? String(row[6]).trim() : '';
                const observaciones = row[7] ? String(row[7]).trim() : '';

                // Estado from last column with content (column I = index 8)
                let rawEstado = row[8] ? String(row[8]).toUpperCase().trim() : 'SIN_RESPONDER';
                rawEstado = rawEstado.replace(/\s+/g, '_');
                const estado = STATUS_MAP[rawEstado] || STATUS_MAP[rawEstado.replace('_', ' ')] || 'SIN_RESPONDER';

                const leadId = `lead_sig_${timestamp}_${i + 1}`;
                const leadData = {
                    id: i + 1,
                    nombre,
                    telefono,
                    propiedadInteres: propiedad,
                    producto,
                    notas,
                    observaciones,
                    estado,
                    companyId: COMPANY_ID,
                    fechaCreacion: new Date().toISOString(),
                    fechaActualizacion: new Date().toISOString(),
                    source: 'excel_import_2026-01-14'
                };

                await setDoc(doc(db, 'leads', leadId), leadData);
                imported++;

                if (imported % 25 === 0) {
                    console.log(`   ✅ Importados: ${imported}/${dataRows.length}`);
                }
            } catch (err) {
                console.error(`   ⚠️ Error en fila ${i}:`, err.message);
                errors++;
            }
        }

        console.log(`\n════════════════════════════════════════`);
        console.log(`✅ IMPORTACIÓN COMPLETADA`);
        console.log(`   - Importados: ${imported}`);
        console.log(`   - Errores: ${errors}`);
        console.log(`════════════════════════════════════════\n`);

        // Verify
        const q = query(collection(db, 'leads'), where('companyId', '==', COMPANY_ID));
        const snap = await getDocs(q);
        console.log(`📊 Total leads en Firebase: ${snap.size}`);

        // Show status distribution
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
