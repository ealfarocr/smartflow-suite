/**
 * Cloud Functions for SmartFlow Suite
 * 
 * 1. sendResendEmail — Secure email sending via Resend API
 * 2. createLeadFromCampaign — POST /api/v1/leads (server-to-server lead creation)
 * 3. captureAndRedirect — Link Bridge handler (Meta ads → Lead → WhatsApp redirect)
 * 4. getLinkBridgeConfig — Get all slug configs (Master Admin only)
 * 5. saveLinkBridgeConfig — Create/update slug config (Master Admin only)
 * 6. seedBusinessData — Seed pipeline & properties per company
 * 7-11. WhatsApp module (whatsapp.js) — Webhook, send, templates, config, actions
 */

const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");
const admin = require("firebase-admin");
const { Resend } = require("resend");
const crypto = require("crypto");

admin.initializeApp();
const db = admin.firestore();

// Set global options for all functions
setGlobalOptions({ maxInstances: 10 });

// ============================================================================
// CONSTANTS & CONFIG
// ============================================================================

const MASTER_ADMIN_EMAILS = [
    'publicidadynegociosenlinea@gmail.com',
    'ealogistica@gmail.com',
    'adsypublicidad@gmail.com',
    'admin@smartflow.com',
    'soporte@smartflow.com'
];

// API Key for server-to-server communication (Link Bridge → API)
// In production, use Firebase Functions config: functions.config().smartflow.api_key
const API_KEY = process.env.SMARTFLOW_API_KEY || 'sf_live_k7x9m2p4w8q1r5t3v6y0';

// HMAC Secret for signature verification
const HMAC_SECRET = process.env.SMARTFLOW_HMAC_SECRET || 'sf_hmac_j3k8n1p5q9s2u6w0x4z7';

/**
 * Default slug configuration (hardcoded fallback).
 * These are also stored in Firestore `link_bridge_config` collection.
 * Firestore takes priority; this is the bootstrap fallback.
 * 
 * ⚠️ WhatsApp numbers are PLACEHOLDERS — update via Admin UI or Firestore directly.
 */
const DEFAULT_SLUG_CONFIG = {
    guanacaste: {
        business_id: 'LOTES_Y_QUINTAS_GUANACASTE_DB_1766081458679',
        business_name: 'LOTES Y QUINTAS GUANACASTE',
        partner_id: 'socio_guanacaste',
        partner_name: 'Socio Guanacaste',
        whatsapp_number: '50600000000', // ⚠️ PLACEHOLDER — Update in Firestore
        property_slug: 'GEN',
        default_stage: 'FRIO',
        active: true
    },
    giga: {
        business_id: 'GIGA_REAL_STATE_DB_1768807087661',
        business_name: 'GIGA REAL STATE',
        partner_id: 'socio_giga',
        partner_name: 'Socio Giga',
        whatsapp_number: '50600000000', // ⚠️ PLACEHOLDER
        property_slug: 'GEN',
        default_stage: 'FRIO',
        active: true
    },
    signature: {
        business_id: 'SIGNATURE_REAL_ESTATE_DB_1766105902190',
        business_name: 'SIGNATURE REAL ESTATE',
        partner_id: 'socio_signature',
        partner_name: 'Socio Signature',
        whatsapp_number: '50600000000', // ⚠️ PLACEHOLDER
        property_slug: 'GEN',
        default_stage: 'FRIO',
        active: true
    },
    mexico: {
        business_id: 'MEXICO_2026_DB_1766071226368',
        business_name: 'MEXICO 2026',
        partner_id: 'socio_mexico',
        partner_name: 'Socio México',
        whatsapp_number: '5200000000000', // ⚠️ PLACEHOLDER
        property_slug: 'GEN',
        default_stage: 'FRIO',
        active: true
    }
};

// ============================================================================
// RATE LIMITER (In-Memory, per-function instance)
// ============================================================================

const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 100; // Max requests per IP per minute

