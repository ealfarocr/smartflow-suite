/**
 * WhatsApp Cloud API — Cloud Functions for SmartFlow Suite
 * 
 * Handles:
 * 1. whatsappWebhook (onRequest) — GET: verify, POST: receive messages
 * 2. sendWhatsAppMessage (onCall) — Send text/template/media
 * 3. getWhatsAppTemplates (onCall) — List approved templates
 * 4. updateWhatsAppConfig (onCall) — Save WA config per company
 */

const { onRequest } = require('firebase-functions/v2/https');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const crypto = require('crypto');
const { processIncomingMessage } = require('./aiAgent');
const { linkContactToLead } = require('./contactDedup');

// Ensure admin is initialized (index.js initializes first, but safe guard)
if (!admin.apps.length) {
    admin.initializeApp();
}
const db = admin.firestore();

// ============================================================================
// META GRAPH API BASE
// ============================================================================
const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Get WhatsApp config for a company from Firestore
 */
async function getWAConfig(companyId) {
    if (!companyId) throw new Error('companyId is required');
    const doc = await db.collection('companies').doc(companyId)
        .collection('wa_config').doc('main').get();
    if (!doc.exists) return null;
    return doc.data();
}

/**
 * Verify Meta webhook signature (X-Hub-Signature-256)
 */
function verifyWebhookSignature(rawBody, signature, appSecret) {
    if (!signature || !appSecret) return false;
    const expectedSignature = 'sha256=' +
        crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
    return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    );
}

/**
 * Normalize phone number to E.164 format
 */
function normalizePhone(phone) {
    if (!phone) return '';
    // Remove all non-digit characters except leading +
    let cleaned = phone.replace(/[^\d+]/g, '');
    // Ensure starts with +
    if (!cleaned.startsWith('+')) cleaned = '+' + cleaned;
    return cleaned;
}

/**
 * Upsert contact by phone_e164 — dedup primary key
 */
async function upsertContact(phoneE164, profileName, companyId) {
    const contactsRef = db.collection('contacts');
    const existing = await contactsRef
        .where('phone_e164', '==', phoneE164)
        .where('companyId', '==', companyId)
        .limit(1)
        .get();

    const now = new Date().toISOString();

    if (!existing.empty) {
        const doc = existing.docs[0];
        // Update last seen
        await doc.ref.update({
            last_seen_at: now,
            ...(profileName && { full_name: profileName })
        });
        return { id: doc.id, ...doc.data(), full_name: profileName || doc.data().full_name };
    }

    // Create new contact
    const newRef = contactsRef.doc();
    const contactData = {
        id: newRef.id,
        full_name: profileName || 'Desconocido',
        phone_e164: phoneE164,
        email: '',
        tags: [],
        source: 'whatsapp',
        utm_json: {},
        companyId,
        created_at: now,
        last_seen_at: now
    };
    await newRef.set(contactData);

    // Auto-link to existing lead by phone
    try {
        await linkContactToLead(newRef.id, phoneE164, companyId);
    } catch (err) {
        console.warn('Lead linking skipped:', err.message);
    }

    return contactData;
}

/**
 * Find or create a conversation for a contact
 */
async function findOrCreateConversation(contactId, phoneE164, companyId) {
    const convsRef = db.collection('conversations');
    const existing = await convsRef
        .where('contact_id', '==', contactId)
        .where('companyId', '==', companyId)
        .where('channel', '==', 'whatsapp')
        .where('status', 'in', ['new', 'open'])
        .limit(1)
        .get();

    const now = new Date().toISOString();

    if (!existing.empty) {
        const doc = existing.docs[0];
        await doc.ref.update({ last_message_at: now });
        return { id: doc.id, ...doc.data() };
    }

    // Create new conversation
    const newRef = convsRef.doc();
    const convData = {
        id: newRef.id,
        contact_id: contactId,
        contact_phone: phoneE164,
        channel: 'whatsapp',
        status: 'new',
        mode: 'bot', // Start in bot mode
        assigned_user_id: null,
        last_message_at: now,
        unread_count: 0,
        companyId,
        created_at: now
    };
    await newRef.set(convData);
    return convData;
}

/**
 * Insert a message (idempotent by provider_message_id)
 */
