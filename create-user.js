// Script para crear usuario con email/password en Firebase
const https = require('https');

const FIREBASE_API_KEY = "AIzaSyAj-EMUMQK_aKdZsEMAaTCJvcnaC0RlKOY";

const data = JSON.stringify({
    email: 'admin@smartflow.app',
    password: '123456',
    returnSecureToken: true
});

const options = {
    hostname: 'identitytoolkit.googleapis.com',
    port: 443,
    path: `/v1/accounts:signUp?key=${FIREBASE_API_KEY}`,
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = https.request(options, (res) => {
    let body = '';
    res.on('data', (d) => body += d);
    res.on('end', () => {
        const result = JSON.parse(body);
        if (result.error) {
            console.log('Error:', result.error.message);
        } else {
            console.log('✅ Usuario creado exitosamente!');
            console.log('Email: admin@smartflow.app');
            console.log('Password: 123456');
            console.log('UID:', result.localId);
        }
    });
});

req.on('error', (e) => console.error('Error:', e.message));
req.write(data);
req.end();
