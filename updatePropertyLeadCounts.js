/**
 * Script de matching EXACTO basado en la lista de propiedades del usuario
 * Mapea todas las variaciones del Excel a las 11 propiedades en Firebase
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

// MAPPING de variaciones del Excel -> Nombre oficial de propiedad en Firebase
const PROPERTY_ALIASES = {
    // Bodega San Sebastián
    'bodega san sebastian': 'Bodega San Sebastián',
    'bodega san sebastián': 'Bodega San Sebastián',
    'taller san sebastian': 'Bodega San Sebastián',  // Taller is part of San Sebastian
    'taller san sebastián': 'Bodega San Sebastián',

    // Edificio Apartamentos Curridabat
    'edificio apartamentos curridabat': 'Edificio Apartamentos Curridabat',
    'edificio apartmentos curridabat': 'Edificio Apartamentos Curridabat', // typo fix

    // Bodega Curridabat
    'bodega curridabat': 'Bodega Curridabat',
    'bodegas curridabat': 'Bodega Curridabat', // plural

    // Bodega Guácimo Limón
    'bodega guacimo limon': 'Bodega Guácimo Limón',
    'bodega guácimo limón': 'Bodega Guácimo Limón',
    'bodega guacimo': 'Bodega Guácimo Limón',
    'bodega guácimo': 'Bodega Guácimo Limón',

    // Bodega General
    'bodega general': 'Bodega General',
    'general': 'Bodega General',

    // Edificio Apartamentos Zapote
    'edificio apartamentos zapote': 'Edificio Apartamentos Zapote',
    'edificio apartmentos zapote': 'Edificio Apartamentos Zapote', // typo fix

    // Casa Barrio Dent
    'casa barrio dent': 'Casa Barrio Dent',

    // Bodega Cañas
    'bodega canas': 'Bodega Cañas',
    'bodega cañas': 'Bodega Cañas',

    // Apartamento Barrio Escalante
    'apartamento barrio escalante': 'Apartamento Barrio Escalante',

    // Apartamento Loft Los Yoses
    'apartamento loft los yoses': 'Apartamento Loft Los Yoses',
    'apartamento loft': 'Apartamento Loft Los Yoses',

    // Bodegas Renta Fija (mapear a General o crear?)
    'bodegas renta fija': 'Bodega General',
    'bodegas lindora renta fija': 'Bodega General',

    // Bodegas Coyol Gaudi
    'bodegas coyol gaudi': 'Bodega General',
    'bodega grande coyol': 'Bodega General',

    // Valores especiales - asignar a BUSCA BODEGA
    'directo': 'BUSCA BODEGA',
    'busca bodega': 'BUSCA BODEGA',
    'no viene la propiedad el link del anuncio': 'BUSCA BODEGA',
    'no indica': 'BUSCA BODEGA',
};

function normalizePropertyName(name) {
    if (!name) return null;
    return name.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // Remove accents for comparison
        .trim();
}

function matchProperty(leadPropValue, properties) {
    if (!leadPropValue) return null;

    const normalized = normalizePropertyName(leadPropValue);

    // Try direct alias match
    for (const [alias, officialName] of Object.entries(PROPERTY_ALIASES)) {
        const normalizedAlias = normalizePropertyName(alias);
        if (normalized === normalizedAlias || normalized.includes(normalizedAlias) || normalizedAlias.includes(normalized)) {
            if (officialName === null) return null; // Explícitamente no asignar
            return properties.find(p => p.nombre === officialName);
        }
    }

    // Try fuzzy match against property names
    for (const prop of properties) {
        const propNorm = normalizePropertyName(prop.nombre);
        if (normalized.includes(propNorm) || propNorm.includes(normalized)) {
            return prop;
        }
    }

    return null;
}

async function updateCounts() {
    console.log('=== RECALCULANDO CONTEOS CON MATCHING EXACTO ===\n');

    // Get properties
    const propsSnap = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    const properties = propsSnap.docs.map(doc => ({
        id: doc.id,
        nombre: doc.data().name || doc.data().nombre || doc.data().title || '',
        currentCount: doc.data().cantidadLeads || 0
    }));

    console.log('PROPIEDADES EN FIREBASE (' + properties.length + '):');
    properties.forEach(p => console.log('  - ' + p.nombre + ' (actual: ' + p.currentCount + ')'));

    // Get leads
    const leadsSnap = await db.collection('leads')
        .where('companyId', '==', COMPANY_ID)
        .get();

    console.log('\nTOTAL LEADS: ' + leadsSnap.size);

    // Count
    const counts = {};
    properties.forEach(p => counts[p.id] = 0);

    let matched = 0;
    let unmatched = 0;
    const unmatchedValues = {};

    leadsSnap.docs.forEach(doc => {
        const data = doc.data();
        const propVal = data.propiedad || data.propiedadInteres || '';

        const matchedProp = matchProperty(propVal, properties);

        if (matchedProp) {
            counts[matchedProp.id]++;
            matched++;
        } else if (propVal) {
            unmatched++;
            unmatchedValues[propVal] = (unmatchedValues[propVal] || 0) + 1;
        }
    });

    console.log('\n=== RESULTADOS ===');
    console.log('Leads asignados: ' + matched);
    console.log('Leads sin asignar: ' + unmatched);

    if (Object.keys(unmatchedValues).length > 0) {
        console.log('\nValores SIN MATCH:');
        Object.entries(unmatchedValues)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 20)
            .forEach(([v, c]) => console.log('  ' + c + 'x "' + v + '"'));
    }

    // Update Firebase
    console.log('\n=== ACTUALIZANDO PROPIEDADES ===');
    const batch = db.batch();
    let updated = 0;

    for (const prop of properties) {
        const newCount = counts[prop.id] || 0;
        if (newCount !== prop.currentCount) {
            batch.update(db.collection('properties').doc(prop.id), { cantidadLeads: newCount });
            console.log(prop.nombre + ': ' + prop.currentCount + ' -> ' + newCount);
            updated++;
        } else {
            console.log(prop.nombre + ': ' + newCount + ' (sin cambios)');
        }
    }

    if (updated > 0) {
        await batch.commit();
        console.log('\n' + updated + ' propiedades actualizadas!');
    } else {
        console.log('\nTodos los conteos ya estaban correctos.');
    }

    // Print summary
    console.log('\n=== CONTEOS FINALES ===');
    const total = properties.reduce((sum, p) => sum + (counts[p.id] || 0), 0);
    properties
        .map(p => ({ ...p, count: counts[p.id] || 0 }))
        .sort((a, b) => b.count - a.count)
        .forEach(p => console.log(p.count.toString().padStart(3) + ' | ' + p.nombre));
    console.log('────────────');
    console.log(total.toString().padStart(3) + ' | TOTAL ASIGNADOS');
    console.log((leadsSnap.size - total).toString().padStart(3) + ' | SIN ASIGNAR');

    process.exit(0);
}

updateCounts();
