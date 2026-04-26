// Script para establecer contraseña de usuario en Firebase
// Ejecutar con: node scripts/set-password.js

const admin = require('firebase-admin');

// Inicializar con credenciales de servicio
const serviceAccount = require('../serviceAccountKey.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const email = 'publicidadynegociosenlinea@gmail.com';
const newPassword = '123456';

async function setPassword() {
    try {
        // Buscar usuario por email
        const userRecord = await admin.auth().getUserByEmail(email);
        console.log('Usuario encontrado:', userRecord.uid);

        // Actualizar contraseña
        await admin.auth().updateUser(userRecord.uid, {
            password: newPassword
        });

        console.log('✅ Contraseña actualizada exitosamente');
        console.log(`Email: ${email}`);
        console.log(`Nueva contraseña: ${newPassword}`);

        process.exit(0);
    } catch (error) {
        console.error('Error:', error.message);
        process.exit(1);
    }
}

setPassword();
