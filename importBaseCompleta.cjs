// Importación desde la hoja "BASE COMPLETA" usando Admin SDK (Service Account)
const XLSX = require('xlsx');
const admin = require('firebase-admin');
const path = require('path');

// Ruta al Service Account Key
// NOTA: Usamos ruta absoluta verificada
const serviceAccountPath = 'g:/Mi unidad/CLIENTES/SMARTFLOW SUITE/smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json';

try {
    const serviceAccount = require(serviceAccountPath);
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
} catch (e) {
    console.error('❌ Error cargando Service Account:', e.message);
    process.exit(1);
}

const db = admin.firestore();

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

async function clearExistingLeads() {
    console.log('🗑️ Limpiando leads existentes...');
    // Admin SDK syntax
    const leadsRef = db.collection('leads');
    const q = leadsRef.where('companyId', '==', COMPANY_ID);
    const snap = await q.get();

    if (snap.empty) {
        console.log('   No hay leads para eliminar.');
        return;
    }

    const batchSize = 400; // Firestore batch limit is 500
    let batch = db.batch();
    let count = 0;
    let totalDeleted = 0;

    for (const doc of snap.docs) {
        batch.delete(doc.ref);
        count++;

        if (count >= batchSize) {
            await batch.commit();
            batch = db.batch();
            totalDeleted += count;
            count = 0;
            process.stdout.write('.');
        }
    }

    if (count > 0) {
        await batch.commit();
        totalDeleted += count;
    }

    console.log(`\n   Eliminados: ${totalDeleted} leads\n`);
}

