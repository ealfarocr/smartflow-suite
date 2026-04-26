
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

const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';

async function verify() {
    try {
        const leadsRef = collection(db, 'leads');
        const q = query(leadsRef, where('companyId', '==', COMPANY_ID));
        const snap = await getDocs(q);
        console.log(`COUNT_RESULT: ${snap.size}`);
    } catch (e) {
        console.error('ERROR CODE:', e.code);
        console.error('ERROR MESSAGE:', e.message);
    } finally {
        // Force exit to ensure script terminates
        process.exit(0);
    }
}

verify();
