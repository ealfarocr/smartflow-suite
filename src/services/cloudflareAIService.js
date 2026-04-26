/**
 * Cloudflare Workers AI Service
 * Connects SmartFlow Suite to the Cloudflare AI Worker
 */

const WORKER_URL = 'https://smartflow-ai.publicidadynegociosenlinea.workers.dev';

/**
 * Ask the AI assistant a question
 * @param {string} question - The user's question
 * @param {object} context - Optional CRM context (leads, properties, etc.)
 * @returns {Promise<string>} - AI response
 */
export const askAI = async (question, context = {}) => {
    try {
        const response = await fetch(WORKER_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ question, context })
        });

        if (!response.ok) {
            throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Error desconocido');
        }

        return data.answer;
    } catch (error) {
        console.error('AI Service Error:', error);
        throw error;
    }
};

/**
 * Generate a personalized follow-up message for a lead
 * @param {object} lead - Lead data
 * @param {string} type - Message type (whatsapp, email, call)
 * @returns {Promise<string>} - Generated message
 */
export const generateMessage = async (lead, type = 'whatsapp') => {
    const question = `Genera un mensaje de ${type} para el lead "${lead.nombre}" 
    que está en estado "${lead.estado}". 
    ${lead.propiedad ? `Interesado en: ${lead.propiedad}.` : ''}
    ${lead.presupuesto ? `Presupuesto: $${lead.presupuesto}.` : ''}
    El mensaje debe ser corto, profesional y persuasivo.`;

    return await askAI(question, { lead });
};

/**
 * Get AI recommendations for leads to prioritize
 * @param {array} leads - Array of leads
 * @returns {Promise<string>} - AI recommendations
 */
export const getLeadRecommendations = async (leads) => {
    const summary = leads.slice(0, 10).map(l => ({
        nombre: l.nombre,
        estado: l.estado,
        diasSinContacto: l.fechaContacto ?
            Math.floor((new Date() - new Date(l.fechaContacto)) / (1000 * 60 * 60 * 24)) :
            'N/A',
        propiedad: l.propiedad || 'Sin asignar'
    }));

    const question = `Analiza estos leads y dime cuáles debo priorizar hoy y por qué:`;

    return await askAI(question, { leads: summary });
};

/**
 * Analyze why leads are going cold
 * @param {array} leads - Array of leads
 * @returns {Promise<string>} - AI analysis
 */
export const analyzeLeadPatterns = async (leads) => {
    const coldLeads = leads.filter(l => l.estado === 'FRIO' || l.estado === 'DESCARTADO');
    const hotLeads = leads.filter(l => l.estado === 'CALIENTE' || l.estado === 'VENTA');

    const question = `Tengo ${coldLeads.length} leads fríos/descartados y ${hotLeads.length} leads calientes/ventas. 
    ¿Qué patrones ves y qué debo mejorar?`;

    return await askAI(question, {
        coldCount: coldLeads.length,
        hotCount: hotLeads.length,
        totalLeads: leads.length
    });
};

export default {
    askAI,
    generateMessage,
    getLeadRecommendations,
    analyzeLeadPatterns
};
