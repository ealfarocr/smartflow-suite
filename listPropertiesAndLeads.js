/**
 * Script simple para listar propiedades y leads con sus campos de propiedad
 */

import admin from 'firebase-admin';
import fs from 'fs';

const serviceAccount = JSON.parse(
    fs.readFileSync('g:\\Mi unidad\\CLIENTES\\SMARTFLOW SUITE\\smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json', 'utf8')
);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';

async function listData() {
    // Get properties
    const propsSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    console.log('PROPIEDADES EN FIREBASE (' + propsSnap.size + '):');
    propsSnap.docs.forEach(doc => {
        const d = doc.data();
        console.log('  - ' + (d.nombre || d.title || d.name || 'SIN NOMBRE'));
    });

    // Get lead property values - count unique
    const leadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const propValues = {};
    leadsSnap.docs.forEach(doc => {
        const d = doc.data();
        const p = d.propiedad || d.propiedadInteres || '';
        if (p) propValues[p] = (propValues[p] || 0) + 1;
    });

    console.log('\n\nVALORES DE PROPIEDAD EN LEADS (top 20):');
    Object.entries(propValues)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 20)
        .forEach(([name, count]) => {
            console.log('  ' + count + ' - ' + name);
        });

    process.exit(0);
}

listData();
