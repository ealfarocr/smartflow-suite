// Check for ANY recent leads (last 24 hours)
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';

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

async function checkRecentLeads() {
    console.log('🔍 Buscando leads creados HOY (Independientemente del CompanyId)...\n');

    try {
        const leadsRef = collection(db, 'leads');
        // Get all leads (since we can't easily filter by date string without index sometimes)
        // ideally we would use orderBy but let's just fetch and filter JS side to be safe
        const snapshot = await getDocs(leadsRef);

        const now = new Date();
        const oneDayAgo = new Date(now.getTime() - (24 * 60 * 60 * 1000));

        const recentLeads = [];

        snapshot.forEach(doc => {
            const data = doc.data();
            // Check formatted date strings or timestamps
            let dateStr = data.fechaCreacion || data.createdAt;
            if (dateStr) {
                const leadDate = new Date(dateStr);
                if (leadDate > oneDayAgo) {
                    recentLeads.push({ id: doc.id, ...data });
                }
            }
        });

        // Sort by date desc
        recentLeads.sort((a, b) => {
            return new Date(b.fechaCreacion || b.createdAt) - new Date(a.fechaCreacion || a.createdAt);
        });

        console.log(`✅ Encontrados ${recentLeads.length} leads recientes:\n`);

        recentLeads.slice(0, 15).forEach(lead => {
            console.log(`🆕 [${lead.companyId}]`);
            console.log(`   Nombre: ${lead.nombre || lead.name}`);
            console.log(`   Fuente: ${lead.fuente}`);
            console.log(`   Fecha: ${lead.fechaCreacion || lead.createdAt}`);
            console.log(`   CreadoPor: ${lead.createdByEmail || 'N/A'}`);
            console.log('---------------------------------------------------');
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
    }

    process.exit(0);
}

checkRecentLeads();
