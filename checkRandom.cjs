const admin = require('firebase-admin');
const serviceAccount = require('g:/Mi unidad/CLIENTES/SMARTFLOW SUITE/smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json');

if (admin.apps.length === 0) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function checkRandomLeads() {
    console.log('Fetching all leads to pick random samples...');
    const snapshot = await db.collection('leads')
        .where('companyId', '==', 'SIGNATURE_REAL_ESTATE_DB_1766105902190')
        .get();

    if (snapshot.empty) {
        console.log('No leads found.');
        return;
    }

    const docs = snapshot.docs;
    console.log(`Total leads found: ${docs.length}`);

    // Pick 5 random
    const samples = [];
    for (let i = 0; i < 5; i++) {
        const randomIndex = Math.floor(Math.random() * docs.length);
        samples.push(docs[randomIndex]);
    }

    let output = '';
    samples.forEach(doc => {
        const data = doc.data();
        output += `--------------------------------------------------\n`;
        output += `NAME: ${data.nombre}\n`;
        output += `PROP: ${data.propiedad}\n`;
        output += `OBS:  "${data.observaciones}"\n`;
        output += `ENERO: "${data.enero2026Info}"\n`;
    });

    console.log(output);
}

checkRandomLeads();
