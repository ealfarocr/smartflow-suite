/**
 * Script de Migración de Leads - SIGNATURE REAL ESTATE
 * 
 * Este script realiza 3 operaciones:
 * 1. Backup de los leads actuales
 * 2. Eliminación de los leads existentes
 * 3. Importación de nuevos leads desde Excel
 * 
 * Uso: node migrateSignatureLeads.js [backup|delete|import|all]
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where, deleteDoc, doc, setDoc } from 'firebase/firestore';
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

// Signature Real Estate ID
const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';

// Ruta del Excel actualizado (copia local)
const EXCEL_PATH = 'c:\\Users\\PC\\APPS ANTIGRAVITY\\SMARTFLOW SUITE\\leads_signature_new.xlsx';

// Mapeo de estados del Excel a estados del sistema
const STATUS_MAP = {
    'CALIENTE': 'CALIENTE',
    'TIBIO': 'TIBIO',
    'FRIO': 'FRIO',
    'SIN_RESPONDER': 'SIN_RESPONDER',
    'DESCARTADO': 'DESCARTADO',
    'CERRADO': 'CERRADO',
    'GANADO': 'GANADO'
};

/**
 * PASO 1: Backup de leads actuales
 */
async function backupLeads() {
    console.log('\n📦 PASO 1: Creando backup de leads actuales...\n');

    try {
        const leadsRef = collection(db, 'leads');
        const q = query(leadsRef, where('companyId', '==', COMPANY_ID));
        const querySnapshot = await getDocs(q);

        const leads = [];
        querySnapshot.forEach((docSnap) => {
            leads.push({
                firebaseId: docSnap.id,
                ...docSnap.data()
            });
        });

        console.log(`✅ Encontrados ${leads.length} leads para backup`);

        // Guardar backup con timestamp
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupPath = `backup_leads_signature_${timestamp}.json`;

        fs.writeFileSync(backupPath, JSON.stringify(leads, null, 2), 'utf8');
        console.log(`💾 Backup guardado en: ${backupPath}`);

        return leads.length;
    } catch (error) {
        console.error('❌ Error en backup:', error);
        throw error;
    }
}

/**
 * PASO 2: Eliminar leads actuales
 */
async function deleteLeads() {
    console.log('\n🗑️ PASO 2: Eliminando leads actuales...\n');

    try {
        const leadsRef = collection(db, 'leads');
        const q = query(leadsRef, where('companyId', '==', COMPANY_ID));
        const querySnapshot = await getDocs(q);

        console.log(`📊 Leads a eliminar: ${querySnapshot.size}`);

        let deleted = 0;
        for (const docSnap of querySnapshot.docs) {
            await deleteDoc(doc(db, 'leads', docSnap.id));
            deleted++;
            if (deleted % 20 === 0) {
                console.log(`   Eliminados: ${deleted}/${querySnapshot.size}`);
            }
        }

        console.log(`✅ Eliminados ${deleted} leads exitosamente`);
        return deleted;
    } catch (error) {
        console.error('❌ Error eliminando leads:', error);
        throw error;
    }
}

/**
 * PASO 3: Importar leads desde Excel
 */
