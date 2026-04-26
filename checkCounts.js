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

    let total = 0;
    const rows = [];

    props.docs.forEach(doc => {
        const data = doc.data();
        const nombre = data.name || 'SIN NOMBRE';
        const cantidad = data.cantidadLeads || 0;
        total += cantidad;
        rows.push({ nombre, cantidad, id: doc.id });
    });

    rows.sort((a, b) => b.cantidad - a.cantidad);

    let output = 'DETALLE DE PROPIEDADES EN FIREBASE:\n====================================\n\n';
    rows.forEach(r => {
        output += String(r.cantidad).padStart(3) + ' | ' + r.nombre + ' (ID: ' + r.id + ')\n';
    });
    output += '------------------------------------\n';
    output += 'TOTAL: ' + total + ' (de ' + rows.length + ' propiedades)\n';

    fs.writeFileSync('firebase_counts.txt', output);
    console.log('Guardado en firebase_counts.txt');

    process.exit(0);
}

check();
