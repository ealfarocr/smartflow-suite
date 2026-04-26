/**
 * AI Agent for WhatsApp — SmartFlow Suite
 * 
 * Handles:
 * 1. processIncomingMessage — Intent detection + auto-response (called from webhook)
 * 2. getCopilotSuggestion — Agent copilot: suggested reply + summary + next steps
 * 3. AI-powered intent detection with confidence scoring
 * 4. Handoff rules: keyword triggers, low confidence, sensitive topics
 * 5. Scripted responses for common intents
 */

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

const db = admin.firestore();

// ============================================================================
// AI WORKER CONFIG
// ============================================================================
const AI_WORKER_URL = 'https://smartflow-ai.publicidadynegociosenlinea.workers.dev';

// ============================================================================
// INTENT DEFINITIONS
// ============================================================================

const INTENTS = {
    GREETING: {
        keywords: ['hola', 'buenas', 'buen dia', 'buenos dias', 'buenas tardes', 'buenas noches', 'hey', 'hi', 'hello', 'saludos'],
        confidence_boost: 0.3,
        category: 'engagement'
    },
    PRICE: {
        keywords: ['precio', 'costo', 'cuanto', 'cuánto', 'valor', 'tarifa', 'cotización', 'cotizacion', 'inversión', 'inversion', 'presupuesto', 'cuanto cuesta', 'cuánto cuesta', 'financiamiento'],
        confidence_boost: 0.25,
        category: 'sales'
    },
    LOCATION: {
        keywords: ['ubicación', 'ubicacion', 'donde', 'dónde', 'dirección', 'direccion', 'queda', 'zona', 'sector', 'mapa', 'cómo llego', 'como llego', 'cerca de'],
        confidence_boost: 0.25,
        category: 'info'
    },
    SCHEDULE: {
        keywords: ['cita', 'agendar', 'visita', 'ver', 'recorrido', 'tour', 'disponibilidad', 'horario', 'cuando', 'cuándo', 'reunión', 'reunion', 'conocer el proyecto', 'ir a ver'],
        confidence_boost: 0.3,
        category: 'conversion'
    },
    INFO: {
        keywords: ['información', 'informacion', 'info', 'detalles', 'caracteristicas', 'características', 'amenidades', 'metros', 'tamaño', 'lote', 'terreno', 'proyecto', 'desarrollo'],
        confidence_boost: 0.2,
        category: 'info'
    },
    HUMAN: {
        keywords: ['asesor', 'agente', 'humano', 'persona', 'hablar con alguien', 'representante', 'vendedor', 'ejecutivo', 'asesora', 'quiero hablar'],
        confidence_boost: 0.9,
        category: 'handoff'
    },
    OBJECTION: {
        keywords: ['caro', 'costoso', 'no me interesa', 'no gracias', 'estoy viendo', 'lo pienso', 'no estoy seguro', 'ya tengo', 'no necesito', 'muy lejos'],
        confidence_boost: 0.2,
        category: 'objection'
    },
    PAYMENT: {
        keywords: ['pago', 'mensualidad', 'enganche', 'apartado', 'apartar', 'crédito', 'credito', 'hipoteca', 'banco', 'forma de pago', 'plazos', 'cuotas'],
        confidence_boost: 0.25,
        category: 'sales'
    },
    THANKS: {
        keywords: ['gracias', 'muchas gracias', 'perfecto', 'excelente', 'genial', 'ok', 'vale', 'entendido', 'listo'],
        confidence_boost: 0.3,
        category: 'closing'
    },
    AVAILABILITY: {
        keywords: ['disponible', 'quedan', 'hay', 'tienen', 'inventario', 'cual', 'cuál', 'opciones', 'modelos'],
        confidence_boost: 0.2,
        category: 'info'
    }
};

// ============================================================================
// HANDOFF TRIGGERS — Always escalate to human
// ============================================================================

const HANDOFF_KEYWORDS = [
    'asesor', 'agente', 'humano', 'persona', 'hablar con alguien',
    'representante', 'quiero hablar', 'me pueden llamar', 'llámame',
    'llamame', 'urgente', 'problema', 'queja', 'reclamo', 'denuncia',
    'abogado', 'legal', 'demanda', 'devolucion', 'devolución', 'cancelar',
    'contrato', 'escritura'
];

const SENSITIVE_TOPICS = [
    'legal', 'abogado', 'demanda', 'contrato', 'escritura',
    'devolucion', 'devolución', 'cancelar', 'reclamo', 'queja',
    'fraude', 'estafa', 'robo', 'policía', 'policia'
];

