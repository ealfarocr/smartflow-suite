/**
 * ConversationContext — Real-time subscriptions + actions for WhatsApp Inbox
 * 
 * Provides:
 * - conversations[] — real-time list filtered by companyId
 * - messages[] — real-time messages for the active conversation
 * - contacts cache
 * - Actions: sendMessage, assignConversation, changeStatus, changeMode, markRead
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { db, functions } from '../firebase/config';
import {
    collection,
    query,
    where,
    orderBy,
    onSnapshot,
    limit,
    doc,
    getDoc,
    getDocs
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';

const ConversationContext = createContext();

export const useConversations = () => useContext(ConversationContext);

export const ConversationProvider = ({ children }) => {
    const [conversations, setConversations] = useState([]);
    const [messages, setMessages] = useState([]);
    const [activeConversationId, setActiveConversationId] = useState(null);
    const [contacts, setContacts] = useState({}); // Cache: { contactId: contactData }
    const [loading, setLoading] = useState(true);
    const [messagesLoading, setMessagesLoading] = useState(false);
    const [copilot, setCopilot] = useState(null); // { suggestions, summary, nextSteps, loading }

    const messagesUnsubRef = useRef(null);
    const companyId = localStorage.getItem('crm_spreadsheet_id');

    // ========================================================================
    // SUBSCRIBE TO CONVERSATIONS (real-time)
    // ========================================================================
    useEffect(() => {
        if (!companyId) {
            setConversations([]);
            setLoading(false);
            return;
        }

        setLoading(true);

        const q = query(
            collection(db, 'conversations'),
            where('companyId', '==', companyId),
            orderBy('last_message_at', 'desc'),
            limit(200)
        );

        const unsub = onSnapshot(q, async (snapshot) => {
            const convs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            setConversations(convs);

            // Fetch any missing contacts
            const missingContactIds = convs
                .map(c => c.contact_id)
                .filter(id => id && !contacts[id]);

            if (missingContactIds.length > 0) {
                const uniqueIds = [...new Set(missingContactIds)];
                const newContacts = { ...contacts };
                for (const cid of uniqueIds.slice(0, 50)) {
                    try {
                        const contactDoc = await getDoc(doc(db, 'contacts', cid));
                        if (contactDoc.exists()) {
                            newContacts[cid] = { id: contactDoc.id, ...contactDoc.data() };
                        }
                    } catch (err) {
                        console.warn('Error fetching contact:', cid, err);
                    }
                }
                setContacts(newContacts);
            }

            setLoading(false);
        }, (error) => {
            console.error('❌ Conversations subscription error:', error);
            setLoading(false);
        });

        return () => unsub();
    }, [companyId]);

    // ========================================================================
    // SUBSCRIBE TO MESSAGES for active conversation (real-time)
    // ========================================================================
    useEffect(() => {
        // Cleanup previous subscription
        if (messagesUnsubRef.current) {
            messagesUnsubRef.current();
            messagesUnsubRef.current = null;
        }

        if (!activeConversationId) {
            setMessages([]);
            return;
        }

        setMessagesLoading(true);

        const q = query(
            collection(db, 'messages'),
            where('conversation_id', '==', activeConversationId),
            orderBy('timestamp', 'asc'),
            limit(500)
        );

        const unsub = onSnapshot(q, (snapshot) => {
            const msgs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            setMessages(msgs);
            setMessagesLoading(false);
        }, (error) => {
            console.error('❌ Messages subscription error:', error);
            setMessagesLoading(false);
        });

        messagesUnsubRef.current = unsub;
        return () => unsub();
    }, [activeConversationId]);

    // ========================================================================
    // ACTIONS
    // ========================================================================

    /**
     * Send a WhatsApp message
     */
    const sendMessage = useCallback(async ({ text, templateName, templateLanguage, templateComponents, mediaUrl, mediaType }) => {
        if (!activeConversationId || !companyId) return;

        const fn = httpsCallable(functions, 'sendWhatsAppMessage');
        const result = await fn({
            conversationId: activeConversationId,
            companyId,
            text,
            templateName,
            templateLanguage,
            templateComponents,
            mediaUrl,
            mediaType
        });
        return result.data;
    }, [activeConversationId, companyId]);

    /**
     * Update conversation (assign, status, mode, read)
     */
    const updateConversation = useCallback(async (conversationId, action, value) => {
        const fn = httpsCallable(functions, 'updateConversation');
        const result = await fn({ conversationId, action, value });
        return result.data;
    }, []);

    /**
     * Mark conversation as read
     */
    const markRead = useCallback(async (conversationId) => {
        return updateConversation(conversationId, 'read', null);
    }, [updateConversation]);

    /**
     * Assign conversation to current user
     */
    const assignToMe = useCallback(async (conversationId) => {
        return updateConversation(conversationId, 'assign', null);
    }, [updateConversation]);

    /**
     * Toggle mode (bot ↔ agent)
     */
    const toggleMode = useCallback(async (conversationId, newMode) => {
        return updateConversation(conversationId, 'mode', newMode);
    }, [updateConversation]);

    /**
     * Change conversation status
     */
    const changeStatus = useCallback(async (conversationId, newStatus) => {
        return updateConversation(conversationId, 'status', newStatus);
    }, [updateConversation]);

    /**
     * Select a conversation
     */
    const selectConversation = useCallback((conversationId) => {
        setActiveConversationId(conversationId);
        // Mark as read when selected
        if (conversationId) {
            markRead(conversationId).catch(console.warn);
        }
    }, [markRead]);

    /**
     * Get contact for a conversation
     */
    const getContact = useCallback((contactId) => {
        return contacts[contactId] || null;
    }, [contacts]);

    /**
     * Get WA templates
     */
    const fetchTemplates = useCallback(async () => {
        if (!companyId) return [];
        const fn = httpsCallable(functions, 'getWhatsAppTemplates');
        const result = await fn({ companyId });
        return result.data.templates || [];
    }, [companyId]);

    /**
     * Get AI copilot suggestions for current conversation
     */
    const getCopilotSuggestion = useCallback(async (conversationId) => {
        const convId = conversationId || activeConversationId;
        if (!convId) return null;
        setCopilot(prev => ({ ...prev, loading: true }));
        try {
            const fn = httpsCallable(functions, 'getCopilotSuggestion');
            const result = await fn({ conversationId: convId });
            setCopilot({ ...result.data, loading: false });
            return result.data;
        } catch (err) {
            console.error('Copilot error:', err);
            setCopilot({ suggestions: [], summary: 'Error obteniendo sugerencias', nextSteps: [], loading: false });
            return null;
        }
    }, [activeConversationId]);

    // ========================================================================
    // COMPUTED VALUES
    // ========================================================================
    const activeConversation = conversations.find(c => c.id === activeConversationId) || null;
    const activeContact = activeConversation ? contacts[activeConversation.contact_id] || null : null;
    const unreadTotal = conversations.reduce((sum, c) => sum + (c.unread_count || 0), 0);

    const value = {
        // State
        conversations,
        messages,
        activeConversationId,
        activeConversation,
        activeContact,
        contacts,
        loading,
        messagesLoading,
        unreadTotal,

        // Actions
        selectConversation,
        sendMessage,
        updateConversation,
        markRead,
        assignToMe,
        toggleMode,
        changeStatus,
        getContact,
        fetchTemplates,
        getCopilotSuggestion,
        copilot
    };

    return (
        <ConversationContext.Provider value={value}>
            {children}
        </ConversationContext.Provider>
    );
};

export default ConversationContext;
