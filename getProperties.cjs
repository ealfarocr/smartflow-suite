// 1. Primero obtener las propiedades existentes en Firebase
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs, query, where } = require('firebase/firestore');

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

async function getProperties() {
    console.log('📊 Obteniendo propiedades de SIGNATURE REAL ESTATE...\n');

    const q = query(collection(db, 'properties'), where('companyId', '==', COMPANY_ID));
    const snap = await getDocs(q);

    console.log(`Total propiedades: ${snap.size}\n`);

    const properties = [];
    snap.forEach(doc => {
        const data = doc.data();
        properties.push({
            firebaseId: doc.id,
            id: data.id,
            nombre: data.nombre || data.name || data.title || '',
            tipo: data.tipo || data.type || '',
            desarrollo: data.desarrollo || ''
        });
    });

    console.log('=== PROPIEDADES ===');
    properties.forEach((p, i) => {
        console.log(`${i + 1}. [${p.firebaseId}] ${p.nombre} (${p.tipo || 'sin tipo'})`);
    });

    process.exit(0);
}

getProperties();
