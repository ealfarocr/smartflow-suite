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

// =====================================================
// CANONICAL PROPERTY NAMES (from Excel)
// =====================================================
const CANONICAL_PROPERTIES = [
    'Casa Barrio Dent',
    'Bodega Curridabat',
    'Edificio Apartamentos Curridabat',
    'Bodega San Sebastián',
    'Edificio Apartamentos Zapote',
    'Bodega Cañas',
    'Apartamento Barrio Escalante',
    'Bodega Guácimo Limón',
    'Apartamento Loft Los Yoses',
    'Bodega General',
    'Bodegas Renta Fija',
    'Bodegas Lindora Renta Fija',
    'Bodegas Coyol Gaudi',
    'Busca Propiedades'
];

// =====================================================
// MAPPING: Variations -> Canonical Name
// =====================================================
const NAME_MAPPING = {
    // Exact canonical names (lowercase for comparison)
    'casa barrio dent': 'Casa Barrio Dent',
    'bodega curridabat': 'Bodega Curridabat',
    'bodegas curridabat': 'Bodega Curridabat',  // Variation
    'edificio apartamentos curridabat': 'Edificio Apartamentos Curridabat',
    'bodega san sebastián': 'Bodega San Sebastián',
    'bodega san sebastian': 'Bodega San Sebastián',  // Without accent
    'taller san sebastián': 'Bodega San Sebastián',  // Variation - Taller is same property
    'taller san sebastian': 'Bodega San Sebastián',
    'edificio apartamentos zapote': 'Edificio Apartamentos Zapote',
    'edificio apartmentos zapote': 'Edificio Apartamentos Zapote',  // Typo variation
    'bodega cañas': 'Bodega Cañas',
    'bodega canas': 'Bodega Cañas',  // Without ñ
    'apartamento barrio escalante': 'Apartamento Barrio Escalante',
    'bodega guácimo limón': 'Bodega Guácimo Limón',
    'bodega guácimo limon': 'Bodega Guácimo Limón',
    'bodega guacimo limón': 'Bodega Guácimo Limón',
    'bodega guacimo limon': 'Bodega Guácimo Limón',
    'bodega guácimo': 'Bodega Guácimo Limón',  // Short version
    'bodega guacimo': 'Bodega Guácimo Limón',
    'apartamento loft los yoses': 'Apartamento Loft Los Yoses',
    'apartamento loft': 'Apartamento Loft Los Yoses',  // Short version
    'bodega general': 'Bodega General',
    'general': 'Bodega General',  // Short version
    'bodegas renta fija': 'Bodegas Renta Fija',
    'bodegas lindora renta fija': 'Bodegas Lindora Renta Fija',
    'bodegas coyol gaudi': 'Bodegas Coyol Gaudi',
    'bodega grande coyol': 'Bodegas Coyol Gaudi',  // Variation
    'busca propiedades': 'Busca Propiedades',
    'busca bodega': 'Busca Propiedades',  // Map to general search
    'directo': 'Busca Propiedades',  // Direct inquiries
    'no viene la propiedad el link del anuncio': 'Busca Propiedades'  // Unknown property
};

