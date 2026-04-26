// Corregir el campo propiedad en los leads para que haga match con properties.name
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

async function fixPropertyField() {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('   CORRIGIENDO CAMPO PROPIEDAD EN LEADS');
    console.log('═══════════════════════════════════════════════════════════\n');

    // 1. Obtener todas las propiedades para hacer matching
    console.log('📊 Obteniendo propiedades...');
    const propsQ = query(collection(db, 'properties'), where('companyId', '==', COMPANY_ID));
    const propsSnap = await getDocs(propsQ);

    const properties = [];
    propsSnap.forEach(docSnap => {
        const data = docSnap.data();
        properties.push({
            id: docSnap.id,
            name: data.nombre || data.name || '',
            salePrice: data.salePrice || data.rentPrice || 0,
            saleCommission: data.saleCommission || data.rentCommission || 0
        });
    });

    console.log(`   Propiedades encontradas: ${properties.length}\n`);
    properties.forEach(p => console.log(`   - "${p.name}" (Precio: ${p.salePrice}, Comisión: ${p.saleCommission})`));

    // Crear mapeo de texto de Excel a nombre exacto de propiedad
    const propertyMapping = {
        'Edificio Apartamentos Curridabat': 'Edificio Apartamentos Curridabat',
        'Bodega San Sebastián': 'Bodega San Sebastián',
        'Bodega San Sebastian': 'Bodega San Sebastián',
        'Bodega General': 'Bodega General',
        'Bodega Curridabat': 'Bodega Curridabat',
        'Bodega Guácimo Limón': 'Bodega Guácimo Limón',
        'Bodega Guacimo Limon': 'Bodega Guácimo Limón',
        'Bodega Cañas': 'Bodega Cañas',
        'Bodega Canas': 'Bodega Cañas',
        'Casa Barrio Dent': 'Casa Barrio Dent',
        'Edificio Apartamentos Zapote': 'Edificio Apartamentos Zapote',
        'Apartamento Barrio Escalante': 'Apartamento Barrio Escalante',
        'Apartamento Loft Los Yoses': 'Apartamento Loft Los Yoses',
        'Busca Bodega': null, // No match específico
        'Bodega grande Coyol': null // No match específico
    };

    // 2. Obtener todos los leads
    console.log('\n📊 Obteniendo leads...');
    const leadsQ = query(collection(db, 'leads'), where('companyId', '==', COMPANY_ID));
    const leadsSnap = await getDocs(leadsQ);

    console.log(`   Leads encontrados: ${leadsSnap.size}\n`);

    let updated = 0;
    let noMatch = 0;

    for (const leadDoc of leadsSnap.docs) {
        const leadData = leadDoc.data();

        // El campo puede estar en propiedadInteres o propiedad
        const propText = leadData.propiedadInteres || leadData.propiedad || '';

        if (!propText) {
            noMatch++;
            continue;
        }

        // Buscar match exacto primero
        let matchedPropertyName = propertyMapping[propText];

        // Si no hay match exacto, buscar parcialmente
        if (!matchedPropertyName) {
            for (const prop of properties) {
                const propNameLower = prop.name.toLowerCase();
                const propTextLower = propText.toLowerCase();

                // Buscar coincidencia parcial
                if (propTextLower.includes(propNameLower) || propNameLower.includes(propTextLower)) {
                    matchedPropertyName = prop.name;
                    break;
                }

                // Buscar palabras clave
                const keywords = prop.name.toLowerCase().split(/\s+/);
                for (const keyword of keywords) {
                    if (keyword.length > 4 && propTextLower.includes(keyword)) {
                        matchedPropertyName = prop.name;
                        break;
                    }
                }
                if (matchedPropertyName) break;
            }
        }

        if (matchedPropertyName) {
            // Encontrar la propiedad para obtener precio y comisión
            const matchedProp = properties.find(p => p.name === matchedPropertyName);

            const updateData = {
                propiedad: matchedPropertyName,  // Campo correcto que el UI espera
            };

            // Agregar precio y comisión de la propiedad si el lead no los tiene
            if (matchedProp) {
                if (!leadData.precio || leadData.precio === 0) {
                    updateData.precio = matchedProp.salePrice;
                }
                if (!leadData.comision || leadData.comision === 0) {
                    updateData.comision = matchedProp.saleCommission;
                }
            }

            await updateDoc(doc(db, 'leads', leadDoc.id), updateData);
            updated++;

            if (updated % 25 === 0) {
                console.log(`   Actualizados: ${updated}`);
            }
        } else {
            noMatch++;
        }
    }

    console.log(`\n════════════════════════════════════════`);
    console.log(`✅ CORRECCIÓN COMPLETADA`);
    console.log(`   - Leads actualizados: ${updated}`);
    console.log(`   - Sin match: ${noMatch}`);
    console.log(`════════════════════════════════════════\n`);

    process.exit(0);
}

fixPropertyField().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
