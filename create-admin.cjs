
const https = require('https');

const FIREBASE_API_KEY = "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs"; 
const EMAIL = 'publicidadynegociosenlinea@gmail.com';
const PASSWORD = 'SmartFlow2026!';

const data = JSON.stringify({
    email: EMAIL,
    password: PASSWORD,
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
            console.log('✅ Usuario CREADO/RESETEADO exitosamente!');
            console.log('Email:', EMAIL);
            console.log('Password:', PASSWORD);
            console.log('UID:', result.localId);
        }
    });
});

req.on('error', (e) => console.error('Error:', e.message));
req.write(data);
req.end();
