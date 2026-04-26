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

const sreColors = {
    deep: '#09292A',
    soft: '#114445',
    gold: '#D7BD8A',
    light: '#F4F4F4'
};
const SRE_ID = '181sV7piunwM2nHfKBrTxX4WT30UeWLObRXBHFgwz4x4';

console.log(`Restoring SRE Colors for ID: ${SRE_ID}`);

setDoc(doc(db, 'settings', SRE_ID), { brandColors: sreColors }, { merge: true })
    .then(() => {
        console.log('✅ SRE Colors Restored Successfully!');
        process.exit(0);
    })
    .catch((e) => {
        console.error('❌ Error restoring colors:', e);
        process.exit(1);
    });
