/**
 * Auto Backup Service for SmartFlow Suite
 * Automatically creates and links Google Sheets for new users
 * Ensures data redundancy from day 1
 */

// Constants
const BACKUP_CHECK_KEY = 'sfs_backup_initialized';
const BACKUP_SHEET_PREFIX = 'SmartFlow Backup - ';

/**
 * Check if user needs automatic backup setup
 */
export const needsBackupSetup = () => {
    const hasBackupSheet = localStorage.getItem('crm_spreadsheet_id');
    const backupInitialized = localStorage.getItem(BACKUP_CHECK_KEY);

    // Needs setup ONLY if no spreadsheet is linked. 
    // If ID exists (restored from Cloud Profile), we consider it configured.
    return !hasBackupSheet;
};

/**
 * Generate backup sheet name based on company info
 */
export const generateBackupSheetName = () => {
    const companyName = localStorage.getItem('companyName') || 'Mi Negocio';
    const date = new Date().toISOString().split('T')[0];
    return `${BACKUP_SHEET_PREFIX}${companyName} (${date})`;
};

/**
 * Initialize automatic backup for new user
 * Should be called after successful license activation and Google login
 * 
 * @param {Object} options Configuration options
 * @param {Function} options.createNewSheet - Function from GoogleContext to create sheet
 * @param {Function} options.connect - Function from GoogleContext to connect
 * @param {boolean} options.isGoogleConnected - Whether user is connected to Google
 * @param {Function} options.onSuccess - Callback on successful setup
 * @param {Function} options.onError - Callback on error
 */
export const initializeAutoBackup = async (options) => {
    const {
        createNewSheet,
        connect,
        isGoogleConnected,
        saveSetting,
        onSuccess,
        onError
    } = options;

    try {
        console.log('🔄 AutoBackup: Checking backup status...');

        // Skip if already initialized
        if (!needsBackupSetup()) {
            console.log('✅ AutoBackup: Already configured');
            return { success: true, status: 'already_configured' };
        }

        // Step 1: Ensure Google is connected
        if (!isGoogleConnected) {
            console.log('🔗 AutoBackup: Connecting to Google...');

            // Trigger Google connection
            await connect();

            // Wait a bit for connection to complete
            await new Promise(resolve => setTimeout(resolve, 1000));
        }

        // Step 2: Create new backup spreadsheet
        const sheetName = generateBackupSheetName();
        console.log(`📊 AutoBackup: Creating backup sheet "${sheetName}"...`);

        const result = await createNewSheet(sheetName);

        if (!result) {
            throw new Error('La API de Google no devolvió ningún resultado (null).');
        }
        if (!result.spreadsheetId) {
            console.error("Invalid Result:", result);
            throw new Error('La hoja se creó pero no tiene ID. Revisa la consola.');
        }

        console.log('✅ AutoBackup: Spreadsheet created:', result.spreadsheetId);

        // Step 3: Save spreadsheet ID to localStorage and Firebase
        localStorage.setItem('crm_spreadsheet_id', result.spreadsheetId);
        localStorage.setItem(BACKUP_CHECK_KEY, 'true');

        // Also save to Firebase settings for cloud persistence
        if (saveSetting) {
            await saveSetting('backupSpreadsheetId', result.spreadsheetId);
            await saveSetting('backupSpreadsheetName', sheetName);
            await saveSetting('backupCreatedAt', new Date().toISOString());
        }

        // Success callback
        if (onSuccess) {
            onSuccess({
                spreadsheetId: result.spreadsheetId,
                url: result.spreadsheetUrl,
                name: sheetName
            });
        }

        return {
            success: true,
            status: 'created',
            spreadsheetId: result.spreadsheetId,
            url: result.spreadsheetUrl
        };

    } catch (error) {
        console.error('❌ AutoBackup: Error setting up backup:', error);

        if (onError) {
            onError(error);
        }

        return {
            success: false,
            status: 'error',
            error: error.message
        };
    }
};

/**
 * Force backup synchronization
 * Syncs current Firebase data to Google Sheets
 */
export const forceBackupSync = async (options) => {
    const {
        leads,
        properties,
        appointments,
        syncLeads,
        syncProperties,
        syncAppointments
    } = options;

    try {
        console.log('🔄 Starting force backup sync...');

        const results = {
            leads: 0,
            properties: 0,
            appointments: 0,
            errors: []
        };

        // Sync leads
        if (leads && leads.length > 0 && syncLeads) {
            try {
                await syncLeads(leads);
                results.leads = leads.length;
            } catch (e) {
                results.errors.push(`Leads: ${e.message}`);
            }
        }

        // Sync properties
        if (properties && properties.length > 0 && syncProperties) {
            try {
                await syncProperties(properties);
                results.properties = properties.length;
            } catch (e) {
                results.errors.push(`Properties: ${e.message}`);
            }
        }

        // Sync appointments
        if (appointments && appointments.length > 0 && syncAppointments) {
            try {
                await syncAppointments(appointments);
                results.appointments = appointments.length;
            } catch (e) {
                results.errors.push(`Appointments: ${e.message}`);
            }
        }

        console.log('✅ Backup sync complete:', results);

        // Update last sync timestamp
        localStorage.setItem('sfs_last_backup', new Date().toISOString());

        return {
            success: results.errors.length === 0,
            ...results
        };

    } catch (error) {
        console.error('❌ Backup sync error:', error);
        return {
            success: false,
            error: error.message
        };
    }
};

/**
 * Get backup status for UI display
 */
export const getBackupStatus = () => {
    const spreadsheetId = localStorage.getItem('crm_spreadsheet_id');
    const lastBackup = localStorage.getItem('sfs_last_backup');
    const initialized = localStorage.getItem(BACKUP_CHECK_KEY);

    return {
        // If we have an ID, we are configured. Accessing an existing DB implies "backup" (connection) exists.
        isConfigured: !!spreadsheetId,
        spreadsheetId,
        lastBackup: lastBackup ? new Date(lastBackup) : null,
        needsSetup: needsBackupSetup()
    };
};

export default {
    needsBackupSetup,
    generateBackupSheetName,
    initializeAutoBackup,
    forceBackupSync,
    getBackupStatus
};
