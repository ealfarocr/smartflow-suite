// Script simple para enviar email de recuperación de contraseña
// Usa Firebase REST API directamente (no requiere Admin SDK)

const FIREBASE_API_KEY = "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs";
const EMAIL = 'publicidadynegociosenlinea@gmail.com';

async function sendPasswordReset() {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_API_KEY}`;

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            requestType: "PASSWORD_RESET",
            email: EMAIL
        })
    });

    const data = await response.json();

    if (data.error) {
        console.error('❌ Error:', data.error.message);
    } else {
        console.log('');
        console.log('✅ ¡Email de recuperación enviado!');
        console.log('========================================');
        console.log('   Se envió un correo a:', EMAIL);
        console.log('   Revisa tu bandeja de entrada y spam.');
        console.log('   Haz click en el link para crear tu contraseña.');
        console.log('   Luego usa esa contraseña en la extensión.');
        console.log('========================================');
    }
}

sendPasswordReset();
