const admin = require('firebase-admin');
const serviceAccount = require('g:/Mi unidad/CLIENTES/SMARTFLOW SUITE/smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

const fs = require('fs');

async function checkLead() {
    console.log('Searching for Manuel Castro...');
    const snapshot = await db.collection('leads')
        .where('nombre', '==', 'Manuel Castro')
        .get();

    let output = '';
    if (snapshot.empty) {
        output = 'No matching documents.';
    } else {
        snapshot.forEach(doc => {
            const data = doc.data();
            output += `ID: ${doc.id}\n`;
            output += `OBSERVACIONES: "${data.observaciones}"\n`;
            output += `ENERO INFO: "${data.enero2026Info}"\n`;
            output += `PROPIEDAD: "${data.propiedad}"\n`;
        });
    }
    fs.writeFileSync('manuel_check.txt', output);
    console.log('Done writing to manuel_check.txt');
}

checkLead();
