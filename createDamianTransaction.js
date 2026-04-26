
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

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

async function createTransaction() {
    const txId = "HP2304087126_TX";
    console.log(`🚀 Creating transaction record: [${txId}]`);

    const data = {
        transactionId: "HP2304087126",
        customer: "Damian Ramirez",
        email: "damianramirzlaban@gmail.com",
        plan: "pro",
        amount: 97,
        currency: "USD",
        status: "completed",
        type: "purchase",
        date: new Date().toISOString(),
        source: "hotmart"
    };

    try {
        await setDoc(doc(db, 'transactions', txId), data);
        console.log("✅ SUCCESS! Transaction created.");
    } catch (e) {
        console.error("❌ FAILED:", e);
    }

    process.exit(0);
}

createTransaction().catch(e => console.error(e));
