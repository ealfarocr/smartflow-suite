/**
 * System Configuration & Constants
 * Centralized place for global settings, blacklists, and defaults.
 */

// Known Broken/Deprecated Google Sheet IDs to block or auto-fix
// BLOCKS: 1P0 (Broken), 181 (Deprecated), 1_uEZ (Excel Error)
export const BROKEN_SPREADSHEET_IDS = [
    '1P0ywv9FMnphw_aMuWoGW',
    '181sV7piunwM2nHfKBrTxX4WT30UeWLObRXBHFgwz4x4',
    '1_uEZ8cWzMM5T5stMly6yetg4NVKPaJmO'
];

// Fallback ID for auto-healing
export const CORRECT_FALLBACK_ID = '1bCISkUR2T8jLZPk_W2Uy7WWjmgn4cMkh';
