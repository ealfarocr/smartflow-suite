import React from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        this.setState({ error, errorInfo });
        console.error("Uncaught error:", error, errorInfo);
    }

    handleReload = () => {
        window.location.reload();
    };

    handleHardReset = () => {
        if (confirm('Esto borrará la sesión actual y recargará la página. ¿Continuar?')) {
            localStorage.clear();
            window.location.href = '/';
        }
    };

    render() {
        if (this.state.hasError) {
            return (
                <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
                    <div className="bg-slate-800 border border-white/10 rounded-2xl p-8 max-w-lg w-full shadow-2xl text-center">
                        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-6 border border-red-500/20">
                            <AlertTriangle className="text-red-400" size={32} />
                        </div>

                        <h1 className="text-2xl font-bold text-white mb-2">Algo salió mal</h1>
                        <p className="text-slate-400 mb-6">
                            La aplicación ha encontrado un error inesperado. No te preocupes, tus datos están seguros en Google Sheets.
                        </p>

                        <div className="bg-black/30 rounded-lg p-4 mb-6 text-left overflow-auto max-h-32 border border-white/5">
                            <code className="text-xs text-red-300 font-mono">
                                {this.state.error && this.state.error.toString()}
                            </code>
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={this.handleReload}
                                className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
                            >
                                <RefreshCw size={18} /> Intentar Recargar
                            </button>

                            <button
                                onClick={this.handleHardReset}
                                className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-slate-300 hover:text-white rounded-xl font-medium transition-colors flex items-center justify-center gap-2"
                            >
                                <Trash2 size={18} /> Reiniciar Sesión (Si recargar no funciona)
                            </button>
                        </div>

                        <p className="text-xs text-slate-500 mt-6">
                            Si el problema persiste, contacta a soporte.
                        </p>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
