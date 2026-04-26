// Script to investigate which users have PRO/TEAMS plans and are causing phantom revenue
// Using ESM syntax for compatibility

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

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

async function investigateUsers() {
    console.log("🔍 INVESTIGATING PHANTOM REVENUE USERS...\n");

    const usersRef = collection(db, 'users');
    const snapshot = await getDocs(usersRef);

    const PRICING = {
        'pro': 97,
        'teams': 297,
        'socios': 0,
        'owner': 0,
        'basic': 0
    };

    let phantomRevenue = 0;
    let phantomUsers = [];
    let allUsers = [];

    snapshot.forEach(doc => {
        const user = { id: doc.id, ...doc.data() };
        allUsers.push(user);

        const plan = (user.plan || 'basic').toLowerCase();
        const price = PRICING[plan] || 0;
        const source = user.source || 'manual';

        if (price > 0) {
            phantomRevenue += price;
            phantomUsers.push({
                id: user.id,
                email: user.email,
                name: user.name,
                plan: plan,
                price: price,
                source: source,
                companyName: user.companyName,
                role: user.role
            });
        }
    });

    console.log(`📊 TOTAL USERS IN FIREBASE: ${allUsers.length}\n`);

    console.log("=".repeat(60));
    console.log("💰 USERS CONTRIBUTING TO PHANTOM REVENUE ($394):");
    console.log("=".repeat(60));

    if (phantomUsers.length === 0) {
        console.log("❌ No PRO/TEAMS users found! The issue may be in cached data.");
    } else {
        phantomUsers.forEach((u, i) => {
            console.log(`\n[${i + 1}] ${u.name || 'NO NAME'}`);
            console.log(`    📧 Email: ${u.email}`);
            console.log(`    🏢 Company: ${u.companyName || 'N/A'}`);
            console.log(`    📋 Plan: ${u.plan.toUpperCase()} ($${u.price})`);
            console.log(`    👤 Role: ${u.role || 'N/A'}`);
            console.log(`    🔗 Source: ${u.source}`);
            console.log(`    🆔 ID: ${u.id}`);
        });
    }

    console.log("\n" + "=".repeat(60));
    console.log(`💵 TOTAL PHANTOM REVENUE: $${phantomRevenue}`);
    console.log(`👥 PHANTOM USERS COUNT: ${phantomUsers.length}`);
    console.log("=".repeat(60));

    // Show ALL users for context
    console.log("\n\n📋 ALL USERS SUMMARY:");
    console.log("-".repeat(60));
    allUsers.forEach(u => {
        const plan = (u.plan || 'basic').toLowerCase();
        const source = u.source || 'manual';
        console.log(`${u.email || u.name} | Plan: ${plan} | Source: ${source} | Role: ${u.role || 'N/A'}`);
    });

    process.exit(0);
}

investigateUsers().catch(err => {
    console.error("ERROR:", err);
    process.exit(1);
});
