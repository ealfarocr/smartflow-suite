import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import dotenv from 'dotenv';
dotenv.config();

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function inspectLeads() {
    console.log('Fetching leads...');
    const snapshot = await getDocs(collection(db, 'leads'));
    const leads = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    console.log(`Total leads: ${leads.length}`);

    const statuses = {};
    leads.forEach(l => {
        const s = l.estado || 'UNDEFINED';
        statuses[s] = (statuses[s] || 0) + 1;
    });

    console.log('Status counts:', statuses);

    const knownStatuses = ['FRIO', 'TIBIO', 'CALIENTE', 'VENTA', 'GANADO', 'DESCARTADO', 'SIN_RESPONDER'];
    const invisibleLeads = leads.filter(l => !knownStatuses.includes(l.estado) && !l.broker);

    if (invisibleLeads.length > 0) {
        console.log('--- POTENTIALLY INVISIBLE LEADS ---');
        invisibleLeads.forEach(l => {
            console.log(`ID: ${l.id}, Name: ${l.nombre}, Status: "${l.estado}"`);
        });
    } else {
        console.log('No leads found with unknown statuses.');

        console.log('--- CHECKING FOR LOWERCASE/MIXED CASE ---');
        leads.forEach(l => {
            if (l.estado && knownStatuses.some(k => k !== l.estado && k.toLowerCase() === l.estado.toLowerCase())) {
                console.log(`Case Warning: ID: ${l.id}, Name: ${l.nombre}, Status: "${l.estado}"`);
            }
        });

        const nuevos = leads.filter(l => l.estado === 'NUEVO');
        if (nuevos.length > 0) {
            console.log('--- DETECTED "NUEVO" STATUS (Not in known list?) ---');
            nuevos.forEach(l => console.log(`ID: ${l.id}, Name: ${l.nombre}, Status: "${l.estado}"`));
        }

        // Check for "Nuevo" specifically (Title case)
        const nuevosTitle = leads.filter(l => l.estado === 'Nuevo');
        if (nuevosTitle.length > 0) {
            console.log('--- DETECTED "Nuevo" STATUS ---');
            nuevosTitle.forEach(l => console.log(`ID: ${l.id}, Name: ${l.nombre}, Status: "${l.estado}"`));
        }
    }
}

inspectLeads().catch(console.error);