function checkRateLimit(ip) {
    const now = Date.now();
    const key = ip || 'unknown';

    if (!rateLimitMap.has(key)) {
        rateLimitMap.set(key, { count: 1, windowStart: now });
        return true;
    }

    const entry = rateLimitMap.get(key);

    // Reset window if expired
    if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
        rateLimitMap.set(key, { count: 1, windowStart: now });
        return true;
    }

    // Increment count
    entry.count++;

    if (entry.count > RATE_LIMIT_MAX) {
        return false; // Rate limited
    }

    return true;
}

// Periodic cleanup (every 5 minutes)
setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of rateLimitMap.entries()) {
        if (now - entry.windowStart > RATE_LIMIT_WINDOW_MS * 5) {
            rateLimitMap.delete(key);
        }
    }
}, 5 * 60 * 1000);

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Generate a human-readable lead ID.
 * Format: LM-{LANDING_SLUG}-{property_slug}-{4char_random}
 * Example: LM-GUANACASTE-Lote23-A8F4
 */
function generateLeadId(landingSlug, propertySlug) {
    const slug = (landingSlug || 'UNKNOWN').toUpperCase();
    const prop = propertySlug || 'GEN';
    const short = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `LM-${slug}-${prop}-${short}`;
}

/**
 * Verify HMAC signature
 */
function verifyHmac(payload, signature) {
    if (!signature) return false;
    const expected = crypto
        .createHmac('sha256', HMAC_SECRET)
        .update(JSON.stringify(payload))
        .digest('hex');
    return crypto.timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expected, 'hex')
    );
}

/**
 * Get slug configuration — tries Firestore first, falls back to hardcoded
 */
async function getSlugConfig(slug) {
    const cleanSlug = slug.toLowerCase().trim();

    // 1. Try Firestore
    try {
        const docRef = db.collection('link_bridge_config').doc(cleanSlug);
        const doc = await docRef.get();
        if (doc.exists && doc.data().active !== false) {
            return { slug: cleanSlug, ...doc.data() };
        }
    } catch (e) {
        console.warn(`⚠️ Firestore lookup failed for slug "${cleanSlug}":`, e.message);
    }

    // 2. Fallback to hardcoded
    if (DEFAULT_SLUG_CONFIG[cleanSlug]) {
        return { slug: cleanSlug, ...DEFAULT_SLUG_CONFIG[cleanSlug] };
    }

    return null; // Slug not found
}

/**
 * Check if email is Master Admin
 */
function isMasterAdminEmail(email) {
    if (!email) return false;
    return MASTER_ADMIN_EMAILS.includes(email.toLowerCase().trim());
}

/**
 * Create a lead document in Firestore
 */
