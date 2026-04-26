/**
 * kanbanRules.js — Kanban Auto-Progression Rules
 * 
 * Features:
 * - Daily scheduled scan for stale leads
 * - Auto-suggest next actions based on stage
 * - Log automation events for stage transitions
 */

const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall } = require('firebase-functions/v2/https');
const { getFirestore } = require('firebase-admin/firestore');

// Lazily load DB
const getDb = () => getFirestore();

// Stage definitions with max days before considered stale
const STAGE_CONFIG = {
    'Nuevo': { maxDays: 2, nextAction: 'Contactar al lead lo antes posible' },
    'Contactado': { maxDays: 5, nextAction: 'Agendar una cita o visita' },
    'Seguimiento': { maxDays: 7, nextAction: 'Enviar información adicional o hacer follow-up' },
    'Interesado': { maxDays: 5, nextAction: 'Invitar a visita o presentar propuesta' },
    'Cita Agendada': { maxDays: 3, nextAction: 'Confirmar asistencia a la cita' },
    'Visitó': { maxDays: 5, nextAction: 'Enviar propuesta formal o cotización' },
    'Negociación': { maxDays: 10, nextAction: 'Cerrar la negociación o hacer contra-oferta' },
    'Apartado': { maxDays: 14, nextAction: 'Completar documentación y pago' }
};

// ============================================================================
// 1. DAILY STALE LEAD SCAN — Flag leads with no activity
// ============================================================================

exports.processKanbanRules = onSchedule(
    {
        schedule: 'every day 08:00',
        region: 'us-central1',
        timeZone: 'America/Mexico_City'
    },
    async () => {
        console.log('🔄 Running daily Kanban rules scan...');

        // Get all companies
        const companiesSnap = await getDb().collection('companies').get();

        let totalStale = 0;
        let totalUpdated = 0;

        for (const companyDoc of companiesSnap.docs) {
            const companyId = companyDoc.id;
            const leadsSnap = await getDb().collection('companies')
                .doc(companyId)
                .collection('leads')
                .get();

            const now = Date.now();
            const batch = getDb().batch();
            let batchCount = 0;

            for (const leadDoc of leadsSnap.docs) {
                const lead = leadDoc.data();
                const stage = lead.estado;
                const config = STAGE_CONFIG[stage];

                if (!config) continue;

                // Check last activity date
                const lastActivity = lead.updatedAt || lead.createdAt;
                if (!lastActivity) continue;

                const lastDate = new Date(lastActivity).getTime();
                const daysSinceActivity = Math.floor((now - lastDate) / (1000 * 60 * 60 * 24));

                if (daysSinceActivity > config.maxDays) {
                    // Mark as stale
                    batch.update(leadDoc.ref, {
                        _stale: true,
                        _stale_days: daysSinceActivity,
                        _stale_action: config.nextAction,
                        _stale_checked_at: new Date().toISOString()
                    });
                    totalStale++;
                    batchCount++;
                } else if (lead._stale) {
                    // Clear stale flag if activity resumed
                    batch.update(leadDoc.ref, {
                        _stale: false,
                        _stale_days: 0,
                        _stale_checked_at: new Date().toISOString()
                    });
                    batchCount++;
                }

                // Commit in batches of 400
                if (batchCount >= 400) {
                    await batch.commit();
                    batchCount = 0;
                    totalUpdated += 400;
                }
            }

            if (batchCount > 0) {
                await batch.commit();
                totalUpdated += batchCount;
            }
        }

        console.log(`✅ Kanban rules: ${totalStale} stale leads flagged, ${totalUpdated} leads checked`);
    }
);

// ============================================================================
// 2. GET KANBAN SUGGESTIONS — Callable for frontend
// ============================================================================

exports.getKanbanSuggestions = onCall({ cors: true }, async (request) => {
    if (!request.auth) throw new Error('Auth required');

    const { leadId, companyId, currentStage, newStage } = request.data;
    if (!companyId) throw new Error('companyId required');

    const suggestions = [];

    // Stage transition suggestions
    if (newStage && currentStage !== newStage) {
        const transitionRules = getTransitionSuggestions(currentStage, newStage);
        suggestions.push(...transitionRules);
    }

    // Current stage suggestions
    const stageConfig = STAGE_CONFIG[currentStage || newStage];
    if (stageConfig) {
        suggestions.push({
            type: 'next_action',
            text: stageConfig.nextAction,
            priority: 'medium'
        });
    }

    // Check if lead has an appointment
    if (leadId) {
        const aptsSnap = await getDb().collection('companies')
            .doc(companyId)
            .collection('appointments')
            .where('clientId', '==', leadId)
            .orderBy('date', 'desc')
            .limit(1)
            .get();

        if (!aptsSnap.empty) {
            const lastApt = aptsSnap.docs[0].data();
            suggestions.push({
                type: 'appointment_info',
                text: `Última cita: ${lastApt.title} (${lastApt.date} ${lastApt.time})`,
                priority: 'info'
            });
        } else if (['Contactado', 'Interesado', 'Seguimiento'].includes(currentStage || newStage)) {
            suggestions.push({
                type: 'create_appointment',
                text: 'Este lead no tiene citas agendadas. Considere agendar una visita.',
                priority: 'high'
            });
        }
    }

    return { suggestions };
});

// ============================================================================
// HELPERS
// ============================================================================

function getTransitionSuggestions(from, to) {
    const suggestions = [];

    // Specific transition rules
    if (to === 'Contactado') {
        suggestions.push({
            type: 'action',
            text: 'Registre el método de contacto (WhatsApp, llamada, etc.)',
            priority: 'medium'
        });
        suggestions.push({
            type: 'action',
            text: 'Agende una cita de seguimiento',
            priority: 'high'
        });
    }

    if (to === 'Visitó') {
        suggestions.push({
            type: 'auto_update',
            text: 'Actualizar la cita asociada como "Completada"',
            priority: 'high'
        });
        suggestions.push({
            type: 'action',
            text: 'Registre las notas de la visita',
            priority: 'medium'
        });
    }

    if (to === 'Negociación') {
        suggestions.push({
            type: 'action',
            text: 'Prepare la propuesta formal con precios y condiciones',
            priority: 'high'
        });
    }

    if (to === 'Apartado') {
        suggestions.push({
            type: 'action',
            text: 'Solicite documentación del cliente (INE, comprobante domicilio)',
            priority: 'high'
        });
        suggestions.push({
            type: 'action',
            text: 'Confirme el enganche y forma de pago',
            priority: 'high'
        });
    }

    if (to === 'Cerrado' || to === 'Ganado') {
        suggestions.push({
            type: 'celebration',
            text: '🎉 ¡Felicidades! Lead convertido exitosamente.',
            priority: 'info'
        });
    }

    if (to === 'Perdido' || to === 'No Interesado') {
        suggestions.push({
            type: 'action',
            text: 'Registre el motivo de pérdida para análisis futuro',
            priority: 'medium'
        });
    }

    return suggestions;
}
