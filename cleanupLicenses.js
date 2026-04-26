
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

async function cleanupAllLicenses() {
    console.log("🧹 STARTING GLOBAL LICENSE CLEANUP...");
    const licensesRef = collection(db, 'licenses');
    const snapshot = await getDocs(licensesRef);

    let count = 0;

    for (const d of snapshot.docs) {
        const id = d.id;
        const trimmedId = id.trim();

        if (id !== trimmedId) {
            console.log(`⚠️ Malformed ID detected: [${id}] (Length: ${id.length})`);
            console.log(`👉 Trimming to: [${trimmedId}] (Length: ${trimmedId.length})`);

            const data = d.data();
            const newRef = doc(db, 'licenses', trimmedId);
            const oldRef = doc(db, 'licenses', id);

            // 1. Save new
            await setDoc(newRef, { ...data, licenseKey: trimmedId });
            console.log(`✅ Created clean document [${trimmedId}]`);

            // 2. Delete old
            await deleteDoc(oldRef);
            console.log(`✅ Deleted malformed document [${id}]`);

            count++;
        }
    }

    console.log(`\n✨ Finished. Cleaned up ${count} licenses.`);
    process.exit(0);
}

cleanupAllLicenses().catch(e => console.error(e));
