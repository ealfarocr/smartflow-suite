/**
 * contactDedup.js — Contact Deduplication & Lead Linking
 * 
 * Features:
 * - Deduplicate contacts by phone_e164
 * - Auto-link WhatsApp contacts to existing leads
 * - Merge duplicate contact records
 */

const { onCall } = require('firebase-functions/v2/https');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

// Helper to get DB lazily
const getDb = () => getFirestore();

// ============================================================================
// 1. LINK CONTACT TO LEAD — Match WhatsApp contacts to leads by phone
// ============================================================================

/**
 * Search leads collection for a matching phone number and link the contact.
 * Called automatically when a new WhatsApp contact is upserted.
 */
async function linkContactToLead(contactId, phoneE164, companyId) {
    if (!phoneE164 || !companyId) return null;

    // Normalize phone variations
    const phoneVariants = generatePhoneVariants(phoneE164);

    const leadsRef = getDb().collection('companies').doc(companyId).collection('leads');

    for (const variant of phoneVariants) {
        // Search by 'telefono' field (the field used in leads)
        const snap = await leadsRef
            .where('telefono', '==', variant)
            .limit(1)
            .get();

        if (!snap.empty) {
            const leadDoc = snap.docs[0];
            // Link contact to this lead
            await getDb().collection('contacts').doc(contactId).update({
                linked_lead_id: leadDoc.id,
                linked_at: new Date().toISOString()
            });

            // Also set contact_id on the lead for reverse lookup
            await leadDoc.ref.update({
                wa_contact_id: contactId,
                wa_linked_at: new Date().toISOString()
            });

            console.log(`🔗 Linked contact ${contactId} → lead ${leadDoc.id} via phone ${variant}`);
            return leadDoc.id;
        }
    }

    return null;
}

/**
 * Generate phone number variants for fuzzy matching.
 * e.g., +521234567890 → ['521234567890', '1234567890', '+521234567890']
 */
function generatePhoneVariants(phone) {
    const clean = phone.replace(/[\s\-\(\)]/g, '');
    const variants = new Set();

    variants.add(clean);                       // +521234567890
    variants.add(clean.replace('+', ''));       // 521234567890

    // Remove country code (Mexico: +52, US: +1, etc.)
    if (clean.startsWith('+52')) {
        variants.add(clean.substring(3));      // 1234567890
        variants.add(clean.substring(4));      // 234567890 (if starts with 1)
    } else if (clean.startsWith('+1')) {
        variants.add(clean.substring(2));      // 1234567890
    } else if (clean.startsWith('+')) {
        // Generic: remove + and first 1-3 digits
        const withoutPlus = clean.substring(1);
        variants.add(withoutPlus);
        if (withoutPlus.length > 10) {
            variants.add(withoutPlus.substring(withoutPlus.length - 10));
        }
    }

    return [...variants].filter(v => v.length >= 7);
}

// ============================================================================
// 2. DEDUPLICATE CONTACTS — Callable function to merge duplicates
// ============================================================================

exports.deduplicateContacts = onCall({ cors: true }, async (request) => {
    if (!request.auth) {
        throw new Error('Authentication required');
    }

    const companyId = request.data.companyId;
    if (!companyId) throw new Error('companyId required');

    // Get all contacts for this company
    const contactsSnap = await getDb().collection('contacts')
        .where('companyId', '==', companyId)
        .get();

    const contactsByPhone = {};
    const duplicates = [];

    contactsSnap.docs.forEach(doc => {
        const data = doc.data();
        const phone = data.phone_e164;
        if (!phone) return;

        if (contactsByPhone[phone]) {
            contactsByPhone[phone].push({ id: doc.id, ...data });
        } else {
            contactsByPhone[phone] = [{ id: doc.id, ...data }];
        }
    });

    // Find duplicates
    for (const [phone, contacts] of Object.entries(contactsByPhone)) {
        if (contacts.length > 1) {
            duplicates.push({
                phone,
                count: contacts.length,
                contacts: contacts.map(c => ({
                    id: c.id,
                    name: c.full_name,
                    created_at: c.created_at
                }))
            });
        }
    }

    return {
        total_contacts: contactsSnap.size,
        unique_phones: Object.keys(contactsByPhone).length,
        duplicate_groups: duplicates.length,
        duplicates
    };
});

// ============================================================================
// 3. MERGE CONTACTS — Merge duplicate contacts into primary
// ============================================================================

exports.mergeContacts = onCall({ cors: true }, async (request) => {
    if (!request.auth) {
        throw new Error('Authentication required');
    }

    const { primaryId, duplicateIds } = request.data;
    if (!primaryId || !duplicateIds?.length) {
        throw new Error('primaryId and duplicateIds required');
    }

    const batch = getDb().batch();
    let mergedConversations = 0;
    let mergedMessages = 0;

    for (const dupId of duplicateIds) {
        if (dupId === primaryId) continue;

        // Move conversations from duplicate to primary
        const convSnap = await getDb().collection('conversations')
            .where('contact_id', '==', dupId)
            .get();

        for (const convDoc of convSnap.docs) {
            batch.update(convDoc.ref, { contact_id: primaryId });
            mergedConversations++;
        }

        // Mark duplicate as merged (soft delete)
        batch.update(getDb().collection('contacts').doc(dupId), {
            merged_into: primaryId,
            merged_at: new Date().toISOString(),
            status: 'merged'
        });
    }

    await batch.commit();

    console.log(`🔀 Merged ${duplicateIds.length} contacts into ${primaryId}`);

    return {
        success: true,
        primary: primaryId,
        merged_count: duplicateIds.length,
        conversations_moved: mergedConversations
    };
});

// Export for use in whatsapp.js
exports.linkContactToLead = linkContactToLead;
exports.generatePhoneVariants = generatePhoneVariants;
