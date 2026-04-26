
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

async function createLicense() {
    const id = "HP2304087126";
    console.log(`🚀 Creating license: [${id}]`);

    const data = {
        licenseKey: id,
        ownerEmail: "damianramirzlaban@gmail.com",
        ownerName: "Damian Ramirez",
        plan: "PRO",
        status: "ACTIVE",
        maxUsers: 1,
        source: "hotmart",
        createdAt: new Date().toISOString()
    };

    try {
        await setDoc(doc(db, 'licenses', id), data);
        console.log("✅ SUCCESS!");
    } catch (e) {
        console.error("❌ FAILED:", e);
    }

    process.exit(0);
}

createLicense().catch(e => console.error(e));
