import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import * as fs from 'fs';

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

async function inspectLicenses() {
    console.log("🔍 Fetching Licenses...");
    try {
        const snap = await getDocs(collection(db, 'licenses'));
        const damian = snap.docs.find(d => {
            const data = d.data();
            return JSON.stringify(data).toLowerCase().includes('damian') || JSON.stringify(data).includes('HP2304087126');
        });

        if (damian) {
            console.log("✅ FOUND DAMIAN LICENSE. Writing to audit_out.json...");
            const data = { id: damian.id, ...damian.data() };
            fs.writeFileSync('audit_out.json', JSON.stringify(data, null, 2));
        } else {
            console.log("❌ Damian license NOT found.");
            fs.writeFileSync('audit_out.json', JSON.stringify({ error: "Not Found" }));
        }
    } catch (e) {
        console.error("Error:", e);
    }
    process.exit(0);
}

inspectLicenses();
