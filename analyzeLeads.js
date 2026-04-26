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

async function analyze() {
    // 1. Get all properties
    const propsSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const propNames = new Set();
    propsSnap.docs.forEach(doc => {
        const name = (doc.data().name || '').toLowerCase().trim();
        if (name) propNames.add(name);
    });

    // 2. Get all leads and their property names
    const leadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const leadPropNames = {};
    leadsSnap.docs.forEach(doc => {
        const prop = (doc.data().propiedad || '').trim();
        if (prop) {
            const key = prop.toLowerCase();
            if (!leadPropNames[key]) {
                leadPropNames[key] = { original: prop, count: 0 };
            }
            leadPropNames[key].count++;
        }
    });

    // 3. Find names in leads that don't match any property
    let unmatchedTotal = 0;
    const unmatched = [];

    Object.entries(leadPropNames).forEach(([key, data]) => {
        if (!propNames.has(key)) {
            unmatched.push({ name: data.original, key, count: data.count });
            unmatchedTotal += data.count;
        }
    });

    // Write output to file
    let output = '';

    output += 'PROPIEDADES EXISTENTES (' + propNames.size + '):\n';
    output += '================================\n';
    [...propNames].sort().forEach(n => output += '  - ' + n + '\n');
    output += '\n';

    output += 'PROPIEDADES EN LEADS SIN MATCH:\n';
    output += '================================\n';

    unmatched.sort((a, b) => b.count - a.count);
    unmatched.forEach(u => {
        output += '  ' + String(u.count).padStart(3) + ' leads - "' + u.name + '"\n';
    });

    output += '\n';
    output += 'TOTAL LEADS SIN MATCH: ' + unmatchedTotal + '\n';
    output += 'TOTAL LEADS: ' + leadsSnap.size + '\n';

    fs.writeFileSync('unmatched_leads.txt', output);
    console.log('Guardado en unmatched_leads.txt');

    process.exit(0);
}

analyze();