async function main() {
    console.log('\n═══════════════════════════════════════════════════════════');
    console.log('   IMPORTANDO LEADS (ADMIN SDK) DESDE "BASE COMPLETA"');
    console.log('═══════════════════════════════════════════════════════════\n');

    try {
        const workbook = XLSX.readFile('./leads_signature_new.xlsx');

        console.log('📁 Hojas disponibles:', workbook.SheetNames);

        // Buscar la hoja BASE COMPLETA
        const targetSheet = workbook.SheetNames.find(name =>
            name.toUpperCase().includes('BASE') || name.toUpperCase().includes('COMPLETA')
        );

        if (!targetSheet) {
            console.log('❌ No se encontró la hoja "BASE COMPLETA"');
            console.log('   Hojas disponibles:', workbook.SheetNames);
            process.exit(1);
        }

        console.log(`✅ Usando hoja: "${targetSheet}"\n`);

        const ws = workbook.Sheets[targetSheet];
        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

        // Headers
        const headers = rawData[0];
        console.log('📋 Headers:', headers);

        // Mapear columnas
        const colMap = {};
        headers.forEach((h, idx) => {
            const hUp = String(h || '').toUpperCase().trim();
            if (hUp.includes('INGRESO') || hUp.includes('FECHA')) colMap.fecha = idx;
            if (hUp.includes('NOMBRE') && !hUp.includes('EMPRESA')) colMap.nombre = idx;
            if (hUp.includes('EMPRESA')) colMap.empresa = idx;
            if (hUp.includes('TELEFONO') || hUp.includes('TEL')) colMap.telefono = idx;
            if (hUp.includes('EMAIL') || hUp.includes('CORREO')) colMap.email = idx;
            if (hUp.includes('PROPIEDAD')) colMap.propiedad = idx;
            if (hUp.includes('OBSERV') || hUp.includes('COMENTARIO')) colMap.observaciones = idx;
            if (hUp.includes('ENERO') || hUp.includes('2026')) colMap.enero2026Info = idx;
            if (hUp.includes('ESTADO')) colMap.estado = idx;
        });

        // Relative fix logic:
        // Force verify/set Enero (Prop + 1) and Observaciones (Prop + 2)
        if (colMap.propiedad !== undefined) {
            console.log(`ℹ️ Usando Propiedad (Index ${colMap.propiedad}) como ancla.`);

            // Force verify/set Enero (Prop + 1)
            const idxEnero = colMap.propiedad + 1;
            // Always overwrite because we trust the layout: Prop > Enero > Obs
            if (!colMap.enero2026Info || colMap.enero2026Info !== idxEnero) {
                console.log(`⚠️ Forzando Enero-2026 al índice ${idxEnero} (Propiedad + 1)`);
                colMap.enero2026Info = idxEnero;
            }

            // Force verify/set Observaciones (Prop + 2)
            const idxObs = colMap.propiedad + 2;
            if (!colMap.observaciones || colMap.observaciones !== idxObs) {
                console.log(`⚠️ Forzando Observaciones al índice ${idxObs} (Propiedad + 2)`);
                colMap.observaciones = idxObs;
            }
        }

        console.log('📌 Mapeo de columnas FINAL:', colMap);

        // Limpiar leads existentes
        await clearExistingLeads();

        // Procesar
        let imported = 0;
        let skipped = 0;
        const timestamp = Date.now();

        // Batch writes for speed
        let batch = db.batch();
        let batchCount = 0;

        for (let i = 1; i < rawData.length; i++) {
            const row = rawData[i];

            // Debug Manuel Castro
            const isManuel = row.some(cell => String(cell).includes('Manuel Castro'));

            if (!row || row.length === 0) {
                skipped++;
                continue;
            }

            const nombre = String(row[colMap.nombre] || '').trim();
            const telefono = String(row[colMap.telefono] || '').trim();

            if (!nombre && !telefono) {
                skipped++;
                continue;
            }

            let rawEstado = String(row[colMap.estado] || 'SIN_RESPONDER').toUpperCase().trim();
            rawEstado = rawEstado.replace(/\s+/g, ' ');
            const estado = STATUS_MAP[rawEstado] || STATUS_MAP[rawEstado.replace(' ', '_')] || 'SIN_RESPONDER';

            const leadId = `lead_sig_${timestamp}_${imported + 1}`;

            // Extract observations and Enero info for debug
            const obsVal = colMap.observaciones !== undefined ? String(row[colMap.observaciones] || '').trim() : '';
            const eneroVal = colMap.enero2026Info !== undefined ? String(row[colMap.enero2026Info] || '').trim() : '';

            if (isManuel || imported < 2) {
                console.log(`🔎 CHECK: ${nombre} | Prop: ${row[colMap.propiedad]} | Enero: ${eneroVal} | Obs: ${obsVal}`);
            }

            const leadData = {
                id: imported + 1,
                nombre: nombre,
                empresa: String(row[colMap.empresa] || '').trim(),
                telefono: telefono,
                email: String(row[colMap.email] || '').trim(),
                propiedad: String(row[colMap.propiedad] || '').trim(), // FIXED: propiedad, not propiedadInteres
                observaciones: obsVal,
                enero2026Info: eneroVal,
                estado: estado,
                companyId: COMPANY_ID,
                fechaCreacion: new Date().toISOString(),
                fechaActualizacion: new Date().toISOString(),
                source: 'excel_import_admin_2026-01-14'
            };

            const docRef = db.collection('leads').doc(leadId);
            batch.set(docRef, leadData);
            batchCount++;
            imported++;

            if (batchCount >= 400) {
                await batch.commit();
                batch = db.batch();
                batchCount = 0;
                process.stdout.write(`+${imported} `);
            }
        }

        if (batchCount > 0) {
            await batch.commit();
        }

        console.log(`\n════════════════════════════════════════`);
        console.log(`✅ IMPORTACIÓN COMPLETADA`);
        console.log(`   - Importados: ${imported}`);
        console.log(`   - Saltados: ${skipped}`);
        console.log(`════════════════════════════════════════\n`);

        // Verificar
        const snap = await db.collection('leads').where('companyId', '==', COMPANY_ID).get();
        console.log(`📊 Total leads en Firebase: ${snap.size}`);

        const statusCount = {};
        snap.forEach(d => {
            const e = d.data().estado || 'UNKNOWN';
            statusCount[e] = (statusCount[e] || 0) + 1;
        });
        console.log('📊 Distribución por estado:', statusCount);

    } catch (error) {
        console.error('❌ ERROR:', error);
    } finally {
        process.exit(0);
    }
}

main();
