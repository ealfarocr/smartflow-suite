// Diagnostic Script for Firebase Users Collection
// Run with: node checkFirebaseUsers.js

const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');

const firebaseConfig = {
    apiKey: "AIzaSyANM21CV4P2n9N5mOPgJbDhHPYqzlXyKik",
    authDomain: "smartflow-saas.firebaseapp.com",
    projectId: "smartflow-saas",
    storageBucket: "smartflow-saas.firebasestorage.app",
    messagingSenderId: "553449886498",
    appId: "1:553449886498:web:da12d8dfd0f6ce8c64f0a2"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkUsers() {
    console.log("🔍 Checking Firebase 'users' collection...\n");

    try {
        const querySnapshot = await getDocs(collection(db, 'users'));

        console.log(`📊 Total users found: ${querySnapshot.size}\n`);

        if (querySnapshot.size === 0) {
            console.log("⚠️ WARNING: No users found in the collection!");
            console.log("This could mean:");
            console.log("  1. The collection is empty");
            console.log("  2. Firebase security rules are blocking access");
            console.log("  3. Wrong Firebase project configured");
            return;
        }

        // List all users with their key info
        console.log("Users in database:");
        console.log("==================");

        querySnapshot.forEach((doc) => {
            const data = doc.data();
            console.log(`\n📧 ${data.email || 'NO EMAIL'}`);
            console.log(`   ID: ${doc.id}`);
            console.log(`   Name: ${data.name || data.displayName || 'N/A'}`);
            console.log(`   CompanyId: ${data.companyId || 'N/A'}`);
            console.log(`   CompanyName: ${data.companyName || 'N/A'}`);
            console.log(`   Plan: ${data.plan || 'N/A'}`);
            console.log(`   Role: ${data.role || 'N/A'}`);
        });

    } catch (error) {
        console.error("❌ ERROR accessing Firebase:", error.message);
        console.log("\nPossible causes:");
        console.log("  1. Firebase security rules blocking unauthenticated access");
        console.log("  2. Network connectivity issues");
        console.log("  3. Project configuration mismatch");
    }
}

checkUsers();
