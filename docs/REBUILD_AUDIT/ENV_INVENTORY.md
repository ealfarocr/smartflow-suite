# Env Variables & Integrations Inventory

## Variables de Entorno Detectadas (Exposición en Cliente)
Las configuraciones extraídas del archivo `.env` del Frontend revelan las siguientes integraciones críticas:

1. **VITE_GOOGLE_API_KEY / VITE_GOOGLE_CLIENT_ID:**
   - **Propósito:** Autenticación de usuarios vía Google y uso de APIs de Workspace (Calendario, Maps, o Sheets).
   - **Reemplazo Mínimo:** Debes generar un nuevo proyecto en Google Cloud Console, habilitar Firebase Auth y generar nuevas credenciales de OAuth2.

2. **VITE_LICENSE_WEBHOOK_URL:**
   - **Propósito:** Webhook configurado externamente (Make / Integromat) usado probablemente para forzar actualizaciones, auditorías de licencias o enviar datos fuera del app en procesos de venta.
   - **Reemplazo Mínimo:** Crear un nuevo escenario de automatización para gestionar el licenciamiento del nuevo producto y reemplazar el Endpoint URL.

3. **VITE_SHEET_ID:**
   - **Propósito:** ID de un documento Google Sheet. Utilizado por `googleSheetsService.js` como base de datos externa rápida, volcado de reportes o importación de leads.
   - **Reemplazo Mínimo:** Crear una hoja de Google Drive nueva si esta característica es vital para el nuevo software, de lo contrario obviar.

4. **VITE_RESEND_API_KEY:**
   - **Propósito:** Servicio de infraestructura transaccional de Email (Resend).
   - **Reemplazo Mínimo:** Crear una cuenta en Resend.com para el nuevo SaaS, verificar el dominio nuevo y cambiar el Token. *(Nota: Exponer tokens de envío en VITE (.env del lado del cliente) es un fuerte riesgo de seguridad y se considera un antipatrón crítico).*

## Integraciones Externas de Backend (Functions)
Basado en las dependencias y archivos de Services/Funciones encontramos:
- **Firebase Admin SDK:** Administra la DB e identidades.
- **Meta Ads API / Vision:** Comunicación con Meta y Facebook (graph API) para extraer, leer o manipular leads y anuncios. Require App Token de Facebook Developers.
- **OpenAI / Cloudflare AI / Anthropic:** Existen varios conectores con LLMs para realizar tareas agenticas (`aiService.js`, `aiAgent.js`). Se necesitarán nuevas APIs de proveedores (OpenAI / Anthropic).
- **WhatsApp API:** El microservicio `whatsapp.js` en el backend indica interconexión con Meta WhatsApp Cloud API o algún proveedor alternativo (Twilio, Gupshup, Evolution, etc.).

## Configuraciones Sensibles
> [!CAUTION] Riesgos a evitar en el modelo nuevo
> El `VITE_RESEND_API_KEY` y cualquier tipo de Secret Token visible con prefijo `VITE_` será expuesto al público en el build de JS. Deben moverse inmediatamente a variables de entorno de las Backend Functions (Firebase `.env` de las funciones) para evitar secuestros de cuota y envío masivo de correos no autorizados. El nuevo proyecto debe rectificar este fallo de seguridad.
