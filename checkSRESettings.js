import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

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

const SRE_ID = '1nYjpLsf_reC8T1ieev6217G2vXkZnW0o-7jizdxIRKE';

async function checkSettings() {
    console.log(`🔍 Checking Settings for ID: ${SRE_ID}`);
    const docRef = doc(db, 'settings', SRE_ID);
    const snap = await getDoc(docRef);

    if (snap.exists()) {
        const data = snap.data();
        console.log("✅ DATA FOUND:");
        console.log("Colors:", data.brandColors);
        console.log("Has Logo:", !!data.companyLogo);
    } else {
        console.error("❌ NO SETTINGS DOCUMENT FOUND.");
    }
    process.exit(0);
}

checkSettings();
