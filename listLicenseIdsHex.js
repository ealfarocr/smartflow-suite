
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

async function listLicensesHex() {
    console.log("🔍 Listing all license IDs in detail...");
    const licensesRef = collection(db, 'licenses');
    const snapshot = await getDocs(licensesRef);

    snapshot.forEach(doc => {
        const id = doc.id;
        const hex = id.split('').map(c => c.charCodeAt(0).toString(16).padStart(4, '0')).join(' ');
        console.log(`ID: [${id}]`);
        console.log(`Length: ${id.length}`);
        console.log(`Hex: ${hex}`);
        console.log('---');
    });

    process.exit(0);
}

listLicensesHex().catch(e => console.error(e));
