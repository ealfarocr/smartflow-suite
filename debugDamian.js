
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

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

async function inspectData() {
    console.log("🔍 INSPECTING FIREBASE DATA...\n");

    const usersRef = collection(db, 'users');
    const licensesRef = collection(db, 'licenses');

    const [usersSnap, licensesSnap] = await Promise.all([
        getDocs(usersRef),
        getDocs(licensesRef)
    ]);

    console.log('--- USERS ---');
    usersSnap.forEach(doc => {
        const d = doc.data();
        const id = doc.id;
        const name = (d.name || '').toLowerCase();
        const email = (d.email || '').toLowerCase();
        const company = (d.companyName || '').toLowerCase();

        // Check for Damian or Trial
        if (name.includes('damian') || email.includes('damian') ||
            name.includes('prueba') || email.includes('prueba') ||
            company.includes('prueba')) {
            console.log(`[USER] ID: ${id}`);
            console.log(JSON.stringify(d, null, 2));
            console.log('-----------------------------------');
        }
    });

    console.log('\n--- LICENSES ---');
    licensesSnap.forEach(doc => {
        const d = doc.data();
        const id = doc.id;
        // Check for Damian
        const raw = JSON.stringify(d).toLowerCase();
        if (raw.includes('damian') || raw.includes('prueba')) {
            console.log(`[LICENSE] ID: ${id}`);
            console.log(JSON.stringify(d, null, 2));
            console.log('-----------------------------------');
        }
    });

    // Also verify how many items total in licenses
    console.log(`\nTotal Users: ${usersSnap.size}`);
    console.log(`Total Licenses (collection): ${licensesSnap.size}`);

    process.exit(0);
}

inspectData().catch(e => console.error(e));