// ============================================================================
// SCRIPTED RESPONSES (fast, no AI call needed)
// ============================================================================

const SCRIPTED_RESPONSES = {
    GREETING: [
        '¡Hola! 👋 Bienvenido a {company_name}. Soy tu asistente virtual. ¿En qué puedo ayudarte?\n\n🏡 Ver proyectos disponibles\n💰 Conocer precios y planes\n📅 Agendar una visita\n📍 Ubicación del proyecto',
        '¡Hola! 🏡 Gracias por contactarnos. Tenemos proyectos increíbles para ti. ¿Qué te gustaría saber?\n\n1️⃣ Información del proyecto\n2️⃣ Precios y financiamiento\n3️⃣ Agendar visita\n4️⃣ Hablar con un asesor'
    ],
    SCHEDULE: [
        '¡Excelente! 📅 Me encantaría ayudarte a agendar una visita.\n\n¿Qué día y horario te quedaría mejor? Tenemos disponibilidad de lunes a sábado de 9:00 a 17:00.\n\nTambién puedo conectarte con un asesor para una atención personalizada. 🏡',
        '¡Genial que quieras conocer el proyecto! 🎉\n\nPara agendar tu visita necesito:\n📋 Tu nombre completo\n📅 Día y horario preferido\n\n¿O prefieres que un asesor te contacte directamente?'
    ],
    PRICE: [
        '💰 ¡Con gusto te comparto la información de precios!\n\nTenemos opciones desde **inversiones accesibles** con planes de financiamiento directo.\n\n¿Te gustaría:\n1️⃣ Ver la lista de precios completa?\n2️⃣ Conocer los planes de financiamiento?\n3️⃣ Hablar con un asesor para una cotización personalizada?',
        '¡Claro! 💰 Los precios varían según el lote y ubicación.\n\nOfrecemos:\n✅ Enganche accesible\n✅ Mensualidades sin intereses\n✅ Financiamiento directo\n\n¿Quieres que te envíe la ficha de precios o prefieres una cotización personalizada con un asesor?'
    ],
    LOCATION: [
        '📍 ¡Te comparto la ubicación!\n\nNuestro proyecto se encuentra en una ubicación privilegiada con excelente plusvalía.\n\n¿Te gustaría:\n1️⃣ Ver el mapa exacto?\n2️⃣ Conocer qué hay cerca?\n3️⃣ Agendar una visita para conocer en persona?',
    ],
    INFO: [
        '🏡 ¡Con gusto te doy más información!\n\nNuestro proyecto cuenta con:\n✅ Lotes con escrituración inmediata\n✅ Servicios incluidos\n✅ Zonas verdes y amenidades\n✅ Alta plusvalía\n\n¿Qué te gustaría saber específicamente?\n\n1️⃣ Tamaños de lotes disponibles\n2️⃣ Amenidades\n3️⃣ Precios\n4️⃣ Hablar con un asesor'
    ],
    PAYMENT: [
        '💳 ¡Tenemos planes de pago muy flexibles!\n\n✅ Enganche desde el 10%\n✅ Hasta 60 mensualidades\n✅ Sin intereses*\n✅ Financiamiento directo (sin banco)\n\n¿Te gustaría una cotización personalizada? Puedo conectarte con un asesor experto en financiamiento. 📋'
    ],
    THANKS: [
        '¡De nada! 😊 Estoy aquí para ayudarte.\n\n¿Hay algo más que te gustaría saber sobre nuestros proyectos? No dudes en escribirme cuando lo necesites. 🏡'
    ],
    OBJECTION: [
        'Entiendo perfectamente tu punto de vista. 🤔\n\nMuchos de nuestros clientes tenían dudas similares, pero al conocer el proyecto en persona se convencieron de que es una gran inversión.\n\n¿Te gustaría agendar una visita sin compromiso? Es la mejor forma de evaluar si es lo que buscas. 📅'
    ],
    AVAILABILITY: [
        '¡Sí! 🏡 Aún tenemos disponibilidad.\n\nTenemos varias opciones en diferentes tamaños y ubicaciones dentro del proyecto.\n\n¿Te gustaría:\n1️⃣ Ver el plano maestro?\n2️⃣ Conocer las opciones disponibles?\n3️⃣ Agendar una visita?\n4️⃣ Hablar con un asesor?'
    ]
};

// ============================================================================
// INTENT DETECTION ENGINE
// ============================================================================