async function insertMessage(conversationId, messageData) {
    const messagesRef = db.collection('messages');

    // Idempotency check
    if (messageData.provider_message_id) {
        const existing = await messagesRef
            .where('provider_message_id', '==', messageData.provider_message_id)
            .limit(1)
            .get();
        if (!existing.empty) {
            console.log(`⏭️ Duplicate message skipped: ${messageData.provider_message_id}`);
            return { id: existing.docs[0].id, ...existing.docs[0].data() };
        }
    }

    const newRef = messagesRef.doc();
    const msgDoc = {
        id: newRef.id,
        conversation_id: conversationId,
        direction: messageData.direction || 'in',
        type: messageData.type || 'text',
        text: messageData.text || '',
        media_url: messageData.media_url || '',
        media_type: messageData.media_type || '',
        timestamp: messageData.timestamp || new Date().toISOString(),
        provider_message_id: messageData.provider_message_id || '',
        metadata_json: messageData.metadata_json || {},
        sender_name: messageData.sender_name || '',
        created_at: new Date().toISOString()
    };
    await newRef.set(msgDoc);

    // Update conversation unread count for incoming messages
    if (messageData.direction === 'in') {
        await db.collection('conversations').doc(conversationId).update({
            last_message_at: msgDoc.timestamp,
            last_message_text: (msgDoc.text || '').substring(0, 100),
            unread_count: admin.firestore.FieldValue.increment(1)
        });
    }

    return msgDoc;
}

/**
 * Log an automation event
 */
async function logAutomationEvent(conversationId, type, payload, companyId) {
    const ref = db.collection('automation_events').doc();
    await ref.set({
        id: ref.id,
        conversation_id: conversationId,
        type,
        payload_json: payload || {},
        companyId,
        created_at: new Date().toISOString()
    });
}

/**
 * Resolve companyId from phone_number_id
 * Looks up which company has this WA phone number configured
 */
async function resolveCompanyByPhoneNumberId(phoneNumberId) {
    // Query all companies' wa_config for matching phone_number_id
    const companiesSnap = await db.collection('companies').get();
    for (const companyDoc of companiesSnap.docs) {
        const configDoc = await companyDoc.ref.collection('wa_config').doc('main').get();
        if (configDoc.exists && configDoc.data().phone_number_id === phoneNumberId) {
            return {
                companyId: companyDoc.id,
                config: configDoc.data()
            };
        }
    }
    return null;
}

// ============================================================================
// 1. WEBHOOK — Receive WhatsApp messages
// ============================================================================