async function importLeads() {
    console.log('\n📥 PASO 3: Importando leads desde Excel...\n');

    try {
        // Verificar que el archivo existe
        if (!fs.existsSync(EXCEL_PATH)) {
            throw new Error(`No se encontró el archivo Excel en: ${EXCEL_PATH}`);
        }

        // Leer Excel
        const workbook = XLSX.readFile(EXCEL_PATH);
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        // Convertir a JSON (A=index, B=fecha, C=nombre, D=telefono, E=propiedad, F=producto, G=notas, H=observaciones, I=estado)
        const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        console.log(`📊 Filas encontradas en Excel: ${rawData.length}`);

        // Saltar header (fila 1)
        const dataRows = rawData.slice(1).filter(row => row && row.length > 0 && row[2]); // Filtrar filas vacías, requiere nombre

        console.log(`📊 Leads válidos a importar: ${dataRows.length}`);

        let imported = 0;
        let errors = 0;

        for (const row of dataRows) {
            try {
                const [
                    index,      // A - Número/ID
                    fecha,      // B - Fecha
                    nombre,     // C - Nombre
                    telefono,   // D - Teléfono
                    propiedad,  // E - Propiedad de interés
                    producto,   // F - Producto
                    notas,      // G - Notas
                    observaciones, // H - Observaciones
                    estado      // I - Estado
                ] = row;

                if (!nombre) continue; // Saltar si no hay nombre

                // Crear ID único para el lead
                const leadId = `lead_${Date.now()}_${imported}`;

                // Normalizar estado
                const normalizedEstado = STATUS_MAP[String(estado || 'SIN_RESPONDER').toUpperCase().trim()] || 'SIN_RESPONDER';

                // Preparar documento del lead
                const leadData = {
                    id: imported + 1, // ID secuencial para la UI
                    nombre: String(nombre || '').trim(),
                    telefono: String(telefono || '').trim(),
                    propiedadInteres: String(propiedad || '').trim(),
                    producto: String(producto || '').trim(),
                    notas: String(notas || '').trim(),
                    observaciones: String(observaciones || '').trim(),
                    estado: normalizedEstado,
                    companyId: COMPANY_ID,
                    fechaCreacion: fecha ? new Date(fecha).toISOString() : new Date().toISOString(),
                    fechaActualizacion: new Date().toISOString(),
                    source: 'excel_import_2026-01-14'
                };

                // Guardar en Firestore
                await setDoc(doc(db, 'leads', leadId), leadData);
                imported++;

                if (imported % 20 === 0) {
                    console.log(`   Importados: ${imported}/${dataRows.length}`);
                }

            } catch (rowError) {
                console.error(`   ⚠️ Error en fila:`, row, rowError.message);
                errors++;
            }
        }

        console.log(`\n✅ Importación completada:`);
        console.log(`   - Importados: ${imported}`);
        console.log(`   - Errores: ${errors}`);

        return imported;
    } catch (error) {
        console.error('❌ Error importando leads:', error);
        throw error;
    }
}

/**
 * Verificar estado actual
 */
async function verifyState() {
    console.log('\n🔍 Verificando estado actual...\n');

    try {
        // Contar leads
        const leadsRef = collection(db, 'leads');
        const leadsQ = query(leadsRef, where('companyId', '==', COMPANY_ID));
        const leadsSnap = await getDocs(leadsQ);

        // Contar propiedades
        const propsRef = collection(db, 'properties');
        const propsQ = query(propsRef, where('companyId', '==', COMPANY_ID));
        const propsSnap = await getDocs(propsQ);

        console.log(`📊 Estado actual de SIGNATURE REAL ESTATE:`);
        console.log(`   - Leads: ${leadsSnap.size}`);
        console.log(`   - Propiedades: ${propsSnap.size}`);

        // Distribución por estado
        const statusCount = {};
        leadsSnap.forEach(d => {
            const estado = d.data().estado || 'UNKNOWN';
            statusCount[estado] = (statusCount[estado] || 0) + 1;
        });

        console.log(`\n📊 Distribución por estado:`);
        Object.entries(statusCount).forEach(([estado, count]) => {
            console.log(`   - ${estado}: ${count}`);
        });

    } catch (error) {
        console.error('❌ Error verificando:', error);
    }
}

// Main execution
async function main() {
    const action = process.argv[2] || 'verify';

    console.log('═══════════════════════════════════════════════════════════');
    console.log('   MIGRACIÓN DE LEADS - SIGNATURE REAL ESTATE');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`   Acción: ${action.toUpperCase()}`);
    console.log(`   CompanyId: ${COMPANY_ID}`);
    console.log('═══════════════════════════════════════════════════════════');

    try {
        switch (action.toLowerCase()) {
            case 'backup':
                await backupLeads();
                break;

            case 'delete':
                await deleteLeads();
                break;

            case 'import':
                await importLeads();
                break;

            case 'verify':
                await verifyState();
                break;

            case 'all':
                // Ejecutar todo el proceso
                console.log('\n🚀 INICIANDO MIGRACIÓN COMPLETA...\n');

                // 1. Backup
                const backupCount = await backupLeads();

                // 2. Eliminar
                const deleteCount = await deleteLeads();

                // 3. Importar
                const importCount = await importLeads();

                // 4. Verificar
                await verifyState();

                console.log('\n═══════════════════════════════════════════════════════════');
                console.log('   ✅ MIGRACIÓN COMPLETADA EXITOSAMENTE');
                console.log(`   - Backup: ${backupCount} leads`);
                console.log(`   - Eliminados: ${deleteCount} leads`);
                console.log(`   - Importados: ${importCount} leads`);
                console.log('═══════════════════════════════════════════════════════════');
                break;

            default:
                console.log('\nUso: node migrateSignatureLeads.js [backup|delete|import|verify|all]');
        }

    } catch (error) {
        console.error('\n❌ ERROR EN MIGRACIÓN:', error);
    } finally {
        process.exit(0);
    }
}

main();