/**
 * Detect intent from user message using keyword matching + scoring
 * Returns { intent, confidence, should_handoff, handoff_reason }
 */
function detectIntent(text) {
    const normalized = text.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // Remove accents for matching
        .trim();

    const scores = {};
    let topIntent = null;
    let topScore = 0;

    // Check for handoff triggers first
    for (const keyword of HANDOFF_KEYWORDS) {
        const normalizedKw = keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (normalized.includes(normalizedKw)) {
            return {
                intent: 'HUMAN',
                confidence: 0.95,
                should_handoff: true,
                handoff_reason: 'keyword_trigger',
                trigger_keyword: keyword
            };
        }
    }

    // Check for sensitive topics
    for (const topic of SENSITIVE_TOPICS) {
        const normalizedTopic = topic.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (normalized.includes(normalizedTopic)) {
            return {
                intent: 'SENSITIVE',
                confidence: 0.90,
                should_handoff: true,
                handoff_reason: 'sensitive_topic',
                trigger_keyword: topic
            };
        }
    }

    // Score each intent
    for (const [intentName, intentDef] of Object.entries(INTENTS)) {
        let matchCount = 0;
        let matchedKeywords = [];

        for (const keyword of intentDef.keywords) {
            const normalizedKw = keyword.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (normalized.includes(normalizedKw)) {
                matchCount++;
                matchedKeywords.push(keyword);
            }
        }

        if (matchCount > 0) {
            // Score: base match ratio + category boost
            const matchRatio = matchCount / intentDef.keywords.length;
            const score = Math.min(matchRatio + intentDef.confidence_boost, 0.95);
            scores[intentName] = { score, matchedKeywords, matchCount };

            if (score > topScore) {
                topScore = score;
                topIntent = intentName;
            }
        }
    }

    // If no intent matched, check message length to decide
    if (!topIntent) {
        // Short messages without intent might be greetings or noise
        if (normalized.length < 5) {
            return { intent: 'UNKNOWN_SHORT', confidence: 0.2, should_handoff: false, handoff_reason: null };
        }
        // Longer messages without keywords → might need AI interpretation or handoff
        if (normalized.length > 50) {
            return { intent: 'COMPLEX', confidence: 0.3, should_handoff: true, handoff_reason: 'complex_query' };
        }
        return { intent: 'UNKNOWN', confidence: 0.3, should_handoff: false, handoff_reason: null };
    }

    return {
        intent: topIntent,
        confidence: topScore,
        should_handoff: topScore < 0.45, // Low confidence → handoff
        handoff_reason: topScore < 0.45 ? 'low_confidence' : null,
        matched_keywords: scores[topIntent]?.matchedKeywords || [],
        all_scores: scores
    };
}

/**
 * Get a scripted response for an intent
 */
function getScriptedResponse(intent, companyName) {
    const responses = SCRIPTED_RESPONSES[intent];
    if (!responses || responses.length === 0) return null;

    // Pick random response from array
    const response = responses[Math.floor(Math.random() * responses.length)];
    return response.replace(/\{company_name\}/g, companyName || 'nuestro proyecto');
}

// ============================================================================
// AI-POWERED RESPONSE (for complex queries)
// ============================================================================

async function getAIResponse(messageText, conversationHistory, companyContext) {
    try {
        const contextSummary = conversationHistory
            .slice(-6) // Last 6 messages for context
            .map(m => `${m.direction === 'in' ? 'Cliente' : 'Bot'}: ${m.text}`)
            .join('\n');

        const prompt = `Eres un asistente de ventas inmobiliarias para "${companyContext.companyName || 'un proyecto inmobiliario'}".
Tu rol es responder de forma amable, breve y profesional a preguntas de clientes interesados.

REGLAS:
- Responde en español
- Máximo 3-4 oraciones
- No inventes datos específicos (precios, medidas) si no los tienes
- Si el cliente pide algo que no puedes resolver, ofrece conectarle con un asesor
- Sé entusiasta pero no agresivo
- Usa emojis moderadamente (1-2 por respuesta)

HISTORIAL:
${contextSummary}

MENSAJE DEL CLIENTE: ${messageText}

Responde como el asistente:`;

        const response = await fetch(AI_WORKER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question: prompt,
                context: { mode: 'whatsapp_agent', company: companyContext.companyName }
            })
        });

        if (!response.ok) {
            console.error('AI Worker error:', response.status);
            return null;
        }

        const data = await response.json();
        return data.success ? data.answer : null;
    } catch (err) {
        console.error('AI response error:', err);
        return null;
    }
}

