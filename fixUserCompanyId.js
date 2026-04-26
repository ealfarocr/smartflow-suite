/**
 * Script para arreglar el companyId de un usuario específico
 * Uso: node fixUserCompanyId.js
 */

const admin = require('firebase-admin');

// Inicializar Firebase Admin
const serviceAccount = require('./serviceAccountKey.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// Configuración - CAMBIAR ESTOS VALORES
const USER_EMAIL = 'trabajandodesdecasa00@gmail.com';
const TARGET_COMPANY_ID = '1mRl5bnpJLv0rkfJdKkOxT2hZM-Qa8aGTVeQj5s7xnQU'; // SRE Spreadsheet ID
const TARGET_COMPANY_NAME = 'Signature Real Estate';

async function fixUserCompanyId() {
    try {
        console.log(`🔍 Buscando usuario: ${USER_EMAIL}...`);

        // Buscar el usuario por email
        const usersRef = db.collection('users');
        const snapshot = await usersRef.where('email', '==', USER_EMAIL).get();

        if (snapshot.empty) {
            console.log('❌ Usuario no encontrado con ese email');
            return;
        }

        // Actualizar cada documento encontrado (debería ser solo 1)
        for (const doc of snapshot.docs) {
            const userData = doc.data();
            console.log(`📄 Usuario encontrado:`, {
                id: doc.id,
                name: userData.name,
                email: userData.email,
                currentCompanyId: userData.companyId || 'NO TIENE',
                currentCompanyName: userData.companyName || 'NO TIENE'
            });

            // Actualizar
            await doc.ref.update({
                companyId: TARGET_COMPANY_ID,
                companyName: TARGET_COMPANY_NAME,
                updatedAt: new Date().toISOString()
            });

            console.log(`✅ Usuario actualizado exitosamente!`);
            console.log(`   Nuevo companyId: ${TARGET_COMPANY_ID}`);
            console.log(`   Nuevo companyName: ${TARGET_COMPANY_NAME}`);
        }

        console.log('\n🎉 ¡Listo! El usuario ahora debería poder iniciar sesión correctamente en SRE.');

    } catch (error) {
        console.error('❌ Error:', error);
    } finally {
        process.exit(0);
    }
}

fixUserCompanyId();
