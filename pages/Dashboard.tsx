import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BrutalCard, BrutalButton, BrutalBadge, BrutalModal, cn } from '../components/ui/BrutalComponents';
import { ArrowUpRight, ArrowDownRight, Activity, Wallet, Sparkles, Download, Upload, FileSpreadsheet, Database, ChevronDown, Plus, Repeat, Target, AlertTriangle, Cloud, CloudOff, RefreshCw, CheckCircle, XCircle } from 'lucide-react';
import { analyzeSpending } from '../services/aiService';
import { AIInsight, TransactionType, Recorrencia } from '../types';
import { useTransactions } from '../contexts/TransactionsContext';
import { usePatrimonio } from '../contexts/PatrimonioContext';
import { useRecorrencias } from '../contexts/RecorrenciasContext';
import { useOrcamentos } from '../contexts/OrcamentosContext';
import { AddTransactionModal } from '../components/TransactionFormModal';
import { PatrimonioCard } from '../components/PatrimonioCard';
import { downloadCSV, downloadSQLiteBackup, selectFile, readFileAsText, readFileAsArrayBuffer, parseCSV } from '../services/exportService';
import { exportDatabase, importDatabase, importTransactions } from '../services/databaseService';
import { formatCurrency, formatDate } from '../utils/formatters';
import { 
    requestAccessToken, 
    isConnected, 
    disconnect, 
    getUserEmail, 
    syncOnStartup, 
    forceUpload, 
    forceDownload, 
    getLastSyncAt,
    initSession,
    SyncStatus,
    SyncResult 
} from '../services/syncService';

