/**
 * Email Service - Integration with Resend API
 * 
 * Documentation: https://resend.com/docs
 * Free tier: 3,000 emails/month, 100/day
 */

import { googleSheetsService } from './googleSheetsService';
import { functions } from '../firebase/config';
import { httpsCallable } from 'firebase/functions';

/**
 * Send an email via Resend API (via Cloud Function)
 * @param {Object} options - Email options
 * @param {string} options.to - Recipient email
 * @param {string} options.subject - Email subject
 * @param {string} options.html - HTML body
 * @param {string} options.text - Plain text body (fallback)
 * @param {string[]} [options.cc] - Carbon copy recipients
 * @param {string} apiKey - Resend API key
 */
export const sendEmail = async ({ to, subject, html, text, scheduledAt, cc }, apiKey) => {
    console.log("📧 [emailService] sendEmail called with:", { to, subject: subject?.substring(0, 50), hasHtml: !!html, scheduledAt, hasApiKey: !!apiKey });

    // STRATEGY 1: Try Gmail API (Only for unexpected immediate usage if key missing?)
    // Actually, we skip Gmail API logic for scheduled emails as per previous fix.
    try {
        if (!scheduledAt && window.gapi && window.gapi.client && window.gapi.client.getToken()) {
            console.log("📧 [emailService] Attempting to send via Gmail API...");
            const result = await googleSheetsService.sendGmail({ to, subject, html });
            if (result.success) {
                console.log("✅ [emailService] Email sent via Gmail API");
                return {
                    success: true,
                    messageId: result.id,
                    message: 'Enviado correctamente (Vía Gmail)'
                };
            } else {
                console.warn("⚠️ [emailService] Gmail API returned non-success:", result);
            }
        }
    } catch (e) {
        console.warn("⚠️ [emailService] Gmail API Send Failed, falling back to Resend:", e);
    }

    // STRATEGY 2: Resend API (via Cloud Function)
    if (!apiKey) {
        console.error("❌ [emailService] No hay API Key de Resend configurada.");
        return {
            success: false,
            error: 'API Key de Resend no configurada',
            message: 'API Key de Resend no configurada. Ve a Configuración → Email.'
        };
    }

    const fromEmail = localStorage.getItem('resend_from_email') || 'notificaciones@smartflow-suite.com';
    const fromName = localStorage.getItem('companyName') || 'SmartFlow Suite';

    console.log("📧 [emailService] Sending via Cloud Function. From:", fromEmail, "| To:", to);

    try {
        const sendResendEmail = httpsCallable(functions, 'sendResendEmail');
        console.log("📧 [emailService] Cloud Function reference created, calling now...");

        const response = await sendResendEmail({
            apiKey,
            to,
            cc, // Pass CC array
            subject,
            html,
            text: text || subject,
            scheduledAt: scheduledAt || null, // Ensure null if undefined
            fromEmail,
            fromName
        });

        console.log("📧 [emailService] Cloud Function response:", response);
        const data = response.data;

        if (scheduledAt) {
            console.log(`✅ [emailService] Email scheduled via Resend Cloud Function: ${scheduledAt}`);
        } else {
            console.log(`✅ [emailService] Enviado OK vía RESEND (Cloud). Destino: ${to}`);
        }

        return {
            success: true,
            messageId: data.id,
            message: 'Email enviado correctamente (Vía Resend Cloud)'
        };

    } catch (error) {
        console.error('❌ [emailService] Cloud Function Email Error:', error);
        console.error('❌ [emailService] Error details:', error.code, error.message, error.details);
        return {
            success: false,
            error: error.message,
            message: `Error: ${error.message}`
        };
    }
};

/**
 * Cancel a scheduled email
 */
/**
 * Cancel a scheduled email (via Cloud Function)
 */
export const cancelEmail = async (emailId, apiKey) => {
    if (!apiKey || !emailId) return;

    try {
        const cancelResendEmail = httpsCallable(functions, 'cancelResendEmail');
        await cancelResendEmail({ emailId, apiKey });
        console.log(`✅ Email cancelled via Cloud Function: ${emailId}`);
        return { success: true };
    } catch (error) {
        console.error('Error cancelling email (Cloud):', error);
        return { success: false, error: error.message };
    }
};

/**
 * Test Resend API connection
 */
