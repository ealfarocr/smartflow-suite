
const { initializeApp } = require('firebase/app');
const { getFirestore, doc, setDoc } = require('firebase/firestore');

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

async function createFirestoreDoc() {
    const email = 'soporte@smartflow.com';
    const uid = 'C5nXU546qSgkzGN8yMJGHHqCEij1';
    
    console.log(`🔍 Creating Firestore doc for: ${email}`);
    
    try {
        await setDoc(doc(db, "users", uid), {
            id: uid,
            email: email,
            role: 'admin',
            companyId: 'global',
            name: 'SmartFlow Support',
            plan: 'owner',
            status: 'active',
            isClient: false,
            created: new Date().toISOString()
        });
        console.log("✅ Documento de Firestore creado!");
    } catch (error) {
        console.error("❌ Error:", error.message);
    }
}

createFirestoreDoc();
