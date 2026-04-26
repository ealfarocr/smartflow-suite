// Check leads specifically for LOTES Y QUINTAS
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';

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

const TARGET_ID = 'LOTES_Y_QUINTAS_GUANACASTE_DB_1766081458679';

async function checkLotesLeads() {
    console.log(`🔍 Verificando leads de: ${TARGET_ID}\n`);

    try {
        const leadsSnap = await getDocs(collection(db, 'leads'));

        const lotesLeads = [];
        leadsSnap.forEach(doc => {
            const data = doc.data();
            if (data.companyId === TARGET_ID) {
                lotesLeads.push({ id: doc.id, ...data });
            }
        });

        console.log(`✅ Encontrados ${lotesLeads.length} leads:\n`);

        lotesLeads.forEach((lead, i) => {
            console.log(`--- Lead ${i + 1} ---`);
            console.log(`   ID: ${lead.id}`);
            console.log(`   Nombre: ${lead.nombre || lead.name || 'N/A'}`);
            console.log(`   Teléfono: ${lead.telefono || lead.phone || 'N/A'}`);
            console.log(`   Fuente: ${lead.fuente || lead.origen || 'N/A'}`);
            console.log(`   ImportedVia: ${lead.importedVia || 'N/A'}`);
            console.log(`   Fecha: ${lead.fechaCreacion || lead.createdAt || lead.fechaIngreso || 'N/A'}`);
            console.log(`   Estado: ${lead.estado || 'N/A'}`);
            console.log('');
        });

    } catch (error) {
        console.error('❌ Error:', error.message);
    }

    process.exit(0);
}

checkLotesLeads();
