# Data Model Audit: SmartFlow Suite

*(Basado en la arquitectura percibida de los módulos y logs analizados)*

## Estructura General (Arquitectura Multi-Tenant)
Al tratarse de un SaaS administrado por un MasterAdmin que vende el acceso, inferimos que la base de datos (Firestore) sigue un patrón de aislamiento por `companyId`, `tenantId` o `workspaceId`.

## Entidades (Colecciones Secundarias / Tablas Clave)

### 1. `users` o `accounts`
Modelo estructural para registrar tanto accesos al sistema como membresías tenant.
- **Campos Clave:** `uid`, `email`, `role` (admin, agent), `companyId`, `createdAt`, `status`.

### 2. `licenses` / `subscriptions`
Alimentado por webhooks o creación manual (como se observa en los scripts `checkLicenses`, `cleanupLicenses.js`).
- **Campos Clave:** `licenseId`, `companyId`, `planType` (trial, pro, premium), `expiresAt`, `isActive`, `paymentId`.
- **Relación:** 1 a 1 con Companies/Tenants.

### 3. `leads`
Corazón del CRM (flujos de ventas).
- **Campos Clave:** `id`, `name`, `phone`, `email`, `status` / `pipelineStage` (ej. Nuevo, Contactado, Cierre), `assignedTo` (userId), `propertyId` (ForeignKey), `source` (Meta Ads, Organico), `createdAt`.
- **Flujos:** Integrado con reglas de Kanban para cambiar el `pipelineStage`.

### 4. `properties`
Catálogo del inquilino (inventario).
- **Campos Clave:** `id`, `title`, `description`, `price`, `images` (array), `location`, `status` (Disponible, Vendida, Reservada), `ownerName`.
- **Relaciones:** Tiene relación de 1:N con `leads` (múltiples leads interesados en la misma propiedad `PropertyLeads`).

### 5. `clients`
Leads convertidos que ya han realizado "Orders" o tratos exitosos.
- **Campos Clave:** Lo mismo que `leads` pero con campos fiscales, historial de facturación.

### 6. `conversations` / `messages`
Registro del chat omnicanal (WhatsApp/Email).
- **Campos Clave:** `conversationId`, `leadId`, `channel` (whatsapp, email, sms), `lastMessage`, `unreadCount`, `messages` (Subcolección).

### 7. `orders` / `deals`
Tratos en progreso o finalizados.
- **Campos Clave:** `leadId`, `propertyId`, `amount`, `status` (Pendiente, Pagado, Caído), `date`, `documents` (PDFs generados adjuntos).

## Flujos Operativos Estándar (CRUD)
1. **Flujo de Ingreso de Datos (Top of Funnel):** Un Lead ingresa vía API (ej: Webhook de Meta). Un Cloud function asigna el `companyId` correspondiente, lo inserta en la colección `leads`, y dispara notificación y de-duplicación (`contactDedup.js`).
2. **Flujo de Trabajo del Usuario (Mid Funnel):** El agente drag & droppea el Lead en el modulo de Leads. Se dispara la función Firestore Update. Se detona el Cloud Function `kanbanRules.js` que verifica si se disparan automatizaciones (ej: Manda Email Automático).
3. **Flujo Cierre (Bottom of Funnel):** Lead mueve a estado 'Vendido'. Se enlaza a un `Order`, se actualiza el estado de la `Property` a "Reservada" o "Vendida". El Lead pasa a la cartera de `Clients`.
