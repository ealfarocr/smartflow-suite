import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query } from 'firebase/firestore';
import * as fs from 'fs';
import * as path from 'path';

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

async function findDuplicateLeads() {
    console.log(`🔍 Checking duplicates for company: Signature Real Estate (${COMPANY_ID})...\n`);

    try {
        const leadsRef = collection(db, 'leads');
        const q = query(leadsRef);
        const querySnapshot = await getDocs(q);

        let reportContent = '';
        reportContent += `Total Leads en DB: ${querySnapshot.size}\n`;

        console.log(`📊 Total leads in DB: ${querySnapshot.size}`);

        const companyLeads = [];
        const idDistribution = {};

        querySnapshot.forEach((doc) => {
            const data = doc.data();
            const cid = data.companyId ? String(data.companyId).trim() : 'UNDEFINED';

            idDistribution[cid] = (idDistribution[cid] || 0) + 1;

            // Broader check: Check provided ID OR if it is 'global' OR 'SRE' etc.
            // But first let's see the distribution.
            if (cid === COMPANY_ID) {
                companyLeads.push({ id: doc.id, ...data });
            }
        });

        console.log("📊 ID Distribution:");
        console.log(JSON.stringify(idDistribution, null, 2));

        reportContent += "--- ID DISTRIBUTION ---\n";
        reportContent += JSON.stringify(idDistribution, null, 2) + "\n\n";

        console.log(`📊 Leads for Signature Real Estate: ${companyLeads.length}\n`);

        if (companyLeads.length === 0) {
            console.log("No leads found for this company.");
            return;
        }

        // Check for duplicates by name
        const nameMap = new Map();
        const duplicates = [];

        companyLeads.forEach(lead => {
            const name = lead.nombre || lead.name;
            if (!name) return;

            const normalizedName = String(name).toLowerCase().trim();

            if (nameMap.has(normalizedName)) {
                // We found a duplicate!
                const existing = nameMap.get(normalizedName);

                // If this is the *first* time identifying this group as duplicate, add the existing one too
                // We check if this normalized name is already in our duplicates list
                let group = duplicates.find(g => g.normalizedName === normalizedName);

                if (!group) {
                    group = {
                        normalizedName: normalizedName,
                        leads: [existing] // Add the first one found
                    };
                    duplicates.push(group);
                }

                // Add current lead to the group
                group.leads.push(lead);

            } else {
                nameMap.set(normalizedName, lead);
            }
        });

        reportContent += `Leads para Signature Real Estate (${COMPANY_ID}): ${companyLeads.length}\n\n`;

        if (duplicates.length === 0) {
            reportContent += "✅ No se encontraron contactos duplicados por nombre.";
            console.log("No detected duplicates.");
        } else {
            console.log(`⚠️ Found ${duplicates.length} duplicates.`);

            reportContent += "--- REPORTE DE LEADS DUPLICADOS (SIGNATURE REAL ESTATE) ---\n\n";

            duplicates.forEach((group, index) => {
                const displayName = group.leads[0].nombre || group.leads[0].name;
                reportContent += `${index + 1}. NOMBRE: "${displayName}"\n`;
                reportContent += `   (Se encontraron ${group.leads.length} copias)\n`;

                group.leads.forEach(l => {
                    const status = l.estado || 'UNKNOWN';
                    const email = l.email || 'N/A';
                    const phone = l.telefono || 'N/A';
                    reportContent += `   - ID: ${l.id} | Email: ${email} | Phone: ${phone} | Estado: ${status}\n`;
                });
                reportContent += "\n";
            });
            reportContent += "------------------------\n";
        }

        fs.writeFileSync('duplicates_report_final.txt', reportContent, 'utf8');
        console.log("Report updated.");


    } catch (error) {
        console.error("❌ ERROR:", error);
    } finally {
        process.exit(0);
    }
}

findDuplicateLeads();