async function run() {
    console.log('='.repeat(60));
    console.log('STEP 1: Getting current properties from Firebase');
    console.log('='.repeat(60));

    // Get current properties
    const propsSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const currentProps = {};
    propsSnap.docs.forEach(doc => {
        const data = doc.data();
        currentProps[data.name] = { id: doc.id, ...data };
    });

    console.log('Current properties in Firebase:');
    Object.keys(currentProps).forEach(name => console.log(`  - ${name}`));
    console.log('');

    // =====================================================
    // STEP 2: Determine properties to add/delete/rename
    // =====================================================
    console.log('='.repeat(60));
    console.log('STEP 2: Comparing with canonical list');
    console.log('='.repeat(60));

    const currentNames = Object.keys(currentProps).map(n => n.toLowerCase());
    const canonicalLower = CANONICAL_PROPERTIES.map(n => n.toLowerCase());

    // Properties to ADD (in canonical but not in current)
    const toAdd = CANONICAL_PROPERTIES.filter(name =>
        !currentNames.includes(name.toLowerCase())
    );

    // Properties to potentially DELETE (in current but not matching any canonical)
    const toDelete = Object.keys(currentProps).filter(name => {
        const lower = name.toLowerCase();
        // Check if it's a canonical name
        if (canonicalLower.includes(lower)) return false;
        // Check if it's a known variation
        if (NAME_MAPPING[lower]) return false;
        return true;
    });

    console.log('Properties to ADD:', toAdd.length > 0 ? toAdd : 'None');
    console.log('Properties to DELETE:', toDelete.length > 0 ? toDelete : 'None');
    console.log('');

    // =====================================================
    // STEP 3: Add missing properties
    // =====================================================
    if (toAdd.length > 0) {
        console.log('='.repeat(60));
        console.log('STEP 3: Adding missing properties');
        console.log('='.repeat(60));

        for (const name of toAdd) {
            const newProp = {
                name: name,
                companyId: COMPANY_ID,
                type: 'bodega',  // Default type
                status: 'active',
                cantidadLeads: 0,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            const docRef = await db.collection('properties').add(newProp);
            console.log(`  ✓ Added: ${name} (ID: ${docRef.id})`);
            currentProps[name] = { id: docRef.id, ...newProp };
        }
        console.log('');
    }

    // =====================================================
    // STEP 4: Update all leads with normalized property names
    // =====================================================
    console.log('='.repeat(60));
    console.log('STEP 4: Normalizing property names in leads');
    console.log('='.repeat(60));

    const leadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    console.log(`Total leads to process: ${leadsSnap.size}`);

    let updatedCount = 0;
    let skippedCount = 0;
    let unmappedCount = 0;
    const unmappedNames = new Set();
    const batch = db.batch();
    let batchCount = 0;

    for (const doc of leadsSnap.docs) {
        const lead = doc.data();
        const currentProp = (lead.propiedad || '').trim();
        const currentPropLower = currentProp.toLowerCase();

        // Find canonical name
        let canonicalName = null;

        // Direct match with canonical
        if (CANONICAL_PROPERTIES.map(p => p.toLowerCase()).includes(currentPropLower)) {
            canonicalName = CANONICAL_PROPERTIES.find(p => p.toLowerCase() === currentPropLower);
        }
        // Match via mapping
        else if (NAME_MAPPING[currentPropLower]) {
            canonicalName = NAME_MAPPING[currentPropLower];
        }

        if (canonicalName && canonicalName !== currentProp) {
            // Need to update
            batch.update(doc.ref, {
                propiedad: canonicalName,
                updatedAt: new Date().toISOString()
            });
            batchCount++;
            updatedCount++;

            // Commit batch every 400 operations
            if (batchCount >= 400) {
                await batch.commit();
                console.log(`  ... committed batch of ${batchCount} updates`);
                batchCount = 0;
            }
        } else if (canonicalName) {
            skippedCount++;  // Already correct
        } else {
            unmappedCount++;
            unmappedNames.add(currentProp);
        }
    }

    // Commit remaining
    if (batchCount > 0) {
        await batch.commit();
        console.log(`  ... committed final batch of ${batchCount} updates`);
    }

    console.log('');
    console.log(`  ✓ Updated: ${updatedCount} leads`);
    console.log(`  ○ Skipped (already correct): ${skippedCount} leads`);
    console.log(`  ✗ Unmapped: ${unmappedCount} leads`);

    if (unmappedNames.size > 0) {
        console.log('  Unmapped property names:');
        [...unmappedNames].forEach(n => console.log(`    - "${n}"`));
    }
    console.log('');

    // =====================================================
    // STEP 5: Update property lead counts
    // =====================================================
    console.log('='.repeat(60));
    console.log('STEP 5: Updating lead counts per property');
    console.log('='.repeat(60));

    // Re-fetch leads to get updated property names
    const updatedLeadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    // Count leads per canonical property
    const leadCounts = {};
    CANONICAL_PROPERTIES.forEach(p => leadCounts[p] = 0);

    updatedLeadsSnap.docs.forEach(doc => {
        const prop = doc.data().propiedad;
        if (leadCounts.hasOwnProperty(prop)) {
            leadCounts[prop]++;
        }
    });

    // Update properties with counts
    const propsSnap2 = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    let totalLeads = 0;
    for (const doc of propsSnap2.docs) {
        const name = doc.data().name;
        const count = leadCounts[name] || 0;
        totalLeads += count;

        await doc.ref.update({
            cantidadLeads: count,
            updatedAt: new Date().toISOString()
        });
        console.log(`  ${name}: ${count} leads`);
    }

    console.log('');
    console.log('='.repeat(60));
    console.log(`TOTAL LEADS ASSIGNED: ${totalLeads}`);
    console.log('='.repeat(60));

    process.exit(0);
}

run().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
