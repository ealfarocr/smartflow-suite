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

async function run() {
    console.log('='.repeat(60));
    console.log('STEP 1: Creating "Taller San Sebastián" as separate property');
    console.log('='.repeat(60));

    // Check if already exists
    const existingSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .where('name', '==', 'Taller San Sebastián')
        .get();

    let tallerPropId;

    if (existingSnap.empty) {
        // Create new property
        const newProp = {
            name: 'Taller San Sebastián',
            companyId: COMPANY_ID,
            type: 'bodega',
            status: 'active',
            price: 2000000,
            cantidadLeads: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        const docRef = await db.collection('properties').add(newProp);
        tallerPropId = docRef.id;
        console.log(`✓ Created: Taller San Sebastián (ID: ${tallerPropId})`);
    } else {
        tallerPropId = existingSnap.docs[0].id;
        console.log(`○ Already exists: Taller San Sebastián (ID: ${tallerPropId})`);
    }
    console.log('');

    // =====================================================
    // STEP 2: Find leads that should be "Taller San Sebastián"
    // =====================================================
    console.log('='.repeat(60));
    console.log('STEP 2: Finding leads with "Taller San Sebastián" variations');
    console.log('='.repeat(60));

    const leadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    // Find leads that have Taller in their original property name
    // We need to check the raw data - look for "taller" keyword
    const tallerLeads = [];

    for (const doc of leadsSnap.docs) {
        const lead = doc.data();
        const prop = (lead.propiedad || '').toLowerCase();

        // Match "taller san sebastián" variations
        if (prop.includes('taller')) {
            tallerLeads.push({ id: doc.id, ref: doc.ref, currentProp: lead.propiedad });
        }
    }

    console.log(`Found ${tallerLeads.length} leads with "Taller" in property name`);
    tallerLeads.forEach(l => console.log(`  - Lead ${l.id}: "${l.currentProp}"`));
    console.log('');

    // =====================================================
    // STEP 3: Update leads to "Taller San Sebastián"
    // =====================================================
    console.log('='.repeat(60));
    console.log('STEP 3: Reassigning leads to "Taller San Sebastián"');
    console.log('='.repeat(60));

    if (tallerLeads.length > 0) {
        const batch = db.batch();

        for (const lead of tallerLeads) {
            batch.update(lead.ref, {
                propiedad: 'Taller San Sebastián',
                updatedAt: new Date().toISOString()
            });
        }

        await batch.commit();
        console.log(`✓ Updated ${tallerLeads.length} leads to "Taller San Sebastián"`);
    } else {
        // Leads might already be assigned to "Bodega San Sebastián" - need to check original import
        console.log('No leads found with "Taller" keyword.');
        console.log('Checking if any leads were incorrectly merged...');

        // Get the raw lead data to check if any were from Taller
        // Since we don't have the original data, we'll leave this for manual review
    }
    console.log('');

    // =====================================================
    // STEP 4: Update lead counts for both properties
    // =====================================================
    console.log('='.repeat(60));
    console.log('STEP 4: Updating lead counts');
    console.log('='.repeat(60));

    // Count leads per property
    const updatedLeadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const counts = {};
    updatedLeadsSnap.docs.forEach(doc => {
        const prop = doc.data().propiedad;
        counts[prop] = (counts[prop] || 0) + 1;
    });

    // Update all properties with new counts
    const propsSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    for (const doc of propsSnap.docs) {
        const name = doc.data().name;
        const count = counts[name] || 0;
        await doc.ref.update({ cantidadLeads: count });
        console.log(`  ${name}: ${count} leads`);
    }

    console.log('');
    console.log('='.repeat(60));
    console.log('DONE!');
    console.log('='.repeat(60));

    process.exit(0);
}

run().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
