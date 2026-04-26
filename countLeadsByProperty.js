/**
 * Script para contar leads por propiedad y hacer match con propiedades existentes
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

async function analyzeLeadsAndProperties() {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('   📊 ANÁLISIS DE LEADS Y PROPIEDADES');
    console.log('═══════════════════════════════════════════════════════════\n');

    // 1. Get all leads
    const leadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    console.log(`Total leads: ${leadsSnap.size}\n`);

    // Count leads by property name
    const leadsByProperty = {};
    leadsSnap.docs.forEach(doc => {
        const data = doc.data();
        const propName = data.propiedad || data.propiedadInteres || 'Sin Asignar';
        leadsByProperty[propName] = (leadsByProperty[propName] || 0) + 1;
    });

    console.log('LEADS POR NOMBRE DE PROPIEDAD (del Excel):');
    console.log('────────────────────────────────────────────');
    Object.entries(leadsByProperty)
        .sort((a, b) => b[1] - a[1])
        .forEach(([prop, count]) => {
            console.log(`  ${count.toString().padStart(3)} │ ${prop}`);
        });

    // 2. Get all properties
    console.log('\n\nPROPIEDADES EN FIREBASE:');
    console.log('────────────────────────────────────────────');
    const propsSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const properties = [];
    propsSnap.docs.forEach(doc => {
        const data = doc.data();
        properties.push({
            id: doc.id,
            nombre: data.nombre || data.title || data.name || 'Sin Nombre',
            cantidadLeads: data.cantidadLeads || 0
        });
    });

    properties.sort((a, b) => b.cantidadLeads - a.cantidadLeads);
    properties.forEach(p => {
        console.log(`  ${p.cantidadLeads.toString().padStart(3)} │ ${p.nombre} (${p.id})`);
    });

    // 3. Match analysis
    console.log('\n\n═══════════════════════════════════════════════════════════');
    console.log('   🔗 MATCHING POTENCIAL');
    console.log('═══════════════════════════════════════════════════════════\n');

    const leadPropNames = Object.keys(leadsByProperty).filter(n => n !== 'Sin Asignar');

    leadPropNames.forEach(leadProp => {
        const leadPropLower = leadProp.toLowerCase();
        const matchedProp = properties.find(p =>
            p.nombre.toLowerCase().includes(leadPropLower) ||
            leadPropLower.includes(p.nombre.toLowerCase())
        );

        if (matchedProp) {
            console.log(`✅ "${leadProp}" → "${matchedProp.nombre}"`);
        } else {
            console.log(`❌ "${leadProp}" → NO MATCH ENCONTRADO`);
        }
    });

    process.exit(0);
}

analyzeLeadsAndProperties();