exports.whatsappWebhook = onRequest({
    cors: true,
    maxInstances: 10,
    region: 'us-central1'
}, async (req, res) => {
    // --- GET: Meta Verification Challenge ---
    if (req.method === 'GET') {
        const mode = req.query['hub.mode'];
        const token = req.query['hub.verify_token'];
        const challenge = req.query['hub.challenge'];

        // We accept any verify token that matches a stored config
        // For simplicity, use env var or a known token
        const VERIFY_TOKEN = process.env.WA_VERIFY_TOKEN || 'smartflow_wa_verify_2024';

        if (mode === 'subscribe' && token === VERIFY_TOKEN) {
            console.log('✅ Webhook verified!');
            return res.status(200).send(challenge);
        }
        console.warn('❌ Webhook verification failed');
        return res.status(403).send('Forbidden');
    }

    // --- POST: Incoming Messages ---
    if (req.method === 'POST') {
        try {
            const body = req.body;

            // Quick 200 response to Meta (they timeout at 20s)
            // Process asynchronously
            if (!body?.entry) {
                return res.status(200).send('EVENT_RECEIVED');
            }

            for (const entry of body.entry) {
                for (const change of (entry.changes || [])) {
                    if (change.field !== 'messages') continue;

                    const value = change.value;
                    const phoneNumberId = value?.metadata?.phone_number_id;

                    if (!phoneNumberId) continue;

                    // Resolve which company this belongs to
                    const resolved = await resolveCompanyByPhoneNumberId(phoneNumberId);
                    if (!resolved) {
                        console.warn(`⚠️ No company config for phone_number_id: ${phoneNumberId}`);
                        continue;
                    }

                    const { companyId, config } = resolved;

                    // Process incoming messages
                    const messages = value.messages || [];
                    const contacts = value.contacts || [];

                    for (const msg of messages) {
                        const from = normalizePhone(msg.from);
                        const profileName = contacts.find(c => c.wa_id === msg.from)?.profile?.name || '';

                        // 1. Upsert contact
                        const contact = await upsertContact(from, profileName, companyId);

                        // 2. Find or create conversation
                        const conversation = await findOrCreateConversation(contact.id, from, companyId);

                        // 3. Extract message content
                        let text = '';
                        let mediaUrl = '';
                        let mediaType = '';
                        let msgType = msg.type || 'text';

                        if (msg.type === 'text') {
                            text = msg.text?.body || '';
                        } else if (['image', 'video', 'audio', 'document', 'sticker'].includes(msg.type)) {
                            mediaType = msg.type;
                            // Media ID — needs to be downloaded via Graph API
                            const mediaObj = msg[msg.type];
                            if (mediaObj?.id) {
                                mediaUrl = `media://${mediaObj.id}`; // Placeholder, resolved on frontend or via download function
                            }
                            text = mediaObj?.caption || `[${msg.type}]`;
                        } else if (msg.type === 'location') {
                            text = `📍 Ubicación: ${msg.location?.latitude}, ${msg.location?.longitude}`;
                            msgType = 'location';
                        } else if (msg.type === 'contacts') {
                            text = `📇 Contacto compartido`;
                            msgType = 'contact';
                        } else if (msg.type === 'interactive') {
                            // Button replies or list replies
                            const interactive = msg.interactive;
                            if (interactive?.type === 'button_reply') {
                                text = interactive.button_reply?.title || '';
                            } else if (interactive?.type === 'list_reply') {
                                text = interactive.list_reply?.title || '';
                            }
                        } else if (msg.type === 'reaction') {
                            text = `${msg.reaction?.emoji || '👍'}`;
                            msgType = 'reaction';
                        } else {
                            text = `[${msg.type}]`;
                        }

                        // 4. Insert message (idempotent)
                        await insertMessage(conversation.id, {
                            direction: 'in',
                            type: msgType,
                            text,
                            media_url: mediaUrl,
                            media_type: mediaType,
                            timestamp: msg.timestamp
                                ? new Date(parseInt(msg.timestamp) * 1000).toISOString()
                                : new Date().toISOString(),
                            provider_message_id: msg.id || '',
                            sender_name: profileName,
                            metadata_json: {
                                wa_id: msg.from,
                                context: msg.context || null
                            }
                        });

                        // 5. Log automation event
                        await logAutomationEvent(conversation.id, 'message_received', {
                            from,
                            type: msgType,
                            text: text.substring(0, 200)
                        }, companyId);

                        console.log(`📩 Message received from ${from} for ${companyId}: ${text.substring(0, 50)}`);

                        // Phase 2: AI Agent — auto-respond if in bot mode
                        if (text && msgType === 'text') {
                            try {
                                const aiResult = await processIncomingMessage(conversation.id, text, companyId);
                                if (aiResult.action === 'respond' && aiResult.response) {
                                    // Send auto-reply via Graph API
                                    const recipientPhone = from.replace('+', '');
                                    const sendUrl = `${GRAPH_API_BASE}/${config.phone_number_id}/messages`;
                                    const sendPayload = {
                                        messaging_product: 'whatsapp',
                                        recipient_type: 'individual',
                                        to: recipientPhone,
                                        type: 'text',
                                        text: { body: aiResult.response, preview_url: false }
                                    };

                                    const sendResp = await fetch(sendUrl, {
                                        method: 'POST',
                                        headers: {
                                            'Authorization': `Bearer ${config.access_token}`,
                                            'Content-Type': 'application/json'
                                        },
                                        body: JSON.stringify(sendPayload)
                                    });

                                    const sendResult = await sendResp.json();
                                    const botMsgId = sendResult.messages?.[0]?.id || '';

                                    // Insert bot's outgoing message
                                    await insertMessage(conversation.id, {
                                        direction: 'out',
                                        type: 'text',
                                        text: aiResult.response,
                                        provider_message_id: botMsgId,
                                        sender_name: '🤖 Bot',
                                        metadata_json: {
                                            ai_intent: aiResult.intent,
                                            ai_confidence: aiResult.confidence,
                                            sent_by: 'ai_agent'
                                        }
                                    });

                                    console.log(`🤖 Bot replied to ${from}: ${aiResult.response.substring(0, 50)}`);
                                } else if (aiResult.action === 'handoff' && aiResult.response) {
                                    // Send handoff message to customer
                                    const recipientPhone = from.replace('+', '');
                                    const sendUrl = `${GRAPH_API_BASE}/${config.phone_number_id}/messages`;
                                    const sendPayload = {
                                        messaging_product: 'whatsapp',
                                        recipient_type: 'individual',
                                        to: recipientPhone,
                                        type: 'text',
                                        text: { body: aiResult.response, preview_url: false }
                                    };

                                    await fetch(sendUrl, {
                                        method: 'POST',
                                        headers: {
                                            'Authorization': `Bearer ${config.access_token}`,
                                            'Content-Type': 'application/json'
                                        },
                                        body: JSON.stringify(sendPayload)
                                    });

                                    await insertMessage(conversation.id, {
                                        direction: 'out',
                                        type: 'text',
                                        text: aiResult.response,
                                        sender_name: '🤖 Bot',
                                        metadata_json: {
                                            ai_intent: aiResult.intent,
                                            handoff_reason: aiResult.reason,
                                            sent_by: 'ai_agent'
                                        }
                                    });

                                    console.log(`🔄 Handoff for ${from}: ${aiResult.reason}`);
                                }
                            } catch (aiErr) {
                                console.error('AI Agent error (non-blocking):', aiErr.message);
                            }
                        }
                    }

                    // Process status updates (sent, delivered, read)
                    const statuses = value.statuses || [];
                    for (const status of statuses) {
                        if (status.id) {
                            const msgSnap = await db.collection('messages')
                                .where('provider_message_id', '==', status.id)
                                .limit(1)
                                .get();
                            if (!msgSnap.empty) {
                                await msgSnap.docs[0].ref.update({
                                    [`delivery_status`]: status.status,
                                    [`delivery_${status.status}_at`]: new Date(
                                        parseInt(status.timestamp) * 1000
                                    ).toISOString()
                                });
                            }
                        }
                    }
                }
            }

            return res.status(200).send('EVENT_RECEIVED');
        } catch (error) {
            console.error('❌ Webhook error:', error);
            return res.status(200).send('EVENT_RECEIVED');
        }
    }

    return res.status(405).send('Method Not Allowed');
});