// ============================================================================
// MAIN: PROCESS INCOMING MESSAGE
// ============================================================================

/**
 * Called from whatsapp.js webhook after inserting the incoming message.
 * Determines if bot should respond and sends auto-reply.
 */
async function processIncomingMessage(conversationId, messageText, companyId) {
    try {
        // 1. Get conversation
        const convDoc = await db.collection('conversations').doc(conversationId).get();
        if (!convDoc.exists) return { action: 'skip', reason: 'conversation_not_found' };

        const conversation = convDoc.data();

        // Only process if in bot mode
        if (conversation.mode !== 'bot') {
            return { action: 'skip', reason: 'agent_mode' };
        }

        // 2. Detect intent
        const intentResult = detectIntent(messageText);
        console.log(`🤖 Intent: ${intentResult.intent} (${(intentResult.confidence * 100).toFixed(0)}%) | Handoff: ${intentResult.should_handoff}`);

        // 3. Log the intent detection
        await db.collection('automation_events').doc().set({
            conversation_id: conversationId,
            type: 'intent_detected',
            payload_json: intentResult,
            companyId,
            created_at: new Date().toISOString()
        });

        // 4. Handle handoff
        if (intentResult.should_handoff) {
            // Switch to agent mode
            await db.collection('conversations').doc(conversationId).update({
                mode: 'agent',
                handoff_reason: intentResult.handoff_reason,
                handoff_at: new Date().toISOString()
            });

            // Send handoff message to customer
            const handoffMsg = intentResult.handoff_reason === 'sensitive_topic'
                ? '🔒 Entiendo que tu consulta requiere atención especializada. Te estoy conectando con un asesor que podrá ayudarte directamente. Por favor, espera un momento.'
                : '👤 ¡Perfecto! Te conecto con uno de nuestros asesores para una atención personalizada. En breve te responderán. ¡Gracias por tu paciencia!';

            // Log handoff event
            await db.collection('automation_events').doc().set({
                conversation_id: conversationId,
                type: 'handoff',
                payload_json: {
                    reason: intentResult.handoff_reason,
                    trigger: intentResult.trigger_keyword || null,
                    intent: intentResult.intent,
                    confidence: intentResult.confidence
                },
                companyId,
                created_at: new Date().toISOString()
            });

            return {
                action: 'handoff',
                response: handoffMsg,
                intent: intentResult.intent,
                reason: intentResult.handoff_reason
            };
        }

        // 5. Get company context
        const companyDoc = await db.collection('companies').doc(companyId).get();
        const companyName = companyDoc.exists ? (companyDoc.data().name || companyDoc.data().companyName || '') : '';

        // 6. Generate response
        let responseText = null;

        // Try scripted response first (faster, cheaper)
        if (intentResult.confidence >= 0.45 && SCRIPTED_RESPONSES[intentResult.intent]) {
            responseText = getScriptedResponse(intentResult.intent, companyName);
        }

        // If no scripted response or it's a complex query, use AI
        if (!responseText && (intentResult.intent === 'COMPLEX' || intentResult.intent === 'UNKNOWN')) {
            // Get recent messages for context
            const recentMsgs = await db.collection('messages')
                .where('conversation_id', '==', conversationId)
                .orderBy('timestamp', 'desc')
                .limit(6)
                .get();

            const history = recentMsgs.docs
                .map(d => d.data())
                .reverse();

            responseText = await getAIResponse(messageText, history, { companyName });
        }

        // Fallback
        if (!responseText) {
            responseText = '¡Gracias por tu mensaje! 🏡 ¿Podrías darme más detalles sobre lo que te interesa?\n\n1️⃣ Información del proyecto\n2️⃣ Precios y financiamiento\n3️⃣ Agendar visita\n4️⃣ Hablar con un asesor';
        }

        return {
            action: 'respond',
            response: responseText,
            intent: intentResult.intent,
            confidence: intentResult.confidence
        };
    } catch (err) {
        console.error('❌ AI Agent error:', err);
        return { action: 'error', error: err.message };
    }
}

// ============================================================================
// CALLABLE: getCopilotSuggestion — For agent mode, suggest replies
// ============================================================================

