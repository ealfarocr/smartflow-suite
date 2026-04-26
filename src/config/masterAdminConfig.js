/**
 * Master Admin Configuration Constants
 * 
 * This file contains configuration constants for the Master Admin dashboard.
 * Centralizes hardcoded IDs, pricing, and mappings for easier maintenance.
 */

// ============================================================================
// PRICING TIERS
// ============================================================================
/**
 * Pricing for each plan type (One-time payment model)
 * Used for MRR/LTV calculations
 */
export const PRICING = {
    pro: 47,
    teams: 97,
    socios: 0,  // Partners - no cost
    owner: 0,   // Master Admin - no cost
    trial: 0    // Free trial - no cost
};

// ============================================================================
// PLAN PRIORITY FOR SORTING
// ============================================================================
/**
 * Priority order for sorting licenses in the dashboard
 * Lower number = higher priority (appears first)
 */
export const PLAN_PRIORITY = {
    owner: 0,
    socios: 1,
    pro: 2,
    teams: 3,
    basic: 4,
    trial: 5
};

// ============================================================================
// LEGACY ID NORMALIZATION
// ============================================================================
/**
 * Maps old/duplicate spreadsheet IDs to their canonical versions
 * Used to merge businesses that were split due to ID changes
 */
export const LEGACY_ID_NORMALIZE_MAP = {
    '1P0ywv9FMnphw_aMuWoGW-7f85hEV78vOi3-NQpxlNxk': '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh',
    '1_uEZ8cWzMM5T5stMly6yetg4NVKPaJmO': '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh',
};

// ============================================================================
// COMPANY NAME OVERRIDES
// ============================================================================
/**
 * Maps spreadsheet IDs to canonical company names
 * Used to ensure consistent naming across the dashboard
 */
export const COMPANY_NAME_MAP = {
    '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh': 'Signature Real Estate',
    '181sV7piunwM2nHfKBrTxX4WT30UeWLObRXBHFgwz4x4': 'Vive en Guanacaste',
    '11h7RWF-RlpNlcdMDC3lj2EyoF8g2WAHqdG_kQwsL4Gc': 'SRE LEGACY (Antiguo - Mary Ann)',
    '1j1IVtGl51r6F2R-yS14IaBUI9mBzCgOvdO83EaeeWG0': 'LOS CABOS MEXICO',
};

// ============================================================================
// LEGACY RECOVERY
// ============================================================================
/**
 * Old Master DB ID for legacy data recovery
 */
export const LEGACY_MASTER_DB_ID = '1b8w_qw4uUiBrjRZhw8IyCbmXlvHE6F3jYN-uArRwrak';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Returns a human-readable plan name
 * @param {string} plan - Plan identifier (pro, teams, socios, owner, basic)
 * @returns {string} Human-readable plan name
 */
export const getPlanDisplayName = (plan) => {
    const names = {
        owner: 'Cuenta Maestra',
        socios: 'Plan Socios (Multi)',
        teams: 'Plan Teams',
        pro: 'Plan Pro (1 Persona)',
        basic: 'Plan Básico',
        trial: 'Prueba Gratis',
    };
    return names[plan?.toLowerCase().trim()] || 'Plan Desconocido';
};

/**
 * Returns the price for a given plan
 * @param {string} plan - Plan identifier
 * @returns {number} Price in USD
 */
export const getPlanPrice = (plan) => {
    return PRICING[plan?.toLowerCase().trim()] || 0;
};

// ============================================================================
// MASTER ADMIN ACCESS CONTROL
// ============================================================================
/**
 * List of email addresses that have full Master Admin access (Global View)
 */
export const MASTER_ADMIN_EMAILS = [
    'publicidadynegociosenlinea@gmail.com', // Primary Owner
    'ealogistica@gmail.com',                // Eduardo Alfaro (Logistics/Admin)
    'adsypublicidad@gmail.com',             // KVS / AdsyPublicidad (Admin)
    'admin@smartflow.com',                  // Falback/Future
    'soporte@smartflow.com'                 // Support
];

/**
 * Checks if an email belongs to a Master Admin
 * @param {string} email 
 * @returns {boolean}
 */
export const isMasterAdmin = (email) => {
    if (!email) return false;
    const cleanEmail = email.toLowerCase().trim();
    // explicit match or special domain match if needed
    return MASTER_ADMIN_EMAILS.includes(cleanEmail) || cleanEmail.includes('ealogistica');
};

/**
 * Checks if a Master Admin is currently simulating (viewing) a client business
 * @returns {boolean}
 */
export const isMasterSimulating = () => {
    const hasSpreadsheet = !!localStorage.getItem('crm_spreadsheet_id');
    const isSimFlag = localStorage.getItem('isMasterSimulating') === 'true';
    const isNotMasterName = localStorage.getItem('companyName') !== 'SmartFlow Suite';
    
    const result = hasSpreadsheet && (isSimFlag || isNotMasterName);
    
    // 🔍 INTERNAL DEBUG LOGGING (Only visible in console)
    if (hasSpreadsheet) {
        // console.log(`🔍 isMasterSimulating Check: ID=${localStorage.getItem('crm_spreadsheet_id')}, FLAG=${isSimFlag}, NOT_MASTER=${isNotMasterName} -> RESULT: ${result}`);
    }

    return result;
};
