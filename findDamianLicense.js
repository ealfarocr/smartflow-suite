
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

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

async function findLicense() {
    const targetKey = "HP2304087126";
    console.log(`🔍 Searching for License Key: ${targetKey}...`);

    const licensesRef = collection(db, 'licenses');
    const q = query(licensesRef, where("licenseKey", "==", targetKey));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
        console.log("❌ No license found using 'licenseKey' field.");
        // Try searching by document ID
        console.log("🔍 Searching as document ID...");
        const snapshotById = await getDocs(licensesRef);
        let found = false;
        snapshotById.forEach(doc => {
            if (doc.id === targetKey) {
                console.log("✅ Found license by Document ID!");
                console.log(JSON.stringify(doc.data(), null, 2));
                found = true;
            }
        });
        if (!found) {
            console.log("❌ License NOT FOUND in entire collection.");
        }
    } else {
        querySnapshot.forEach((doc) => {
            console.log("✅ License Found!");
            console.log(`ID: ${doc.id}`);
            console.log(JSON.stringify(doc.data(), null, 2));
        });
    }

    process.exit(0);
}

findLicense().catch(e => console.error(e));
