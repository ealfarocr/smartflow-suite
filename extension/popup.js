// SmartFlow WhatsApp Connector - Popup Script

// Firebase SDK (inline for extension compatibility)
const FIREBASE_API_KEY = "AIzaSyDFRR1KqFq7eVTGfcmSyG_dV6Q0Yopf5Gs";
const FIREBASE_PROJECT_ID = "smartflow-saas";

// DOM Elements
const loginForm = document.getElementById('loginForm');
const loggedIn = document.getElementById('loggedIn');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const loginBtn = document.getElementById('loginBtn');
const googleBtn = document.getElementById('googleBtn');
const logoutBtn = document.getElementById('logoutBtn');
const errorDiv = document.getElementById('error');
const userEmailSpan = document.getElementById('userEmail');
const userCompanySpan = document.getElementById('userCompany');
const leadsTodaySpan = document.getElementById('leadsToday');
const leadsTotalSpan = document.getElementById('leadsTotal');

// Show error message
function showError(message) {
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    setTimeout(() => {
        errorDiv.style.display = 'none';
    }, 5000);
}

// Firebase REST API Login with Email
async function loginWithEmail(email, password) {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`;

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            email,
            password,
            returnSecureToken: true
        })
    });

    const data = await response.json();

    if (data.error) {
        throw new Error(data.error.message);
    }

    return data;
}

// Get user data from Firestore
async function getUserData(idToken, userId) {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/users/${userId}`;

    const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${idToken}` }
    });

    if (!response.ok) return null;

    const data = await response.json();
    return data.fields;
}

// Update UI for logged in state
function showLoggedIn(userData) {
    loginForm.style.display = 'none';
    loggedIn.style.display = 'block';

    userEmailSpan.textContent = userData.email || 'Usuario';
    userCompanySpan.textContent = userData.companyName || userData.businessName || 'SmartFlow Suite';
    leadsTodaySpan.textContent = userData.leadsToday || '0';
    leadsTotalSpan.textContent = userData.leadsTotal || '0';
}

// Update UI for logged out state
function showLoggedOut() {
    loginForm.style.display = 'flex';
    loggedIn.style.display = 'none';
    if (emailInput) emailInput.value = '';
    if (passwordInput) passwordInput.value = '';
}

// Check if user is logged in
async function checkAuth() {
    const stored = await chrome.storage.local.get(['smartflow_user']);

    if (stored.smartflow_user) {
        showLoggedIn(stored.smartflow_user);
        return true;
    }

    showLoggedOut();
    return false;
}

// Process login response
async function processLogin(authData) {
    // Get user data
    const userData = await getUserData(authData.idToken, authData.localId);

    // Prepare user object
    const user = {
        uid: authData.localId,
        email: authData.email,
        idToken: authData.idToken,
        refreshToken: authData.refreshToken,
        companyName: userData?.businessName?.stringValue || userData?.companyName?.stringValue || '',
        companyId: userData?.companyId?.stringValue || authData.localId,
        leadsToday: 0,
        leadsTotal: 0
    };

    // Save to storage
    await chrome.storage.local.set({ smartflow_user: user });

    // Notify content script
    chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }, (tabs) => {
        tabs.forEach(tab => {
            chrome.tabs.sendMessage(tab.id, { type: 'AUTH_CHANGED', user });
        });
    });

    showLoggedIn(user);
}

// Google Login handler - Opens SmartFlow Suite to authenticate
if (googleBtn) {
    googleBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        // Open SmartFlow Suite in a new tab for Google authentication
        chrome.tabs.create({ url: 'https://smartflow-saas.web.app' });
        showError('Inicia sesión en SmartFlow Suite, luego vuelve aquí y usa tu email/contraseña');
    });
}

// Email Login handler
if (loginBtn) {
    loginBtn.addEventListener('click', async (e) => {
        e.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email || !password) {
            showError('Por favor ingresa email y contraseña');
            return;
        }

        loginBtn.disabled = true;
        loginBtn.textContent = 'Iniciando...';

        try {
            // Login with Firebase
            const authData = await loginWithEmail(email, password);
            await processLogin(authData);

        } catch (error) {
            console.error('Login error:', error);
            let message = 'Error al iniciar sesión';

            if (error.message.includes('INVALID_PASSWORD') || error.message.includes('EMAIL_NOT_FOUND')) {
                message = 'Email o contraseña incorrectos';
            } else if (error.message.includes('TOO_MANY_ATTEMPTS')) {
                message = 'Demasiados intentos. Espera unos minutos.';
            } else if (error.message.includes('INVALID_LOGIN_CREDENTIALS')) {
                message = 'Tu cuenta solo usa Google. Crea una contraseña en SmartFlow Suite.';
            }

            showError(message);
        } finally {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Iniciar Sesión';
        }
    });
}

const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');

// Password Reset
async function resetPassword(email) {
    const url = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_API_KEY}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            requestType: "PASSWORD_RESET",
            email: email
        })
    });
    const data = await response.json();
    if (data.error) throw new Error(data.error.message);
    return data;
}

// Forgot Password Handler
if (forgotPasswordBtn) {
    forgotPasswordBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim();

        if (!email) {
            showError('Escribe tu correo arriba para recuperar');
            return;
        }

        const originalText = forgotPasswordBtn.textContent;
        forgotPasswordBtn.textContent = 'Enviando...';
        forgotPasswordBtn.style.opacity = '0.5';

        try {
            await resetPassword(email);
            // Show success styling reuse error div
            errorDiv.style.background = 'rgba(0, 206, 209, 0.1)';
            errorDiv.style.color = '#00CED1';
            errorDiv.style.borderColor = 'rgba(0, 206, 209, 0.3)';
            showError('✅ Correo enviado. Revisa tu bandeja.');

            // Reset style after delay (optional, but keep it simple)
        } catch (error) {
            console.error(error);
            // Reset error style to red
            errorDiv.style.background = '';
            errorDiv.style.color = '';
            errorDiv.style.borderColor = '';

            let msg = 'Error al enviar';
            if (error.message.includes('EMAIL_NOT_FOUND')) msg = 'Email no registrado';
            showError(msg);
        } finally {
            forgotPasswordBtn.textContent = originalText;
            forgotPasswordBtn.style.opacity = '1';
        }
    });
}

// Logout handler
if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        await chrome.storage.local.remove(['smartflow_user']);

        // Notify content script
        chrome.tabs.query({ url: 'https://web.whatsapp.com/*' }, (tabs) => {
            tabs.forEach(tab => {
                chrome.tabs.sendMessage(tab.id, { type: 'AUTH_CHANGED', user: null });
            });
        });

        showLoggedOut();
    });
}

// Initialize
checkAuth();
