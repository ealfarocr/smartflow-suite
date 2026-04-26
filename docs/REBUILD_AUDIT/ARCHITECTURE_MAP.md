# Architecture Map: SmartFlow Suite

## 1. Estructura de Carpetas Principal
```text
/
├── functions/             # Backend: Firebase Cloud Functions (Node.js 20)
├── src/                   # Frontend: Código fuente de la app React
│   ├── assets/            # Imágenes, iconos estáticos
│   ├── components/        # Componentes UI reutilizables y layouts
│   ├── config/            # Configuraciones locales (ej. masterAdminConfig)
│   ├── context/           # Providers de estado global (Context API)
│   ├── firebase/          # Inicialización y configuración del cliente Firebase
│   ├── hooks/             # Custom hooks genéricos de React
│   ├── locales/           # Archivos JSON para traducciones (i18next)
│   ├── pages/             # Componentes a nivel de vista/ruta completa
│   ├── products/          # Sub-herramientas o módulos específicos (PropertyPDF, ReportsPRO)
│   ├── services/          # Lógica para interactuar con APIs externas e IA
│   └── utils/             # Funciones de utilidad, helpers y limpiadores
├── public/                # Assets públicos accesibles directamente
└── .firebaserc / firebase.json / package.json / vite.config.js / tailwind.config.js
```

## 2. Rutas y Navegación (`AnimatedRoutes.jsx`)
La navegación está envuelta en un control de acceso `RequireAuth` estricto que evalúa permisos y licencias.
**Rutas Principales (Dentro del Layout):**
- `/` -> Redirige a `/dashboard` o `/master-admin`
- `/dashboard`
- `/clients`, `/leads`, `/conversations`
- `/properties`, `/properties/:propertyId/leads`
- `/orders`
- `/agenda`
- `/integrations`
- `/settings`
- `/users`
- `/master-admin/:tab` (Panel de administración superior)

**Rutas Independientes (Fuera del SideBar Layout, pero protegidas):**
- `/login` (Pública)
- `/pdf-creator` (Herramienta stand-alone: Property PDF)
- `/reports-pro` (Herramienta stand-alone: Reports PRO)
- `/notifications` & `/search` (Vistas específicas para móvil)

## 3. Layouts
- **Layout General:** `src/components/Layout/Layout.jsx`. Presumiblemente contiene la navegación lateral (Sidebar), barra superior y contenedor principal. Usa Framer Motion para transiciones animadas de página (`PageTransition`).
- **Trial & Expiration:** `TrialExpiredScreen.jsx` bloquea la interacción en el Layout si la licencia falló.

## 4. Providers (Árbol de Contexto Global)
Se inyectan en orden de dependencia en `App.jsx`:
1. `LicenseContext` -> Control y verificación de licenciamiento (Trial/Activo).
2. `FirebaseContext` -> Inicialización de base de datos y Auth.
3. `UserContext` -> Manejo del usuario logueado y lista de usuarios del tenant.
4. `GoogleContext` -> Servicios de Autenticación / APis de Google.
5. `NotificationContext` -> Estado de notificaciones Push/Locales.
6. `DataContext` -> Fuente grande de estado para colecciones principales (Leads, Properties, etc.)
7. `ThemeContext` -> Control de Dark/Light mode y paletas.
8. `ConversationContext` -> Estado del chat/conversaciones activas.

## 5. Services Principales
Responsables de llamadas hacia el exterior:
- **IA:** `aiService.js`, `aiDiscoveryService.js`, `cloudflareAIService.js`
- **Email:** `emailService.js` (Resend)
- **Marketing/Meta:** `metaAdsApiService.js`, `metaAdsCsvService.js`, `metaAdsVisionService.js`
- **Utilidades de Datos:** `fileImportService.js`, `exportService.js`, `googleSheetsService.js`, `autoBackupService.js`.

## 6. Módulos / Cloud Functions (Backend)
Scripts vitales en `functions/` que la app React llama indirectamente por medio de cambios en Firestore:
- `kanbanRules.js`: Motor de reglas y triggers de validación al mover tarjetas en un Kanban.
- `aiAgent.js`: Agente inteligente en segundo plano.
- `contactDedup.js`: Lógica que corre asíncronamente para limpiar o combinar leads duplicados.
- `appointmentReminders.js`: Cron o trigger de notificaciones agendadas.
- `whatsapp.js`: Orquestador de la API de WhatsApp para envío y recepción.
- `licensing.js`: Verificación de Stripe/Pagos para el módulo de licencias.
