// Diagnostic script to check company IDs and leads in Firebase
// Run with: node --experimental-modules diagCompanyIds.mjs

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

async function diagnose() {
    console.log('🔍 DIAGNÓSTICO: Company IDs en SmartFlow Suite\n');
    console.log('='.repeat(80));

    try {
        // 1. Check 'companies' collection
        console.log('\n📁 COLECCIÓN: companies\n');
        const companiesSnap = await getDocs(collection(db, 'companies'));

        if (companiesSnap.empty) {
            console.log('   ⚠️ Colección vacía o sin permisos');
        } else {
            companiesSnap.forEach(doc => {
                const data = doc.data();
                const name = data.name || data.nombre || data.businessName || 'Sin nombre';
                console.log(`   📌 ID: ${doc.id}`);
                console.log(`      Nombre: ${name}`);
                console.log('');
            });
        }

        // 2. Check unique companyIds in 'leads' collection
        console.log('\n📁 COLECCIÓN: leads (companyIds únicos)\n');
        const leadsSnap = await getDocs(collection(db, 'leads'));

        const companyIdCounts = {};
        leadsSnap.forEach(doc => {
            const data = doc.data();
            const cid = data.companyId || 'SIN_COMPANY_ID';
            companyIdCounts[cid] = (companyIdCounts[cid] || 0) + 1;
        });

        // Sort by count descending
        const sorted = Object.entries(companyIdCounts).sort((a, b) => b[1] - a[1]);

        console.log('   CompanyId                                         | Leads Count');
        console.log('   ' + '-'.repeat(70));
        for (const [cid, count] of sorted) {
            const shortCid = cid.length > 50 ? cid.substring(0, 47) + '...' : cid;
            console.log(`   ${shortCid.padEnd(52)}| ${count}`);
        }

        // 3. Check leads from WhatsApp specifically
        console.log('\n📁 LEADS de WhatsApp (fuente = "WhatsApp Web")\n');
        const waLeads = [];
        leadsSnap.forEach(doc => {
            const data = doc.data();
            if (data.fuente === 'WhatsApp Web' || data.importedVia?.includes('WhatsApp')) {
                waLeads.push({ id: doc.id, ...data });
            }
        });

        if (waLeads.length === 0) {
            console.log('   ⚠️ No se encontraron leads de WhatsApp');
        } else {
            console.log(`   ✅ Encontrados ${waLeads.length} leads de WhatsApp:\n`);
            waLeads.slice(0, 10).forEach(lead => {
                console.log(`   📞 ${lead.nombre || lead.name || 'Sin nombre'}`);
                console.log(`      CompanyId: ${lead.companyId || 'N/A'}`);
                console.log(`      Teléfono: ${lead.telefono || lead.phone || 'N/A'}`);
                console.log(`      Fecha: ${lead.fechaCreacion || lead.createdAt || 'N/A'}`);
                console.log('');
            });
            if (waLeads.length > 10) {
                console.log(`   ... y ${waLeads.length - 10} leads más`);
            }
        }

        // 4. Look specifically for "LOTES" related IDs
        console.log('\n🔎 BÚSQUEDA: IDs relacionados con "LOTES" o "QUINTAS"\n');
        const lotesRelated = sorted.filter(([cid]) =>
            cid.toUpperCase().includes('LOTES') ||
            cid.toUpperCase().includes('QUINTAS') ||
            cid.toUpperCase().includes('GUANACASTE')
        );

        if (lotesRelated.length === 0) {
            console.log('   ⚠️ No se encontraron IDs con "LOTES", "QUINTAS" o "GUANACASTE"');
            console.log('   💡 El negocio podría usar un ID diferente (ej: spreadsheetId de Google)');
        } else {
            console.log('   IDs encontrados:');
            for (const [cid, count] of lotesRelated) {
                console.log(`   ✅ ${cid} (${count} leads)`);
            }
        }

        console.log('\n' + '='.repeat(80));
        console.log('✅ Diagnóstico completado');

    } catch (error) {
        console.error('❌ Error:', error.message);
        if (error.code === 'permission-denied') {
            console.log('\n💡 Necesitas autenticación. Ejecuta desde la app o usa Firebase Admin SDK.');
        }
    }

    process.exit(0);
}

diagnose();
