/**
 * Script de Importación de Leads - SIGNATURE REAL ESTATE
 * Versión simplificada para importar desde Excel
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, collection, getDocs, query, where } from 'firebase/firestore';
import * as fs from 'fs';
import * as XLSX from 'xlsx';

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

const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';
const EXCEL_PATH = 'c:\\Users\\PC\\APPS ANTIGRAVITY\\SMARTFLOW SUITE\\leads_signature_new.xlsx';

// Mapeo de estados
const STATUS_MAP = {
    'CALIENTE': 'CALIENTE',
    'TIBIO': 'TIBIO',
    'FRIO': 'FRIO',
    'SIN_RESPONDER': 'SIN_RESPONDER',
    'DESCARTADO': 'DESCARTADO',
    'CERRADO': 'CERRADO',
    'GANADO': 'GANADO',
    'BROKER': 'BROKER'
};

async function importLeads() {
    console.log('\n📥 IMPORTANDO LEADS DESDE EXCEL...\n');
    console.log(`📂 Archivo: ${EXCEL_PATH}\n`);

    try {
        // Leer Excel
        const workbook = XLSX.readFile(EXCEL_PATH);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        console.log(`📊 Total filas en Excel: ${data.length}`);

        // Obtener headers
        const headers = data[0];
        console.log(`📋 Headers: ${JSON.stringify(headers)}\n`);

        // Encontrar índices de columnas importantes
        const findCol = (name) => headers.findIndex(h =>
            h && String(h).toLowerCase().includes(name.toLowerCase())
        );

        const colId = findCol('id');
        const colFecha = findCol('ingres') !== -1 ? findCol('ingres') : findCol('fecha');
        const colNombre = findCol('nombre');
        const colTelefono = findCol('tel');
        const colPropiedad = findCol('propiedad');
        const colProducto = findCol('producto');
        const colNotas = findCol('nota');
        const colObservaciones = findCol('observ');
        const colEstado = findCol('estado');

        console.log('📌 Índices de columnas encontrados:');
        console.log(`   ID: ${colId}, Fecha: ${colFecha}, Nombre: ${colNombre}, Tel: ${colTelefono}`);
        console.log(`   Propiedad: ${colPropiedad}, Producto: ${colProducto}, Notas: ${colNotas}`);
        console.log(`   Observaciones: ${colObservaciones}, Estado: ${colEstado}\n`);

        // Procesar filas de datos (saltando header)
        let imported = 0;
        let skipped = 0;
        const timestamp = Date.now();

        for (let i = 1; i < data.length; i++) {
            const row = data[i];

            // Saltar filas vacías o sin datos esenciales
            if (!row || row.length === 0) {
                skipped++;
                continue;
            }

            const nombre = row[colNombre] ? String(row[colNombre]).trim() : '';
            const telefono = row[colTelefono] ? String(row[colTelefono]).trim() : '';

            // Debe tener al menos nombre o teléfono
            if (!nombre && !telefono) {
                skipped++;
                continue;
            }

            // Obtener estado y normalizarlo
            let rawEstado = row[colEstado] ? String(row[colEstado]).toUpperCase().trim() : 'SIN_RESPONDER';
            const estado = STATUS_MAP[rawEstado] || 'SIN_RESPONDER';

            // Crear documento del lead
            const leadId = `lead_import_${timestamp}_${i}`;
            const leadData = {
                id: i,
                nombre: nombre,
                telefono: telefono,
                propiedadInteres: row[colPropiedad] ? String(row[colPropiedad]).trim() : '',
                producto: row[colProducto] ? String(row[colProducto]).trim() : '',
                notas: row[colNotas] ? String(row[colNotas]).trim() : '',
                observaciones: row[colObservaciones] ? String(row[colObservaciones]).trim() : '',
                estado: estado,
                companyId: COMPANY_ID,
                fechaCreacion: new Date().toISOString(),
                fechaActualizacion: new Date().toISOString(),
                source: 'excel_import_2026-01-14'
            };

            // Guardar en Firestore
            await setDoc(doc(db, 'leads', leadId), leadData);
            imported++;

            if (imported % 25 === 0) {
                console.log(`   ✅ Importados: ${imported}`);
            }
        }

        console.log(`\n════════════════════════════════════════`);
        console.log(`✅ IMPORTACIÓN COMPLETADA`);
        console.log(`   - Importados: ${imported}`);
        console.log(`   - Saltados (vacíos): ${skipped}`);
        console.log(`════════════════════════════════════════\n`);

        // Verificar
        const leadsRef = collection(db, 'leads');
        const q = query(leadsRef, where('companyId', '==', COMPANY_ID));
        const snap = await getDocs(q);
        console.log(`📊 Total leads en Firebase ahora: ${snap.size}`);

    } catch (error) {
        console.error('❌ ERROR:', error);
    } finally {
        process.exit(0);
    }
}

importLeads();
