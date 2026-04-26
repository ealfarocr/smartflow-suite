// SmartFlow WhatsApp Connector - Content Script
// Injects "Send to SmartFlow" button in WhatsApp Web

(function () {
    'use strict';

    let currentUser = null;
    let buttonInjected = false;
    const MASTER_ADMIN_EMAILS = ['publicidadynegociosenlinea@gmail.com', 'admin@smartflow.app', 'extension@smartflow-suite.com'];

    // Check authentication status
    async function checkAuth() {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage({ type: 'GET_USER' }, (response) => {
                currentUser = response?.user || null;
                resolve(currentUser);
            });
        });
    }

    // Check if current user is Master Admin
    function isMasterAdmin() {
        return currentUser && MASTER_ADMIN_EMAILS.includes(currentUser.email);
    }

    // Extract phone number from WhatsApp (v2 - Robust 2026)
    function extractPhone() {
        const phoneRegex = /^\+?\d[\d\s\-\(\)]{7,}$/;
        const cleanPhone = (text) => text.replace(/[^\d\+]/g, '');

        // Strategy 1: Look for phone in header text (unsaved contacts show phone as name)
        const header = document.querySelector('#main header');
        if (header) {
            const spans = header.querySelectorAll('span[dir="auto"]');
            for (const span of spans) {
                const text = span.textContent.trim();
                if (text && phoneRegex.test(text)) {
                    console.log('📱 SmartFlow found phone via Strategy 1 (header):', cleanPhone(text));
                    return cleanPhone(text);
                }
            }
        }

        // Strategy 2: Look for User ID in Profile Image URL
        const profileImg = header ? header.querySelector('img') : null;
        if (profileImg && profileImg.src) {
            const match = profileImg.src.match(/u=(\d+)/);
            if (match && match[1] && match[1].length >= 8) {
                console.log('📱 SmartFlow found phone via Strategy 2 (profile img):', '+' + match[1]);
                return '+' + match[1];
            }
        }

        // Strategy 3: Scan the ENTIRE page for phone patterns near contact info
        // This catches the side panel regardless of WhatsApp's DOM structure changes
        const allElements = document.querySelectorAll('span, div, p, h1, h2, h3, h4, section');
        const foundPhones = [];

        for (const el of allElements) {
            // Only check direct text content (not children) to avoid duplicates
            const directText = Array.from(el.childNodes)
                .filter(n => n.nodeType === Node.TEXT_NODE)
                .map(n => n.textContent.trim())
                .join('');

            if (!directText) continue;

            // Match phone patterns: +506 8993 0670, +1 (555) 123-4567, etc.
            const phoneMatch = directText.match(/(\+\d[\d\s\-\(\)]{7,20})/);
            if (phoneMatch) {
                const cleaned = cleanPhone(phoneMatch[1]);
                if (cleaned.length >= 8 && cleaned.length <= 20) {
                    // Check it's not inside the chat messages area (avoid matching phone numbers in messages)
                    const isInChat = el.closest('[data-testid="msg-container"]') || el.closest('div[class*="message"]');
                    if (!isInChat) {
                        foundPhones.push({ phone: cleaned, element: el });
                    }
                }
            }

            // Also try textContent for elements that render the phone as a single text
            const text = el.textContent.trim();
            if (text && text !== directText && /^\+\d[\d\s\-]{7,20}$/.test(text)) {
                const cleaned = cleanPhone(text);
                if (cleaned.length >= 8 && cleaned.length <= 20) {
                    const isInChat = el.closest('[data-testid="msg-container"]') || el.closest('div[class*="message"]');
                    if (!isInChat) {
                        // Prefer smaller/leaf elements (more specific)
                        const childCount = el.querySelectorAll('*').length;
                        foundPhones.push({ phone: cleaned, element: el, childCount });
                    }
                }
            }
        }

        if (foundPhones.length > 0) {
            // Sort by child count (smallest = most specific element) and pick the first
            foundPhones.sort((a, b) => (a.childCount || 0) - (b.childCount || 0));
            console.log('📱 SmartFlow found phone via Strategy 3 (full scan):', foundPhones[0].phone);
            return foundPhones[0].phone;
        }

        // Strategy 4: Try data-testid selectors for contact info drawer
        const contactInfoSelectors = [
            'div[data-testid="contact-info-drawer"] span[dir="auto"]',
            'div[data-testid="contact-info-drawer"] span',
            'section span[dir="auto"]',
            '[data-testid="chat-info-drawer"] span[dir="auto"]'
        ];

        for (const selector of contactInfoSelectors) {
            const elements = document.querySelectorAll(selector);
            for (const el of elements) {
                const text = el.textContent.trim();
                if (text && /^\+?\d[\d\s\-\(\)]{7,}$/.test(text)) {
                    const cleaned = cleanPhone(text);
                    if (cleaned.length >= 8) {
                        console.log('📱 SmartFlow found phone via Strategy 4 (contact drawer):', cleaned);
                        return cleaned;
                    }
                }
            }
        }

        return '';
    }

    // Extract contact name
    function extractName() {
        // Strategy 1: Header title
        const header = document.querySelector('#main header');
        if (header) {
            // Usually the name is the first span with dir="auto"
            const nameSpan = header.querySelector('span[dir="auto"]');
            if (nameSpan) {
                const text = nameSpan.textContent;
                // Return if it doesn't look like a phone number (unless name IS phone)
                if (text) return text;
            }
        }

        // Strategy 2: Document title fallback (usually "Name - WhatsApp")
        const docTitle = document.title;
        if (docTitle && docTitle.includes('WhatsApp')) {
            // Remove notification count like "(2) Name - WhatsApp"
            let cleanTitle = docTitle.replace(/^\(\d+\)\s*/, '');
            cleanTitle = cleanTitle.replace(/ - WhatsApp$/, '');
            if (cleanTitle) return cleanTitle;
        }

        return 'Contacto de WhatsApp'; // Fallback
    }

    // Extract last message
    function extractLastMessage() {
        // Get all message containers
        const msgContainers = document.querySelectorAll('div[data-testid="msg-container"]');
        if (msgContainers && msgContainers.length > 0) {
            const lastContainer = msgContainers[msgContainers.length - 1];
            // Look for text content
            const textSpan = lastContainer.querySelector('span.selectable-text');
            if (textSpan) return textSpan.textContent.trim();
        }
        return '';
    }

    // Create the SmartFlow button
    function createButton() {
        const btn = document.createElement('button');
        btn.id = 'smartflow-send-btn';
        btn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
            </svg>
            <span>SmartFlow</span>
        `;
        btn.title = 'Enviar contacto a SmartFlow Suite';

        btn.addEventListener('click', handleSendToSmartFlow);

        return btn;
    }

    // Show business selector modal for Master Admin (Dynamic)
    function showBusinessSelector(leadData) {
        return new Promise((resolve) => {
            // Remove existing modal
            const existing = document.getElementById('smartflow-business-modal');
            if (existing) existing.remove();

            // Create loading state modal first
            const modal = document.createElement('div');
            modal.id = 'smartflow-business-modal';
            modal.innerHTML = `
                <div class="smartflow-modal-backdrop">
                    <div class="smartflow-modal-content">
                        <div class="smartflow-modal-header">
                            <span class="smartflow-modal-icon">⚡</span>
                            <h3>Cargando Empresas...</h3>
                        </div>
                        <p class="smartflow-modal-subtitle">Obteniendo lista de negocios...</p>
                        <div class="smartflow-loading">
                            <svg class="spinner" width="24" height="24" viewBox="0 0 24 24">
                                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none" stroke-dasharray="60" stroke-linecap="round"/>
                            </svg>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);

            // Fetch companies via background script
            chrome.runtime.sendMessage({ type: 'GET_COMPANIES' }, (response) => {
                let companies = [];

                // Manual list of companies - CONFIRMED IDs from Firestore (2026-01-28)
                const manualCompanies = [
                    { id: 'SE_ALES_SFRE_DIAGNOSTICO__DB_1768891604327', name: 'SEÑALES SFRE DIAGNOSTICO' },
                    { id: 'GIGA_REAL_STATE_DB_1768807087661', name: 'GIGA REAL STATE' },
                    { id: 'SIGNATURE_REAL_ESTATE_DB_1766105902190', name: 'SIGNATURE REAL ESTATE' },
                    { id: 'LOTES_Y_QUINTAS_GUANACASTE_DB_1766081458679', name: 'LOTES Y QUINTAS GUANACASTE' },
                    { id: 'MEXICO_2026_DB_1766071226368', name: 'MEXICO 2026' }
                ];

                if (response && response.success && response.companies.length > 0) {
                    // Use fetched companies, but fill in missing ones from manual list?
                    // Or just prioritize manual if we know fetched is incomplete?
                    // Let's merge: start with manual. If a fetched company has same Name, use fetched ID.

                    companies = manualCompanies.map(manual => {
                        const match = response.companies.find(c =>
                            c.name.toLowerCase().includes(manual.name.toLowerCase()) ||
                            manual.name.toLowerCase().includes(c.name.toLowerCase())
                        );
                        if (match) {
                            return { ...manual, id: match.id }; // Use Real ID
                        }
                        return manual;
                    });

                    // Add any fetched that were not in manual
                    response.companies.forEach(c => {
                        if (!companies.find(existing => existing.id === c.id)) {
                            companies.push(c);
                        }
                    });

                } else {
                    // Fallback to manual list entirely
                    companies = manualCompanies;
                }

                // If fetched list had only 1 (user's own), we likely still have 'fake' IDs for the rest.
                // We will let the user try.

                // DEBUG: Log the companies list to verify IDs
                console.log('🏢 [SmartFlow Debug] Companies List for Modal:', companies);

                // Update modal content with companies
                const modalContent = modal.querySelector('.smartflow-modal-content');
                modalContent.innerHTML = `
                        <div class="smartflow-modal-header">
                            <span class="smartflow-modal-icon">⚡</span>
                            <h3>Seleccionar Negocio</h3>
                        </div>
                        <p class="smartflow-modal-subtitle">¿A qué negocio enviar este lead?</p>
                        <div class="smartflow-business-list">
                            ${companies.map((c, index) => `
                                <label class="smartflow-business-option">
                                    <input type="radio" name="business" value="${c.id}" ${index === 0 ? 'checked' : ''}>
                                    <span>${c.name} <small style="display:none">(${c.id})</small></span>
                                </label>
                            `).join('')}
                        </div>
                        <div class="smartflow-modal-actions">
                            <button class="smartflow-modal-btn cancel" id="smartflow-cancel-btn">Cancelar</button>
                            <button class="smartflow-modal-btn confirm" id="smartflow-confirm-btn">Enviar Lead</button>
                        </div>
                `;

                // Re-bind listeners
                document.getElementById('smartflow-cancel-btn').addEventListener('click', () => {
                    modal.remove();
                    resolve(null);
                });

                document.getElementById('smartflow-confirm-btn').addEventListener('click', () => {
                    const selected = document.querySelector('input[name="business"]:checked');
                    if (selected) {
                        const company = companies.find(c => c.id === selected.value);
                        console.log('✅ [SmartFlow Debug] User Selected Company:', company);
                        modal.remove();
                        resolve(company);
                    } else {
                        resolve(null);
                    }
                });

                // Close on backdrop
                modal.querySelector('.smartflow-modal-backdrop').addEventListener('click', (e) => {
                    if (e.target.classList.contains('smartflow-modal-backdrop')) {
                        modal.remove();
                        resolve(null);
                    }
                });
            });
        });
    }

    // Handle send to SmartFlow
    async function handleSendToSmartFlow(e) {
        e.preventDefault();
        e.stopPropagation();

        const btn = document.getElementById('smartflow-send-btn');
        if (!btn) return;

        // Non-blocking check for UX speed, but blocking for logic
        // We need auth to proceed
        let user = currentUser;
        if (!user) {
            user = await checkAuth();
        }

        if (!user) {
            showNotification('⚠️ Click en el icono SmartFlow (🟠) en la barra del navegador e inicia sesión', 'error');
            return;
        }

        // Extract data
        const phone = extractPhone();
        const name = extractName();
        const message = extractLastMessage();

        if (!phone) {
            showNotification('⚠️ Teléfono no encontrado. Por favor haz CLICK en el nombre del contacto para abrir su info e intenta de nuevo.', 'error');
            return;
        }

        if (!phone && !name) {
            showNotification('⚠️ No se pudo extraer información del contacto', 'error');
            return;
        }

        const leadData = {
            name: name || phone,
            phone: phone,
            message: message ? `Último mensaje: ${message}` : 'Importado desde WhatsApp Web',
            email: ''
        };

        // If Master Admin, show dynamic business selector
        let targetCompanyId = null;
        let targetCompanyName = null;

        if (isMasterAdmin()) {
            const targetCompany = await showBusinessSelector(leadData);
            if (!targetCompany) {
                // User cancelled
                return;
            }
            targetCompanyId = targetCompany.id;
            targetCompanyName = targetCompany.name;
        }

        // Show loading
        btn.classList.add('loading');
        btn.innerHTML = `
            <svg class="spinner" width="16" height="16" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" fill="none" stroke-dasharray="60" stroke-linecap="round"/>
            </svg>
            <span>Enviando...</span>
        `;

        try {
            // Send to background script
            const response = await new Promise((resolve) => {
                chrome.runtime.sendMessage({
                    type: 'ADD_LEAD',
                    lead: { ...leadData, targetCompanyId }, // Pass targetCompanyId
                }, resolve);
            });

            if (response.success) {
                // DEBUG: Log the full result
                console.log('✅ [SmartFlow Debug] Response from Background:', JSON.stringify(response, null, 2));

                // Update stats
                chrome.runtime.sendMessage({ type: 'INCREMENT_STATS' });

                const successMsg = targetCompanyName
                    ? `🚀 LEAD ENVIADO A: ${targetCompanyName}!`
                    : '🚀 LEAD ENVIADO A SMARTFLOW!';

                showNotification(successMsg, 'success');

                // Show success state
                btn.innerHTML = `
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="20,6 9,17 4,12"/>
                    </svg>
                    <span>¡Enviado!</span>
                `;
                btn.classList.remove('loading');
                btn.classList.add('success');

                // Reset after 3 seconds
                setTimeout(() => {
                    btn.classList.remove('success');
                    btn.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
                        </svg>
                        <span>SmartFlow</span>
                    `;
                }, 3000);
            } else {
                throw new Error(response.error || 'Error desconocido');
            }

        } catch (error) {
            console.error('SmartFlow Error:', error);

            // Better error messages based on error type
            let errorMsg = error.message;
            if (error.message.includes('authentication') || error.message.includes('authenticated') || error.message.includes('No authenticated')) {
                errorMsg = 'Sesión expirada. Click en icono SmartFlow (🟠) → Cerrar Sesión → Volver a Iniciar Sesión';
            }

            showNotification('❌ ' + errorMsg, 'error');

            // Reset button
            btn.classList.remove('loading');
            btn.innerHTML = `
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
                </svg>
                <span>SmartFlow</span>
            `;
        }
    }

    // Show notification toast
    function showNotification(message, type = 'info') {
        const existing = document.getElementById('smartflow-notification');
        if (existing) existing.remove();

        const notification = document.createElement('div');
        notification.id = 'smartflow-notification';
        notification.className = `smartflow-notification ${type}`;
        notification.textContent = message;

        document.body.appendChild(notification);

        setTimeout(() => notification.classList.add('show'), 10);

        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => notification.remove(), 300);
        }, 4000);
    }

    // Inject floating button into WhatsApp
    function injectButton() {
        // Check if button already exists
        if (document.getElementById('smartflow-send-btn')) {
            return true;
        }

        // Check if we're in a conversation (look for footer input or main panel)
        const hasFooter = document.querySelector('footer');
        const hasMain = document.getElementById('main');
        const hasConversation = document.querySelector('div[data-testid="conversation-panel-wrapper"]');

        if (!hasFooter && !hasMain && !hasConversation) {
            console.log('Thinking... waiting for chat panel (footer/main not found)...');
            return false;
        }

        const btn = createButton();

        // Make it a floating button
        // Inline styles provide initial state, but classes will augment it
        btn.style.cssText = `
            position: fixed !important;
            bottom: 30px !important;
            right: 30px !important;
            z-index: 999999 !important;
            display: flex !important; 
            align-items: center !important;
            gap: 8px !important;
        `;

        document.body.appendChild(btn);
        buttonInjected = true;
        console.log('✅ SmartFlow button injected (v1.0.18)');
        return true;
    }

    // Watch for chat changes
    function observeChanges() {
        const observer = new MutationObserver((mutations) => {
            if (!document.getElementById('smartflow-send-btn')) {
                // Throttle injection attempts
                if (Math.random() < 0.3) injectButton();
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // Listen for auth changes from popup
    chrome.runtime.onMessage.addListener((message) => {
        if (message.type === 'AUTH_CHANGED') {
            currentUser = message.user;

            const btn = document.getElementById('smartflow-send-btn');
            if (btn) {
                if (currentUser) {
                    btn.classList.remove('disabled');
                    btn.title = 'Enviar contacto a SmartFlow Suite';
                } else {
                    btn.classList.add('disabled');
                    btn.title = 'Inicia sesión en SmartFlow para usar';
                }
            }
        }
    });

    // Initialize
    async function init() {
        console.log('🚀 SmartFlow WhatsApp Connector v1.0.19 - ROBUST PHONE DETECTION initialized');

        await checkAuth();
        observeChanges();

        // Try multiple times at startup
        setTimeout(injectButton, 1000);
        setTimeout(injectButton, 3000);
        setTimeout(injectButton, 5000);
    }

    // Wait for page to load
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
