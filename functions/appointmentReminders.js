/**
 * appointmentReminders.js — WhatsApp Appointment Reminders
 * 
 * Features:
 * - Firestore trigger: auto-schedule reminders when appointments are created/updated
 * - Scheduled function: process pending reminders every 5 minutes
 * - Send WhatsApp messages at T-24h, T-2h, T-15min
 */

const { onDocumentWritten } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onCall } = require('firebase-functions/v2/https');
const { getFirestore } = require('firebase-admin/firestore');

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

// Helper to get DB lazily
const getDb = () => getFirestore();

// Reminder intervals in milliseconds
const REMINDER_INTERVALS = [
    { label: '24h', ms: 24 * 60 * 60 * 1000 },
    { label: '2h', ms: 2 * 60 * 60 * 1000 },
    { label: '15min', ms: 15 * 60 * 1000 }
];

// ============================================================================
// 1. SCHEDULE REMINDERS — Trigger when appointment is created/updated
// ============================================================================

exports.onAppointmentWrite = onDocumentWritten(
    {
        document: 'companies/{companyId}/appointments/{appointmentId}',
        region: 'us-central1'
    },
    async (event) => {
        const companyId = event.params.companyId;
        const appointmentId = event.params.appointmentId;

        // Deleted
        if (!event.data.after.exists) {
            // Cancel pending reminders
            const remindersSnap = await getDb().collection('appointment_reminders')
                .where('appointment_id', '==', appointmentId)
                .where('sent', '==', false)
                .get();

            const batch = getDb().batch();
            remindersSnap.docs.forEach(doc => batch.update(doc.ref, { cancelled: true }));
            if (!remindersSnap.empty) await batch.commit();
            console.log(`🗑️ Cancelled ${remindersSnap.size} reminders for deleted appointment ${appointmentId}`);
            return;
        }

        const appointment = event.data.after.data();

        // Only schedule if WhatsApp reminders are enabled
        if (!appointment.wa_reminder) return;

        // Need a client phone to send reminder
        const clientPhone = appointment.clientPhone || null;
        if (!clientPhone) {
            console.warn(`⚠️ No client phone for appointment ${appointmentId}, skipping WA reminders`);
            return;
        }

        // Parse appointment datetime
        const appointmentDate = new Date(`${appointment.date}T${appointment.time}`);
        if (isNaN(appointmentDate.getTime())) {
            console.error(`❌ Invalid date/time for appointment ${appointmentId}`);
            return;
        }

        // Cancel existing pending reminders for this appointment
        const existingSnap = await getDb().collection('appointment_reminders')
            .where('appointment_id', '==', appointmentId)
            .where('sent', '==', false)
            .get();

        const cancelBatch = getDb().batch();
        existingSnap.docs.forEach(doc => cancelBatch.delete(doc.ref));
        if (!existingSnap.empty) await cancelBatch.commit();

        // Create new reminders
        const now = Date.now();
        const batch = getDb().batch();
        let created = 0;

        for (const interval of REMINDER_INTERVALS) {
            const sendAt = new Date(appointmentDate.getTime() - interval.ms);

            // Only schedule if send time is in the future (with 2 min buffer)
            if (sendAt.getTime() > now + 120000) {
                const ref = getDb().collection('appointment_reminders').doc();

                batch.set(ref, {
                    appointment_id: appointmentId,
                    companyId,
                    interval: interval.label,
                    send_at: sendAt.toISOString(),
                    sent: false,
                    cancelled: false,
                    client_name: appointment.clientName || '',
                    client_phone: clientPhone,
                    appointment_title: appointment.title || '',
                    appointment_date: appointment.date,
                    appointment_time: appointment.time,
                    appointment_location: appointment.location || '',
                    created_at: new Date().toISOString()
                });
                created++;
            }
        }

        if (created > 0) {
            await batch.commit();
            console.log(`⏰ Scheduled ${created} WA reminders for appointment ${appointmentId}`);
        }
    }
);

// ============================================================================
// 2. PROCESS REMINDERS — Runs every 5 minutes via Cloud Scheduler
// ============================================================================

