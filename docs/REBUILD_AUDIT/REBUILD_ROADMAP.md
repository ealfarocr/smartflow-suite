# Rebuild Roadmap

Reconstrucción planificada para crear un nuevo SaaS con base en los lineamientos exitosos descubiertos, purgando la deuda técnica y desacoplando el negocio "Real Estate" hacia un modelo universal (o un nuevo nicho).

## Fase 1: Arquitectura y Cimientos (El "Template SaaS")
**Objetivo:** Obtener un boilerplate sólido sin lógica de negocio, con Auth, Base de Datos, Manejo de Equipo y Sistema de Licencias.

1. **Inicialización de Infraestructura:**
   - Setup nuevo Firebase Project y Database.
   - Setup Repo Vite + React + Tailwind + React Router v7.
   - Configuración estricta de Linters y Estructura de carpetas genérica.
2. **Núcleo de Autenticación y Estado:**
   - Migrar sistema de Layout, Routing Animado (`AnimatedRoutes`) y Protección (`RequireAuth`).
   - Reconstruir `AuthContext` y Auth Global **usando Zustand o Redux** en lugar del árbol gigante de ContextProviders para mitigar caídas de rendimiento.
3. **Módulo de Ingreso y Licenciamiento:**
   - Reconstruir el `LicenseContext` atándolo firmemente a Firestore Security rules y Cloud Functions.
   - Construir el `TrialExpiredScreen` y `UpgradeModal`.
4. **Roles y multi-tenant:**
   - Recrear vista genérica de `Settings` y `Users` (manejo de equipo).

## Fase 2: Core del Software (CRM Abstraído)
**Objetivo:** Desarrollar los modelos de negocio genéricos de la plataforma sin atarse a 'Properties'.

1. **Gestor de Elementos de Negocio (El equivalente a Properties):**
   - Construir un módulo paramétrico de Base de Datos. P.ej., un catálogo de "Servicios", "Productos" o simplemente "Contactos".
2. **Dashboard Global:**
   - Pantalla principal métrica (Recharts).
3. **Módulo Pipeline / Kanban:**
   - Extraer la lógica de React-beautiful-dnd o la librería usada de drag and drop.
   - Pantalla genérica de `Leads` u `Oportunidades` con columnas configurables.
   - Conectar lógica base de CRUD sin Cloud Functions complejas al inicio.

## Fase 3: Amplificación IA y Backend Severless
**Objetivo:** Introducir la reactividad y asistentes inteligentes desde el Backend de forma segura y correcta.

1. **Funciones Serverless (Las entrañas):**
   - Importar lógica limpia para Firebase Triggers. 
   - Replicar función `contactDedup` de forma agnóstica.
   - Mover TODOS los Secretos (Email API, LLM API) estrictamente a los Cloud Functions.
2. **Módulo de AI / Agente (The AI Agent):**
   - Implementar las llamadas hacia el LLM seleccionado protegiéndolo bajo cuotas strictas.
3. **Módulo de Integraciones:**
   - Reactivar soporte para webhooks y conexiones como APIs gráficas (Meta/WhatsApp).

## Fase 4: Extensiones Específicas
**Objetivo:** Si la herramienta lo precisa, anexar componentes de especialidad.
- Generadores PDF de Reportes (`jspdf`).
- Vista Calendario (`Agenda`).
- Vista Móvil enfocada (`MobileSearch`).
