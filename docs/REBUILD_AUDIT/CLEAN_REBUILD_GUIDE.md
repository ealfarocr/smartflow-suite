# Clean Rebuild Guide

Guía detallada de inicio y reconstrucción para crear una plataforma nueva, autónoma y saneada, utilizando "SmartFlow Suite" únicamente como mentor arquitectónico.

## Checklist de Arranque Limpio (Ground Zero)

- [ ] **Nuevo Proyecto Firebase:** Ve a console.firebase.google.com, crea "SaaS Project Nuevo", activa Auth (Google/Email), Firestore (modo nativo, no Datastore), y Storage.
- [ ] **Nuevo Repositorio Git:** Crítico para no arrastrar la historia enorme, archivos basura textuales (como los 16 txts de error de build vistos en el root de Smartflow) o secrets previos.
- [ ] **Nuevo Vercel / Firebase Hosting:** Decide el host objetivo y conéctalo en blanco.
- [ ] **Nuevas Variables de Entorno:** Genera un conjunto vacío (`.env.example`).
- [ ] **Nuevo Dominio.**

## Qué Patrones Sí Reutilizar (The Good Parts)

1. **La Navegación con Framer Motion:** El componente `AnimatedRoutes.jsx` y `PageTransition.jsx` logran que la aplicación entera brille desde la UX. Pule y re-integra esto.
2. **Protección de Rutas (RequireAuth):** Evaluar `loading`, `licenseStatus` (valid/expired) e integridad de sesión antes de renderizar Layouts es un patrón excelente y seguro (nivel frontend).
3. **Caché y Listeners Real-tiempo Firestore:** La captura de Leads en tiempo real para visualizar notificaciones que provienen del `DataContext`.
4. **Módulo SaaS "Master Admin":** La lógica de mantener un usuario 'Root' o MasterAdmin que desde su frontend controla parámetros del resto (en modo supervisión) es altamente provechosa. Reutilizar el concepto de `isMasterAdmin`.

## Qué Archivos usar SOLO como Referencia

1. **Todos los scripts en la raíz:** Se detectaron cientos de scripts ad-hoc en la raíz del proyecto antiguo (`diagnostico.cjs`, `checkLicenses.mjs`, `dump_leads.js`, etc). Estos son la definición de *Deuda Técnica*. Trata de integrar estas validaciones directamente al Panel del 'MasterAdmin' con botones UI en el nuevo portal, no como scripts regados.
2. **ContextProviders Actuales:** Lee `DataContext.jsx` y `UserContext.jsx` para entender los esquemas de datos requeridos, PERO no los utilices. Te costará rendimiento en un proyecto escalable. Utiliza **Zustand** para la arquitectura de estado, es más rápido y elimina el Render Context Waterfalling.

## Qué NO Copiar (Deuda Técnica y Red Flags)

1. **NUNCA copiar secretos y APIs en el frontend.** Lo detectado en `.env` (como `VITE_RESEND_API_KEY`) debe ser desterrado. En el nuevo proyecto, las Keys críticas deben ir en Firebase Functions Config o backend, y el Frontend simplemente hace llamados de funciones HttpsCallable para que el servidor envíe los mails.
2. **Reglas de Seguridad Mixtas:** El archivo `firestore.rules` antiguo probablemente acarreó mucha deuda de "permitir escritura irrestricta" a lo largo del tiempo para habilitar funciones. Asegúrate de diseñar las reglas del nuevo con `Test-Driven Security` de Firestore (`allow write: if request.auth.uid != null`).
3. **Acoplamiento Fuerte Inmobiliario:** Si tu nuevo rubro no es Inmobiliario, ten cuidado al copiar las estructuras UI. Cambia cualquier uso conceptual de `Properties` por `Products`, `Items`, o genéricos similares.

## Proceso de Desarrollo Seguro
1. Inicializa tu App React Vite y pega **unicamente** la estructura de UI genérica (Componentes atómicos como Botón, Inputs, Tablas, Layout SideBar).
2. Conecta Firebase y haz el sistema de Login funcionar.
3. Programa la capa de Gestión de Suscripciones (Tenant/Company Manager).
4. Sólo entonces, migra por trozos las funcionalidades de valor como el Kanban o Reportes, abstraídas de los conceptos viejos.
