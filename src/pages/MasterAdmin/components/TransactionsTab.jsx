/**
 * TransactionsTab - Payment history from Hotmart
 * Shows all purchases, refunds, and payment status
 */
import React, { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../../../firebase/config';
import Card from '../../../components/UI/Card';
import { CreditCard, ArrowUpRight, ArrowDownRight, Search, AlertTriangle, CheckCircle, XCircle, Clock, Database } from 'lucide-react';
import { DEMO_TRANSACTIONS } from '../data/demoData';

const TransactionsTab = ({ realTransactions: propTransactions = [] }) => {
    const [showDemo, setShowDemo] = useState(false); // Default to real data
    const [filter, setFilter] = useState('all'); // all, purchase, refund
    const [searchTerm, setSearchTerm] = useState('');
    const [firebaseTransactions, setFirebaseTransactions] = useState([]);
    const [loadingTx, setLoadingTx] = useState(true);

    // Load real transactions from Firebase
    useEffect(() => {
        const unsubscribe = onSnapshot(
            query(collection(db, 'transactions'), orderBy('date', 'desc')),
            (snapshot) => {
                const txData = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data(),
                    // Normalize fields
                    customer: doc.data().customer || doc.data().buyerName || doc.data().email?.split('@')[0] || 'Cliente',
                    email: doc.data().email || doc.data().buyerEmail || '',
                    plan: doc.data().plan || 'pro',
                    amount: doc.data().amount || doc.data().value || 0,
                    currency: doc.data().currency || 'USD',
                    type: doc.data().type || (doc.data().amount < 0 ? 'refund' : 'purchase'),
                    status: doc.data().status || 'completed',
                    transactionId: doc.data().transactionId || doc.data().hotmartTransactionId || doc.id
                }));
                setFirebaseTransactions(txData);
                setLoadingTx(false);
            },
            (error) => {
                console.error('Error loading transactions:', error);
                setLoadingTx(false);
            }
        );

        return () => unsubscribe();
    }, []);

    // Use Firebase transactions, then prop transactions, then demo
    const realTransactions = firebaseTransactions.length > 0 ? firebaseTransactions : propTransactions;
    const transactions = showDemo ? DEMO_TRANSACTIONS : realTransactions;


    // Filter transactions
    const filteredTransactions = transactions.filter(tx => {
        const matchesFilter = filter === 'all' || tx.type === filter;
        const matchesSearch =
            tx.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
            tx.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            tx.transactionId.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesFilter && matchesSearch;
    });

    // Calculate totals
    const totalRevenue = transactions.filter(t => t.type === 'purchase').reduce((a, b) => a + b.amount, 0);
    const totalRefunds = transactions.filter(t => t.type === 'refund').reduce((a, b) => a + Math.abs(b.amount), 0);
    const netRevenue = totalRevenue - totalRefunds;

    const getStatusIcon = (status) => {
        switch (status) {
            case 'completed': return <CheckCircle size={14} className="text-green-400" />;
            case 'refunded': return <ArrowDownRight size={14} className="text-red-400" />;
            case 'pending': return <Clock size={14} className="text-yellow-400" />;
            default: return <XCircle size={14} className="text-gray-400" />;
        }
    };

    const formatDate = (dateStr) => {
        return new Date(dateStr).toLocaleDateString('es-ES', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Loading state */}
            {loadingTx && (
                <div className="flex items-center justify-center p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                    <div className="w-5 h-5 border-2 border-blue-400/30 border-t-blue-400 rounded-full animate-spin mr-3"></div>
                    <span className="text-sm text-blue-400 font-medium">Cargando transacciones...</span>
                </div>
            )}

            {/* Real data info */}
            {!showDemo && !loadingTx && realTransactions.length > 0 && (
                <div className="flex items-center justify-between p-3 bg-green-500/10 border border-green-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <Database size={16} className="text-green-400" />
                        <span className="text-sm text-green-400 font-medium">
                            Mostrando {realTransactions.length} transacciones reales de Firebase
                        </span>
                    </div>
                    <button
                        onClick={() => setShowDemo(true)}
                        className="px-3 py-1 bg-white/5 text-brand-light/60 text-xs font-bold rounded-lg hover:bg-white/10 transition-colors"
                    >
                        Ver Demo
                    </button>
                </div>
            )}

            {/* No real data - offer demo */}
            {!showDemo && !loadingTx && realTransactions.length === 0 && (
                <div className="flex items-center justify-between p-3 bg-blue-500/10 border border-blue-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <Database size={16} className="text-blue-400" />
                        <span className="text-sm text-blue-400 font-medium">
                            No hay transacciones reales aún. Las ventas de Hotmart aparecerán aquí.
                        </span>
                    </div>
                    <button
                        onClick={() => setShowDemo(true)}
                        className="px-3 py-1 bg-blue-500/20 text-blue-400 text-xs font-bold rounded-lg hover:bg-blue-500/30 transition-colors"
                    >
                        Ver Demo
                    </button>
                </div>
            )}

            {/* Demo mode warning */}
            {showDemo && (
                <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl">
                    <div className="flex items-center gap-2">
                        <AlertTriangle size={16} className="text-yellow-400" />
                        <span className="text-sm text-yellow-400 font-medium">
                            Mostrando transacciones de demostración
                        </span>
                    </div>
                    <button
                        onClick={() => setShowDemo(false)}
                        className="px-3 py-1 bg-yellow-500/20 text-yellow-400 text-xs font-bold rounded-lg hover:bg-yellow-500/30 transition-colors"
                    >
                        Ocultar Demo
                    </button>
                </div>
            )}

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="p-4 border-green-500/30">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">Ingresos</span>
                        <ArrowUpRight size={16} className="text-green-400" />
                    </div>
                    <p className="text-2xl font-bold text-green-400">${totalRevenue}</p>
                    <p className="text-xs text-brand-light/40 mt-1">{transactions.filter(t => t.type === 'purchase').length} compras</p>
                </Card>

                <Card className="p-4 border-red-500/30">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">Reembolsos</span>
                        <ArrowDownRight size={16} className="text-red-400" />
                    </div>
                    <p className="text-2xl font-bold text-red-400">-${totalRefunds}</p>
                    <p className="text-xs text-brand-light/40 mt-1">{transactions.filter(t => t.type === 'refund').length} devoluciones</p>
                </Card>

                <Card className="p-4 border-cyan-500/30">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-brand-light/60 uppercase font-bold">Neto</span>
                        <CreditCard size={16} className="text-cyan-400" />
                    </div>
                    <p className="text-2xl font-bold text-white">${netRevenue}</p>
                    <p className="text-xs text-brand-light/40 mt-1">Balance total</p>
                </Card>
            </div>

            {/* Filters */}
            <div className="flex items-center justify-between">
                <div className="flex gap-2">
                    <button
                        onClick={() => setFilter('all')}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${filter === 'all' ? 'bg-brand-gold text-brand-deep' : 'bg-white/5 text-brand-light/60 hover:bg-white/10'
                            }`}
                    >
                        Todas
                    </button>
                    <button
                        onClick={() => setFilter('purchase')}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${filter === 'purchase' ? 'bg-green-500 text-white' : 'bg-white/5 text-brand-light/60 hover:bg-white/10'
                            }`}
                    >
                        Compras
                    </button>
                    <button
                        onClick={() => setFilter('refund')}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${filter === 'refund' ? 'bg-red-500 text-white' : 'bg-white/5 text-brand-light/60 hover:bg-white/10'
                            }`}
                    >
                        Reembolsos
                    </button>
                </div>

                <div className="relative w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-light/40" size={16} />
                    <input
                        type="text"
                        placeholder="Buscar transacción..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full glass-input text-sm py-2 pl-9 pr-4"
                    />
                </div>
            </div>

            {/* Transactions Table */}
            <Card className="overflow-hidden p-0">
                <table className="w-full text-left">
                    <thead className="bg-brand-deep/50 border-b border-white/5">
                        <tr className="text-xs uppercase text-brand-light/40">
                            <th className="p-4 font-bold">Fecha</th>
                            <th className="p-4 font-bold">Cliente</th>
                            <th className="p-4 font-bold">Plan</th>
                            <th className="p-4 font-bold">Monto</th>
                            <th className="p-4 font-bold">Estado</th>
                            <th className="p-4 font-bold">ID Transacción</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredTransactions.length === 0 ? (
                            <tr>
                                <td colSpan="6" className="p-8 text-center text-brand-light/40">
                                    No se encontraron transacciones
                                </td>
                            </tr>
                        ) : (
                            filteredTransactions.map(tx => (
                                <tr key={tx.id} className="hover:bg-white/5 transition-colors">
                                    <td className="p-4 text-sm text-brand-light/80">
                                        {formatDate(tx.date)}
                                    </td>
                                    <td className="p-4">
                                        <div>
                                            <p className="font-medium text-brand-light">{tx.customer}</p>
                                            <p className="text-xs text-brand-light/40">{tx.email}</p>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 text-xs font-bold rounded-full uppercase ${tx.plan === 'pro' ? 'bg-amber-500/20 text-amber-400' :
                                            tx.plan === 'teams' ? 'bg-purple-500/20 text-purple-400' :
                                                'bg-white/10 text-brand-light/60'
                                            }`}>
                                            {tx.plan}
                                        </span>
                                    </td>
                                    <td className={`p-4 font-mono font-bold ${tx.amount >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                        {tx.amount >= 0 ? '+' : ''}{tx.amount} {tx.currency}
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2">
                                            {getStatusIcon(tx.status)}
                                            <span className={`text-xs font-medium capitalize ${tx.status === 'completed' ? 'text-green-400' :
                                                tx.status === 'refunded' ? 'text-red-400' :
                                                    'text-yellow-400'
                                                }`}>
                                                {tx.status === 'completed' ? 'Completado' :
                                                    tx.status === 'refunded' ? 'Reembolsado' : 'Pendiente'}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="p-4 font-mono text-xs text-brand-light/40">
                                        {tx.transactionId}
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </Card>
        </div>
    );
};

export default TransactionsTab;
