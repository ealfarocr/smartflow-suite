// Script to check user configuration
// Run this in browser console at https://smartflow-saas.web.app

const email = 'trabajandodesdecasa00@gmail.com';

// Check in Firestore
const usersRef = firebase.firestore().collection('users');
const query = await usersRef.where('email', '==', email).get();

if (query.empty) {
    console.log('❌ Usuario NO encontrado en Firestore');
    console.log('El usuario necesita iniciar sesión al menos una vez para crear su perfil');
} else {
    query.forEach(doc => {
        const data = doc.data();
        console.log('✅ Usuario encontrado:');
        console.log('  ID:', doc.id);
        console.log('  Email:', data.email);
        console.log('  CompanyId:', data.companyId);
        console.log('  Role:', data.role);
        console.log('  Name:', data.name || data.displayName);
    });
}
