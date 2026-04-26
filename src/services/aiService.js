import { differenceInDays } from 'date-fns';

/**
 * AI Service - "The Brain" (Client-Side implementation for scalability)
 * 
 * In a full production environment with LLMs, this service would:
 * 1. Listen to Firestore changes.
 * 2. Dispatch data to Cloud Functions.
 * 3. Receive the 'reasoning' from OpenAI.
 * 
 * CURRENT IMPLEMENTATION (Deterministic AI):
 * Uses distinct logic rules to evaluate leads based on:
 * - Time since last contact (Decay)
 * - Deal Value (Potential)
 * - Engagement Level (Status)
 * 
 * This ensures "Real" results based on the actual data in the CRM.
 */

// Weights for Score Calculation
const WEIGHTS = {
    RECENCY: 0.4,
    STATUS: 0.4,
    VALUE: 0.2
};

const STATUS_SCORES = {
    'CALIENTE': 100,
    'TIBIO': 60,
    'FRIO': 20,
    'VENTA': 100
};

export const analyzeLead = (lead, properties = []) => {
    if (!lead) return null;

    const now = new Date();
    const lastContactDate = lead.fechaContacto ? new Date(lead.fechaContacto) : new Date(lead.fechaIngreso || now);
    const daysSinceContact = differenceInDays(now, lastContactDate);

    // 1. Calculate Score (0-100)
    let score = 0;

    // Status Score
    const statusScore = STATUS_SCORES[lead.estado] || 20;

    // Recency Score (Decays rapidly after 3 days)
    let recencyScore = 100;
    if (daysSinceContact > 2) recencyScore = 80;
    if (daysSinceContact > 7) recencyScore = 40;
    if (daysSinceContact > 30) recencyScore = 10;

    // Value Score (Based on property price vs average)
    // For now, simple check if it has a high value request
    let valueScore = 50;
    const leadPrice = parseFloat(lead.presupuesto || 0);
    if (leadPrice > 5000000) valueScore = 100; // High ticket
    else if (leadPrice > 2000000) valueScore = 80;
    else if (leadPrice > 0) valueScore = 60;

    score = (statusScore * WEIGHTS.STATUS) + (recencyScore * WEIGHTS.RECENCY) + (valueScore * WEIGHTS.VALUE);
    score = Math.round(score);

    // 2. determine "Next Best Action"
    let nextAction = {
        type: 'WAIT',
        label: 'Esperar respuesta',
        priority: 'low',
        reason: 'El cliente fue contactado recientemente.'
    };

    if (daysSinceContact > 3 && (lead.estado === 'CALIENTE' || lead.estado === 'TIBIO')) {
        nextAction = {
            type: 'CALL',
            label: 'Llamada de Seguimiento',
            priority: 'high',
            reason: 'Cliente de alto valor sin contacto en 3+ días. Riesgo de enfriamiento.'
        };
    } else if (lead.estado === 'FRIO' && daysSinceContact > 7) {
        nextAction = {
            type: 'MESSAGE',
            label: 'Reactivar (WhatsApp)',
            priority: 'medium',
            reason: 'Cliente inactivo. Sugerir nuevas propiedades.'
        };
    } else if (lead.estado === 'NUEVO' || !lead.estado) { // Handle undefined status as new
        nextAction = {
            type: 'CALL',
            label: 'Primer Contacto',
            priority: 'critical',
            reason: 'Nuevo lead ingresado. La velocidad es clave.'
        };
    }

    // 3. Generate Insight/Summary
    let insight = "";
    if (score > 80) insight = "🔥 Lead con alta probabilidad de cierre.";
    else if (score < 40) insight = "🧊 Requiere reactivación urgente o descarte.";
    else insight = "🟡 En seguimiento regular.";

    return {
        ...lead,
        ai_score: score,
        ai_status: score > 75 ? 'hot' : (score > 40 ? 'warm' : 'cold'),
        ai_action: nextAction,
        ai_insight: insight
    };
};

export const analyzeProperty = (property, leads = []) => {
    if (!property) return null;

    // Filter leads interested in this property
    const interestedLeads = leads.filter(l =>
        l.propiedad && property.name &&
        l.propiedad.toLowerCase().trim() === property.name.toLowerCase().trim()
    );
    const totalInterests = interestedLeads.length;
    const activeLeads = interestedLeads.filter(l => l.estado !== 'DESCARTADO' && l.estado !== 'VENTA').length;

    // Derived Insights
    let insight = {
        type: 'neutral',
        text: 'Sin actividad reciente.',
        action: 'Promocionar'
    };

    if (totalInterests > 5 && activeLeads === 0) {
        insight = {
            type: 'negative',
            text: `⚠️ ${totalInterests} interesados pero 0 retención.`,
            action: 'Revisar Precio/Fotos'
        };
    } else if (activeLeads > 2) {
        insight = {
            type: 'positive',
            text: `🔥 ${activeLeads} leads activos compitiendo.`,
            action: 'Gestionar Ofertas'
        };
    } else if (property.featured) {
        insight = {
            type: 'neutral',
            text: 'Propiedad destacada con tráfico normal.',
            action: 'Mantener'
        };
    }

    return {
        ...property,
        ai_stats: {
            totalInterests,
            activeLeads
        },
        ai_insight: insight
    };
};

