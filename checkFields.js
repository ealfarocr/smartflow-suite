import admin from 'firebase-admin';
import fs from 'fs';

const serviceAccount = JSON.parse(
    fs.readFileSync('g:\\Mi unidad\\CLIENTES\\SMARTFLOW SUITE\\smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json', 'utf8')
);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function check() {
    // Get first property and show ALL fields
    const doc = await db.collection('properties').doc('1766150190690').get();
    const data = doc.data();

    console.log('TODOS LOS CAMPOS DE UNA PROPIEDAD:');
    console.log('===================================');
    let output = '';
    Object.keys(data).sort().forEach(key => {
        const val = data[key];
        output += key + ': ' + JSON.stringify(val) + '\n';
    });
    fs.writeFileSync('property_fields.txt', output);
    console.log('Guardado en property_fields.txt');

    process.exit(0);
}

check();