async function createLeadInFirestore(leadData) {
    const now = new Date().toISOString();
    // Use Firestore auto-generated doc ID for safety; persist readable ID in lead_id field
    const docRef = db.collection('leads').doc();
    const leadId = generateLeadId(leadData.landing_slug, leadData.property_slug);
    const leadDoc = {
        id: docRef.id,
        lead_id: leadId,
        nombre: leadData.nombre || 'Lead Campaña Meta',
        telefono: leadData.telefono || '',
        email: leadData.email || '',
        empresa: '',
        propiedad: '',
        presupuesto: '',
        estado: leadData.stage || 'FRIO',
        notas: leadData.notas || '',
        fechaIngreso: now.split('T')[0],
        // SmartFlow tenant isolation
        companyId: leadData.business_id,
        // Auto-assign owner from partner
        owner: leadData.partner_id || '',
        assignedTo: leadData.partner_id || '',
        // Meta campaign tracking
        source: leadData.source || 'meta',
        origin_channel: 'whatsapp_ad',
        landing_slug: leadData.landing_slug || '',
        property_slug: leadData.property_slug || 'GEN',
        partner_id: leadData.partner_id || '',
        partner_name: leadData.partner_name || '',
        whatsapp_number: leadData.whatsapp_number || '',
        utm_campaign: leadData.utm_campaign || '',
        utm_source: leadData.utm_source || '',
        utm_medium: leadData.utm_medium || '',
        utm_adset: leadData.utm_adset || '',
        utm_ad: leadData.utm_ad || '',
        utm_content: leadData.utm_content || '',
        utm_term: leadData.utm_term || '',
        fbclid: leadData.fbclid || '',
        // Metadata
        created_at: leadData.created_at || now,
        updated_at: now,
        created_by: 'link_bridge',
        user_agent: leadData.user_agent || '',
        ip_address: leadData.ip_address || ''
    };

    // Write to Firestore using auto-generated doc ref
    await docRef.set(leadDoc);

    // Write audit log entry
    const auditId = `audit_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    await db.collection('activityLog').doc(auditId).set({
        id: auditId,
        type: 'lead_created',
        action: 'Lead creado automáticamente desde campaña Meta',
        leadId: leadId,
        leadName: leadDoc.nombre,
        stage: leadDoc.estado,
        companyId: leadData.business_id,
        source: 'link_bridge',
        landing_slug: leadData.landing_slug,
        partner_id: leadData.partner_id,
        timestamp: now,
        created_at: now
    });

    return { lead_id: leadId, lead: leadDoc };
}


// ============================================================================
// 1. SEND EMAIL VIA RESEND (Existing function — preserved)
// ============================================================================

exports.sendResendEmail = onCall({ cors: true }, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'User must be logged in to send emails.');
    }

    let { apiKey, to, subject, html, text, scheduledAt, fromEmail, fromName, cc } = request.data;

    if (!apiKey || apiKey === 'use-global') {
        // Fallback to global API key if client doesn't provide one (e.g. for new user notifications)
        try {
            const globalSettings = await db.collection('settings').doc('global').get();
            if (globalSettings.exists) {
                apiKey = globalSettings.data().resend_api_key;
            }
        } catch (e) {
            console.error("Error fetching global settings for API key:", e);
        }
    }

    if (!apiKey || apiKey === 'use-global') {
        throw new HttpsError('invalid-argument', 'Missing Resend API Key. Ensure it is provided or configured globally.');
    }
    if (!to || !subject || !html) {
        throw new HttpsError('invalid-argument', 'Missing email details (to, subject, html).');
    }

    const resend = new Resend(apiKey);

    const emailData = {
        from: `${fromName || 'SmartFlow Suite'} <${fromEmail || 'onboarding@resend.dev'}>`,
        to: [to],
        subject: subject,
        html: html,
        text: text || subject
    };

    if (cc && Array.isArray(cc) && cc.length > 0) {
        emailData.cc = cc;
    }

    if (scheduledAt) {
        emailData.scheduled_at = scheduledAt;
    }

    try {
        const data = await resend.emails.send(emailData);

        if (data.error) {
            console.error("Resend Error:", data.error);
            throw new HttpsError('internal', data.error.message || 'Error sending email via Resend.');
        }

        return { success: true, id: data.data.id };

    } catch (error) {
        console.error("Function Error:", error);
        throw new HttpsError('internal', error.message || 'Unknown error occurred.');
    }
});


// ============================================================================
// 2. CREATE LEAD FROM CAMPAIGN — POST API (Server-to-Server)
// ============================================================================

exports.createLeadFromCampaign = onRequest({
    cors: true,
    maxInstances: 20,
    invoker: "public"
}, async (req, res) => {
    // Only allow POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    // Rate limit
    const clientIp = req.headers['x-forwarded-for'] || req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
        return res.status(429).json({ error: 'Rate limit exceeded. Max 100 requests/minute.' });
    }

    // Validate API Key
    const apiKey = req.headers['x-api-key'];
    if (!apiKey || apiKey !== API_KEY) {
        console.warn(`⛔ Invalid API Key from IP: ${clientIp}`);
        return res.status(401).json({ error: 'Invalid or missing API key.' });
    }

    // Optional: Verify HMAC signature (if provided)
    const hmacSignature = req.headers['x-hmac-signature'];
    if (hmacSignature) {
        if (!verifyHmac(req.body, hmacSignature)) {
            console.warn(`⛔ Invalid HMAC signature from IP: ${clientIp}`);
            return res.status(401).json({ error: 'Invalid HMAC signature.' });
        }
    }

    // Validate required fields
    const { business_id, partner_id, stage, source, landing_slug } = req.body;

    if (!business_id) {
        return res.status(400).json({ error: 'Missing required field: business_id' });
    }

    try {
        const result = await createLeadInFirestore({
            business_id,
            partner_id: partner_id || '',
            partner_name: req.body.partner_name || '',
            stage: stage || 'FRIO',
            source: source || 'meta',
            landing_slug: landing_slug || '',
            utm_campaign: req.body.utm_campaign || '',
            utm_source: req.body.utm_source || '',
            utm_medium: req.body.utm_medium || '',
            utm_adset: req.body.utm_adset || '',
            utm_ad: req.body.utm_ad || '',
            utm_content: req.body.utm_content || '',
            utm_term: req.body.utm_term || '',
            fbclid: req.body.fbclid || '',
            nombre: req.body.nombre || 'Lead Campaña Meta',
            telefono: req.body.telefono || '',
            email: req.body.email || '',
            notas: req.body.notas || '',
            created_at: req.body.created_at || new Date().toISOString(),
            user_agent: req.headers['user-agent'] || '',
            ip_address: clientIp
        });

        console.log(`✅ Lead created: ${result.lead_id} for business ${business_id}`);

        return res.status(201).json({
            success: true,
            lead_id: result.lead_id
        });

    } catch (error) {
        console.error("❌ Error creating lead:", error);
        return res.status(500).json({ error: 'Internal server error creating lead.' });
    }
});


// ============================================================================
// 3. CAPTURE AND REDIRECT — Link Bridge Handler
// ============================================================================

exports.captureAndRedirect = onRequest({
    cors: true,
    maxInstances: 30,
    invoker: "public"
}, async (req, res) => {
    const startTime = Date.now();

    // Rate limit
    const clientIp = req.headers['x-forwarded-for'] || req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
        return res.status(429).send(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px">
                <h2>⏳ Demasiadas solicitudes</h2>
                <p>Por favor espera un momento e intenta de nuevo.</p>
            </body></html>
        `);
    }

    // Extract slug from path — supports clean URLs:
    // /guanacaste, /go/guanacaste, or ?slug=guanacaste
    let slug = '';
    const pathParts = req.path.split('/').filter(Boolean);

    if (pathParts.length > 0) {
        // Take the last meaningful segment, skip 'go' if present
        const filtered = pathParts.filter(p => p !== 'go');
        slug = filtered.length > 0 ? filtered[filtered.length - 1] : '';
    }

    // Fallback: check query param
    if (!slug) {
        slug = req.query.slug || '';
    }

    if (!slug) {
        return res.status(400).send(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px">
                <h2>❌ Enlace inválido</h2>
                <p>No se especificó un negocio. Contacta al anunciante.</p>
            </body></html>
        `);
    }

    // Look up slug configuration
    const config = await getSlugConfig(slug);

    if (!config) {
        console.warn(`⛔ Unknown slug: "${slug}" from IP: ${clientIp}`);
        return res.status(404).send(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px">
                <h2>❌ Enlace no encontrado</h2>
                <p>El enlace "<strong>${slug}</strong>" no es válido. Contacta al anunciante.</p>
            </body></html>
        `);
    }

    // Extract UTM params and fbclid from query string
    const utmParams = {
        utm_campaign: req.query.utm_campaign || '',
        utm_source: req.query.utm_source || '',
        utm_medium: req.query.utm_medium || '',
        utm_adset: req.query.utm_adset || '',
        utm_ad: req.query.utm_ad || '',
        utm_content: req.query.utm_content || '',
        utm_term: req.query.utm_term || '',
        fbclid: req.query.fbclid || ''
    };

    try {
        // Create lead in Firestore
        const result = await createLeadInFirestore({
            business_id: config.business_id,
            partner_id: config.partner_id,
            partner_name: config.partner_name || '',
            whatsapp_number: config.whatsapp_number || '',
            property_slug: config.property_slug || 'GEN',
            stage: config.default_stage || 'FRIO',
            source: 'meta',
            landing_slug: slug,
            ...utmParams,
            nombre: 'Lead Campaña Meta',
            created_at: new Date().toISOString(),
            user_agent: req.headers['user-agent'] || '',
            ip_address: clientIp
        });

        const leadId = result.lead_id;
        const elapsed = Date.now() - startTime;
        console.log(`✅ [Link Bridge] Lead ${leadId} created for "${slug}" (${config.business_name}) in ${elapsed}ms`);

        // Build WhatsApp redirect URL
        const whatsappNumber = config.whatsapp_number.replace(/[^0-9]/g, '');
        const message = `Hola, vengo del anuncio. ID: ${leadId}`;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodedMessage}`;

        // Serve a quick HTML page that shows loading and redirects
        // This gives us <500ms perceived latency and a fallback link
        return res.status(200).send(`
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Conectando con ${config.business_name}...</title>
    <meta http-equiv="refresh" content="2;url=${whatsappUrl}">
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #0a0a0a, #1a1a2e);
            color: #fff;
        }
        .container {
            text-align: center;
            padding: 40px;
            max-width: 400px;
        }
        .spinner {
            width: 48px;
            height: 48px;
            border: 4px solid rgba(255,215,0,0.2);
            border-top-color: #ffd700;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
            margin: 0 auto 24px;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        h2 {
            font-size: 20px;
            font-weight: 600;
            margin-bottom: 12px;
            color: #ffd700;
        }
        p {
            font-size: 14px;
            color: rgba(255,255,255,0.7);
            line-height: 1.5;
            margin-bottom: 24px;
        }
        .lead-id {
            font-family: monospace;
            font-size: 12px;
            color: rgba(255,255,255,0.4);
            background: rgba(255,255,255,0.05);
            padding: 8px 16px;
            border-radius: 8px;
            display: inline-block;
            margin-bottom: 20px;
        }
        a.fallback {
            display: inline-block;
            padding: 12px 32px;
            background: #25d366;
            color: #fff;
            text-decoration: none;
            border-radius: 30px;
            font-weight: 600;
            font-size: 15px;
            transition: transform 0.2s;
        }
        a.fallback:hover { transform: scale(1.05); }
    </style>
</head>
<body>
    <div class="container">
        <div class="spinner"></div>
        <h2>Conectando con ${config.business_name}</h2>
        <p>Te estamos redirigiendo a WhatsApp...</p>
        <div class="lead-id">Ref: ${leadId}</div>
        <br><br>
        <a href="${whatsappUrl}" class="fallback">Abrir WhatsApp</a>
    </div>
    <script>
        // Immediate redirect attempt via JS (faster than meta refresh)
        setTimeout(function() {
            window.location.href = "${whatsappUrl}";
        }, 300);
    </script>
</body>
</html>
        `);

    } catch (error) {
        console.error(`❌ [Link Bridge] Error for slug "${slug}":`, error);
        return res.status(500).send(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px">
                <h2>⚠️ Error temporal</h2>
                <p>Hubo un problema procesando tu solicitud. Por favor intenta de nuevo.</p>
                <br>
                <a href="https://wa.me/${config.whatsapp_number}" style="color:#25d366;font-size:18px">
                    Contactar por WhatsApp directamente
                </a>
            </body></html>
        `);
    }
});