export const getFocusItems = (leads, limit = 3) => {
    // Return top 3 leads with Highest Score AND High Priority Action
    return leads
        .map(l => analyzeLead(l))
        .filter(l => l.ai_action.priority === 'high' || l.ai_action.priority === 'critical')
        .sort((a, b) => b.ai_score - a.ai_score)
        .slice(0, limit);
};

export const getAgendaPriorities = (appointments, leads = [], limit = 3) => {
    if (!appointments || appointments.length === 0) return [];

    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    // Analyze appointments based on attached lead or urgency
    const prioritized = appointments
        .filter(app => app.date >= todayStr) // Only future or today
        .map(app => {
            let score = 0;
            let reason = "Cita estándar.";
            let urgency = 'low';

            // 1. Time Urgency
            const appDate = new Date(`${app.date}T${app.time || '12:00'}`);
            const diffHours = (appDate - now) / (1000 * 60 * 60);

            if (diffHours < 24 && diffHours > 0) {
                score += 50;
                urgency = 'high';
                reason = "Ocurre en menos de 24h.";
            }

            // 2. Lead Quality (if attached)
            if (app.clientId && leads.length > 0) {
                const lead = leads.find(l => String(l.id) === String(app.clientId));
                if (lead) {
                    if (lead.estado === 'CALIENTE') {
                        score += 40;
                        reason = "Lead CALIENTE: Alta prioridad de cierre.";
                    } else if (lead.estado === 'TIBIO') {
                        score += 20;
                    }
                    if (lead.presupuesto > 1000000) score += 10;
                }
            }

            return {
                ...app,
                ai_score: score,
                ai_reason: reason,
                ai_urgency: urgency
            };
        })
        .sort((a, b) => b.ai_score - a.ai_score) // High score first
        .slice(0, limit);

    return prioritized;
};

/**
 * Get leads that urgently need follow-up (hot/warm leads with 3+ days no contact)
 * These are high-priority leads at risk of going cold
 */
export const getUrgentFollowUps = (leads, limit = 5) => {
    if (!leads || leads.length === 0) return [];

    const now = new Date();

    return leads
        .filter(lead => {
            const status = (lead.estado || '').toUpperCase();
            return status !== 'VENTA' && status !== 'GANADO' &&
                status !== 'PERDIDO' && status !== 'DESCARTADO';
        })
        .map(lead => {
            const lastContact = lead.fechaContacto
                ? new Date(lead.fechaContacto)
                : new Date(lead.fechaIngreso || now);
            const daysSinceContact = differenceInDays(now, lastContact);
            const status = (lead.estado || '').toUpperCase();

            let urgencyScore = 0;
            let urgencyReason = '';

            if (status === 'CALIENTE' && daysSinceContact >= 2) {
                urgencyScore = 100 - (daysSinceContact * 5);
                urgencyReason = `🔥 Lead CALIENTE sin contacto hace ${daysSinceContact} días. ¡Riesgo de enfriamiento!`;
            } else if (status === 'TIBIO' && daysSinceContact >= 3) {
                urgencyScore = 80 - (daysSinceContact * 3);
                urgencyReason = `🟡 Lead TIBIO sin contacto hace ${daysSinceContact} días. Necesita atención.`;
            } else if (status === 'NUEVO' || status === 'FRIO' || !status) {
                if (daysSinceContact >= 1) {
                    urgencyScore = 90;
                    urgencyReason = `⚡ Lead NUEVO esperando primer contacto hace ${daysSinceContact} días.`;
                }
            }

            const budget = parseFloat(lead.presupuesto || 0);
            if (budget > 5000000) urgencyScore += 20;
            else if (budget > 2000000) urgencyScore += 10;

            return {
                ...lead,
                ai_urgency_score: Math.max(0, urgencyScore),
                ai_urgency_reason: urgencyReason,
                ai_days_since_contact: daysSinceContact,
                ai_action_type: status === 'CALIENTE' ? 'CALL' : 'MESSAGE'
            };
        })
        .filter(lead => lead.ai_urgency_score > 0)
        .sort((a, b) => b.ai_urgency_score - a.ai_urgency_score)
        .slice(0, limit);
};

/**
 * Get "sleeping" leads - leads with no contact for 7+ days
 */
