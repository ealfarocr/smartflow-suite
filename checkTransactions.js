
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

async function checkTransactions() {
    console.log("🔍 Checking 'transactions' collection...");
    const txRef = collection(db, 'transactions');
    const snapshot = await getDocs(txRef);

    console.log(`Total Transactions: ${snapshot.size}`);

    snapshot.forEach(doc => {
        console.log(`[${doc.id}]`, JSON.stringify(doc.data(), null, 2));
    });

    process.exit(0);
}

checkTransactions().catch(e => console.error(e));
