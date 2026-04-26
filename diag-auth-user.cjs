
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, where, getDocs } = require('firebase/firestore');

const firebaseConfig = {
    apiKey: "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs",
    authDomain: "smartflow-saas.firebaseapp.com",
    projectId: "smartflow-saas",
    storageBucket: "smartflow-saas.firebasestorage.app",
    messagingSenderId: "995650299250",
    appId: "1:995650299250:web:9c2aac62d52cf7089be9eb"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkUser() {
    const email = "publicidadynegociosenlinea@gmail.com";
    console.log(`🔍 Checking user: ${email}`);
    
    try {
        const q = query(collection(db, "users"), where("email", "==", email));
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
            console.log("❌ User NOT found in Firestore 'users' collection.");
        } else {
            querySnapshot.forEach((doc) => {
                console.log("✅ User found!");
                console.log("Data:", JSON.stringify(doc.data(), null, 2));
            });
        }
    } catch (error) {
        console.error("❌ Error:", error.message);
    }
}

checkUser();