exports.processAppointmentReminders = onSchedule(
    {
        schedule: 'every 5 minutes',
        region: 'us-central1',
        timeZone: 'America/Mexico_City'
    },
    async () => {
        const now = new Date().toISOString();

        // Get pending reminders that should be sent now
        const remindersSnap = await getDb().collection('appointment_reminders')
            .where('sent', '==', false)
            .where('cancelled', '==', false)
            .where('send_at', '<=', now)
            .limit(50) // Process in batches
            .get();

        if (remindersSnap.empty) {
            return;
        }

        console.log(`📤 Processing ${remindersSnap.size} appointment reminders`);

        for (const reminderDoc of remindersSnap.docs) {
            const reminder = reminderDoc.data();

            try {
                // Get WA config for this company
                const configSnap = await getDb().collection('wa_config')
                    .where('companyId', '==', reminder.companyId)
                    .limit(1)
                    .get();

                if (configSnap.empty) {
                    console.warn(`⚠️ No WA config for company ${reminder.companyId}`);
                    await reminderDoc.ref.update({ sent: true, error: 'no_wa_config' });
                    continue;
                }

                const config = configSnap.docs[0].data();
                const recipientPhone = reminder.client_phone.replace('+', '').replace(/[\s\-]/g, '');

                // Build reminder message
                const message = buildReminderMessage(reminder);

                // Send via WhatsApp Graph API
                const sendUrl = `${GRAPH_API_BASE}/${config.phone_number_id}/messages`;
                const response = await fetch(sendUrl, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${config.access_token}`,
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        messaging_product: 'whatsapp',
                        recipient_type: 'individual',
                        to: recipientPhone,
                        type: 'text',
                        text: { body: message, preview_url: false }
                    })
                });

                const result = await response.json();

                if (result.messages?.[0]?.id) {
                    await reminderDoc.ref.update({
                        sent: true,
                        sent_at: new Date().toISOString(),
                        wa_message_id: result.messages[0].id
                    });
                    console.log(`✅ Sent ${reminder.interval} reminder to ${recipientPhone}`);
                } else {
                    await reminderDoc.ref.update({
                        sent: true,
                        error: JSON.stringify(result.error || 'unknown_error'),
                        attempted_at: new Date().toISOString()
                    });
                    console.error(`❌ Failed to send reminder:`, result.error);
                }
            } catch (err) {
                console.error(`❌ Reminder processing error:`, err.message);
                await reminderDoc.ref.update({
                    error: err.message,
                    attempted_at: new Date().toISOString()
                });
            }
        }
    }
);

// ============================================================================
// 3. GET REMINDER STATUS — For frontend display
// ============================================================================

exports.getAppointmentReminders = onCall({ cors: true }, async (request) => {
    if (!request.auth) throw new Error('Auth required');

    const { appointmentId } = request.data;
    if (!appointmentId) throw new Error('appointmentId required');

    const snap = await getDb().collection('appointment_reminders')
        .where('appointment_id', '==', appointmentId)
        .get();

    const reminders = snap.docs.map(d => ({
        id: d.id,
        interval: d.data().interval,
        send_at: d.data().send_at,
        sent: d.data().sent,
        cancelled: d.data().cancelled,
        error: d.data().error || null
    }));

    return { reminders };
});

// ============================================================================
// HELPERS
// ============================================================================

function buildReminderMessage(reminder) {
    const name = reminder.client_name || 'Estimado cliente';
    const title = reminder.appointment_title || 'su cita';
    const date = reminder.appointment_date || '';
    const time = reminder.appointment_time || '';
    const location = reminder.appointment_location;

    const intervalLabel = {
        '24h': 'mañana',
        '2h': 'en 2 horas',
        '15min': 'en 15 minutos'
    }[reminder.interval] || 'pronto';

    let msg = `Hola ${name} 👋\n\n`;
    msg += `📅 Le recordamos que tiene *${title}* ${intervalLabel}.\n\n`;
    msg += `🕐 *Fecha:* ${date}\n`;
    msg += `⏰ *Hora:* ${time}\n`;

    if (location) {
        msg += `📍 *Ubicación:* ${location}\n`;
    }

    msg += `\n¿Confirma su asistencia? Responda *Sí* o *No*.`;
    msg += `\n\n_SmartFlow Suite_`;

    return msg;
}