// ============================================================================
// 4. GET LINK BRIDGE CONFIG — Callable (Master Admin only)
// ============================================================================

exports.getLinkBridgeConfig = onCall({ cors: true }, async (request) => {
    // Auth check
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    if (!isMasterAdminEmail(request.auth.token.email)) {
        throw new HttpsError('permission-denied', 'Solo el administrador puede ver esta configuración.');
    }

    try {
        // Get all configs from Firestore
        const snapshot = await db.collection('link_bridge_config').get();
        const configs = {};

        snapshot.forEach(doc => {
            configs[doc.id] = { slug: doc.id, ...doc.data() };
        });

        // Merge with defaults (in case Firestore is empty)
        for (const [slug, config] of Object.entries(DEFAULT_SLUG_CONFIG)) {
            if (!configs[slug]) {
                configs[slug] = { slug, ...config, from_default: true };
            }
        }

        return { success: true, configs };

    } catch (error) {
        console.error("Error fetching link bridge config:", error);
        throw new HttpsError('internal', 'Error obteniendo configuración.');
    }
});


// ============================================================================
// 5. SAVE LINK BRIDGE CONFIG — Callable (Master Admin only)
// ============================================================================

exports.saveLinkBridgeConfig = onCall({ cors: true }, async (request) => {
    // Auth check
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    if (!isMasterAdminEmail(request.auth.token.email)) {
        throw new HttpsError('permission-denied', 'Solo el administrador puede modificar esta configuración.');
    }

    const { slug, config } = request.data;

    if (!slug || !config) {
        throw new HttpsError('invalid-argument', 'Faltan campos: slug y config son requeridos.');
    }

    if (!config.business_id || !config.whatsapp_number) {
        throw new HttpsError('invalid-argument', 'config debe incluir business_id y whatsapp_number.');
    }

    const cleanSlug = slug.toLowerCase().trim().replace(/[^a-z0-9_-]/g, '');

    if (!cleanSlug) {
        throw new HttpsError('invalid-argument', 'Slug inválido.');
    }

    try {
        const docData = {
            business_id: config.business_id,
            business_name: config.business_name || '',
            partner_id: config.partner_id || '',
            partner_name: config.partner_name || '',
            whatsapp_number: config.whatsapp_number.replace(/[^0-9]/g, ''),
            property_slug: config.property_slug || 'GEN',
            default_stage: config.default_stage || 'FRIO',
            active: config.active !== false,
            updated_at: new Date().toISOString(),
            updated_by: request.auth.token.email
        };

        await db.collection('link_bridge_config').doc(cleanSlug).set(docData, { merge: true });

        console.log(`✅ Link Bridge config saved for slug "${cleanSlug}" by ${request.auth.token.email}`);

        return { success: true, slug: cleanSlug };

    } catch (error) {
        console.error("Error saving link bridge config:", error);
        throw new HttpsError('internal', 'Error guardando configuración.');
    }
});


