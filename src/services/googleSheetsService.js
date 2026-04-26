
// Google Sheets API Configuration
const SCOPES = 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/gmail.send';
const DISCOVERY_DOC = 'https://sheets.googleapis.com/$discovery/rest?version=v4';

let tokenClient;
let gapiInited = false;
let gisInited = false;

export const googleSheetsService = {
    // Initialize GAPI and GIS
    initialize: (apiKey, clientId, onInit) => {
        const gapiScript = document.createElement('script');
        gapiScript.src = 'https://apis.google.com/js/api.js';
        gapiScript.onload = () => {
            window.gapi.load('client', async () => {
                try {
                    await window.gapi.client.init({
                        apiKey: apiKey,
                        discoveryDocs: [DISCOVERY_DOC],
                    });
                    gapiInited = true;
                    if (gisInited) onInit(true);
                } catch (error) {
                    console.error("GAPI Init Error:", error);
                    onInit(false, error);
                }
            });
        };
        gapiScript.onerror = (e) => {
            console.error("GAPI Script Load Error:", e);
            onInit(false, { message: "Failed to load GAPI script" });
        };
        document.body.appendChild(gapiScript);

        const gisScript = document.createElement('script');
        gisScript.src = 'https://accounts.google.com/gsi/client';
        gisScript.onload = () => {
            try {
                tokenClient = window.google.accounts.oauth2.initTokenClient({
                    client_id: clientId,
                    scope: SCOPES,
                    callback: '', // Defined at request time
                });
                gisInited = true;
                if (gapiInited) onInit(true);
            } catch (error) {
                console.error("GIS Init Error:", error);
                onInit(false, error);
            }
        };
        gisScript.onerror = (e) => {
            console.error("GIS Script Load Error:", e);
            onInit(false, { message: "Failed to load GIS script" });
        };
        document.body.appendChild(gisScript);
    },

    // Request Access Token
    login: (callback, onError) => {
        if (!tokenClient) {
            alert("Error Crítico: El servicio de Google no se inicializó correctamente (TokenClient missing). Recarga la página.");
            console.error("TokenClient is null");
            return;
        }
        tokenClient.callback = async (resp) => {
            if (resp.error !== undefined) {
                console.error("GIS Error:", resp);
                alert("Error de Google Identity: " + JSON.stringify(resp));
                if (onError) onError(resp);
                return;
            }
            // Save token to localStorage
            const expiresIn = resp.expires_in; // Seconds
            const expiryTime = Date.now() + (expiresIn * 1000);
            localStorage.setItem('sre_google_token', JSON.stringify({
                access_token: resp.access_token,
                expiry: expiryTime
            }));

            // CRITICAL: Update GAPI client immediately
            if (window.gapi && window.gapi.client) {
                window.gapi.client.setToken({ access_token: resp.access_token });
            }

            callback(resp);
        };
        // Force account selection to ensure popup appears
        tokenClient.requestAccessToken({ prompt: 'select_account' });
    },

    trySilentLogin: (callback, onError) => {
        if (!tokenClient) return;
        tokenClient.callback = async (resp) => {
            if (resp.error !== undefined) {
                // console.warn("Silent login failed:", resp); // Expected if not logged in
                if (onError) onError(resp);
                return;
            }
            const expiresIn = resp.expires_in;
            const expiryTime = Date.now() + (expiresIn * 1000);
            localStorage.setItem('sre_google_token', JSON.stringify({
                access_token: resp.access_token,
                expiry: expiryTime
            }));

            if (window.gapi && window.gapi.client) {
                window.gapi.client.setToken({ access_token: resp.access_token });
            }

            callback(resp);
        };
        tokenClient.requestAccessToken({ prompt: 'none' });
    },

    restoreSession: (callback) => {
        try {
            const stored = localStorage.getItem('sre_google_token');
            if (stored) {
                const { access_token, expiry } = JSON.parse(stored);
                if (Date.now() < expiry) {
                    // Token is valid
                    window.gapi.client.setToken({ access_token });
                    callback(true);
                    return;
                }
            }
        } catch (e) {
            console.error("Error restoring session:", e);
        }
        callback(false);
    },

    // Get User Profile Info
    getUserInfo: async () => {
        try {
            const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: {
                    Authorization: `Bearer ${window.gapi.client.getToken().access_token}`,
                },
            });
            return await response.json();
        } catch (error) {
            console.error("Error fetching user info:", error);
            return null;
        }
    },

    // Get Spreadsheet Details (to find sheet name)
    getSpreadsheetDetails: async (spreadsheetId) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.get({
                spreadsheetId: spreadsheetId,
            });
            return response.result;
        } catch (err) {
            console.error('Error getting spreadsheet details:', err);
            throw err;
        }
    },

    // Create a new Spreadsheet
    createSheet: async (title) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.create({
                resource: {
                    properties: {
                        title: title,
                    },
                },
            });
            return response.result;
        } catch (err) {
            console.error('Error creating sheet:', err);
            throw err;
        }
    },

    // Add a new sheet (tab) to an existing spreadsheet
    addSheet: async (spreadsheetId, title) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.batchUpdate({
                spreadsheetId: spreadsheetId,
                resource: {
                    requests: [{
                        addSheet: {
                            properties: {
                                title: title
                            }
                        }
                    }]
                }
            });
            return response.result;
        } catch (err) {
            console.error('Error adding sheet:', err);
            throw err;
        }
    },

    // Append a row to the sheet
    appendRow: async (spreadsheetId, sheetName, values) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.append({
                spreadsheetId: spreadsheetId,
                range: `'${sheetName}'!A1`,
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: [values],
                },
            });
            return response.result;
        } catch (err) {
            console.error('Error appending row:', err);
            throw err;
        }
    },

    // Helper to convert 0-based index to column letter (A, B, ... AA)
    getColumnLetter: (index) => {
        let letter = '';
        let temp = index;
        while (temp >= 0) {
            letter = String.fromCharCode((temp % 26) + 65) + letter;
            temp = Math.floor(temp / 26) - 1;
        }
        return letter;
    },

    // Find a row by ID (searching in specific column)
    findRowIndexById: async (spreadsheetId, sheetName, id, columnIndex = 0) => {
        try {
            const letter = googleSheetsService.getColumnLetter(columnIndex);
            const response = await window.gapi.client.sheets.spreadsheets.values.get({
                spreadsheetId: spreadsheetId,
                range: `'${sheetName}'!${letter}:${letter}`,
            });
            const rows = response.result.values;
            if (!rows) return -1;
            return rows.findIndex(row => String(row[0]) === String(id));
        } catch (err) {
            console.error('Error finding row:', err);
            return -1;
        }
    },

    // Update a specific row
    updateRow: async (spreadsheetId, sheetName, rowIndex, values) => {
        try {
            // rowIndex is 0-based, Sheets is 1-based. 
            // If header is row 1, data starts at row 2.
            // But findIndex returns 0-based index relative to the range.
            // If range is A:A, index 0 is A1.
            const range = `'${sheetName}'!A${rowIndex + 1}`;

            const response = await window.gapi.client.sheets.spreadsheets.values.update({
                spreadsheetId: spreadsheetId,
                range: range,
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: [values],
                },
            });
            return response.result;
        } catch (err) {
            console.error('Error updating row:', err);
            throw err;
        }
    },

    // Update an arbitrary range
    updateRange: async (spreadsheetId, range, values) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.update({
                spreadsheetId: spreadsheetId,
                range: range,
                valueInputOption: 'USER_ENTERED',
                resource: {
                    values: values,
                },
            });
            return response.result;
        } catch (err) {
            console.error('Error updating range:', err);
            throw err;
        }
    },

    // Check if headers exist, if not create them
    ensureHeaders: async (spreadsheetId, sheetName, headers) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.get({
                spreadsheetId: spreadsheetId,
                range: `'${sheetName}'!A1:Z1`,
            });

            if (!response.result.values || response.result.values.length === 0) {
                await window.gapi.client.sheets.spreadsheets.values.update({
                    spreadsheetId: spreadsheetId,
                    range: `'${sheetName}'!A1`,
                    valueInputOption: 'USER_ENTERED',
                    resource: {
                        values: [headers],
                    },
                });
            }
        } catch (err) {
            console.error('Error ensuring headers:', err);
        }
    },

    // Get Headers
    getHeaders: async (spreadsheetId, sheetName) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.get({
                spreadsheetId: spreadsheetId,
                range: `'${sheetName}'!A1:Z1`,
            });
            return response.result.values ? response.result.values[0] : [];
        } catch (err) {
            console.error('Error getting headers:', err);
            return [];
        }
    },

    // Delete a row
    deleteRow: async (spreadsheetId, sheetId, rowIndex) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.batchUpdate({
                spreadsheetId: spreadsheetId,
                resource: {
                    requests: [{
                        deleteDimension: {
                            range: {
                                sheetId: sheetId,
                                dimension: 'ROWS',
                                startIndex: rowIndex,
                                endIndex: rowIndex + 1
                            }
                        }
                    }]
                }
            });
            return response.result;
        } catch (err) {
            console.error('Error deleting row:', err);
            throw err;
        }
    },

    // Clear specific range
    clearRange: async (spreadsheetId, range) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.clear({
                spreadsheetId: spreadsheetId,
                range: range,
            });
            return response.result;
        } catch (err) {
            console.error('Error clearing range:', err);
            throw err;
        }
    },

    // Clear all data in the sheet (keeping headers)
    clearSheet: async (spreadsheetId, sheetName) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.clear({
                spreadsheetId: spreadsheetId,
                range: `'${sheetName}'!A2:Z`,
            });
            return response.result;
        } catch (err) {
            console.error('Error clearing sheet:', err);
            throw err;
        }
    },

    // Fetch all rows
    getRows: async (spreadsheetId, sheetName) => {
        try {
            const response = await window.gapi.client.sheets.spreadsheets.values.get({
                spreadsheetId: spreadsheetId,
                range: `'${sheetName}'!A1:Z`, // Include headers for Smart Mapping
            });
            return response.result.values || [];
        } catch (err) {
            console.error('Error fetching rows:', err);
            throw err;
        }
    },

    // Send Email via Gmail API
    sendGmail: async ({ to, subject, html }) => {
        try {
            // Check if GMAIL API is loaded
            if (!window.gapi.client.gmail) {
                await window.gapi.client.load('gmail', 'v1');
            }

            // Construct MIME message
            // Note: properly handling UTF-8 characters is crucial
            const utf8Subject = `=?utf-8?B?${btoa(unescape(encodeURIComponent(subject)))}?=`;

            const messageParts = [
                `To: ${to}`,
                `Subject: ${utf8Subject}`,
                `Content-Type: text/html; charset=utf-8`,
                `MIME-Version: 1.0`,
                ``,
                html
            ];

            const message = messageParts.join('\r\n');
            const encodedMessage = btoa(unescape(encodeURIComponent(message)))
                .replace(/\+/g, '-')
                .replace(/\//g, '_')
                .replace(/=+$/, '');

            const response = await window.gapi.client.gmail.users.messages.send({
                'userId': 'me',
                'resource': {
                    'raw': encodedMessage
                }
            });

            return { success: true, id: response.result.id };
        } catch (error) {
            console.error("Gmail Send Error:", error);
            return { success: false, error: error.message || JSON.stringify(error) };
        }
    }
};
