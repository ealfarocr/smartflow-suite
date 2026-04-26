/**
 * Demo data for Master Admin tabs
 * All demo data is clearly marked with isDemo: true
 * This data does NOT affect real MRR/metrics calculations
 */

// Demo transactions (for TransactionsTab)
export const DEMO_TRANSACTIONS = [
    {
        id: 'demo_tx_001',
        isDemo: true,
        date: '2024-12-15T10:30:00Z',
        type: 'purchase',
        customer: 'María García',
        email: 'maria.demo@example.com',
        plan: 'pro',
        amount: 97,
        currency: 'USD',
        status: 'completed',
        source: 'hotmart',
        transactionId: 'HP123456789'
    },
    {
        id: 'demo_tx_002',
        isDemo: true,
        date: '2024-12-10T14:20:00Z',
        type: 'purchase',
        customer: 'Carlos Rodríguez',
        email: 'carlos.demo@example.com',
        plan: 'teams',
        amount: 297,
        currency: 'USD',
        status: 'completed',
        source: 'hotmart',
        transactionId: 'HP987654321'
    },
    {
        id: 'demo_tx_003',
        isDemo: true,
        date: '2024-12-05T09:15:00Z',
        type: 'refund',
        customer: 'Ana López',
        email: 'ana.demo@example.com',
        plan: 'pro',
        amount: -97,
        currency: 'USD',
        status: 'refunded',
        source: 'hotmart',
        transactionId: 'HP111222333'
    },
    {
        id: 'demo_tx_004',
        isDemo: true,
        date: '2024-11-28T16:45:00Z',
        type: 'purchase',
        customer: 'Pedro Sánchez',
        email: 'pedro.demo@example.com',
        plan: 'pro',
        amount: 97,
        currency: 'USD',
        status: 'completed',
        source: 'hotmart',
        transactionId: 'HP444555666'
    }
];

// Demo analytics data (for AnalyticsTab)
export const DEMO_ANALYTICS = {
    isDemo: true,
    mrrHistory: [
        { month: 'Jul', mrr: 0 },
        { month: 'Ago', mrr: 97 },
        { month: 'Sep', mrr: 194 },
        { month: 'Oct', mrr: 291 },
        { month: 'Nov', mrr: 485 },
        { month: 'Dic', mrr: 679 }
    ],
    userGrowth: [
        { month: 'Jul', users: 0 },
        { month: 'Ago', users: 1 },
        { month: 'Sep', users: 3 },
        { month: 'Oct', users: 5 },
        { month: 'Nov', users: 8 },
        { month: 'Dic', users: 12 }
    ],
    planDistribution: [
        { plan: 'Pro', count: 8, percentage: 67 },
        { plan: 'Teams', count: 3, percentage: 25 },
        { plan: 'Socios', count: 1, percentage: 8 }
    ],
    churnRate: 8.3,
    retentionRate: 91.7,
    avgRevenuePerUser: 56.58
};

// Demo support tickets (for SupportTab)
export const DEMO_TICKETS = [
    {
        id: 'demo_ticket_001',
        isDemo: true,
        subject: '¿Cómo importo leads desde Excel?',
        customer: 'María García',
        email: 'maria.demo@example.com',
        status: 'open',
        priority: 'medium',
        createdAt: '2024-12-28T10:30:00Z',
        lastReply: null,
        messages: 1
    },
    {
        id: 'demo_ticket_002',
        isDemo: true,
        subject: 'Error al conectar con Google Sheets',
        customer: 'Carlos Rodríguez',
        email: 'carlos.demo@example.com',
        status: 'in_progress',
        priority: 'high',
        createdAt: '2024-12-27T14:20:00Z',
        lastReply: '2024-12-27T15:00:00Z',
        messages: 3
    },
    {
        id: 'demo_ticket_003',
        isDemo: true,
        subject: 'Solicitud de feature: Integración WhatsApp',
        customer: 'Ana López',
        email: 'ana.demo@example.com',
        status: 'closed',
        priority: 'low',
        createdAt: '2024-12-20T09:15:00Z',
        lastReply: '2024-12-22T11:30:00Z',
        messages: 5
    }
];

// Demo emails (for EmailsTab)
export const DEMO_EMAILS = [
    {
        id: 'demo_email_001',
        isDemo: true,
        type: 'welcome',
        to: 'maria.demo@example.com',
        subject: '¡Bienvenido a SmartFlow Suite!',
        status: 'delivered',
        sentAt: '2024-12-15T10:31:00Z',
        openedAt: '2024-12-15T10:45:00Z'
    },
    {
        id: 'demo_email_002',
        isDemo: true,
        type: 'welcome',
        to: 'carlos.demo@example.com',
        subject: '¡Bienvenido a SmartFlow Suite!',
        status: 'delivered',
        sentAt: '2024-12-10T14:21:00Z',
        openedAt: '2024-12-10T15:00:00Z'
    },
    {
        id: 'demo_email_003',
        isDemo: true,
        type: 'notification',
        to: 'maria.demo@example.com',
        subject: 'Nueva actualización disponible',
        status: 'delivered',
        sentAt: '2024-12-20T09:00:00Z',
        openedAt: null
    },
    {
        id: 'demo_email_004',
        isDemo: true,
        type: 'refund_confirmation',
        to: 'ana.demo@example.com',
        subject: 'Confirmación de reembolso',
        status: 'delivered',
        sentAt: '2024-12-05T09:16:00Z',
        openedAt: '2024-12-05T09:20:00Z'
    }
];