// ============================================================================
// 6. SEED BUSINESS DATA — Callable (Master Admin only)
// ============================================================================

/**
 * Seeds pipeline config and base property for each company.
 * Tenant-safe: uses companies/{companyId}/pipeline_config/main
 */
exports.seedBusinessData = onCall({ cors: true }, async (request) => {
    // Auth check
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }
    if (!isMasterAdminEmail(request.auth.token.email)) {
        throw new HttpsError('permission-denied', 'Solo el administrador puede ejecutar esta operación.');
    }

    const companies = [
        { id: 'LOTES_Y_QUINTAS_GUANACASTE_DB_1766081458679', name: 'LOTES Y QUINTAS GUANACASTE', property: 'Proyecto Base Guanacaste' },
        { id: 'GIGA_REAL_STATE_DB_1768807087661', name: 'GIGA REAL STATE', property: 'Proyecto Base Giga' },
        { id: 'SIGNATURE_REAL_ESTATE_DB_1766105902190', name: 'SIGNATURE REAL ESTATE', property: 'Proyecto Base Signature' },
        { id: 'MEXICO_2026_DB_1766071226368', name: 'MEXICO 2026', property: 'Proyecto Base Mexico' }
    ];

    const PIPELINE_STAGES = ['FRIO', 'CONTACTADO', 'CALIENTE', 'CIERRE', 'PERDIDO'];
    const results = [];

    for (const company of companies) {
        try {
            // 1. Seed pipeline config at companies/{companyId}/pipeline_config/main
            const pipelineRef = db.collection('companies').doc(company.id)
                .collection('pipeline_config').doc('main');
            await pipelineRef.set({
                stages: PIPELINE_STAGES,
                companyId: company.id,
                companyName: company.name,
                created_at: new Date().toISOString(),
                updated_by: request.auth.token.email
            }, { merge: true });

            // 2. Check if company already has at least 1 property
            const existingProps = await db.collection('properties')
                .where('companyId', '==', company.id)
                .limit(1)
                .get();

            let propertyCreated = false;
            if (existingProps.empty) {
                // Create a base property
                const propRef = db.collection('properties').doc();
                await propRef.set({
                    id: propRef.id,
                    name: company.property,
                    status: 'active',
                    companyId: company.id,
                    description: '',
                    location: '',
                    salePrice: 0,
                    rentPrice: 0,
                    created_at: new Date().toISOString(),
                    created_by: 'seed_script'
                });
                propertyCreated = true;
            }

            results.push({
                companyId: company.id,
                companyName: company.name,
                pipelineSeeded: true,
                propertyCreated
            });

            console.log(`✅ Seeded ${company.name}: pipeline ✓, property ${propertyCreated ? 'created' : 'already exists'}`);
        } catch (err) {
            console.error(`❌ Error seeding ${company.name}:`, err);
            results.push({ companyId: company.id, error: err.message });
        }
    }

    return { success: true, results };
});

