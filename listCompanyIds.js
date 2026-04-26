// Script to list all companies/users with their IDs from Firebase
// Run with: node listCompanyIds.js

const https = require('https');
const fs = require('fs');

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyAj-EMUMQK_aKdZsEMAaTCJvcnaC0RlKOY",
    projectId: "smartflow-saas"
};

// Helper to make REST request
function firebaseRequest(path, method = 'GET') {
    return new Promise((resolve, reject) => {
        const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents${path}`;

        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', reject);
    });
}

async function listCompanies() {
    console.log('🔍 Fetching users from Firebase...\n');

    try {
        // Fetch users collection
        const response = await firebaseRequest('/users?pageSize=100');

        if (!response.documents) {
            console.log('❌ No documents found or access denied');
            console.log('Response:', JSON.stringify(response, null, 2));
            return;
        }

        console.log(`Found ${response.documents.length} users:\n`);
        console.log('='.repeat(100));
        console.log('| COMPANY NAME'.padEnd(40) + '| SPREADSHEET ID (companyId)'.padEnd(60) + '|');
        console.log('='.repeat(100));

        const companies = [];

        for (const doc of response.documents) {
            const fields = doc.fields || {};
            const pathParts = doc.name.split('/');
            const docId = pathParts[pathParts.length - 1];

            const companyName = fields.companyName?.stringValue ||
                fields.name?.stringValue ||
                fields.email?.stringValue ||
                docId;
            const spreadsheetId = fields.spreadsheetId?.stringValue ||
                fields.companyId?.stringValue ||
                'N/A';
            const isClient = fields.isClient?.booleanValue === true;
            const plan = fields.plan?.stringValue || 'unknown';

            // Only show clients with valid IDs
            if (isClient && spreadsheetId && spreadsheetId !== 'N/A') {
                companies.push({
                    name: companyName,
                    id: spreadsheetId
                });
                console.log(`| ${companyName.substring(0, 38).padEnd(39)}| ${spreadsheetId.substring(0, 58).padEnd(59)}|`);
            }
        }

        console.log('='.repeat(100));
        console.log(`\n✅ Found ${companies.length} companies with valid IDs\n`);

        // Output as JSON for easy copy-paste
        console.log('\n📋 For extension content.js (copy this):\n');
        console.log('const manualCompanies = [');
        companies.forEach((c, i) => {
            const comma = i < companies.length - 1 ? ',' : '';
            console.log(`    { id: '${c.id}', name: '${c.name.toUpperCase()}' }${comma}`);
        });
        console.log('];');

    } catch (error) {
        console.error('Error:', error.message);
    }
}

listCompanies();
