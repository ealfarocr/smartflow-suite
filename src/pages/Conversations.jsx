/**
 * Conversations.jsx — WhatsApp Inbox (3-Panel Layout)
 * 
 * Col 1: Chat list with filters + search
 * Col 2: Message thread + input
 * Col 3: Contact panel (tags, stage, timeline)
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useConversations } from '../context/ConversationContext';
import { useUser } from '../context/UserContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
    MessageCircle,
    Search,
    Send,
    Phone,
    User,
    Bot,
    UserCheck,
    Clock,
    CheckCheck,
    Check,
    Filter,
    X,
    Tag,
    Calendar,
    ChevronLeft,
    MoreVertical,
    Smile,
    Paperclip,
    ArrowDown,
    Inbox,
    Loader2,
    Eye,
    EyeOff,
    Sparkles,
    Wand2
} from 'lucide-react';

const Conversations = () => {
    const {
        conversations,
        messages,
        activeConversationId,
        activeConversation,
        activeContact,
        loading,
        messagesLoading,
        unreadTotal,
        selectConversation,
        sendMessage,
        assignToMe,
        toggleMode,
        changeStatus,
        getContact,
        getCopilotSuggestion,
        copilot
    } = useConversations();

    const { currentUser } = useUser();

    // Local state
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all'); // all, new, open, resolved
    const [assignFilter, setAssignFilter] = useState('all'); // all, mine, unassigned
    const [inputText, setInputText] = useState('');
    const [sending, setSending] = useState(false);
    const [showContactPanel, setShowContactPanel] = useState(true);
    const [mobileView, setMobileView] = useState('list'); // list, chat, contact
    const [showCopilot, setShowCopilot] = useState(false);

    const messagesEndRef = useRef(null);
    const inputRef = useRef(null);

    // Auto-scroll to bottom when new messages arrive
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Focus input when conversation changes
    useEffect(() => {
        if (activeConversationId) {
            inputRef.current?.focus();
        }
    }, [activeConversationId]);

    // Filter conversations
    const filteredConversations = useMemo(() => {
        return conversations.filter(conv => {
            // Search
            if (searchQuery) {
                const contact = getContact(conv.contact_id);
                const name = (contact?.full_name || '').toLowerCase();
                const phone = (contact?.phone_e164 || '').toLowerCase();
                const lastMsg = (conv.last_message_text || '').toLowerCase();
                const q = searchQuery.toLowerCase();
                if (!name.includes(q) && !phone.includes(q) && !lastMsg.includes(q)) return false;
            }

            // Status filter
            if (statusFilter !== 'all' && conv.status !== statusFilter) return false;

            // Assign filter
            if (assignFilter === 'mine' && conv.assigned_user_id !== currentUser?.uid) return false;
            if (assignFilter === 'unassigned' && conv.assigned_user_id) return false;

            return true;
        });
    }, [conversations, searchQuery, statusFilter, assignFilter, currentUser, getContact]);

    // ========================================================================
    // HANDLERS
    // ========================================================================

    const handleSend = async () => {
        if (!inputText.trim() || sending) return;
        setSending(true);
        try {
            await sendMessage({ text: inputText.trim() });
            setInputText('');
        } catch (err) {
            console.error('Error sending message:', err);
        } finally {
            setSending(false);
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    const handleSelectConversation = (convId) => {
        selectConversation(convId);
        setMobileView('chat');
    };

    const handleBackToList = () => {
        setMobileView('list');
        selectConversation(null);
    };

    const handleToggleMode = async () => {
        if (!activeConversation) return;
        const newMode = activeConversation.mode === 'bot' ? 'agent' : 'bot';
        try {
            await toggleMode(activeConversation.id, newMode);
        } catch (err) {
            console.error('Error toggling mode:', err);
        }
    };

    const handleAssign = async () => {
        if (!activeConversation) return;
        try {
            await assignToMe(activeConversation.id);
        } catch (err) {
            console.error('Error assigning:', err);
        }
    };

    const handleResolve = async () => {
        if (!activeConversation) return;
        try {
            await changeStatus(activeConversation.id,
                activeConversation.status === 'resolved' ? 'open' : 'resolved'
            );
        } catch (err) {
            console.error('Error changing status:', err);
        }
    };

    const handleCopilot = async () => {
        if (!activeConversation) return;
        setShowCopilot(true);
        await getCopilotSuggestion(activeConversation.id);
    };

    const handleUseSuggestion = (suggestion) => {
        setInputText(suggestion);
        setShowCopilot(false);
        inputRef.current?.focus();
    };

    // ========================================================================
    // FORMAT HELPERS
    // ========================================================================

    const formatTime = (timestamp) => {
        if (!timestamp) return '';
        try {
            const date = new Date(timestamp);
            const now = new Date();
            const diff = now - date;
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));

            if (days === 0) return date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
            if (days === 1) return 'Ayer';
            if (days < 7) return date.toLocaleDateString('es', { weekday: 'short' });
            return date.toLocaleDateString('es', { day: '2-digit', month: 'short' });
        } catch { return ''; }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'new': return 'bg-green-500';
            case 'open': return 'bg-blue-500';
            case 'resolved': return 'bg-gray-500';
            default: return 'bg-gray-500';
        }
    };

    const getStatusLabel = (status) => {
        switch (status) {
            case 'new': return 'Nuevo';
            case 'open': return 'Abierto';
            case 'resolved': return 'Resuelto';
            default: return status;
        }
    };

    // ========================================================================
    // RENDER: CHAT LIST (Col 1)
    // ========================================================================
    const renderChatList = () => (
        <div className={`flex flex-col h-full bg-brand-deep/50 border-r border-white/5 ${mobileView !== 'list' ? 'hidden md:flex' : 'flex'} w-full md:w-[320px] md:min-w-[320px]`}>
            {/* Header */}
            <div className="p-4 border-b border-white/5">
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <MessageCircle size={22} className="text-green-400" />
                        <h2 className="text-lg font-bold text-white">Chats</h2>
                        {unreadTotal > 0 && (
                            <span className="bg-green-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                                {unreadTotal}
                            </span>
                        )}
                    </div>
                </div>

                {/* Search */}
                <div className="relative mb-3">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
                    <input
                        type="text"
                        placeholder="Buscar por nombre o mensaje..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-green-500/50 focus:ring-1 focus:ring-green-500/20"
                    />
                </div>

                {/* Filters */}
                <div className="flex gap-1.5 flex-wrap">
                    {['all', 'new', 'open', 'resolved'].map(s => (
                        <button
                            key={s}
                            onClick={() => setStatusFilter(s)}
                            className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${statusFilter === s
                                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                : 'text-white/40 hover:text-white/70 hover:bg-white/5 border border-transparent'}`}
                        >
                            {s === 'all' ? 'Todos' : getStatusLabel(s)}
                        </button>
                    ))}
                </div>
                <div className="flex gap-1.5 mt-1.5">
                    {[
                        { key: 'all', label: 'Todos' },
                        { key: 'mine', label: 'Míos' },
                        { key: 'unassigned', label: 'Sin asignar' }
                    ].map(f => (
                        <button
                            key={f.key}
                            onClick={() => setAssignFilter(f.key)}
                            className={`px-2.5 py-1 text-xs rounded-lg font-medium transition-colors ${assignFilter === f.key
                                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                                : 'text-white/40 hover:text-white/70 hover:bg-white/5 border border-transparent'}`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Conversation List */}
            <div className="flex-1 overflow-y-auto custom-scrollbar">
                {loading ? (
                    <div className="flex items-center justify-center h-32">
                        <Loader2 size={24} className="animate-spin text-green-400" />
                    </div>
                ) : filteredConversations.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-32 text-white/30">
                        <Inbox size={32} className="mb-2" />
                        <p className="text-sm">Sin conversaciones</p>
                    </div>
                ) : (
                    filteredConversations.map(conv => {
                        const contact = getContact(conv.contact_id);
                        const isActive = conv.id === activeConversationId;
                        const hasUnread = (conv.unread_count || 0) > 0;

                        return (
                            <div
                                key={conv.id}
                                onClick={() => handleSelectConversation(conv.id)}
                                className={`flex items-center gap-3 px-4 py-3.5 cursor-pointer transition-colors border-b border-white/3 ${isActive
                                    ? 'bg-green-500/10 border-l-2 border-l-green-500'
                                    : 'hover:bg-white/5 border-l-2 border-l-transparent'}`}
                            >
                                {/* Avatar */}
                                <div className="relative flex-shrink-0">
                                    <div className={`w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold ${isActive ? 'bg-green-500/20 text-green-400' : 'bg-white/10 text-white/60'}`}>
                                        {(contact?.full_name || '?')[0]?.toUpperCase()}
                                    </div>
                                    <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-brand-deep ${getStatusColor(conv.status)}`} />
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                        <span className={`text-sm truncate ${hasUnread ? 'font-bold text-white' : 'font-medium text-white/80'}`}>
                                            {contact?.full_name || contact?.phone_e164 || 'Desconocido'}
                                        </span>
                                        <span className="text-[10px] text-white/30 flex-shrink-0 ml-2">
                                            {formatTime(conv.last_message_at)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between mt-0.5">
                                        <p className={`text-xs truncate max-w-[180px] ${hasUnread ? 'text-white/70 font-medium' : 'text-white/40'}`}>
                                            {conv.last_message_text || 'Sin mensajes'}
                                        </p>
                                        <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                                            {conv.mode === 'bot' && (
                                                <Bot size={12} className="text-purple-400" />
                                            )}
                                            {hasUnread && (
                                                <span className="bg-green-500 text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">
                                                    {conv.unread_count}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );

    // ========================================================================
    // RENDER: MESSAGE THREAD (Col 2)
    // ========================================================================
    const renderMessageThread = () => (
        <div className={`flex flex-col flex-1 h-full ${mobileView !== 'chat' && mobileView !== 'list' ? 'hidden md:flex' : mobileView === 'list' ? 'hidden md:flex' : 'flex'}`}>
            {!activeConversation ? (
                // Empty state
                <div className="flex-1 flex flex-col items-center justify-center text-white/20">
                    <MessageCircle size={64} className="mb-4" />
                    <h3 className="text-xl font-bold mb-1">WhatsApp Inbox</h3>
                    <p className="text-sm">Selecciona una conversación</p>
                </div>
            ) : (
                <>
                    {/* Chat Header */}
                    <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between bg-brand-deep/80 backdrop-blur-md">
                        <div className="flex items-center gap-3">
                            {/* Mobile back button */}
                            <button onClick={handleBackToList} className="md:hidden text-white/50 hover:text-white">
                                <ChevronLeft size={20} />
                            </button>

                            <div className="w-9 h-9 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 font-bold text-sm">
                                {(activeContact?.full_name || '?')[0]?.toUpperCase()}
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h3 className="text-sm font-bold text-white">{activeContact?.full_name || 'Desconocido'}</h3>
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${getStatusColor(activeConversation.status)} text-white`}>
                                        {getStatusLabel(activeConversation.status)}
                                    </span>
                                </div>
                                <p className="text-xs text-white/40">{activeContact?.phone_e164 || ''}</p>
                            </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2">
                            {/* Mode toggle */}
                            <button
                                onClick={handleToggleMode}
                                title={activeConversation.mode === 'bot' ? 'Bot activo — click para Intervenir' : 'Modo Agente — click para activar Bot'}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeConversation.mode === 'bot'
                                    ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30 hover:bg-purple-500/30'
                                    : 'bg-green-500/20 text-green-400 border border-green-500/30 hover:bg-green-500/30'}`}
                            >
                                {activeConversation.mode === 'bot' ? <Bot size={14} /> : <UserCheck size={14} />}
                                {activeConversation.mode === 'bot' ? 'Intervenir' : 'Bot On'}
                            </button>

                            {/* Assign */}
                            {!activeConversation.assigned_user_id && (
                                <button
                                    onClick={handleAssign}
                                    className="px-3 py-1.5 bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg text-xs font-bold hover:bg-cyan-500/30 transition-colors"
                                >
                                    Asignarme
                                </button>
                            )}

                            {/* Resolve / Reopen */}
                            <button
                                onClick={handleResolve}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${activeConversation.status === 'resolved'
                                    ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30'
                                    : 'bg-white/5 text-white/50 border border-white/10 hover:bg-white/10'}`}
                            >
                                {activeConversation.status === 'resolved' ? 'Reabrir' : 'Resolver'}
                            </button>

                            {/* Toggle contact panel */}
                            <button
                                onClick={() => setShowContactPanel(!showContactPanel)}
                                className="hidden md:block p-2 text-white/30 hover:text-white/60 transition-colors"
                            >
                                {showContactPanel ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-4 space-y-3 bg-[#0b141a]">
                        {messagesLoading ? (
                            <div className="flex items-center justify-center h-full">
                                <Loader2 size={24} className="animate-spin text-green-400" />
                            </div>
                        ) : messages.length === 0 ? (
                            <div className="flex items-center justify-center h-full text-white/20 text-sm">
                                No hay mensajes aún
                            </div>
                        ) : (
                            messages.map((msg, idx) => {
                                const isOutgoing = msg.direction === 'out';
                                const showTimeDivider = idx === 0 || (() => {
                                    const prev = messages[idx - 1];
                                    const prevDate = new Date(prev.timestamp).toDateString();
                                    const currDate = new Date(msg.timestamp).toDateString();
                                    return prevDate !== currDate;
                                })();

                                return (
                                    <React.Fragment key={msg.id}>
                                        {showTimeDivider && (
                                            <div className="flex items-center justify-center my-3">
                                                <span className="bg-brand-deep/80 text-white/40 text-[10px] px-3 py-1 rounded-lg">
                                                    {new Date(msg.timestamp).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}
                                                </span>
                                            </div>
                                        )}
                                        <div className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'}`}>
                                            <div className={`max-w-[70%] rounded-2xl px-4 py-2.5 relative ${isOutgoing
                                                ? 'bg-[#005c4b] text-white rounded-br-md'
                                                : 'bg-[#202c33] text-white/90 rounded-bl-md'}`}
                                            >
                                                {/* Sender name for system/bot messages */}
                                                {!isOutgoing && msg.sender_name && (
                                                    <p className="text-xs text-green-400 font-bold mb-0.5">{msg.sender_name}</p>
                                                )}
                                                {isOutgoing && msg.metadata_json?.template_name && (
                                                    <p className="text-xs text-green-300/70 font-medium mb-0.5">📋 Template</p>
                                                )}

                                                {/* Message text */}
                                                <p className="text-sm whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>

                                                {/* Time + delivery status */}
                                                <div className={`flex items-center gap-1 mt-1 ${isOutgoing ? 'justify-end' : 'justify-start'}`}>
                                                    <span className="text-[10px] text-white/30">
                                                        {new Date(msg.timestamp).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
                                                    </span>
                                                    {isOutgoing && (
                                                        <span className="text-white/30">
                                                            {msg.delivery_status === 'read' ? (
                                                                <CheckCheck size={12} className="text-blue-400" />
                                                            ) : msg.delivery_status === 'delivered' ? (
                                                                <CheckCheck size={12} />
                                                            ) : (
                                                                <Check size={12} />
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </React.Fragment>
                                );
                            })
                        )}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <div className="px-4 py-3 border-t border-white/5 bg-brand-deep/80 backdrop-blur-md">
                        {/* Copilot Suggestions Panel */}
                        {showCopilot && (
                            <div className="mb-3 bg-gradient-to-br from-purple-500/10 to-cyan-500/10 border border-purple-500/20 rounded-xl p-3">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-1.5 text-purple-400">
                                        <Sparkles size={14} />
                                        <span className="text-xs font-bold">Copilot AI</span>
                                    </div>
                                    <button onClick={() => setShowCopilot(false)} className="text-white/30 hover:text-white/60">
                                        <X size={14} />
                                    </button>
                                </div>

                                {copilot?.loading ? (
                                    <div className="flex items-center gap-2 text-white/40 text-xs py-2">
                                        <Loader2 size={14} className="animate-spin" />
                                        <span>Analizando conversación...</span>
                                    </div>
                                ) : (
                                    <>
                                        {/* Summary */}
                                        {copilot?.summary && (
                                            <p className="text-[11px] text-white/50 mb-2 leading-relaxed">{copilot.summary}</p>
                                        )}

                                        {/* Suggestions */}
                                        <div className="space-y-1.5 mb-2">
                                            {(copilot?.suggestions || []).map((suggestion, i) => (
                                                <button
                                                    key={i}
                                                    onClick={() => handleUseSuggestion(suggestion)}
                                                    className="w-full text-left px-3 py-2 bg-white/5 hover:bg-purple-500/10 border border-white/5 hover:border-purple-500/30 rounded-lg text-xs text-white/70 hover:text-white transition-all leading-relaxed"
                                                >
                                                    <span className="text-purple-400 font-bold mr-1">#{i + 1}</span> {suggestion.length > 120 ? suggestion.substring(0, 120) + '...' : suggestion}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Next Steps */}
                                        {(copilot?.nextSteps || []).length > 0 && (
                                            <div className="flex flex-wrap gap-1.5">
                                                {copilot.nextSteps.map((step, i) => (
                                                    <span key={i} className="text-[10px] text-cyan-400/80 bg-cyan-500/10 px-2 py-0.5 rounded-full">
                                                        {step}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        {activeConversation.mode === 'bot' && (
                            <div className="flex items-center gap-2 text-purple-400 text-xs mb-2 bg-purple-500/10 px-3 py-1.5 rounded-lg">
                                <Bot size={14} />
                                <span>Bot activo — Haz click en "Intervenir" para responder manualmente</span>
                            </div>
                        )}
                        <div className="flex items-end gap-2">
                            {/* Copilot button */}
                            {activeConversation.mode === 'agent' && (
                                <button
                                    onClick={handleCopilot}
                                    title="Sugerencias AI"
                                    className={`p-2.5 rounded-xl transition-colors flex-shrink-0 ${showCopilot ? 'bg-purple-500/20 text-purple-400' : 'bg-white/5 text-white/30 hover:text-purple-400 hover:bg-purple-500/10'}`}
                                >
                                    <Wand2 size={18} />
                                </button>
                            )}
                            <textarea
                                ref={inputRef}
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={activeConversation.mode === 'bot' ? 'Bot está respondiendo...' : 'Escribe un mensaje...'}
                                disabled={activeConversation.mode === 'bot'}
                                rows={1}
                                className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-green-500/50 resize-none disabled:opacity-40"
                                style={{ maxHeight: '120px' }}
                                onInput={(e) => {
                                    e.target.style.height = 'auto';
                                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
                                }}
                            />
                            <button
                                onClick={handleSend}
                                disabled={!inputText.trim() || sending || activeConversation.mode === 'bot'}
                                className="p-2.5 bg-green-500 hover:bg-green-600 disabled:bg-white/10 disabled:text-white/20 text-white rounded-xl transition-colors flex-shrink-0"
                            >
                                {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );

    // ========================================================================
    // RENDER: CONTACT PANEL (Col 3)
    // ========================================================================
    const renderContactPanel = () => {
        if (!activeConversation || !showContactPanel) return null;

        return (
            <div className="hidden md:flex flex-col w-[300px] min-w-[300px] h-full border-l border-white/5 bg-brand-deep/50 overflow-y-auto custom-scrollbar">
                {/* Contact Header */}
                <div className="p-4 border-b border-white/5 text-center">
                    <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 font-bold text-2xl mx-auto mb-3">
                        {(activeContact?.full_name || '?')[0]?.toUpperCase()}
                    </div>
                    <h3 className="text-base font-bold text-white">{activeContact?.full_name || 'Desconocido'}</h3>
                    <p className="text-xs text-white/40 mt-0.5">{activeContact?.phone_e164 || ''}</p>
                    {activeContact?.email && (
                        <p className="text-xs text-white/40">{activeContact.email}</p>
                    )}
                </div>

                {/* Quick Info */}
                <div className="p-4 border-b border-white/5 space-y-3">
                    <h4 className="text-xs font-bold text-white/50 uppercase tracking-wider">Información</h4>

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-white/40">Canal</span>
                        <span className="text-xs text-green-400 font-medium flex items-center gap-1">
                            <Phone size={12} /> WhatsApp
                        </span>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-white/40">Estado</span>
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${getStatusColor(activeConversation.status)} text-white`}>
                            {getStatusLabel(activeConversation.status)}
                        </span>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-white/40">Modo</span>
                        <span className={`text-xs font-medium flex items-center gap-1 ${activeConversation.mode === 'bot' ? 'text-purple-400' : 'text-green-400'}`}>
                            {activeConversation.mode === 'bot' ? <><Bot size={12} /> Bot</> : <><UserCheck size={12} /> Agente</>}
                        </span>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-white/40">Fuente</span>
                        <span className="text-xs text-white/60">{activeContact?.source || 'whatsapp'}</span>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-xs text-white/40">Creado</span>
                        <span className="text-xs text-white/60">{formatTime(activeContact?.created_at)}</span>
                    </div>
                </div>

                {/* Tags */}
                <div className="p-4 border-b border-white/5">
                    <h4 className="text-xs font-bold text-white/50 uppercase tracking-wider mb-2 flex items-center gap-1">
                        <Tag size={12} /> Etiquetas
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                        {(activeContact?.tags || []).length > 0 ? (
                            activeContact.tags.map(tag => (
                                <span key={tag} className="bg-brand-gold/20 text-brand-gold text-[10px] px-2 py-0.5 rounded-full font-medium">
                                    {tag}
                                </span>
                            ))
                        ) : (
                            <span className="text-xs text-white/20">Sin etiquetas</span>
                        )}
                    </div>
                </div>

                {/* Unified Timeline */}
                <div className="p-4">
                    <h4 className="text-xs font-bold text-white/50 uppercase tracking-wider mb-3 flex items-center gap-1">
                        <Clock size={12} /> Timeline
                    </h4>
                    <div className="space-y-2 text-xs text-white/40">
                        {(() => {
                            // Build timeline events dynamically
                            const events = [];

                            // Conversation created
                            if (activeConversation.created_at) {
                                events.push({
                                    time: activeConversation.created_at,
                                    label: 'Conversación iniciada',
                                    color: 'bg-green-500'
                                });
                            }

                            // First message
                            const firstMsg = messages?.[0];
                            if (firstMsg?.timestamp && firstMsg.timestamp !== activeConversation.created_at) {
                                events.push({
                                    time: firstMsg.timestamp,
                                    label: `Primer mensaje: "${(firstMsg.text || '').substring(0, 30)}${(firstMsg.text || '').length > 30 ? '...' : ''}"`,
                                    color: 'bg-blue-500'
                                });
                            }

                            // Assigned to agent
                            if (activeConversation.assigned_user_id) {
                                events.push({
                                    time: activeConversation.assigned_at || activeConversation.updated_at || activeConversation.created_at,
                                    label: `Asignada a ${activeConversation.assigned_name || 'agente'}`,
                                    color: 'bg-cyan-500'
                                });
                            }

                            // Mode change
                            if (activeConversation.mode === 'agent') {
                                events.push({
                                    time: activeConversation.mode_changed_at || activeConversation.updated_at,
                                    label: 'Cambió a modo Agente',
                                    color: 'bg-green-400'
                                });
                            }

                            // Linked lead
                            if (activeContact?.linked_lead_id) {
                                events.push({
                                    time: activeContact.linked_at || activeContact.created_at,
                                    label: 'Vinculado a lead existente',
                                    color: 'bg-brand-gold'
                                });
                            }

                            // Last message
                            if (activeConversation.last_message_at) {
                                events.push({
                                    time: activeConversation.last_message_at,
                                    label: 'Último mensaje',
                                    color: 'bg-white/30'
                                });
                            }

                            // Total messages count
                            if (messages?.length > 0) {
                                events.push({
                                    time: null,
                                    label: `${messages.length} mensajes en total`,
                                    color: 'bg-white/10',
                                    isCount: true
                                });
                            }

                            // Sort by time (nulls at end)
                            events.sort((a, b) => {
                                if (!a.time) return 1;
                                if (!b.time) return -1;
                                return new Date(a.time) - new Date(b.time);
                            });

                            return events.map((ev, i) => (
                                <div key={i} className="flex items-start gap-2">
                                    <div className={`w-1.5 h-1.5 ${ev.color} rounded-full mt-1.5 flex-shrink-0`} />
                                    <div>
                                        <p className="text-white/60">{ev.label}</p>
                                        {ev.time && <p className="text-[10px]">{formatTime(ev.time)}</p>}
                                    </div>
                                </div>
                            ));
                        })()}
                    </div>
                </div>
            </div>
        );
    };

    // ========================================================================
    // MAIN RENDER
    // ========================================================================
    return (
        <div className="h-[calc(100vh-80px)] flex overflow-hidden rounded-xl border border-white/5">
            {renderChatList()}
            {renderMessageThread()}
            {renderContactPanel()}
        </div>
    );
};

export default Conversations;
