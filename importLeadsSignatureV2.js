/**
 * Script de Importación de Leads - SIGNATURE REAL ESTATE
 * Versión 2026-02-03 con NUEVAS COLUMNAS
 * 
 * Columnas esperadas:
 * A: ID | B: INGRESO | C: AMPAN (Campaña) | D: NOMBRE | E: EMPRESA
 * F: TELEFONO | G: EMAIL | H: PROPIEDAD | I: OBSERVACIONES
 * J: COMENTARIOS | K: ESTADO | L: PRECIO
 */

import admin from 'firebase-admin';
import fs from 'fs';
import * as XLSX from 'xlsx';

// Cargar credenciales
const serviceAccount = JSON.parse(
    fs.readFileSync('g:\\Mi unidad\\CLIENTES\\SMARTFLOW SUITE\\smartflow-saas-firebase-adminsdk-fbsvc-515097f959.json', 'utf8')
);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const COMPANY_ID = 'SIGNATURE_REAL_ESTATE_DB_1766105902190';
const EXCEL_PATH = 'c:\\Users\\PC\\APPS ANTIGRAVITY\\SMARTFLOW SUITE\\leads_signature_new.xlsx';

// Mapeo de estados
const STATUS_MAP = {
    'CALIENTE': 'CALIENTE',
    'TIBIO': 'TIBIO',
    'FRIO': 'FRIO',
    'SIN_RESPONDER': 'SIN_RESPONDER',
    'SIN RESPONDER': 'SIN_RESPONDER',
    'DESCARTADO': 'DESCARTADO',
    'CERRADO': 'CERRADO',
    'GANADO': 'GANADO',
    'BROKER': 'BROKER'
};

