/**
 * Script de BORRADO de Leads - SIGNATURE REAL ESTATE
 * Usa Firebase Admin SDK para borrar sin autenticación de usuario
 */

import admin from 'firebase-admin';
import fs from 'fs';

// Cargar credenciales
const serviceAccount = JSON.parse(
    fs.readFileSync('g:\\Mi unidad\\CLIENTES\\SMARTFLOW SUITE\\smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json', 'utf8')
);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';

async function deleteSignatureLeads() {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('   🗑️  BORRADO DE LEADS - SIGNATURE REAL ESTATE');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`   Company ID: ${COMPANY_ID}`);
    console.log('═══════════════════════════════════════════════════════════\n');

    try {
        // Query leads for this company
        const leadsRef = db.collection('leads');
        const snapshot = await leadsRef.where('companyId', '==', COMPANY_ID).get();

        if (snapshot.empty) {
            console.log('✅ No hay leads para borrar.');
            process.exit(0);
        }

        console.log(`📊 Encontrados ${snapshot.size} leads. Procediendo a borrar...\n`);

        // Delete in batches of 400
        const batchSize = 400;
        let batch = db.batch();
        let count = 0;
        let totalDeleted = 0;

        for (const doc of snapshot.docs) {
            batch.delete(doc.ref);
            count++;
            totalDeleted++;

            if (count >= batchSize) {
                await batch.commit();
                console.log(`   🗑️ Borrados ${totalDeleted}...`);
                batch = db.batch();
                count = 0;
            }
        }

        // Commit remaining
        if (count > 0) {
            await batch.commit();
        }

        console.log('\n═══════════════════════════════════════════════════════════');
        console.log(`   ✅ BORRADO COMPLETO: ${totalDeleted} leads eliminados`);
        console.log('═══════════════════════════════════════════════════════════\n');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        process.exit(0);
    }
}

deleteSignatureLeads();
