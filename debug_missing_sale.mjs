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

async function searchData() {
    console.log("🔍 Starting Search for 'Damian'...");

    // 1. Search Users
    console.log("\n--- USERS COLLECTION ---");
    try {
        const usersSnap = await getDocs(collection(db, 'users'));
        let foundUsers = [];
        usersSnap.forEach(doc => {
            const d = doc.data();
            const json = JSON.stringify(d).toLowerCase();
            if (json.includes('damian') || json.includes('hp2304087126')) {
                foundUsers.push({ id: doc.id, ...d });
            }
        });

        if (foundUsers.length > 0) {
            console.log(`✅ Found ${foundUsers.length} matching users:`);
            console.log(JSON.stringify(foundUsers, null, 2));
        } else {
            console.log("❌ No matching users found.");
        }
    } catch (e) {
        console.error("Error searching users:", e.message);
    }

    // 2. Search Licenses
    console.log("\n--- LICENSES COLLECTION ---");
    try {
        const licSnap = await getDocs(collection(db, 'licenses'));
        let foundLics = [];
        licSnap.forEach(doc => {
            const d = doc.data();
            const json = JSON.stringify(d).toLowerCase();
            if (json.includes('damian') || json.includes('hp2304087126')) {
                foundLics.push({ id: doc.id, ...d });
            }
        });

        if (foundLics.length > 0) {
            console.log(`✅ Found ${foundLics.length} matching licenses:`);
            console.log(JSON.stringify(foundLics, null, 2));
        } else {
            console.log("❌ No matching licenses found.");
        }
    } catch (e) {
        console.error("Error searching licenses:", e.message);
    }

    process.exit(0);
}

searchData();
