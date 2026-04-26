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

async function check() {
    const props = await db.collection('properties')
        .where('companyId', '==', COMPANY_ID)
        .get();

    console.log('PROPIEDADES DETALLE:');
    console.log('====================');

    props.docs.forEach(doc => {
        const data = doc.data();
        console.log('ID: ' + doc.id);
        console.log('  nombre: "' + (data.nombre || '') + '"');
        console.log('  title: "' + (data.title || '') + '"');
        console.log('  cantidadLeads: ' + (data.cantidadLeads || 0));
        console.log('---');
    });

    process.exit(0);
}

check();
