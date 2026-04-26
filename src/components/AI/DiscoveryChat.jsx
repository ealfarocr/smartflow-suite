import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare, X, Send, Sparkles, Building2, MapPin, DollarSign, Loader2, Bot } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { chatWithAgent } from '../../services/aiDiscoveryService'; // Import the service
import { useData } from '../../context/DataContext';

const DiscoveryChat = ({ properties }) => {
    const { t } = useTranslation();
    const { data } = useData();
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { id: 1, role: 'model', content: '¡Hola! Soy Maria, tu experta en propiedades de lujo. ¿Buscas algo en la playa o prefieres la montaña?' }
    ]);
    const [inputValue, setInputValue] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const messagesEndRef = useRef(null);

    // Auto-scroll to bottom
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isOpen]);

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!inputValue.trim() || isLoading) return;

        const newUserMsg = { id: Date.now(), role: 'user', content: inputValue };
        setMessages(prev => [...prev, newUserMsg]);
        setInputValue(''); // Clear input immediately
        setIsLoading(true);

        try {
            // Prepare context (Lite catalog)
            const propertiesContext = properties || [];

            // Call AI Service
            // We pass the recent history for context
            const history = [...messages, newUserMsg].map(m => ({ role: m.role, content: m.content }));
            const response = await chatWithAgent(history, propertiesContext);

            // Add Text Response
            const aiMsgId = Date.now() + 1;
            const newAiMsg = { id: aiMsgId, role: 'model', content: response.text };

            // Handle Recommendations (Insert as separate special message blocks if needed, or inline)
            // For now, let's treat recommendations as a special type of message content or attachment
            if (response.recommendations && response.recommendations.length > 0) {
                // Find the property objects
                const recProps = propertiesContext.filter(p => response.recommendations.includes(p.id));
                if (recProps.length > 0) {
                    newAiMsg.recommendations = recProps;
                }
            }

            setMessages(prev => [...prev, newAiMsg]);

        } catch (error) {
            console.error(error);
            setMessages(prev => [...prev, { id: Date.now(), role: 'model', content: "Lo siento, tuve un problema técnico. ¿Podemos intentar de nuevo?" }]);
        } finally {
            setIsLoading(false);
        }
    };

    const toggleChat = () => setIsOpen(!isOpen);

    const currencySymbol = data?.currency === 'CRC' ? '₡' : '$';

    return (
        <>
            {/* FLOATING ORB */}
            <AnimatePresence>
                {!isOpen && (
                    <motion.button
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0, opacity: 0 }}
                        whileHover={{ scale: 1.1 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={toggleChat}
                        className="fixed bottom-6 right-6 z-50 w-16 h-16 rounded-full bg-gradient-to-br from-brand-gold via-brand-gold/80 to-yellow-600 shadow-xl flex items-center justify-center text-black group cursor-pointer border border-white/20"
                    >
                        <div className="relative">
                            <Sparkles size={24} className="animate-pulse absolute -top-1 -right-1 text-white" />
                            <Bot size={32} strokeWidth={1.5} />
                        </div>
                        <div className="absolute -top-2 right-0 w-4 h-4 bg-red-500 rounded-full border-2 border-[#091b16] animate-bounce"></div>
                    </motion.button>
                )}
            </AnimatePresence>

            {/* CHAT WINDOW */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 50, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 50, scale: 0.9 }}
                        className="fixed bottom-6 right-6 z-50 w-[400px] h-[600px] max-h-[80vh] flex flex-col bg-[#0f151a]/95 backdrop-blur-xl border border-brand-gold/20 rounded-2xl shadow-2xl overflow-hidden"
                    >
                        {/* HEADER */}
                        <div className="p-4 bg-gradient-to-r from-brand-gold/10 to-transparent border-b border-white/5 flex justify-between items-center shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-brand-gold/20 flex items-center justify-center border border-brand-gold/30">
                                    <Bot size={24} className="text-brand-gold" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-white text-sm">Maria AI</h3>
                                    <p className="text-xs text-brand-gold/80 flex items-center gap-1">
                                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></span>
                                        En línea - Signature Concierge
                                    </p>
                                </div>
                            </div>
                            <button onClick={toggleChat} className="p-2 hover:bg-white/5 rounded-lg text-white/50 hover:text-white transition-colors">
                                <X size={20} />
                            </button>
                        </div>

                        {/* MESSAGES AREA */}
                        <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-black/20">
                            {messages.map((msg) => (
                                <div key={msg.id} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                    <div
                                        className={`max-w-[85%] p-3 rounded-2xl text-sm leading-relaxed shadow-sm relative ${msg.role === 'user'
                                                ? 'bg-brand-gold text-brand-deep font-medium rounded-tr-none'
                                                : 'bg-[#1a202c] text-white/90 border border-white/5 rounded-tl-none'
                                            }`}
                                    >
                                        {msg.content}
                                    </div>

                                    {/* RENDER RECOMMENDATIONS IF ANY */}
                                    {msg.recommendations && (
                                        <div className="mt-3 space-y-2 w-[85%]">
                                            {msg.recommendations.map(prop => (
                                                <div key={prop.id} className="bg-white/5 border border-white/10 rounded-xl p-3 flex gap-3 hover:bg-white/10 transition-colors cursor-pointer group">
                                                    <div className="w-16 h-16 rounded-lg bg-black/50 overflow-hidden shrink-0">
                                                        {prop.image ? (
                                                            <img src={prop.image} alt={prop.name} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <Building2 className="w-full h-full p-4 text-white/20" />
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="font-bold text-white text-xs truncate group-hover:text-brand-gold transition-colors">{prop.name}</h4>
                                                        <div className="flex items-center gap-1 text-[10px] text-white/50 mt-1">
                                                            <MapPin size={10} />
                                                            <span className="truncate">{prop.location || 'Ubicación n/a'}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1 text-brand-gold font-bold text-xs mt-1">
                                                            <DollarSign size={10} />
                                                            {Number(prop.salePrice || prop.rentPrice || 0).toLocaleString()}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                            {isLoading && (
                                <div className="flex items-start gap-2 animate-pulse">
                                    <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center">
                                        <Bot size={16} className="text-white/20" />
                                    </div>
                                    <div className="bg-white/5 p-3 rounded-2xl rounded-tl-none text-xs text-white/40 italic">
                                        Escribiendo...
                                    </div>
                                </div>
                            )}
                            <div ref={messagesEndRef} />
                        </div>

                        {/* INPUT AREA */}
                        <form onSubmit={handleSendMessage} className="p-3 border-t border-white/5 bg-[#0f151a]">
                            <div className="relative flex items-center gap-2">
                                <input
                                    type="text"
                                    value={inputValue}
                                    onChange={(e) => setInputValue(e.target.value)}
                                    placeholder="Ej: Busco casa frente al mar..."
                                    className="flex-1 bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/20 focus:outline-none focus:border-brand-gold/50 focus:ring-1 focus:ring-brand-gold/20 transition-all"
                                    disabled={isLoading}
                                />
                                <button
                                    type="submit"
                                    disabled={!inputValue.trim() || isLoading}
                                    className="p-3 bg-brand-gold rounded-xl text-brand-deep hover:bg-brand-gold/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-brand-gold/10"
                                >
                                    {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                                </button>
                            </div>
                        </form>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
};

export default DiscoveryChat;