// ============================================================================
// 2. SEND MESSAGE — Send WhatsApp message via Cloud API
// ============================================================================

exports.sendWhatsAppMessage = onCall({
    cors: true,
    maxInstances: 10
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    const { conversationId, text, templateName, templateLanguage, templateComponents, mediaUrl, mediaType } = request.data;
    const companyId = request.data.companyId;

    if (!conversationId || !companyId) {
        throw new HttpsError('invalid-argument', 'conversationId y companyId son requeridos.');
    }

    // Get WA config
    const config = await getWAConfig(companyId);
    if (!config || !config.access_token || !config.phone_number_id) {
        throw new HttpsError('failed-precondition', 'WhatsApp no está configurado para esta empresa.');
    }

    // Get conversation to find contact phone
    const convDoc = await db.collection('conversations').doc(conversationId).get();
    if (!convDoc.exists) {
        throw new HttpsError('not-found', 'Conversación no encontrada.');
    }
    const conversation = convDoc.data();

    // Get contact phone
    const contactDoc = await db.collection('contacts').doc(conversation.contact_id).get();
    if (!contactDoc.exists) {
        throw new HttpsError('not-found', 'Contacto no encontrado.');
    }
    const contact = contactDoc.data();
    const recipientPhone = contact.phone_e164.replace('+', ''); // Meta expects without +

    // Build message payload
    let messagePayload = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipientPhone
    };

    if (templateName) {
        // Template message
        messagePayload.type = 'template';
        messagePayload.template = {
            name: templateName,
            language: { code: templateLanguage || 'es' },
            ...(templateComponents ? { components: templateComponents } : {})
        };
    } else if (mediaUrl) {
        // Media message
        messagePayload.type = mediaType || 'image';
        messagePayload[mediaType || 'image'] = {
            link: mediaUrl,
            ...(text ? { caption: text } : {})
        };
    } else {
        // Text message
        messagePayload.type = 'text';
        messagePayload.text = { body: text, preview_url: true };
    }

    // Send via Graph API
    const url = `${GRAPH_API_BASE}/${config.phone_number_id}/messages`;

    const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${config.access_token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(messagePayload)
    });

    const result = await response.json();

    if (!response.ok) {
        console.error('❌ WhatsApp send error:', JSON.stringify(result));
        throw new HttpsError('internal', `Error enviando mensaje: ${result.error?.message || 'Unknown'}`);
    }

    const providerMessageId = result.messages?.[0]?.id || '';

    // Insert outgoing message into Firestore
    const msgDoc = await insertMessage(conversationId, {
        direction: 'out',
        type: templateName ? 'template' : (mediaUrl ? (mediaType || 'image') : 'text'),
        text: text || (templateName ? `[Template: ${templateName}]` : ''),
        media_url: mediaUrl || '',
        media_type: mediaType || '',
        provider_message_id: providerMessageId,
        sender_name: request.auth.token.name || request.auth.token.email || 'Agente',
        metadata_json: {
            template_name: templateName || null,
            sent_by: request.auth.uid
        }
    });

    // Update conversation
    await db.collection('conversations').doc(conversationId).update({
        last_message_at: new Date().toISOString(),
        last_message_text: (text || `[Template: ${templateName}]`).substring(0, 100),
        status: 'open' // Mark as open once agent responds
    });

    // Log event
    await logAutomationEvent(conversationId, 'message_sent', {
        to: recipientPhone,
        type: messagePayload.type,
        text: (text || '').substring(0, 200),
        sent_by: request.auth.uid
    }, companyId);

    console.log(`📤 Message sent to ${recipientPhone} for ${companyId}`);

    return { success: true, messageId: msgDoc.id, providerMessageId };
});

