/**
 * Mock Data Service for Reports PRO
 * Simulates Facebook Ads API responses for UI development
 */

const generateDailyData = (days = 30) => {
    const data = [];
    const now = new Date();

    for (let i = days; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);

        // Randomize realistic data
        const spend = Math.floor(Math.random() * 50) + 20; // $20-$70 daily
        const impressions = Math.floor(spend * (Math.random() * 20 + 30)); // CPM variation
        const clicks = Math.floor(impressions * (Math.random() * 0.02 + 0.01)); // 1-3% CTR
        const leads = Math.floor(clicks * (Math.random() * 0.15 + 0.05)); // 5-20% CR

        data.push({
            date: date.toISOString().split('T')[0],
            spend: spend,
            impressions: impressions,
            clicks: clicks,
            leads: leads,
            cpc: (spend / clicks).toFixed(2),
            ctr: ((clicks / impressions) * 100).toFixed(2),
            cpl: leads > 0 ? (spend / leads).toFixed(2) : 0
        });
    }
    return data;
};

export const MOCK_ADS_DATA = {
    account: {
        id: 'act_123456789',
        name: 'Cuenta Publicitaria Demo',
        currency: 'USD',
        balance: 0,
        status: 'ACTIVE'
    },
    campaigns: [
        { id: 'cam_1', name: 'Captación Leads - Propiedades Lujo', status: 'ACTIVE', spend: 450.20, leads: 32, reach: 12500 },
        { id: 'cam_2', name: 'Retargeting - Visitas Web', status: 'ACTIVE', spend: 120.50, leads: 8, reach: 4200 },
        { id: 'cam_3', name: 'Branding General', status: 'PAUSED', spend: 50.00, leads: 1, reach: 8000 },
    ],
    insights: {
        totalSpend: 620.70,
        totalLeads: 41,
        totalImpressions: 24700,
        totalClicks: 850,
        ctr: 3.44,
        cpc: 0.73,
        cpl: 15.14, // Cost per Lead
        roas: 4.2
    },
    dailyHistory: generateDailyData(30)
};

export const getMockData = async () => {
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve(MOCK_ADS_DATA);
        }, 800); // Simulate network delay
    });
};
