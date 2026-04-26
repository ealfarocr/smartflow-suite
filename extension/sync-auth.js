// SmartFlow Auth Sync Script
// This script runs on the SmartFlow Web App and listens for auth messages

console.log('🚀 [SmartFlow Sync] Script injected into Web App');

// Listen for messages from the web app (FirebaseContext)
window.addEventListener('message', (event) => {
    // Security check: only accept messages from same window
    if (event.source !== window) return;

    if (event.data && event.data.type === 'SMARTFLOW_AUTH_SYNC') {
        console.log('🔄 [SmartFlow Sync] Received auth data from Web App', event.data.user?.email);

        // Forward to extension background script
        if (chrome && chrome.runtime) {
            chrome.runtime.sendMessage({
                type: 'SYNC_AUTH',
                user: event.data.user
            }, (response) => {
                console.log('✅ [SmartFlow Sync] Ack from background:', response);
            });
        }
    }
});