// ============================================================================
// 3. GET TEMPLATES — List approved WhatsApp templates
// ============================================================================

exports.getWhatsAppTemplates = onCall({
    cors: true
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    const companyId = request.data.companyId;
    if (!companyId) {
        throw new HttpsError('invalid-argument', 'companyId es requerido.');
    }

    const config = await getWAConfig(companyId);
    if (!config || !config.access_token || !config.waba_id) {
        throw new HttpsError('failed-precondition', 'WhatsApp no está configurado.');
    }

    const url = `${GRAPH_API_BASE}/${config.waba_id}/message_templates?limit=100`;

    const response = await fetch(url, {
        headers: { 'Authorization': `Bearer ${config.access_token}` }
    });

    const result = await response.json();

    if (!response.ok) {
        throw new HttpsError('internal', `Error obteniendo templates: ${result.error?.message || 'Unknown'}`);
    }

    // Filter to only APPROVED templates
    const templates = (result.data || [])
        .filter(t => t.status === 'APPROVED')
        .map(t => ({
            id: t.id,
            name: t.name,
            language: t.language,
            category: t.category,
            status: t.status,
            components: t.components
        }));

    return { templates };
});

// ============================================================================
// 4. UPDATE WA CONFIG — Save WhatsApp configuration per company
// ============================================================================

exports.updateWhatsAppConfig = onCall({
    cors: true
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    const { companyId, phone_number_id, waba_id, access_token, app_secret, verify_token } = request.data;

    if (!companyId) {
        throw new HttpsError('invalid-argument', 'companyId es requerido.');
    }

    const configRef = db.collection('companies').doc(companyId)
        .collection('wa_config').doc('main');

    await configRef.set({
        phone_number_id: phone_number_id || '',
        waba_id: waba_id || '',
        access_token: access_token || '',
        app_secret: app_secret || '',
        verify_token: verify_token || 'smartflow_wa_verify_2024',
        updated_at: new Date().toISOString(),
        updated_by: request.auth.uid
    }, { merge: true });

    console.log(`✅ WA Config updated for ${companyId}`);

    return { success: true };
});

// ============================================================================
// 5. CONVERSATION ACTIONS — Assign, change status, change mode
// ============================================================================

exports.updateConversation = onCall({
    cors: true
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    const { conversationId, action, value } = request.data;

    if (!conversationId || !action) {
        throw new HttpsError('invalid-argument', 'conversationId y action son requeridos.');
    }

    const convRef = db.collection('conversations').doc(conversationId);
    const convDoc = await convRef.get();
    if (!convDoc.exists) {
        throw new HttpsError('not-found', 'Conversación no encontrada.');
    }

    const updates = { updated_at: new Date().toISOString() };
    const companyId = convDoc.data().companyId;

    switch (action) {
        case 'assign':
            updates.assigned_user_id = value || request.auth.uid;
            updates.status = 'open';
            break;
        case 'unassign':
            updates.assigned_user_id = null;
            break;
        case 'status':
            if (!['new', 'open', 'resolved'].includes(value)) {
                throw new HttpsError('invalid-argument', 'Status inválido. Use: new, open, resolved');
            }
            updates.status = value;
            break;
        case 'mode':
            if (!['bot', 'agent'].includes(value)) {
                throw new HttpsError('invalid-argument', 'Mode inválido. Use: bot, agent');
            }
            updates.mode = value;
            if (value === 'agent') {
                updates.assigned_user_id = updates.assigned_user_id || request.auth.uid;
            }
            break;
        case 'read':
            updates.unread_count = 0;
            break;
        default:
            throw new HttpsError('invalid-argument', `Acción desconocida: ${action}`);
    }

    await convRef.update(updates);

    // Log event
    await logAutomationEvent(conversationId, `conversation_${action}`, {
        value,
        by: request.auth.uid
    }, companyId);

    console.log(`🔄 Conversation ${conversationId}: ${action} = ${value}`);

    return { success: true, updates };
});
