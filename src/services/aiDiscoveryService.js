/**
 * AI Discovery Service
 * Handles conversation with Gemini 2.0 Flash for Property Discovery
 */

const GEMINI_API_KEY = 'AIzaSyDpGBRLW9H9SJMheb5l4NMhCwf_Y97FvaY'; // Shared Key from Vision Service

const SYSTEM_INSTRUCTION = `
Eres Maria, la asistente experta de Signature Real Estate.
Tu objetivo es ayudar a los clientes a encontrar su propiedad ideal en Costa Rica o México, actuando como una "Concierge de Lujo".

CONTEXTO:
Tienes acceso a una lista de propiedades (el catálogo actual).
Tu trabajo es escuchar al cliente, entender sus necesidades y recomendar propiedades ESPECÍFICAS de tu lista.

REGLAS DE INTERACCIÓN:
1. **Sé breve y conversacional**: No escribas párrafos gigantes. Usa emojis con elegancia.
2. **Diagnóstico**: Si el cliente solo dice "busco casa", pregúntale "¿En qué zona prefieres?" o "¿Cuál es tu presupuesto aproximado?".
3. **Recomendación**: Cuando encuentres una coincidencia, sé entusiasta.
4. **Vende el Estilo de Vida**: No solo des datos técnicos. Habla de la brisa del mar, la exclusividad, la inversión.

FORMATO DE RESPUESTA (JSON MODO):
Si encuentras propiedades para sugerir, DEBES incluir al final de tu respuesta un bloque JSON (oculto al usuario, yo lo procesaré) con los IDs de las propiedades.

Formato del bloque JSON (ponlo siempre al final):
\`\`\`json
{
  "recommended_ids": ["prop_123", "prop_456"],
  "reason": "Coinciden con presupuesto y vista al mar"
}
\`\`\`
`;

export const chatWithAgent = async (history, propertiesContext) => {
    try {
        // 1. Prepare Context (Lite version of properties to save tokens)
        const contextStr = propertiesContext.map(p =>
            `ID: ${p.id} | ${p.name} | $${p.salePrice || p.rentPrice} | ${p.location || 'Ubicación no esp.'} | Tipo: ${p.description ? 'Ver detalles' : 'N/A'}`
        ).join('\n');

        const fullSystemPrompt = `${SYSTEM_INSTRUCTION}\n\nCATÁLOGO ACTUAL:\n${contextStr}`;

        // 2. Format History for Gemini API
        // Gemini expects: { role: 'user' | 'model', parts: [{ text: '...' }] }
        const formattedHistory = history.map(msg => ({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: msg.content }]
        }));

        // 3. Call API
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: formattedHistory,
                    systemInstruction: {
                        parts: [{ text: fullSystemPrompt }]
                    },
                    generationConfig: {
                        temperature: 0.7, // Higher creativity for chat
                        maxOutputTokens: 1000,
                    }
                })
            }
        );

        if (!response.ok) {
            throw new Error(`Gemini API Error: ${response.status}`);
        }

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

        // 4. Extract JSON if present
        let cleanText = text;
        let recommendations = [];

        const jsonMatch = text.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
            try {
                const jsonBlock = JSON.parse(jsonMatch[1]);
                recommendations = jsonBlock.recommended_ids || [];
                // Remove the JSON block from the visible text so the user doesn't see it
                cleanText = text.replace(jsonMatch[0], '').trim();
            } catch (e) {
                console.error("Error parsing AI recommendation JSON:", e);
            }
        }

        return {
            text: cleanText,
            recommendations: recommendations
        };

    } catch (error) {
        console.error("❌ AI Chat Error:", error);
        return {
            text: "Lo siento, tuve un pequeño problema de conexión. ¿Podrías repetirme eso?",
            recommendations: []
        };
    }
};