export const Dashboard = () => {
    const { transactions, loading, getTotalIncome, getTotalExpenses, getBalance, refreshTransactions } = useTransactions();
    const { patrimonio, refreshPatrimonio } = usePatrimonio();
    const { getUpcoming, processRecorrencias } = useRecorrencias();
    const { alerts } = useOrcamentos();
    const [upcomingRecorrencias, setUpcomingRecorrencias] = useState<{ recorrencia: Recorrencia; nextDate: string }[]>([]);
    const [insights, setInsights] = useState<AIInsight[]>([]);
    const [loadingInsight, setLoadingInsight] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDownloadOpen, setIsDownloadOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const downloadRef = useRef<HTMLDivElement>(null);
    const importRef = useRef<HTMLDivElement>(null);
    const syncRef = useRef<HTMLDivElement>(null);

    // Sync state
    const [syncStatus, setSyncStatus] = useState<SyncStatus>('disconnected');
    const [syncMessage, setSyncMessage] = useState<string | null>(null);
    const [userEmail, setUserEmail] = useState<string | null>(null);
    const [lastSyncAt, setLastSyncAt] = useState<string | null>(getLastSyncAt());
    const [showConflictModal, setShowConflictModal] = useState(false);
    const [isSyncOpen, setIsSyncOpen] = useState(false);

    // Fecha dropdowns ao clicar fora
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (downloadRef.current && !downloadRef.current.contains(event.target as Node)) {
                setIsDownloadOpen(false);
            }
            if (importRef.current && !importRef.current.contains(event.target as Node)) {
                setIsImportOpen(false);
            }
            if (syncRef.current && !syncRef.current.contains(event.target as Node)) {
                setIsSyncOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Limpa mensagem de status após 5 segundos
    useEffect(() => {
        if (importStatus) {
            const timer = setTimeout(() => setImportStatus(null), 5000);
            return () => clearTimeout(timer);
        }
    }, [importStatus]);

    // Inicializa dashboard: sync primeiro, depois processa recorrências
    useEffect(() => {
        const initDashboard = async () => {
            // 1. PRIMEIRO: Executar sync (pode substituir o DB inteiro)
            try {
                const session = initSession();
                
                if (session.connected) {
                    setSyncStatus('connected');
                    setUserEmail(session.email || null);
                    
                    try {
                        setSyncStatus('syncing');
                        const result = await syncOnStartup();
                        
                        if (result.action === 'conflict') {
                            setSyncStatus('conflict');
                            setSyncMessage(result.message);
                            setShowConflictModal(true);
                        } else if (result.action === 'downloaded') {
                            await refreshTransactions();
                            await refreshPatrimonio();
                            setSyncStatus('success');
                            setSyncMessage(result.message);
                            setLastSyncAt(getLastSyncAt());
                        } else {
                            setSyncStatus('success');
                            setSyncMessage(result.message);
                            setLastSyncAt(getLastSyncAt());
                        }
                    } catch (error) {
                        console.error('Erro no auto-sync:', error);
                        setSyncStatus('error');
                        setSyncMessage('Erro ao sincronizar.');
                    }
                }
            } catch (error) {
                console.error('Erro ao inicializar sync:', error);
            }

            // 2. DEPOIS: Processar recorrências (com banco atualizado pelo sync)
            try {
                await processRecorrencias();
                await refreshTransactions();
                const upcoming = await getUpcoming();
                setUpcomingRecorrencias(upcoming.slice(0, 5));
            } catch (error) {
                console.error('Erro ao carregar recorrencias:', error);
            }
        };
        initDashboard();
    }, []);

    const handleDownloadCSV = () => {
        downloadCSV(transactions);
        setIsDownloadOpen(false);
    };

    const handleDownloadSQLite = async () => {
        const data = await exportDatabase();
        downloadSQLiteBackup(data);
        setIsDownloadOpen(false);
    };

    const handleImportCSV = async () => {
        setIsImportOpen(false);
        try {
            const file = await selectFile('.csv');
            if (!file) return;
            
            const content = await readFileAsText(file);
            const parsedTransactions = parseCSV(content);
            
            if (parsedTransactions.length === 0) {
                setImportStatus({ type: 'error', message: 'Nenhuma transação válida encontrada no arquivo.' });
                return;
            }
            
            const count = await importTransactions(parsedTransactions);
            await refreshTransactions();
            setImportStatus({ type: 'success', message: `${count} transações importadas com sucesso!` });
        } catch (error) {
            console.error('Erro ao importar CSV:', error);
            setImportStatus({ type: 'error', message: 'Erro ao importar arquivo CSV.' });
        }
    };

    const handleImportSQLite = async () => {
        setIsImportOpen(false);
        
        if (!confirm('Atenção: Isso irá substituir TODOS os dados atuais. Deseja continuar?')) {
            return;
        }
        
        try {
            const file = await selectFile('.db,.sqlite,.sqlite3');
            if (!file) return;
            
            const data = await readFileAsArrayBuffer(file);
            await importDatabase(data);
            await refreshTransactions();
            await refreshPatrimonio();
            setImportStatus({ type: 'success', message: 'Backup restaurado com sucesso!' });
        } catch (error) {
            console.error('Erro ao importar SQLite:', error);
            setImportStatus({ type: 'error', message: 'Erro ao restaurar backup. Arquivo inválido?' });
        }
    };

    const handleGenerateInsight = async () => {
        setLoadingInsight(true);
        const result = await analyzeSpending({ maxWords: 60 });
        setInsights(result);
        setLoadingInsight(false);
    };

    // Sync handlers
    const handleConnect = async () => {
        try {
            setSyncStatus('connecting');
            await requestAccessToken();
            const email = await getUserEmail();
            setUserEmail(email);
            setSyncStatus('connected');
            
            // Executar sync após conectar
            setSyncStatus('syncing');
            const result = await syncOnStartup();
            
            if (result.action === 'conflict') {
                setSyncStatus('conflict');
                setSyncMessage(result.message);
                setShowConflictModal(true);
            } else {
                if (result.action === 'downloaded') {
                    await refreshTransactions();
                    await refreshPatrimonio();
                }
                setSyncStatus('success');
                setSyncMessage(result.message);
                setLastSyncAt(getLastSyncAt());
            }
        } catch (error) {
            console.error('Erro ao conectar:', error);
            setSyncStatus('error');
            setSyncMessage('Erro ao conectar com Google.');
        }
    };

    const handleDisconnect = () => {
        disconnect();
        setSyncStatus('disconnected');
        setUserEmail(null);
        setSyncMessage(null);
    };

    const handleForceUpload = async () => {
        try {
            setSyncStatus('syncing');
            await forceUpload();
            setSyncStatus('success');
            setSyncMessage('Backup enviado para o Drive.');
            setLastSyncAt(getLastSyncAt());
            setShowConflictModal(false);
        } catch (error) {
            console.error('Erro ao fazer upload:', error);
            setSyncStatus('error');
            setSyncMessage('Erro ao enviar backup.');
        }
    };

    const handleForceDownload = async () => {
        try {
            setSyncStatus('syncing');
            await forceDownload();
            await refreshTransactions();
            await refreshPatrimonio();
            setSyncStatus('success');
            setSyncMessage('Dados restaurados da nuvem.');
            setLastSyncAt(getLastSyncAt());
            setShowConflictModal(false);
        } catch (error) {
            console.error('Erro ao restaurar:', error);
            setSyncStatus('error');
            setSyncMessage('Erro ao restaurar backup.');
        }
    };

    const handleManualSync = async () => {
        if (!isConnected()) return;
        
        try {
            setSyncStatus('syncing');
            const result = await syncOnStartup();
            
            if (result.action === 'conflict') {
                setSyncStatus('conflict');
                setSyncMessage(result.message);
                setShowConflictModal(true);
            } else {
                if (result.action === 'downloaded') {
                    await refreshTransactions();
                    await refreshPatrimonio();
                }
                setSyncStatus('success');
                setSyncMessage(result.message);
                setLastSyncAt(getLastSyncAt());
            }
        } catch (error) {
            console.error('Erro no sync manual:', error);
            setSyncStatus('error');
            setSyncMessage('Erro ao sincronizar.');
        }
    };

    const totalIncome = getTotalIncome();
    const totalExpenses = getTotalExpenses();
    const balance = getBalance();

    // Get last 5 transactions for display
    const recentTransactions = transactions.slice(0, 5);

    return (
        <div className="space-y-8">
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b-3 border-brutal-border pb-6 bg-white/80 backdrop-blur-sm p-4 -mx-4 md:mx-0 md:bg-transparent md:p-0 relative z-20">
                <div>
                    <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter mb-2">Painel</h2>
                </div>
                <div className="w-full overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0 md:w-auto md:overflow-visible">
                <div className="inline-flex gap-4 min-w-max">
                    {/* Download Dropdown */}
                    <div className="relative" ref={downloadRef}>
                        <BrutalButton 
                            variant="outline" 
                            onClick={() => setIsDownloadOpen(!isDownloadOpen)}
                            className="flex items-center gap-2"
                        >
                            <Download size={16} />
                            <span>Baixar</span>
                            <ChevronDown size={16} className={cn("transition-transform", isDownloadOpen && "rotate-180")} />
                        </BrutalButton>
                        
                        {isDownloadOpen && (
                            <div className="absolute right-0 top-full mt-2 bg-white border-3 border-brutal-border shadow-hard z-[100] min-w-[200px]">
                                <button
                                    onClick={handleDownloadCSV}
                                    disabled={transactions.length === 0}
                                    className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors border-b-3 border-brutal-border disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <FileSpreadsheet size={18} />
                                    <div className="text-left">
                                        <div>Transações (CSV)</div>
                                        <div className="text-xs font-normal normal-case opacity-70">Abre no Excel</div>
                                    </div>
                                </button>
                                <button
                                    onClick={handleDownloadSQLite}
                                    className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Database size={18} />
                                    <div className="text-left">
                                        <div>Backup (.db)</div>
                                        <div className="text-xs font-normal normal-case opacity-70">Banco completo</div>
                                    </div>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Import Dropdown */}
                    <div className="relative" ref={importRef}>
                        <BrutalButton 
                            variant="outline" 
                            onClick={() => setIsImportOpen(!isImportOpen)}
                            className="flex items-center gap-2"
                        >
                            <Upload size={16} />
                            <span>Importar</span>
                            <ChevronDown size={16} className={cn("transition-transform", isImportOpen && "rotate-180")} />
                        </BrutalButton>
                        
                        {isImportOpen && (
                            <div className="absolute right-0 top-full mt-2 bg-white border-3 border-brutal-border shadow-hard z-[100] min-w-[220px]">
                                <button
                                    onClick={handleImportCSV}
                                    className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors border-b-3 border-brutal-border"
                                >
                                    <FileSpreadsheet size={18} />
                                    <div className="text-left">
                                        <div>Transações (CSV)</div>
                                        <div className="text-xs font-normal normal-case opacity-70">Adiciona aos dados</div>
                                    </div>
                                </button>
                                <button
                                    onClick={handleImportSQLite}
                                    className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors"
                                >
                                    <Database size={18} />
                                    <div className="text-left">
                                        <div>Restaurar Backup</div>
                                        <div className="text-xs font-normal normal-case opacity-70">Substitui tudo</div>
                                    </div>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sync Dropdown */}
                    <div className="relative" ref={syncRef}>
                        <BrutalButton 
                            variant="outline" 
                            onClick={() => setIsSyncOpen(!isSyncOpen)}
                            className={cn(
                                "flex items-center gap-2",
                                syncStatus === 'syncing' && "animate-pulse"
                            )}
                        >
                            {syncStatus === 'disconnected' ? (
                                <CloudOff size={16} className="text-gray-400" />
                            ) : syncStatus === 'syncing' ? (
                                <RefreshCw size={16} className="animate-spin text-blue-500" />
                            ) : syncStatus === 'error' ? (
                                <Cloud size={16} className="text-red-500" />
                            ) : (
                                <Cloud size={16} className="text-blue-500" />
                            )}
                            <span>Sync</span>
                            <ChevronDown size={16} className={cn("transition-transform", isSyncOpen && "rotate-180")} />
                        </BrutalButton>
                        
                        {isSyncOpen && (
                            <div className="absolute right-0 top-full mt-2 bg-white border-3 border-brutal-border shadow-hard z-[100] min-w-[260px]">
                                {syncStatus === 'disconnected' ? (
                                    <button
                                        onClick={() => { handleConnect(); setIsSyncOpen(false); }}
                                        className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-blue-50 transition-colors text-blue-600"
                                    >
                                        <Cloud size={18} />
                                        <div className="text-left">
                                            <div>Conectar Google</div>
                                            <div className="text-xs font-normal normal-case opacity-70">Sincronizar com Drive</div>
                                        </div>
                                    </button>
                                ) : (
                                    <>
                                        {/* Header com status */}
                                        <div className="px-4 py-3 bg-brutal-muted border-b-3 border-brutal-border">
                                            <p className="font-bold text-xs uppercase tracking-wider text-gray-500">Conectado</p>
                                            {userEmail && <p className="font-mono text-sm truncate">{userEmail}</p>}
                                            {lastSyncAt && (
                                                <p className="font-mono text-xs text-gray-500 mt-1">
                                                    Última sync: {new Date(lastSyncAt).toLocaleString('pt-BR')}
                                                </p>
                                            )}
                                        </div>
                                        
                                        <button
                                            onClick={() => { handleManualSync(); setIsSyncOpen(false); }}
                                            disabled={syncStatus === 'syncing'}
                                            className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors border-b-3 border-brutal-border disabled:opacity-50"
                                        >
                                            <RefreshCw size={18} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
                                            <div className="text-left">
                                                <div>Sincronizar Agora</div>
                                                <div className="text-xs font-normal normal-case opacity-70">Verificar alterações</div>
                                            </div>
                                        </button>
                                        
                                        <button
                                            onClick={() => { handleForceUpload(); setIsSyncOpen(false); }}
                                            disabled={syncStatus === 'syncing'}
                                            className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors border-b-3 border-brutal-border disabled:opacity-50"
                                        >
                                            <Upload size={18} />
                                            <div className="text-left">
                                                <div>Enviar para Nuvem</div>
                                                <div className="text-xs font-normal normal-case opacity-70">Sobrescrever remoto</div>
                                            </div>
                                        </button>
                                        
                                        <button
                                            onClick={() => { handleForceDownload(); setIsSyncOpen(false); }}
                                            disabled={syncStatus === 'syncing'}
                                            className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-brutal-muted transition-colors border-b-3 border-brutal-border disabled:opacity-50"
                                        >
                                            <Download size={18} />
                                            <div className="text-left">
                                                <div>Restaurar da Nuvem</div>
                                                <div className="text-xs font-normal normal-case opacity-70">Sobrescrever local</div>
                                            </div>
                                        </button>
                                        
                                        <button
                                            onClick={() => { handleDisconnect(); setIsSyncOpen(false); }}
                                            className="w-full flex items-center gap-3 px-4 py-3 font-bold text-sm uppercase hover:bg-red-50 transition-colors text-red-600"
                                        >
                                            <CloudOff size={18} />
                                            <div className="text-left">
                                                <div>Desconectar</div>
                                                <div className="text-xs font-normal normal-case opacity-70">Sair da conta Google</div>
                                            </div>
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    <BrutalButton onClick={() => setIsModalOpen(true)}>
                        <Plus size={16} className="inline mr-2" />
                        Nova Transação
                    </BrutalButton>
                </div>
                </div>
            </header>

            {/* Import Status Feedback */}
            {importStatus && (
                <div className={cn(
                    "border-3 border-brutal-border p-4 font-bold uppercase text-sm flex items-center justify-between",
                    importStatus.type === 'success' ? "bg-brutal-positive text-white" : "bg-red-500 text-white"
                )}>
                    <span>{importStatus.message}</span>
                    <button onClick={() => setImportStatus(null)} className="hover:opacity-70">✕</button>
                </div>
            )}

            {/* Patrimonio Card */}
            <PatrimonioCard />

            {/* Conflict Modal */}
            <BrutalModal
                isOpen={showConflictModal}
                onClose={() => setShowConflictModal(false)}
                title="Conflito de Sincronização"
            >
                <div className="space-y-4">
                    <p className="font-mono text-sm">
                        Há alterações tanto locais quanto na nuvem. O que deseja fazer?
                    </p>
                    <div className="flex flex-col gap-3">
                        <button
                            onClick={handleForceDownload}
                            className="bg-blue-500 text-white font-bold uppercase px-6 py-3 border-3 border-black shadow-hard hover:bg-blue-600 transition-colors flex items-center justify-center gap-2"
                        >
                            <Download size={18} />
                            Usar versão da nuvem (sobrescrever local)
                        </button>
                        <button
                            onClick={handleForceUpload}
                            className="bg-white font-bold uppercase px-6 py-3 border-3 border-black shadow-hard hover:bg-brutal-muted transition-colors flex items-center justify-center gap-2"
                        >
                            <Upload size={18} />
                            Manter versão local (sobrescrever nuvem)
                        </button>
                        <button
                            onClick={() => setShowConflictModal(false)}
                            className="text-gray-500 font-bold uppercase px-6 py-2 hover:text-black transition-colors"
                        >
                            Cancelar
                        </button>
                    </div>
                </div>
            </BrutalModal>

            {/* AI Insight Section */}
            <section className="bg-black text-white p-6 md:p-8 shadow-hard border-3 border-transparent relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:opacity-40 transition-opacity">
                    <Sparkles size={120} strokeWidth={1} />
                </div>
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                        <Sparkles className="text-white animate-spin-slow" />
                        <h3 className="text-xl font-bold uppercase tracking-widest text-white">Inteligência Artificial</h3>
                    </div>
                    {insights.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                            {insights.slice(0, 3).map((insight, index) => (
                                <div key={`${insight.type}-${index}`} className="bg-white text-black border-3 border-brutal-border shadow-hard p-4">
                                    <div className="flex items-center justify-between mb-3">
                                        <span className="text-xs font-black uppercase tracking-widest">{insight.title}</span>
                                        <BrutalBadge
                                            text={
                                                insight.type === 'cashflow'
                                                    ? 'Fluxo de Caixa'
                                                    : insight.type === 'anomaly'
                                                        ? 'Anomalia'
                                                        : insight.type === 'education'
                                                            ? 'Dica'
                                                            : 'Geral'
                                            }
                                            type={insight.type === 'anomaly' ? 'danger' : insight.type === 'cashflow' ? 'success' : 'neutral'}
                                        />
                                    </div>
                                    <p className="text-sm font-mono leading-relaxed">{insight.message}</p>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="font-mono text-sm opacity-80 mb-6 max-w-2xl">
                            Pronto para analisar seus padrões de gastos? Nosso modelo brutal irá julgar suas decisões financeiras.
                        </p>
                    )}
                    <button 
                        onClick={handleGenerateInsight}
                        disabled={loadingInsight || transactions.length === 0}
                        className="bg-white text-black font-bold uppercase px-6 py-2 hover:bg-brutal-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm border-2 border-transparent hover:border-black"
                    >
                        {loadingInsight ? "Processando..." : "Analisar Gastos"}
                        {!loadingInsight && <span className="text-lg">-&gt;</span>}
                    </button>
                </div>
            </section>

            {/* Quick Widgets: Alerts and Upcoming */}
            {(alerts.length > 0 || upcomingRecorrencias.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Budget Alerts */}
                    {alerts.length > 0 && (
                        <div className="bg-yellow-100 border-3 border-black p-4 shadow-hard">
                            <div className="flex items-center gap-2 mb-3">
                                <AlertTriangle size={20} />
                                <h3 className="font-black uppercase text-lg">Alertas de Orçamento</h3>
                            </div>
                            <ul className="space-y-2 font-mono text-sm">
                                {alerts.slice(0, 3).map((a) => (
                                    <li key={a.id} className="flex justify-between items-center">
                                        <span className="font-bold">{a.category}</span>
                                        <span className={a.isOverBudget ? 'text-black font-bold' : 'text-yellow-700'}>
                                            {a.isOverBudget ? 'Estourado!' : `${Math.round(a.percentUsed * 100)}%`}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                            <Link
                                to="/orcamentos"
                                className="inline-block mt-3 font-bold uppercase text-xs underline decoration-2 underline-offset-4 hover:bg-black hover:text-white px-2 py-1 transition-colors"
                            >
                                Ver Orçamentos
                            </Link>
                        </div>
                    )}

                    {/* Upcoming Recorrencias */}
                    {upcomingRecorrencias.length > 0 && (
                        <div className="bg-white border-3 border-brutal-border p-4 shadow-hard">
                            <div className="flex items-center gap-2 mb-3">
                                <Repeat size={20} />
                                <h3 className="font-black uppercase text-lg">Próximas Recorrências</h3>
                            </div>
                            <ul className="space-y-2 font-mono text-sm">
                                {upcomingRecorrencias.map(({ recorrencia: r, nextDate }) => (
                                    <li key={r.id} className="flex justify-between items-center">
                                        <span className="font-bold truncate mr-2">{r.description}</span>
                                        <span className="text-gray-500 whitespace-nowrap">{formatDate(nextDate)}</span>
                                    </li>
                                ))}
                            </ul>
                            <Link
                                to="/recorrencias"
                                className="inline-block mt-3 font-bold uppercase text-xs underline decoration-2 underline-offset-4 hover:bg-black hover:text-white px-2 py-1 transition-colors"
                            >
                                Ver Recorrências
                            </Link>
                        </div>
                    )}
                </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <BrutalCard className="bg-brutal-muted" title="Saldo Total">
                    <div className="flex items-baseline justify-between">
                        <Wallet className="w-8 h-8 opacity-50" />
                        {balance >= 0 ? (
                            <span className="text-xs font-bold bg-brutal-positive text-white px-2 py-1">POSITIVO</span>
                        ) : (
                            <span className="text-xs font-bold bg-black text-white px-2 py-1">NEGATIVO</span>
                        )}
                    </div>
                    <div className="mt-4">
                        <p className={cn("text-4xl md:text-5xl font-black tracking-tighter", balance >= 0 ? "text-brutal-positive" : "text-black")}>
                            R$ {formatCurrency(Math.abs(balance))}
                        </p>
                        <p className="text-xs font-mono font-bold mt-2 opacity-80 uppercase">Fundos Disponíveis</p>
                    </div>
                </BrutalCard>

                <BrutalCard title="Entradas (Total)">
                    <div className="flex items-center justify-between text-brutal-positive mb-4">
                        <ArrowDownRight size={32} />
                        <Activity size={24} />
                    </div>
                    <p className="text-4xl font-black tracking-tighter text-brutal-positive">R$ {formatCurrency(totalIncome)}</p>
                </BrutalCard>

                <BrutalCard title="Saídas (Total)">
                    <div className="flex items-center justify-between text-black mb-4">
                        <ArrowUpRight size={32} />
                        <Activity size={24} />
                    </div>
                    <p className="text-4xl font-black tracking-tighter">R$ {formatCurrency(totalExpenses)}</p>
                </BrutalCard>
            </div>

            {/* Recent Transactions */}
            <BrutalCard title="Últimas Transações" noPadding>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-brutal-muted text-xs font-black uppercase tracking-widest border-b-3 border-brutal-border">
                                <th className="p-4 border-r-3 border-brutal-border w-32">Data</th>
                                <th className="p-4 border-r-3 border-brutal-border">Categoria</th>
                                <th className="p-4 border-r-3 border-brutal-border">Descrição</th>
                                <th className="p-4 text-right">Valor</th>
                            </tr>
                        </thead>
                        <tbody className="font-mono text-sm">
                            {loading ? (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center font-bold uppercase">
                                        Carregando...
                                    </td>
                                </tr>
                            ) : recentTransactions.length === 0 ? (
                                <tr>
                                    <td colSpan={4} className="p-8 text-center font-bold uppercase text-gray-500">
                                        Nenhuma transação encontrada. Adicione sua primeira transação!
                                    </td>
                                </tr>
                            ) : (
                                recentTransactions.map((t) => (
                                    <tr key={t.id} className="border-b-3 border-brutal-border last:border-b-0 hover:bg-brutal-muted transition-colors">
                                        <td className="p-4 border-r-3 border-brutal-border font-bold">{formatDate(t.date)}</td>
                                        <td className="p-4 border-r-3 border-brutal-border">
                                            <BrutalBadge text={t.category} />
                                        </td>
                                        <td className="p-4 border-r-3 border-brutal-border font-bold uppercase">{t.description}</td>
                                        <td className={cn("p-4 text-right font-bold text-lg", t.type === TransactionType.INCOME ? "text-brutal-positive" : "text-black")}>
                                            {t.type === TransactionType.INCOME ? '+' : '-'}
                                            R$ {t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="p-4 border-t-3 border-brutal-border flex justify-center">
                    <Link to="/transactions" className="font-bold uppercase text-xs underline decoration-2 underline-offset-4 hover:bg-black hover:text-white px-2 py-1 transition-colors">Ver Todos Dados</Link>
                </div>
            </BrutalCard>

            {/* Add Transaction Modal */}
            <AddTransactionModal 
                isOpen={isModalOpen} 
                onClose={() => setIsModalOpen(false)} 
            />
        </div>
    );
};