async function importLeads() {
    console.log('═══════════════════════════════════════════════════════════');
    console.log('   📥 IMPORTACIÓN DE LEADS - SIGNATURE REAL ESTATE');
    console.log('═══════════════════════════════════════════════════════════');
    console.log(`   Archivo: ${EXCEL_PATH}`);
    console.log(`   Company ID: ${COMPANY_ID}`);
    console.log('═══════════════════════════════════════════════════════════\n');

    try {
        // Verificar que el archivo existe
        if (!fs.existsSync(EXCEL_PATH)) {
            console.error(`❌ No se encontró el archivo Excel en: ${EXCEL_PATH}`);
            process.exit(1);
        }

        // Leer Excel
        const workbook = XLSX.readFile(EXCEL_PATH);
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        console.log(`📊 Total filas en Excel: ${data.length}`);

        // Headers esperados (fila 1)
        const headers = data[0];
        console.log(`📋 Headers detectados: ${JSON.stringify(headers)}\n`);

        // Encontrar índices de columnas
        const findCol = (keywords) => {
            for (const kw of keywords) {
                const idx = headers.findIndex(h =>
                    h && String(h).toLowerCase().includes(kw.toLowerCase())
                );
                if (idx !== -1) return idx;
            }
            return -1;
        };

        // Mapeo de columnas
        const COL = {
            id: findCol(['id']),
            ingreso: findCol(['ingreso', 'fecha']),
            campana: findCol(['ampan', 'campaña', 'campaign']),
            nombre: findCol(['nombre', 'name']),
            empresa: findCol(['empresa', 'company']),
            telefono: findCol(['telefono', 'tel', 'phone']),
            email: findCol(['email', 'correo', 'mail']),
            propiedad: findCol(['propiedad', 'property']),
            observaciones: findCol(['observ']),
            comentarios: findCol(['comentario', 'comment']),
            estado: findCol(['estado', 'status']),
            precio: findCol(['precio', 'price'])
        };

        console.log('📌 Índices de columnas encontrados:');
        Object.entries(COL).forEach(([key, val]) => {
            console.log(`   ${key}: ${val >= 0 ? val : 'NO ENCONTRADO'}`);
        });
        console.log('');

        // Procesar filas (saltando header)
        let imported = 0;
        let skipped = 0;
        const timestamp = Date.now();
        const batch = db.batch();

        for (let i = 1; i < data.length; i++) {
            const row = data[i];

            // Saltar filas vacías
            if (!row || row.length === 0) {
                skipped++;
                continue;
            }

            const nombre = row[COL.nombre] ? String(row[COL.nombre]).trim() : '';
            const telefono = row[COL.telefono] ? String(row[COL.telefono]).trim() : '';

            // Debe tener al menos nombre o teléfono
            if (!nombre && !telefono) {
                skipped++;
                continue;
            }

            // Normalizar estado
            let rawEstado = row[COL.estado] ? String(row[COL.estado]).toUpperCase().trim() : 'SIN_RESPONDER';
            const estado = STATUS_MAP[rawEstado] || 'SIN_RESPONDER';

            // Parsear fecha de ingreso
            let fechaIngreso = new Date().toISOString();
            if (COL.ingreso >= 0 && row[COL.ingreso]) {
                try {
                    // Excel puede tener números seriales de fecha
                    const rawFecha = row[COL.ingreso];
                    if (typeof rawFecha === 'number') {
                        // Convertir serial de Excel a fecha
                        const excelDate = new Date((rawFecha - 25569) * 86400 * 1000);
                        fechaIngreso = excelDate.toISOString();
                    } else {
                        fechaIngreso = new Date(rawFecha).toISOString();
                    }
                } catch (e) {
                    // Mantener fecha actual si falla el parseo
                }
            }

            // Crear documento del lead
            const leadId = `lead_import_${timestamp}_${i}`;
            const leadData = {
                id: i,
                nombre: nombre,
                telefono: telefono,
                email: COL.email >= 0 && row[COL.email] ? String(row[COL.email]).trim() : '',
                empresa: COL.empresa >= 0 && row[COL.empresa] ? String(row[COL.empresa]).trim() : '',
                propiedadInteres: COL.propiedad >= 0 && row[COL.propiedad] ? String(row[COL.propiedad]).trim() : '',
                campana: COL.campana >= 0 && row[COL.campana] ? String(row[COL.campana]).trim() : '',
                observaciones: COL.observaciones >= 0 && row[COL.observaciones] ? String(row[COL.observaciones]).trim() : '',
                comentarios: COL.comentarios >= 0 && row[COL.comentarios] ? String(row[COL.comentarios]).trim() : '',
                estado: estado,
                precio: COL.precio >= 0 && row[COL.precio] ? String(row[COL.precio]).trim() : '',
                companyId: COMPANY_ID,
                fechaCreacion: fechaIngreso,
                fechaActualizacion: new Date().toISOString(),
                source: 'excel_import_2026-02-03'
            };

            // Agregar al batch
            const docRef = db.collection('leads').doc(leadId);
            batch.set(docRef, leadData);
            imported++;

            // Batch commit cada 400 (límite de Firestore es 500)
            if (imported % 400 === 0) {
                await batch.commit();
                console.log(`   ✅ Importados: ${imported}`);
            }
        }

        // Commit final
        if (imported % 400 !== 0) {
            await batch.commit();
        }

        console.log('\n═══════════════════════════════════════════════════════════');
        console.log(`   ✅ IMPORTACIÓN COMPLETADA`);
        console.log(`   - Importados: ${imported}`);
        console.log(`   - Saltados (vacíos): ${skipped}`);
        console.log('═══════════════════════════════════════════════════════════\n');

        // Verificar
        const verifySnap = await db.collection('leads')
            .where('companyId', '==', COMPANY_ID)
            .get();
        console.log(`📊 Total leads en Firebase ahora: ${verifySnap.size}`);

    } catch (error) {
        console.error('❌ ERROR:', error);
    } finally {
        process.exit(0);
    }
}

importLeads();
