// checkCurrencySettings.js - Debug script
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyCiMg2tBWGKoLpxSGoGfmOlmVqyN7stIvM",
    authDomain: "smartflow-saas.firebaseapp.com",
    projectId: "smartflow-saas"
};

const db = getFirestore(initializeApp(firebaseConfig));

async function check() {
    const snap = await getDocs(collection(db, 'settings'));
    console.log('\n=== SETTINGS COLLECTION ===');
    snap.forEach(d => {
        const data = d.data();
        console.log('\nID:', d.id);
        console.log('currency:', data.currency || 'NOT SET');
        console.log('exchangeRate:', data.exchangeRate || 'NOT SET');
        console.log('companyName:', data.companyName || '-');
    });
    process.exit(0);
}
check();
