// Script para crear licencia manual - Venta Hotmart de Damian Ramirez
// Transacción: HP2304087126 - Plan PRO (r7etdpet)
// Ejecutar: node createLicenseManual.js

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc } from 'firebase/firestore';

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

async function createLicense() {
    // Datos del cliente de Hotmart
    const licenseKey = 'HP2304087126'; // Usando el ID de transacción como clave
    const clientData = {
        licenseKey: licenseKey,
        ownerEmail: 'damianramirzlaban@gmail.com',
        ownerName: 'Damian Ramirez',
        plan: 'PRO',
        status: 'ACTIVE',
        maxUsers: 1,
        maxDevices: 3,
        source: 'hotmart',
        hotmartProductCode: 'r7etdpet',
        hotmartTransactionId: 'HP2304087126',
        createdAt: new Date().toISOString(),
        purchaseDate: '2026-01-01',
        purchaseAmount: 345.00,
        purchaseCurrency: 'PEN',
        commissionUSD: 87.03
    };

    console.log('🔑 Creando licencia para:', clientData.ownerEmail);
    console.log('📋 License Key:', licenseKey);
    console.log('📦 Plan:', clientData.plan);

    try {
        const licenseRef = doc(db, 'licenses', licenseKey);
        await setDoc(licenseRef, clientData);

        console.log('\n✅ ¡LICENCIA CREADA EXITOSAMENTE!');
        console.log('----------------------------------');
        console.log('📧 Email cliente:', clientData.ownerEmail);
        console.log('🔑 Clave de licencia:', licenseKey);
        console.log('📦 Plan:', clientData.plan);
        console.log('\n📨 PRÓXIMO PASO: Enviar email de bienvenida al cliente');
        console.log('----------------------------------');
        console.log('DATOS PARA EL EMAIL:');
        console.log('Para: damianramirzlaban@gmail.com');
        console.log('Asunto: ¡Bienvenido a SmartFlow Suite PRO! 🎉');
        console.log('Clave de licencia: HP2304087126');
        console.log('URL de acceso: https://smartflow-saas.web.app');

    } catch (error) {
        console.error('❌ Error al crear licencia:', error.message);
    }

    process.exit(0);
}

createLicense();