// ============================================================================
// WHATSAPP MODULE — Re-export from whatsapp.js
// ============================================================================
const whatsapp = require('./whatsapp');
exports.whatsappWebhook = whatsapp.whatsappWebhook;
exports.sendWhatsAppMessage = whatsapp.sendWhatsAppMessage;
exports.getWhatsAppTemplates = whatsapp.getWhatsAppTemplates;
exports.updateWhatsAppConfig = whatsapp.updateWhatsAppConfig;
exports.updateConversation = whatsapp.updateConversation;

// ============================================================================
// AI AGENT MODULE — Re-export from aiAgent.js
// ============================================================================
const aiAgent = require('./aiAgent');
exports.getCopilotSuggestion = aiAgent.getCopilotSuggestion;

// ============================================================================
// CONTACT DEDUP MODULE — Re-export from contactDedup.js
// ============================================================================
const contactDedup = require('./contactDedup');
exports.deduplicateContacts = contactDedup.deduplicateContacts;
exports.mergeContacts = contactDedup.mergeContacts;

// ============================================================================
// APPOINTMENT REMINDERS — Re-export from appointmentReminders.js
// ============================================================================
const appointmentReminders = require('./appointmentReminders');
exports.onAppointmentWrite = appointmentReminders.onAppointmentWrite;
exports.processAppointmentReminders = appointmentReminders.processAppointmentReminders;
exports.getAppointmentReminders = appointmentReminders.getAppointmentReminders;

// ============================================================================
// KANBAN RULES — Re-export from kanbanRules.js
// ============================================================================
const kanbanRules = require('./kanbanRules');
exports.processKanbanRules = kanbanRules.processKanbanRules;
exports.getKanbanSuggestions = kanbanRules.getKanbanSuggestions;

// ============================================================================
// LICENSING & SUBSCRIPTIONS MODULE
// ============================================================================
const licensing = require('./licensing');
exports.handleHotmartWebhook = licensing.handleHotmartWebhook;
