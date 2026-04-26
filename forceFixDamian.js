
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, deleteDoc, setDoc } from 'firebase/firestore';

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

async function forceFix() {
    const targetKey = "HP2304087126";
    const licensesRef = collection(db, 'licenses');
    const snapshot = await getDocs(licensesRef);

    let baseData = null;

    console.log("🛠️ Starting Force Fix...");

    for (const d of snapshot.docs) {
        const id = d.id;
        if (id.trim() === targetKey) {
            console.log(`🗑️ Found matching record: [${id}]. Deleting...`);
            if (!baseData) baseData = d.data();
            await deleteDoc(doc(db, 'licenses', id));
        }
    }

    if (baseData) {
        console.log(`✨ Recreating CLEAN license: [${targetKey}]`);
        // Force the internal fields to be clean too
        const cleanData = {
            ...baseData,
            licenseKey: targetKey,
            status: 'ACTIVE' // Reset to ACTIVE just in case it was partially used
        };
        // Remove tracking if we want to give him a fresh start
        delete cleanData.activatedAt;
        delete cleanData.activatedBy;

        await setDoc(doc(db, 'licenses', targetKey), cleanData);
        console.log("✅ DONE! License is now clean and ACTIVE.");
    } else {
        console.log("❌ Could not find any variant of the license to fix.");
    }

    process.exit(0);
}

forceFix().catch(e => console.error(e));
