// Script to verify if team members exist in Firebase
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync, writeFileSync } from 'fs';

// Load service account
const serviceAccount = JSON.parse(
    readFileSync('G:/Mi unidad/CLIENTES/SMARTFLOW SUITE/smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json', 'utf8')
);

initializeApp({
    credential: cert(serviceAccount)
});

const db = getFirestore();

const emailsToCheck = [
    'mweston@sp-realestate.net',
    'marcelaorozcobaltodano@gmail.com'
];

let output = '';

function log(msg) {
    console.log(msg);
    output += msg + '\n';
}

async function verifyUsers() {
    log('🔍 Verificando usuarios en Firebase...\n');

    const usersRef = db.collection('users');
    const snapshot = await usersRef.get();

    log(`📊 Total de usuarios en la base de datos: ${snapshot.size}\n`);

    for (const email of emailsToCheck) {
        log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
        log(`📧 Buscando: ${email}`);

        const query = await usersRef.where('email', '==', email).get();

        if (query.empty) {
            log(`   ❌ NO EXISTE en Firebase`);
            log(`   ⚠️ SOLUCIÓN: Agregar como miembro de equipo\n`);
        } else {
            query.forEach(doc => {
                const data = doc.data();
                log(`   ✅ ENCONTRADO`);
                log(`   📋 ID: ${doc.id}`);
                log(`   👤 Nombre: ${data.name || 'N/A'}`);
                log(`   🏢 Company ID: ${data.companyId || 'SIN ASIGNAR'}`);
                log(`   🏷️ Company Name: ${data.companyName || 'N/A'}`);
                log(`   👔 Rol: ${data.role || 'N/A'}`);
                log(`   📅 Último Login: ${data.lastLogin || 'Nunca'}\n`);
            });
        }
    }

    // Also show all users from SIGNATURE REAL ESTATE
    log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    log(`🏢 TODOS LOS USUARIOS DE "SIGNATURE REAL ESTATE":\n`);

    snapshot.forEach(doc => {
        const data = doc.data();
        if (data.companyName && data.companyName.toUpperCase().includes('SIGNATURE')) {
            log(`   - ${data.email} (${data.name || 'Sin nombre'}) - Rol: ${data.role || 'N/A'}`);
        }
    });

    // Write to file
    writeFileSync('verification_results.txt', output, 'utf8');
    console.log('\n✅ Resultados guardados en verification_results.txt');

    process.exit(0);
}

verifyUsers().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
