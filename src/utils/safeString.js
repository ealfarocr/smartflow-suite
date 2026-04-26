export const safeLower = (str) => {
    if (str === null || str === undefined) return '';
    return String(str).trim().toLowerCase();
};

export const safeTrim = (str) => {
    if (str === null || str === undefined) return '';
    return String(str).trim();
};
