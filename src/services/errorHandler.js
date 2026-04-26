/**
 * Error Handler Service for SmartFlow Suite
 * Centralizes error handling, logging, and user notifications
 */

// Error severity levels
export const ErrorSeverity = {
    LOW: 'low',
    MEDIUM: 'medium',
    HIGH: 'high',
    CRITICAL: 'critical'
};

// Error types for categorization
export const ErrorType = {
    NETWORK: 'network',
    AUTH: 'auth',
    DATA: 'data',
    VALIDATION: 'validation',
    UNKNOWN: 'unknown'
};

// Error log storage (in-memory, last 100 errors)
let errorLog = [];
const MAX_LOG_SIZE = 100;

/**
 * Log an error with metadata
 */
export const logError = (error, context = {}) => {
    const errorEntry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        message: error.message || String(error),
        stack: error.stack,
        type: context.type || ErrorType.UNKNOWN,
        severity: context.severity || ErrorSeverity.MEDIUM,
        component: context.component || 'Unknown',
        action: context.action || 'Unknown',
        userId: localStorage.getItem('smartflow_owner_email'),
        companyId: localStorage.getItem('crm_spreadsheet_id'),
        userAgent: navigator.userAgent
    };

    // Add to log (FIFO)
    errorLog.unshift(errorEntry);
    if (errorLog.length > MAX_LOG_SIZE) {
        errorLog = errorLog.slice(0, MAX_LOG_SIZE);
    }

    // Console output with formatting
    const severityEmoji = {
        low: '⚪',
        medium: '🟡',
        high: '🟠',
        critical: '🔴'
    };

    console.group(`${severityEmoji[errorEntry.severity]} Error [${errorEntry.component}]`);
    console.error('Message:', errorEntry.message);
    console.log('Context:', context);
    console.log('Timestamp:', errorEntry.timestamp);
    if (error.stack) console.log('Stack:', error.stack);
    console.groupEnd();

    return errorEntry;
};

/**
 * Get all logged errors
 */
export const getErrorLog = () => [...errorLog];

/**
 * Clear error log
 */
export const clearErrorLog = () => {
    errorLog = [];
};

/**
 * Handle error with user notification
 */
export const handleError = (error, options = {}) => {
    const {
        component = 'App',
        action = 'operación',
        severity = ErrorSeverity.MEDIUM,
        type = ErrorType.UNKNOWN,
        silent = false,
        retry = null
    } = options;

    // Log the error
    const entry = logError(error, { component, action, severity, type });

    // Skip notification if silent
    if (silent) return entry;

    // Build user-friendly message
    let userMessage = '';
    let title = '';

    switch (type) {
        case ErrorType.NETWORK:
            title = '🌐 Error de Conexión';
            userMessage = 'No se pudo conectar al servidor. Verifica tu conexión a internet e intenta de nuevo.';
            break;
        case ErrorType.AUTH:
            title = '🔒 Error de Autenticación';
            userMessage = 'Tu sesión ha expirado o no tienes permisos. Por favor, inicia sesión nuevamente.';
            break;
        case ErrorType.DATA:
            title = '📊 Error de Datos';
            userMessage = `No se pudo completar la ${action}. Los datos no pudieron ser guardados.`;
            break;
        case ErrorType.VALIDATION:
            title = '⚠️ Error de Validación';
            userMessage = error.message || 'Los datos ingresados no son válidos.';
            break;
        default:
            title = '❌ Error';
            userMessage = `Ocurrió un error durante la ${action}. Por favor intenta de nuevo.`;
    }

    // Show notification based on severity
    if (severity === ErrorSeverity.CRITICAL || severity === ErrorSeverity.HIGH) {
        // Use native alert for critical errors
        alert(`${title}\n\n${userMessage}\n\nDetalles técnicos: ${error.message}`);
    } else {
        // Use console warning for non-critical
        console.warn(`${title}: ${userMessage}`);
    }

    return entry;
};

/**
 * Wrapper for async functions with error handling
 */
export const withErrorHandling = (fn, options = {}) => {
    return async (...args) => {
        try {
            return await fn(...args);
        } catch (error) {
            handleError(error, options);
            throw error; // Re-throw for caller to handle if needed
        }
    };
};

/**
 * Network error detector
 */
export const isNetworkError = (error) => {
    return (
        error.message?.includes('network') ||
        error.message?.includes('Network') ||
        error.message?.includes('fetch') ||
        error.message?.includes('Failed to fetch') ||
        error.code === 'unavailable' ||
        error.code === 'NETWORK_ERROR'
    );
};

/**
 * Firebase error detector
 */
export const isFirebaseError = (error) => {
    return error.code?.startsWith('firestore/') || error.code?.startsWith('auth/');
};

/**
 * Get error type from error object
 */
export const detectErrorType = (error) => {
    if (isNetworkError(error)) return ErrorType.NETWORK;
    if (error.code?.startsWith('auth/')) return ErrorType.AUTH;
    if (error.code?.startsWith('firestore/')) return ErrorType.DATA;
    return ErrorType.UNKNOWN;
};

export default {
    logError,
    handleError,
    getErrorLog,
    clearErrorLog,
    withErrorHandling,
    detectErrorType,
    ErrorSeverity,
    ErrorType
};
