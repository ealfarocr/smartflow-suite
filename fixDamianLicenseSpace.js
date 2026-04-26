
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, deleteDoc } from 'firebase/firestore';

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

async function fixLicense() {
    const oldId = " HP2304087126";
    const newId = "HP2304087126";

    console.log(`🔍 Fetching legacy license: [${oldId}]`);
    const oldRef = doc(db, 'licenses', oldId);
    const oldSnap = await getDoc(oldRef);

    if (oldSnap.exists()) {
        const data = oldSnap.data();
        console.log("✅ Data found. Migrating to new ID...");

        // Ensure the internal licenseKey matches the NEW ID
        const newData = { ...data, licenseKey: newId };

        const newRef = doc(db, 'licenses', newId);
        await setDoc(newRef, newData);
        console.log(`✅ Created NEW license: [${newId}]`);

        await deleteDoc(oldRef);
        console.log(`✅ Deleted OLD license: [${oldId}]`);

        console.log("🚀 MIGRATION COMPLETE");
    } else {
        console.log("❌ Old license not found. Maybe it was already fixed or searched incorrectly?");
        // Double check if actually has a space
    }

    process.exit(0);
}

fixLicense().catch(e => console.error(e));