exports.getCopilotSuggestion = onCall({
    cors: true
}, async (request) => {
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
    }

    const { conversationId } = request.data;
    if (!conversationId) {
        throw new HttpsError('invalid-argument', 'conversationId es requerido.');
    }

    // Get conversation
    const convDoc = await db.collection('conversations').doc(conversationId).get();
    if (!convDoc.exists) {
        throw new HttpsError('not-found', 'Conversación no encontrada.');
    }
    const conversation = convDoc.data();

    // Get recent messages
    const messagesSnap = await db.collection('messages')
        .where('conversation_id', '==', conversationId)
        .orderBy('timestamp', 'desc')
        .limit(10)
        .get();

    const messages = messagesSnap.docs.map(d => d.data()).reverse();
    const lastClientMessage = messages.filter(m => m.direction === 'in').pop();

    if (!lastClientMessage) {
        return {
            suggestions: ['¡Hola! ¿En qué puedo ayudarte? 👋'],
            summary: 'Sin mensajes del cliente aún.',
            nextSteps: ['Esperar mensaje del cliente']
        };
    }

    // Detect intent from last message
    const intentResult = detectIntent(lastClientMessage.text || '');

    // Get contact info
    const contactDoc = await db.collection('contacts').doc(conversation.contact_id).get();
    const contact = contactDoc.exists ? contactDoc.data() : {};

    // Get company name
    const companyDoc = await db.collection('companies').doc(conversation.companyId).get();
    const companyName = companyDoc.exists ? (companyDoc.data().name || '') : '';

    // Generate suggestions
    const suggestions = [];

    // 1. Quick scripted suggestion
    const scripted = getScriptedResponse(intentResult.intent, companyName);
    if (scripted) {
        suggestions.push(scripted);
    }

    // 2. Personalized greeting
    if (contact.full_name) {
        suggestions.push(`¡Hola ${contact.full_name}! 👋 Gracias por escribirnos. ¿En qué puedo ayudarte hoy?`);
    }

    // 3. Intent-specific quick replies
    switch (intentResult.intent) {
        case 'SCHEDULE':
            suggestions.push(`📅 ¡Perfecto! Te puedo agendar una visita. ¿Qué día te queda mejor esta semana?`);
            suggestions.push(`🏡 ¡Genial! Tenemos disponibilidad mañana y pasado mañana. ¿Prefieres por la mañana o por la tarde?`);
            break;
        case 'PRICE':
            suggestions.push(`💰 Los precios arrancan desde... [completar con datos]. ¿Te gustaría una cotización detallada?`);
            break;
        case 'OBJECTION':
            suggestions.push(`Entiendo tu preocupación. ¿Te gustaría conocer más sobre nuestros planes de financiamiento? Tenemos opciones muy flexibles.`);
            break;
        default:
            if (suggestions.length === 0) {
                suggestions.push(`Gracias por tu mensaje. ¿Podrías darme más detalles sobre lo que buscas?`);
            }
    }

    // 4. AI-powered suggestion
    try {
        const aiSuggestion = await getAIResponse(
            lastClientMessage.text,
            messages,
            { companyName }
        );
        if (aiSuggestion) {
            suggestions.push(aiSuggestion);
        }
    } catch (err) {
        console.warn('AI copilot suggestion failed:', err);
    }

    // Build summary
    const msgCount = messages.length;
    const inCount = messages.filter(m => m.direction === 'in').length;
    const outCount = messages.filter(m => m.direction === 'out').length;

    const summary = `📊 ${msgCount} mensajes total (${inCount} cliente, ${outCount} agente). ` +
        `Intención detectada: **${intentResult.intent}** (${(intentResult.confidence * 100).toFixed(0)}% confianza). ` +
        `Cliente: ${contact.full_name || 'Desconocido'} (${contact.phone_e164 || 'sin tel'}).`;

    // Next steps recommendations
    const nextSteps = [];
    if (intentResult.intent === 'SCHEDULE') nextSteps.push('🗓️ Crear cita en la Agenda');
    if (intentResult.intent === 'PRICE') nextSteps.push('📋 Enviar ficha de precios');
    if (intentResult.intent === 'OBJECTION') nextSteps.push('📞 Considerar llamada telefónica');
    if (intentResult.confidence < 0.5) nextSteps.push('⚠️ Baja confianza — revisar mensaje con cuidado');
    if (inCount > 3 && outCount === 0) nextSteps.push('🚨 Cliente espera respuesta — responder ya');
    nextSteps.push('💬 Responder con sugerencia o mensaje personalizado');

    return {
        suggestions: suggestions.slice(0, 4), // Max 4 suggestions
        summary,
        nextSteps,
        intent: intentResult.intent,
        confidence: intentResult.confidence
    };
});

// ============================================================================
// EXPORTS
// ============================================================================

exports.processIncomingMessage = processIncomingMessage;
exports.detectIntent = detectIntent;
