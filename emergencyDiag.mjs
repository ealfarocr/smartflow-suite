// Emergency diagnostic - check all data in Firebase - WRITE TO FILE
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync, writeFileSync } from 'fs';

const serviceAccount = JSON.parse(
    readFileSync('G:/Mi unidad/CLIENTES/SMARTFLOW SUITE/smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json', 'utf8')
);

initializeApp({
    credential: cert(serviceAccount)
});

const db = getFirestore();

let output = '';
function log(msg) {
    console.log(msg);
    output += msg + '\n';
}

async function diagnose() {
    log('🚨 DIAGNÓSTICO DE EMERGENCIA');
    log('Hora: ' + new Date().toISOString());
    log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Check users collection
    const users = await db.collection('users').get();
    log(`📊 USUARIOS: ${users.size} documentos\n`);

    // List all users with isClient flag
    let clientCount = 0;
    users.forEach(doc => {
        const data = doc.data();
        const isClient = data.isClient === true;
        if (isClient) clientCount++;
        log(`${isClient ? '🏢' : '👤'} ${data.email || doc.id}`);
        log(`   isClient: ${data.isClient}`);
        log(`   companyName: ${data.companyName || 'N/A'}`);
        log(`   role: ${data.role || 'N/A'}\n`);
    });

    log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    log('📈 RESUMEN:');
    log(`   Total usuarios: ${users.size}`);
    log(`   Clientes (isClient=true): ${clientCount}`);
    log(`   Miembros de equipo: ${users.size - clientCount}`);

    // Check licenses collection
    const licenses = await db.collection('licenses').get();
    log(`\n📜 LICENCIAS: ${licenses.size} documentos`);
    licenses.forEach(doc => {
        const data = doc.data();
        log(`   - ${doc.id}: ${data.email || data.companyName || 'sin info'}`);
    });

    writeFileSync('emergency_diag.txt', output, 'utf8');
    console.log('\n✅ Guardado en emergency_diag.txt');

    process.exit(0);
}

diagnose().catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
