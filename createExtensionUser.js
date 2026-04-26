// Script para crear un usuario con email/contraseña para la extensión
// Usa Firebase REST API (signUp)

const FIREBASE_API_KEY = "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs";

const EMAIL = "extension@smartflow-suite.com";
const PASSWORD = "SmartFlow2026!";

async function createUser() {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FIREBASE_API_KEY}`;

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: EMAIL,
            password: PASSWORD,
            returnSecureToken: true
        })
    });

    const data = await response.json();

    if (data.error) {
        // Si el usuario ya existe, intentamos login
        if (data.error.message === 'EMAIL_EXISTS') {
            console.log('⚠️ El usuario ya existe. Intentando login...');
            return await loginUser();
        }
        console.error('❌ Error:', data.error.message);
        return null;
    }

    console.log('✅ Usuario creado exitosamente!');
    console.log('   Email:', EMAIL);
    console.log('   Password:', PASSWORD);
    console.log('   UID:', data.localId);

    // Ahora crear el documento del usuario en Firestore
    await createUserDocument(data.idToken, data.localId);
    return data;
}

async function loginUser() {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`;

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email: EMAIL,
            password: PASSWORD,
            returnSecureToken: true
        })
    });

    const data = await response.json();

    if (data.error) {
        console.error('❌ Error al hacer login:', data.error.message);
        return null;
    }

    console.log('✅ Login exitoso!');
    console.log('   Email:', EMAIL);
    console.log('   UID:', data.localId);
    return data;
}

async function createUserDocument(idToken, userId) {
    const FIREBASE_PROJECT_ID = "smartflow-saas";
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${userId}`;

    // Verificar si el documento ya existe
    const checkResponse = await fetch(url, {
        headers: { 'Authorization': `Bearer ${idToken}` }
    });

    if (checkResponse.ok) {
        console.log('ℹ️ Documento de usuario ya existe en Firestore');
        const existing = await checkResponse.json();
        console.log('   CompanyId:', existing.fields?.companyId?.stringValue || 'N/A');
        return;
    }

    // Crear documento de usuario en Firestore
    const body = {
        fields: {
            email: { stringValue: EMAIL },
            role: { stringValue: "admin" },
            companyId: { stringValue: userId },
            createdAt: { timestampValue: new Date().toISOString() }
        }
    };

    const response = await fetch(url, {
        method: 'PATCH',
        headers: {
            'Authorization': `Bearer ${idToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
    });

    if (response.ok) {
        console.log('✅ Documento de usuario creado en Firestore');
    } else {
        const err = await response.json();
        console.error('❌ Error al crear documento:', err);
    }
}

createUser();