export const getSleepingLeads = (leads, limit = 5) => {
    if (!leads || leads.length === 0) return [];

    const now = new Date();
    const SLEEPING_THRESHOLD_DAYS = 7;

    return leads
        .filter(lead => {
            const status = (lead.estado || '').toUpperCase();
            return status !== 'VENTA' && status !== 'GANADO' &&
                status !== 'PERDIDO' && status !== 'DESCARTADO';
        })
        .map(lead => {
            const lastContact = lead.fechaContacto
                ? new Date(lead.fechaContacto)
                : new Date(lead.fechaIngreso || now);
            const daysSinceContact = differenceInDays(now, lastContact);

            return {
                ...lead,
                ai_days_sleeping: daysSinceContact,
                ai_is_sleeping: daysSinceContact >= SLEEPING_THRESHOLD_DAYS,
                ai_sleep_severity: daysSinceContact >= 30 ? 'critical' :
                    daysSinceContact >= 14 ? 'high' : 'medium',
                ai_suggestion: daysSinceContact >= 30
                    ? 'Considerar descartar o último intento de reactivación'
                    : 'Enviar mensaje de reactivación con nueva oferta'
            };
        })
        .filter(lead => lead.ai_is_sleeping)
        .sort((a, b) => b.ai_days_sleeping - a.ai_days_sleeping)
        .slice(0, limit);
};

/**
 * Generate a suggested follow-up message based on lead data
 */
export const generateFollowUpMessage = (lead, property = null) => {
    if (!lead) return null;

    const nombre = lead.nombre?.split(' ')[0] || 'Cliente';
    const status = (lead.estado || '').toUpperCase();
    const propertyName = lead.propiedad || property?.name || '';

    const templates = {
        NUEVO: {
            whatsapp: `¡Hola ${nombre}! 👋 Soy tu asesor inmobiliario. Vi que tienes interés en propiedades${propertyName ? ` como ${propertyName}` : ''}. ¿Te gustaría que te comparta opciones?`,
            call_script: `Bienvenida, confirmar interés, preguntar presupuesto y zona preferida.`
        },
        FRIO: {
            whatsapp: `Hola ${nombre}, ¿cómo estás? 🏠 Tenemos nuevas propiedades que podrían interesarte. ¿Te gustaría verlas?`,
            call_script: `Reactivar: Preguntar si sigue buscando, mostrar novedades.`
        },
        TIBIO: {
            whatsapp: `¡Hola ${nombre}! ¿Has tenido oportunidad de pensar sobre${propertyName ? ` ${propertyName}` : ' las propiedades que vimos'}? Estoy aquí para resolver dudas. 🙂`,
            call_script: `Seguimiento: Resolver dudas, ofrecer visita.`
        },
        CALIENTE: {
            whatsapp: `¡${nombre}! Quería confirmarte que${propertyName ? ` ${propertyName}` : ' la propiedad'} sigue disponible. 🔑 ¿Agendamos una visita esta semana?`,
            call_script: `Cierre: Confirmar interés, agendar visita, crear urgencia.`
        }
    };

    return templates[status] || templates.FRIO;
};

/**
 * Get comprehensive AI insights for the dashboard
 */
export const getLeadInsights = (leads) => {
    if (!leads || leads.length === 0) {
        return {
            totalActive: 0,
            urgentCount: 0,
            sleepingCount: 0,
            healthScore: 100,
            recommendation: 'Agrega tu primer lead para comenzar.'
        };
    }

    const now = new Date();
    let urgentCount = 0;
    let sleepingCount = 0;
    let healthyCount = 0;

    const activeLeads = leads.filter(l => {
        const status = (l.estado || '').toUpperCase();
        return status !== 'VENTA' && status !== 'GANADO' &&
            status !== 'PERDIDO' && status !== 'DESCARTADO';
    });

    activeLeads.forEach(lead => {
        const lastContact = lead.fechaContacto
            ? new Date(lead.fechaContacto)
            : new Date(lead.fechaIngreso || now);
        const days = differenceInDays(now, lastContact);
        const status = (lead.estado || '').toUpperCase();

        if (days >= 7) sleepingCount++;
        else if ((status === 'CALIENTE' && days >= 2) || (status === 'TIBIO' && days >= 3)) urgentCount++;
        else healthyCount++;
    });

    const healthScore = activeLeads.length > 0
        ? Math.round((healthyCount / activeLeads.length) * 100)
        : 100;

    let recommendation = '';
    if (urgentCount > 0) {
        recommendation = `⚠️ Tienes ${urgentCount} leads urgentes que necesitan atención hoy.`;
    } else if (sleepingCount > 0) {
        recommendation = `😴 Tienes ${sleepingCount} leads dormidos. Considera reactivarlos.`;
    } else if (activeLeads.length === 0) {
        recommendation = '🎯 No tienes leads activos. ¡Es hora de prospectar!';
    } else {
        recommendation = '✅ ¡Excelente! Todos tus leads están al día.';
    }

    return {
        totalActive: activeLeads.length,
        urgentCount,
        sleepingCount,
        healthyCount,
        healthScore,
        recommendation
    };
};
