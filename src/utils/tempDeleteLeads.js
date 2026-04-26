import { db } from '../firebase/config';
import { collection, query, where, getDocs, deleteDoc, doc, writeBatch } from 'firebase/firestore';

export const deleteSignatureLeads = async () => {
    const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';
    console.log(`🚀 Iniciando borrado de leads para: ${COMPANY_ID}`);

    try {
        const leadsRef = collection(db, 'leads');
        const q = query(leadsRef, where('companyId', '==', COMPANY_ID));
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            console.log('✅ No hay leads para borrar.');
            alert('No hay leads para borrar.');
            return 'NO_LEADS';
        }

        console.log(`📊 Encontrados ${snapshot.size} leads. Procediendo a borrar...`);

        const batchSize = 400;
        let batch = writeBatch(db);
        let count = 0;
        let totalDeleted = 0;

        for (const document of snapshot.docs) {
            batch.delete(doc(db, 'leads', document.id));
            count++;
            totalDeleted++;

            if (count >= batchSize) {
                await batch.commit();
                console.log(`   🗑️ Borrados ${totalDeleted}...`);
                batch = writeBatch(db);
                count = 0;
            }
        }

        if (count > 0) {
            await batch.commit();
        }

        console.log(`\n✅ BORRADO COMPLETO: ${totalDeleted} leads eliminados.`);
        alert(`BORRADO COMPLETO: ${totalDeleted} leads eliminados.`);
        return `DELETED_${totalDeleted}`;

    } catch (error) {
        console.error('❌ Error borrando leads:', error);
        alert('Error borrando leads: ' + error.message);
        return 'ERROR';
    }
};
