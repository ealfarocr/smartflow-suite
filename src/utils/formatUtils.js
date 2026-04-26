
export const parseCurrency = (value) => {
    if (!value) return 0;
    if (typeof value === 'number') return value;
    // Remove all non-numeric characters except dot and minus
    // Handle cases like "$ 150,000.00" -> 150000.00
    return Number(String(value).replace(/[^0-9.-]+/g, '')) || 0;
};

export const CURRENCY_OPTIONS = [
    { code: 'USD', symbol: '$', label: 'Dólar Estadounidense' },
    { code: 'EUR', symbol: '€', label: 'Euro' },
    { code: 'CRC', symbol: '₡', label: 'Colón Costarricense' },
    { code: 'GBP', symbol: '£', label: 'Libra Esterlina' },
    { code: 'MXN', symbol: '$', label: 'Peso Mexicano' },
    { code: 'COP', symbol: '$', label: 'Peso Colombiano' },
    { code: 'CLP', symbol: '$', label: 'Peso Chileno' },
    { code: 'ARS', symbol: '$', label: 'Peso Argentino' },
    { code: 'PEN', symbol: 'S/', label: 'Sol Peruano' },
    { code: 'DOP', symbol: 'RD$', label: 'Peso Dominicano' },
    { code: 'GTQ', symbol: 'Q', label: 'Quetzal Guatemalteco' },
    { code: 'HNL', symbol: 'L', label: 'Lempira Hondureño' },
    { code: 'NIO', symbol: 'C$', label: 'Córdoba Nicaragüense' },
    { code: 'PYG', symbol: '₲', label: 'Guaraní Paraguayo' },
    { code: 'UYU', symbol: '$', label: 'Peso Uruguayo' },
    { code: 'BOB', symbol: 'Bs.', label: 'Boliviano' },
    { code: 'VES', symbol: 'Bs.', label: 'Bolívar Venezolano' },
    { code: 'BRL', symbol: 'R$', label: 'Real Brasileño' },
    { code: 'CAD', symbol: '$', label: 'Dólar Canadiense' },
    { code: 'AUD', symbol: '$', label: 'Dólar Australiano' },
    { code: 'JPY', symbol: '¥', label: 'Yen Japonés' },
    { code: 'CNY', symbol: '¥', label: 'Yuan Chino' },
    { code: 'RUB', symbol: '₽', label: 'Rublo Ruso' },
    { code: 'ZAR', symbol: 'R', label: 'Rand Sudafricano' },
];

export const getCurrencySymbol = (code) => {
    const currency = CURRENCY_OPTIONS.find(c => c.code === (code || 'USD'));
    return currency ? currency.symbol : '$';
};

export const formatCurrency = (value, currencyCode = null) => {
    const currency = currencyCode || localStorage.getItem('app_currency') || 'USD';
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(value);
    } catch (e) {
        // Fallback for invalid currency codes
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(value);
    }
};

export const getLeadValue = (lead, properties = []) => {
    if (!lead) return 0;

    // 1. Try direct lead fields first
    let value = 0;
    if (lead.venta) value = parseCurrency(lead.venta); // Highest priority: Actual Sale Amount
    else if (lead.precio) value = parseCurrency(lead.precio);
    else if (lead.presupuesto) value = parseCurrency(lead.presupuesto);
    else if (lead.monto) value = parseCurrency(lead.monto);
    else if (lead.valor) value = parseCurrency(lead.valor);

    // 2. If value is still 0 and we have properties, try to find match
    if (value === 0 && properties && properties.length > 0 && lead.propiedad) {
        const leadPropName = String(lead.propiedad).trim().toLowerCase();
        const matchedProperty = properties.find(p =>
            (p.name || '').trim().toLowerCase() === leadPropName
        );

        if (matchedProperty) {
            // Prefer sale price, fallback to rent price
            value = Number(matchedProperty.salePrice) || Number(matchedProperty.rentPrice) || 0;
        }
    }

    return value;
};

export const getLeadCommission = (lead, properties = []) => {
    if (!lead) return 0;

    // 1. Try direct commission field
    if (lead.comision) return parseCurrency(lead.comision);

    // 2. Auto-calculate from value (which might come from property now)
    const value = getLeadValue(lead, properties);
    return value * 0.05;
};

export const getIntentCategory = (score) => {
    const s = Number(score) || 0;
    if (s >= 75) return { label: 'HOT', color: 'text-red-500', bg: 'bg-red-500/10', border: 'border-red-500/20' };
    if (s >= 50) return { label: 'WARM', color: 'text-amber-500', bg: 'bg-amber-500/10', border: 'border-amber-500/20' };
    return { label: 'COLD', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20' };
};
