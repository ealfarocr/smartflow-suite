const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const fs = require('fs');
const path = require('path');

async function checkUser() {
    // Try to find service account key
    const possiblePaths = [
        path.join(__dirname, 'service-account.json'),
        path.join(__dirname, 'src', 'firebase', 'service-account.json')
    ];

    let serviceAccount;
    for (const p of possiblePaths) {
        if (fs.existsSync(p)) {
            serviceAccount = require(p);
            break;
        }
    }

    if (!serviceAccount) {
        console.error("❌ Service account not found.");
        return;
    }

    initializeApp({
        credential: cert(serviceAccount)
    });

    const db = getFirestore();
    console.log("🔍 Checking Firestore for: motosnuevascostarica@gmail.com");

    const usersRef = db.collection('users');
    const snapshot = await usersRef.where('email', '==', 'motosnuevascostarica@gmail.com').get();

    if (snapshot.empty) {
        console.log("❌ NO USER FOUND with that email.");
        
        // Search by partial match just in case
        const allUsers = await usersRef.limit(100).get();
        const matches = [];
        allUsers.forEach(doc => {
            const data = doc.data();
            if ((data.email || '').includes('motos')) {
                matches.push({ id: doc.id, ...data });
            }
        });
        
        if (matches.length > 0) {
            console.log("⚠️ Found partial matches:", JSON.stringify(matches, null, 2));
        }
    } else {
        snapshot.forEach(doc => {
            console.log("✅ USER FOUND:");
            console.log(JSON.stringify({ id: doc.id, ...doc.data() }, null, 2));
        });
    }

    process.exit(0);
}

checkUser().catch(console.error);
