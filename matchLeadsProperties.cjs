// Hacer match de leads con propiedades
const XLSX = require('xlsx');
const fs = require('fs');
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where, doc, updateDoc } = require('firebase/firestore');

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

async function matchLeadsToProperties() {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('   MATCHING LEADS CON PROPIEDADES');
    console.log('═══════════════════════════════════════════════════════════\n');

    // 1. Obtener propiedades
    console.log('📊 Obteniendo propiedades...');
    const propsQ = query(collection(db, 'properties'), where('companyId', '==', COMPANY_ID));
    const propsSnap = await getDocs(propsQ);

    const properties = [];
    propsSnap.forEach(docSnap => {
        const data = docSnap.data();
        properties.push({
            firebaseId: docSnap.id,
            id: data.id,
            nombre: data.nombre || data.name || data.title || '',
            desarrollo: data.desarrollo || ''
        });
    });

    console.log(`   Encontradas: ${properties.length} propiedades\n`);

    // Mostrar propiedades
    console.log('=== PROPIEDADES DISPONIBLES ===');
    properties.forEach((p, i) => {
        console.log(`   ${i + 1}. "${p.nombre}" (ID: ${p.id})`);
    });

    // 2. Leer valores únicos de PROPIEDAD del Excel
    console.log('\n📊 Leyendo propiedades del Excel...');
    const workbook = XLSX.readFile('./leads_signature_new.xlsx');
    const ws = workbook.Sheets['BASE COMPLETA'];
    const rawData = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });

    // Columna PROPIEDAD es índice 6
    const propiedadCol = 6;
    const propiedadesExcel = new Set();

    for (let i = 1; i < rawData.length; i++) {
        const row = rawData[i];
        if (!row || !row[2]) continue; // Sin nombre

        const propText = String(row[propiedadCol] || '').trim();
        if (propText) propiedadesExcel.add(propText);
    }

    console.log(`   Valores únicos en Excel: ${propiedadesExcel.size}`);

    // 3. Crear mapeo
    console.log('\n=== CREANDO MAPEO ===');
    const propMapping = {};

    for (const excelProp of propiedadesExcel) {
        const excelNorm = excelProp.toLowerCase().replace(/[^a-záéíóúñ0-9]/gi, '');

        // Buscar match en propiedades
        let bestMatch = null;
        let bestScore = 0;

        for (const prop of properties) {
            const propNorm = prop.nombre.toLowerCase().replace(/[^a-záéíóúñ0-9]/gi, '');

            // Calcular similitud simple
            if (excelNorm.includes(propNorm) || propNorm.includes(excelNorm)) {
                const score = Math.min(excelNorm.length, propNorm.length);
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = prop;
                }
            }

            // Buscar palabras clave
            const palabrasClave = prop.nombre.toLowerCase().split(/\s+/);
            for (const palabra of palabrasClave) {
                if (palabra.length > 3 && excelNorm.includes(palabra.replace(/[^a-záéíóúñ]/gi, ''))) {
                    const score = palabra.length;
                    if (score > bestScore) {
                        bestScore = score;
                        bestMatch = prop;
                    }
                }
            }
        }

        if (bestMatch) {
            propMapping[excelProp] = {
                propertyId: bestMatch.id,
                firebaseId: bestMatch.firebaseId,
                nombre: bestMatch.nombre
            };
            console.log(`   ✅ "${excelProp}" → "${bestMatch.nombre}"`);
        } else {
            propMapping[excelProp] = null;
            console.log(`   ❌ "${excelProp}" → SIN MATCH`);
        }
    }

    // Guardar mapeo para revisión
    fs.writeFileSync('property_mapping.json', JSON.stringify(propMapping, null, 2), 'utf8');
    console.log('\n💾 Mapeo guardado en property_mapping.json');

    // 4. Actualizar leads
    console.log('\n📊 Actualizando leads...');
    const leadsQ = query(collection(db, 'leads'), where('companyId', '==', COMPANY_ID));
    const leadsSnap = await getDocs(leadsQ);

    let updated = 0;
    let noMatch = 0;

    for (const leadDoc of leadsSnap.docs) {
        const leadData = leadDoc.data();
        const propInteres = leadData.propiedadInteres || '';

        if (!propInteres) {
            noMatch++;
            continue;
        }

        const mapping = propMapping[propInteres];
        if (mapping) {
            await updateDoc(doc(db, 'leads', leadDoc.id), {
                propertyId: mapping.propertyId,
                propertyName: mapping.nombre
            });
            updated++;

            if (updated % 25 === 0) {
                console.log(`   Actualizados: ${updated}`);
            }
        } else {
            noMatch++;
        }
    }

    console.log(`\n════════════════════════════════════════`);
    console.log(`✅ ACTUALIZACIÓN COMPLETADA`);
    console.log(`   - Leads actualizados: ${updated}`);
    console.log(`   - Sin match de propiedad: ${noMatch}`);
    console.log(`════════════════════════════════════════\n`);

    process.exit(0);
}

matchLeadsToProperties().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
