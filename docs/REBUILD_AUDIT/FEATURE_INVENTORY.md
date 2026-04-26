# Feature Inventory: SmartFlow Suite

## Inventario de Módulos (Pestañas y Secciones)

| Módulo / Pestaña | Propósito | Dependencias / Integraciones | Categoría de Reutilización |
| :--- | :--- | :--- | :--- |
| **Dashboard** | Vista general, métricas, atajos. | `DataContext`, Recharts. | Genérico / Patrón |
| **Clients** | Cartera de clientes consolidados. | Base de datos `Clients`. | Genérico |
| **Leads** | Pipeline de prospectos. Tablero Kanban para arrastrar e interactuar. | `DataContext`, `Kanban` UI, `kanbanRules` en Backend. | Genérico |
| **Conversations** | Chat omnicanal (posiblemente WhatsApp/Email unificado). | `ConversationContext`, Función Backend `whatsapp.js`. | Específico / Alta Complejidad |
| **Properties** | Catálogo de inventario (inmuebles, vehículos o productos). | Base de Datos `Properties`. | Específico del Negocio actual |
| **PropertyLeads** | Relación 1:N entre un producto específico y los leads interesados. | `Properties`, `Leads`. | Específico del Negocio actual |
| **Orders** | Gestión documentaria o ventas finales. Cierre de tratos. | Generador PDF, Formularios estructurados. | Genérico / Adaptable |
| **Agenda** | Calendario de reuniones y eventos. | Backend `appointmentReminders`, Google Apis. | Genérico |
| **Integrations** | Panel de configuración de webhooks y apis (Meta, Google, WhatsApp). | Servicios múltiples, Cloudflare. | Genérico |
| **Settings** | Personalización de negocio, perfil, etiquetas, kanban columns. | ContextGlobal, Auth. | Genérico |
| **Users** | Administración de equipo y roles. | `UserContext`, firebase Auth. | Genérico |
| **MasterAdmin** | Súper panel exclusivo para el creador del SaaS. Dashboard global de licencias, tenants y analítica de sistema. | `masterAdminConfig`, Firebase Admin/Root access. | Específico (SaaS Core) |
| **PropertyPDF / ReportsPRO** | Generadores independientes para marketing de productos y reportes. | `jspdf`, `html2canvas`, Tesseract. | Extra (Modulable) |

## Análisis de Reusabilidad

### Partes Genéricas / Reusables (Foundation / Core CRM)
1. **Sistema de Routing y Layout:** El `AnimatedRoutes`, el layout con Framer y el Sidebar son componentes agnósticos y excelentes para empezar cualquier SaaS.
2. **ContextProviders Básicos:** `AuthContext`, `UserContext`, `ThemeContext` y `NotificationContext` son universales.
3. **Módulo de Leads (Kanban):** El concepto de tablero Kanban para manejar estados es transferible a cualquier software de gestión de tareas o ventas.
4. **Módulo de Settings / Users:** Toda la base de agregar usuarios al equipo y configurar tenant settings es genérica.
5. **Autenticación (Login):** Altamente portable, ya que utiliza el estándar de Firebase Auth + Google.

### Partes Específicas del Negocio (Real Estate / Producto)
1. **Properties & PropertyLeads:** Está construido asumiendo que el "objeto" a vender es un catálogo de propiedades o productos de ticket alto. Si el nuevo software no vende activos unitarios de esta forma, requerirá un diseño de Base de Datos distinto (ej: "Products" genérico, o "Services").
2. **Generadores de PDFs de Propiedades:** Totalmente atado al rubro inmobiliario o escaparate de productos.

### Piezas Críticas de Infraestructura
- **Sistema de Licenciamiento (`LicenseContext`, Hook de Webhook, `TrialExpiredScreen`):** Espectacular para copiar y pegar en un nuevo proyecto SaaS multi-tenant. Controla bloqueo, expiración en 14 días y validación estricta de estado activo.