// Demo activity feed (for ActivityTab)
export const DEMO_ACTIVITY = [
    {
        id: 'demo_act_001',
        isDemo: true,
        type: 'lead_created',
        user: 'María García',
        company: 'Inmobiliaria Costa',
        description: 'Creó un nuevo lead: Juan Pérez',
        timestamp: '2024-12-30T13:45:00Z'
    },
    {
        id: 'demo_act_002',
        isDemo: true,
        type: 'sale_closed',
        user: 'Carlos Rodríguez',
        company: 'Propiedades Elite',
        description: 'Cerró venta: Lote 45 - $125,000',
        timestamp: '2024-12-30T12:30:00Z'
    },
    {
        id: 'demo_act_003',
        isDemo: true,
        type: 'property_added',
        user: 'Ana López',
        company: 'Bienes Raíces Premium',
        description: 'Agregó propiedad: Casa Vista Mar',
        timestamp: '2024-12-30T11:15:00Z'
    },
    {
        id: 'demo_act_004',
        isDemo: true,
        type: 'login',
        user: 'María García',
        company: 'Inmobiliaria Costa',
        description: 'Inició sesión',
        timestamp: '2024-12-30T10:00:00Z'
    }
];

// Demo leaderboard (for LeaderboardTab)
export const DEMO_LEADERBOARD = {
    isDemo: true,
    byLeads: [
        { rank: 1, company: 'Inmobiliaria Costa', owner: 'María García', count: 156, change: '+12' },
        { rank: 2, company: 'Propiedades Elite', owner: 'Carlos Rodríguez', count: 134, change: '+8' },
        { rank: 3, company: 'Bienes Raíces Premium', owner: 'Ana López', count: 98, change: '+5' }
    ],
    bySales: [
        { rank: 1, company: 'Propiedades Elite', owner: 'Carlos Rodríguez', amount: 450000, count: 3 },
        { rank: 2, company: 'Inmobiliaria Costa', owner: 'María García', amount: 280000, count: 2 },
        { rank: 3, company: 'Bienes Raíces Premium', owner: 'Ana López', amount: 125000, count: 1 }
    ],
    byActivity: [
        { rank: 1, company: 'Inmobiliaria Costa', owner: 'María García', sessions: 45, avgTime: '2h 15m' },
        { rank: 2, company: 'Propiedades Elite', owner: 'Carlos Rodríguez', sessions: 38, avgTime: '1h 45m' },
        { rank: 3, company: 'Bienes Raíces Premium', owner: 'Ana López', sessions: 22, avgTime: '1h 10m' }
    ]
};

// Changelog entries (for ChangelogTab)
export const CHANGELOG = [
    {
        version: '2.1.0',
        date: '2024-12-30',
        title: 'Master Admin Refactorizado',
        type: 'major',
        changes: [
            'Nuevo dashboard modular con 11 pestañas',
            'Analytics con gráficas de MRR',
            'Sistema de soporte integrado',
            'Feed de actividad en tiempo real'
        ]
    },
    {
        version: '2.0.5',
        date: '2024-12-28',
        title: 'Mejoras de Seguridad',
        type: 'minor',
        changes: [
            'Filtro de usuarios corregido',
            'Datos de demo separados de datos reales',
            'Mejoras en la limpieza de contexto'
        ]
    },
    {
        version: '2.0.0',
        date: '2024-12-20',
        title: 'Integración Hotmart',
        type: 'major',
        changes: [
            'Creación automática de licencias',
            'Revocación por reembolso',
            'Emails de bienvenida'
        ]
    }
];

// Integration status (for IntegrationsTab)
export const INTEGRATIONS = [
    {
        id: 'firebase',
        name: 'Firebase',
        description: 'Base de datos y autenticación',
        status: 'connected',
        lastSync: '2024-12-30T14:00:00Z',
        icon: 'database'
    },
    {
        id: 'google_sheets',
        name: 'Google Sheets',
        description: 'Respaldo de datos',
        status: 'connected',
        lastSync: '2024-12-30T13:30:00Z',
        icon: 'table'
    },
    {
        id: 'hotmart',
        name: 'Hotmart',
        description: 'Pasarela de pagos',
        status: 'connected',
        lastSync: '2024-12-30T10:00:00Z',
        icon: 'credit-card'
    },
    {
        id: 'whatsapp',
        name: 'WhatsApp Business',
        description: 'Mensajería con clientes',
        status: 'not_configured',
        lastSync: null,
        icon: 'message-circle'
    },
    {
        id: 'facebook',
        name: 'Facebook Pixel',
        description: 'Tracking de conversiones',
        status: 'connected',
        lastSync: '2024-12-29T18:00:00Z',
        icon: 'activity'
    }
];
