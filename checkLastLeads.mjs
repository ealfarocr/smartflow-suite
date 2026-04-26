// Fetch ALL leads and show the absolute latest ones
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs",
    authDomain: "smartflow-saas.firebaseapp.com",
    projectId: "smartflow-saas",
    storageBucket: "smartflow-saas.appspot.com",
    messagingSenderId: "539765889174",
    appId: "1:539765889174:web:5e8a374e2d4b9f5a1b6f7c"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkLatest() {
    console.log('🔍 Leyendo TODOS los leads para encontrar el último absoluto...\n');

    try {
        const snapshot = await getDocs(collection(db, 'leads'));
        console.log(`📊 Total de documentos leídos: ${snapshot.size}`);

        const leads = [];
        snapshot.forEach(doc => {
            const data = doc.data();
            leads.push({ id: doc.id, ...data });
        });

        // Sort desc by creation date
        leads.sort((a, b) => {
            const dateA = new Date(a.fechaCreacion || a.createdAt || 0);
            const dateB = new Date(b.fechaCreacion || b.createdAt || 0);
            return dateB - dateA;
        });

        console.log('\n🏆 TOP 5 LEADS MÁS RECIENTES:');
        console.log('='.repeat(60));

        leads.slice(0, 5).forEach((lead, i) => {
            console.log(`#${i + 1}`);
            console.log(`   ID: ${lead.id}`);
            console.log(`   Nombre: ${lead.nombre || lead.name}`);
            console.log(`   CompanyId: ${lead.companyId}`);
            console.log(`   Fuente: ${lead.fuente}`);
            console.log(`   Fecha: ${lead.fechaCreacion || lead.createdAt}`);
            console.log('---------------------------------------------------');
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
    }
    process.exit(0);
}

checkLatest();
