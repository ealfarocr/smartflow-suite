// Send Password Reset Email to a user
// Run with: node sendPasswordReset.mjs <email>
// 
// This script sends a password reset email so the user can create a password
// for use with the WhatsApp extension.

const FIREBASE_API_KEY = "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs";

async function sendPasswordReset(email) {
    if (!email) {
        console.log('❌ Por favor proporciona un email');
        console.log('   Uso: node sendPasswordReset.mjs <email>');
        process.exit(1);
    }

    console.log(`📧 Enviando email de reset de contraseña a: ${email}`);

    try {
        const response = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_API_KEY}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    requestType: 'PASSWORD_RESET',
                    email: email
                })
            }
        );

        const data = await response.json();

        if (data.error) {
            if (data.error.message === 'EMAIL_NOT_FOUND') {
                console.log('❌ No existe ningún usuario con ese email en Firebase Auth');
                console.log('   El usuario probablemente solo ha usado Google Login.');
                console.log('');
                console.log('💡 Solución alternativa:');
                console.log('   1. El usuario debe ir a SmartFlow Suite');
                console.log('   2. Click en "Iniciar con Google"');
                console.log('   3. Después de loguearse, ir a Perfil → Seguridad');
                console.log('   4. Crear una contraseña desde ahí');
            } else {
                console.log('❌ Error:', data.error.message);
            }
            process.exit(1);
        }

        console.log('✅ Email enviado exitosamente!');
        console.log('');
        console.log('📌 Próximos pasos para el usuario:');
        console.log('   1. Revisar inbox (y spam) del email');
        console.log('   2. Click en el link del email');
        console.log('   3. Crear nueva contraseña');
        console.log('   4. Usar esa contraseña en la extensión de WhatsApp');

    } catch (error) {
        console.error('❌ Error de red:', error.message);
    }

    process.exit(0);
}

// Get email from command line
const email = process.argv[2];
sendPasswordReset(email);