export const testConnection = async (apiKey) => {
    if (!apiKey) {
        return { success: false, message: 'API Key requerida' };
    }

    try {
        // Send a test email to verify API key works
        const testEmail = localStorage.getItem('userEmail') || 'test@example.com';
        const subject = '✅ SmartFlow Suite - Conexión Exitosa';
        const html = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #F5A623;">¡Conexión Exitosa! 🎉</h2>
                <p>Tu SmartFlow Suite está correctamente conectado.</p>
                <p>Si ves este correo, las notificaciones están funcionando correctamente.</p>
                <p style="color: #666; font-size: 12px;">Mensaje de prueba automático.</p>
            </div>
        `;

        // STRATEGY 1: Try Gmail API
        if (window.gapi && window.gapi.client && window.gapi.client.getToken()) {
            console.log("Testing via Gmail API...");
            try {
                const result = await googleSheetsService.sendGmail({ to: testEmail, subject, html });
                if (result.success) {
                    return {
                        success: true,
                        message: `Conexión exitosa (Vía Gmail). Email enviado a ${testEmail}`,
                        emailId: result.id
                    };
                } else {
                    // Check for permission issues
                    if (result.error && (result.error.toString().includes('403') || result.error.toString().includes('401') || result.error.toString().includes('insufficient permissions'))) {
                        return {
                            success: false,
                            needsAuth: true,
                            message: 'Permiso denegado. Se requiere autorización de Gmail.'
                        };
                    }
                    console.warn("Gmail Test Failed:", result.error);
                }
            } catch (e) {
                console.warn("Gmail Test Failed (Exception):", e);
                if (e.toString().includes('403') || e.toString().includes('401')) {
                    return {
                        success: false,
                        needsAuth: true,
                        message: 'Permiso denegado. Se requiere autorización de Gmail.'
                    };
                }
            }
        }

        // STRATEGY 2: Resend API
        const response = await fetch(RESEND_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                from: 'SmartFlow Suite <onboarding@resend.dev>',
                to: [testEmail],
                subject: subject,
                html: html
            })
        });

        const data = await response.json();

        if (!response.ok) {
            return {
                success: false,
                message: data.message || 'Error de conexión'
            };
        }

        // Save API key to localStorage on success
        localStorage.setItem('resend_api_key', apiKey);

        return {
            success: true,
            message: `Conexión exitosa. Email de prueba enviado a ${testEmail}`,
            emailId: data.id
        };
    } catch (error) {
        return {
            success: false,
            message: `Error de conexión: ${error.message}`
        };
    }
};

/**
 * Get stored API key
 */
export const getApiKey = () => {
    return localStorage.getItem('resend_api_key') || import.meta.env.VITE_RESEND_API_KEY || '';
};

/**
 * Check if email service is configured
 */
export const isConfigured = () => {
    return !!(localStorage.getItem('resend_api_key') || import.meta.env.VITE_RESEND_API_KEY);
};

// ========== EMAIL TEMPLATES ==========

/**
 * Generate HTML for Appointment Reminder
 * @param {Object} appointment - Appointment data
 * @param {Object} lead - Lead data
 * @param {string} agentName - Name of the agent who created the appointment
 */
export const generateAppointmentReminderHTML = (appointment, lead, agentName) => {
    const { title, date, time, type, location, description } = appointment;
    const clientName = lead ? (lead.nombre || lead.name || 'Cliente') : 'Cliente Manual';
    const clientPhone = lead ? (lead.telefono || lead.phone || '') : '';

    // Format Date: "Lunes, 2 de Octubre de 2023"
    const dateObj = new Date(`${date}T${time}`);
    const formattedDate = dateObj.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    // Type Label
    const typeLabel = {
        meeting: 'Reunión',
        call: 'Llamada',
        viewing: 'Visita / Recorrido',
        other: 'Otro'
    }[type] || type;

    return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
        <div style="background-color: #D4AF37; padding: 20px; text-align: center;">
            <h1 style="color: #ffffff; margin: 0; font-size: 24px;">📅 Nueva Cita Agendada</h1>
        </div>
        
        <div style="padding: 24px; background-color: #ffffff;">
            <p style="font-size: 16px; color: #333;">Hola,</p>
            <p style="font-size: 16px; color: #333;">Se ha programado una nueva cita en tu agenda${agentName ? ` por el asesor <strong>${agentName}</strong>` : ''}.</p>
            
            <div style="background-color: #f9f9f9; border-left: 4px solid #D4AF37; padding: 16px; margin: 24px 0;">
                <h3 style="margin-top: 0; color: #D4AF37;">${title}</h3>
                <p style="margin: 8px 0;"><strong>👤 Cliente:</strong> ${clientName} ${clientPhone ? `(${clientPhone})` : ''}</p>
                <p style="margin: 8px 0;"><strong>📅 Fecha:</strong> ${formattedDate}</p>
                <p style="margin: 8px 0;"><strong>⏰ Hora:</strong> ${time}</p>
                <p style="margin: 8px 0;"><strong>📌 Tipo:</strong> ${typeLabel}</p>
                ${location ? `<p style="margin: 8px 0;"><strong>📍 Ubicación:</strong> ${location}</p>` : ''}
                ${agentName ? `<p style="margin: 8px 0; border-top: 1px solid #eee; padding-top: 8px;"><strong>👔 Asesor Responsable:</strong> ${agentName}</p>` : ''}
            </div>

            ${description ? `
            <div style="margin-bottom: 24px;">
                <p style="font-weight: bold; color: #555;">Notas:</p>
                <p style="color: #666; font-style: italic;">${description}</p>
            </div>
            ` : ''}
        <div style="text-align: center; margin-top: 24px;">
            <p style="color: #666; font-size: 12px;">Enviado desde SmartFlow Suite</p>
        </div>
    </div>
    `;
};

/**
 * Generate weekly report email HTML
 */
export const generateWeeklyReportHTML = (stats) => {
    return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); padding: 30px; border-radius: 16px;">
        <div style="text-align: center; margin-bottom: 24px;">
            <h1 style="color: #F5A623; margin: 0; font-size: 24px;">📊 Reporte Semanal</h1>
            <p style="color: #888; margin: 8px 0;">SmartFlow Suite</p>
        </div>
        
        <div style="display: grid; gap: 16px; margin-bottom: 24px;">
            <div style="background: rgba(34,211,238,0.1); border-radius: 12px; padding: 20px; text-align: center;">
                <p style="color: #22d3ee; font-size: 32px; font-weight: bold; margin: 0;">${stats.newLeads || 0}</p>
                <p style="color: #ccc; margin: 8px 0 0 0;">Leads Nuevos</p>
            </div>
            
            <div style="background: rgba(168,85,247,0.1); border-radius: 12px; padding: 20px; text-align: center;">
                <p style="color: #a855f7; font-size: 32px; font-weight: bold; margin: 0;">${stats.conversions || 0}</p>
                <p style="color: #ccc; margin: 8px 0 0 0;">Conversiones</p>
            </div>
            
            <div style="background: rgba(34,197,94,0.1); border-radius: 12px; padding: 20px; text-align: center;">
                <p style="color: #22c55e; font-size: 32px; font-weight: bold; margin: 0;">$${(stats.revenue || 0).toLocaleString()}</p>
                <p style="color: #ccc; margin: 8px 0 0 0;">Ventas Cerradas</p>
            </div>
        </div>
        
        ${stats.urgentLeads && stats.urgentLeads.length > 0 ? `
        <div style="background: rgba(239,68,68,0.1); border: 1px solid rgba(239,68,68,0.3); border-radius: 12px; padding: 20px; margin-bottom: 20px;">
            <h3 style="color: #ef4444; margin: 0 0 12px 0;">⚠️ Leads que Requieren Atención</h3>
            ${stats.urgentLeads.map(lead => `
                <p style="color: #fff; margin: 6px 0;">• ${lead.nombre} - ${lead.ai_urgency_reason || 'Seguimiento pendiente'}</p>
            `).join('')}
        </div>
        ` : ''}
        
        <div style="text-align: center; margin-top: 24px;">
            <a href="https://smartflow-saas.web.app" style="display: inline-block; background: #F5A623; color: #000; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">
                Abrir SmartFlow Suite →
            </a>
        </div>
        
        <div style="text-align: center; margin-top: 24px;">
            <p style="color: #666; font-size: 12px;">Generado automáticamente por SmartFlow Suite</p>
        </div>
    </div>
    `;
};
