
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

async function listLicenses() {
    console.log("🔍 Listing all license IDs...");
    const licensesRef = collection(db, 'licenses');
    const snapshot = await getDocs(licensesRef);

    snapshot.forEach(doc => {
        const id = doc.id;
        console.log(`ID: [${id}] (length: ${id.length})`);
    });

    process.exit(0);
}

listLicenses().catch(e => console.error(e));
