// Quick script to check all licenses in Firebase
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyB0Ncke0gBhFqtZxC_ihdECezqAqSE3kKc",
    authDomain: "smartflow-saas.firebaseapp.com",
    projectId: "smartflow-saas",
    storageBucket: "smartflow-saas.firebasestorage.app",
    messagingSenderId: "120451243451",
    appId: "1:120451243451:web:3e62c89e3e726f6de7bded"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkLicenses() {
    console.log('\\n📦 Checking licenses collection...\\n');

    const licensesSnap = await getDocs(collection(db, 'licenses'));

    console.log(`Total licenses: ${licensesSnap.size}\\n`);

    licensesSnap.docs.forEach((doc, i) => {
        const data = doc.data();
        console.log(`--- License ${i + 1} ---`);
        console.log(`  ID: ${doc.id}`);
        console.log(`  Owner: ${data.ownerName || 'N/A'}`);
        console.log(`  Email: ${data.ownerEmail || 'N/A'}`);
        console.log(`  Plan: ${data.plan || 'N/A'}`);
        console.log(`  Status: ${data.status || 'N/A'}`);
        console.log(`  Source: ${data.source || 'N/A'}`);
        console.log('');
    });

    process.exit(0);
}

checkLicenses().catch(console.error);
