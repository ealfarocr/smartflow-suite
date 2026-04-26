/**
 * Licensing & Subscription Management for SmartFlow Suite
 */

const { onRequest } = require("firebase-functions/v2/https");
const admin = require("firebase-admin");
const db = admin.firestore();

/**
 * Hotmart Webhook Handler
 * Processes purchase_approved, subscription_cancellation, refund
 */
exports.handleHotmartWebhook = onRequest({
    cors: true,
    maxInstances: 10,
    invoker: "public"
}, async (req, res) => {
    // Only allow POST
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed. Use POST.' });
    }

    const { event, data } = req.body;

    if (!event || !data) {
        return res.status(400).json({ error: 'Missing required fields: event or data.' });
    }

    // Extract common fields
    const transactionId = data.purchase?.transaction || data.subscription?.id || 'unknown';
    const buyerEmail = data.buyer?.email || '';
    const buyerName = data.buyer?.name || '';
    const offerCode = data.purchase?.offer?.code || data.subscription?.offer?.code || '';

    // Determine plan and user limits based on offer code provided by user
    // PRO: r7etdpet (1 user, Lifetime)
    // TEAMS: 5e874y2o (Unlimited users, Lifetime)
    let planType = 'PRO';
    let maxUsers = 1;
    let isLifetime = true;

    if (offerCode === '5e874y2o') {
        planType = 'TEAM';
        maxUsers = -1; // Unlimited
    } else if (offerCode === 'r7etdpet') {
        planType = 'PRO';
        maxUsers = 1;
    } else {
        // Fallback for other codes (like monthly subscriptions)
        // Check if it's monthly based on the user's previously provided links
        // qpb9ehns (PRO Monthly), smyfoif5 (TEAMS Monthly)
        if (offerCode === 'smyfoif5') {
            planType = 'TEAM';
            maxUsers = -1;
            isLifetime = false;
        } else if (offerCode === 'qpb9ehns') {
            planType = 'PRO';
            maxUsers = 1;
            isLifetime = false;
        }
    }

    try {
        const licenseRef = db.collection('licenses').doc(transactionId);

        switch (event) {
            case 'PURCHASE_APPROVED':
            case 'PURCHASE_COMPLETED':
                console.log(`✅ [Hotmart] Processing ${event}: ${transactionId} for ${buyerEmail} (Offer: ${offerCode})`);
                await licenseRef.set({
                    licenseKey: transactionId,
                    ownerEmail: buyerEmail,
                    ownerName: buyerName,
                    plan: planType,
                    status: 'ACTIVE',
                    maxUsers: maxUsers,
                    isLifetime: isLifetime,
                    source: 'hotmart',
                    hotmartOfferCode: offerCode,
                    hotmartTransactionId: transactionId,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                }, { merge: true });
                break;

            case 'PLAN_CHANGE':
                console.log(`🔄 [Hotmart] Processing plan change: ${transactionId} to ${planType}`);
                await licenseRef.update({
                    plan: planType,
                    maxUsers: maxUsers,
                    isLifetime: isLifetime,
                    hotmartOfferCode: offerCode,
                    updatedAt: new Date().toISOString(),
                    lastEvent: 'PLAN_CHANGE'
                });
                break;

            case 'DELAYED_PAYMENT':
                console.log(`⏳ [Hotmart] Processing delayed payment: ${transactionId}`);
                await licenseRef.update({
                    status: 'PENDING',
                    paymentStatus: 'DELAYED',
                    updatedAt: new Date().toISOString()
                });
                break;

            case 'CHARGEBACK':
            case 'REFUND':
            case 'SUBSCRIPTION_CANCELLATION':
                console.log(`⚠️ [Hotmart] Revoking license: ${event} for ${transactionId}`);
                await licenseRef.update({
                    status: 'REVOKED',
                    revocationReason: event,
                    updatedAt: new Date().toISOString()
                });
                break;

            default:
                console.log(`ℹ️ [Hotmart] Ignoring unhandled event: ${event}`);
                return res.status(200).json({ success: true, message: 'Event ignored.' });
        }

        return res.status(200).json({ success: true, transactionId });

    } catch (error) {
        console.error("❌ [Licensing] Error processing webhook:", error);
        return res.status(500).json({ error: 'Internal server error processing license.' });
    }
});
