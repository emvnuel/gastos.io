import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { BrutalCard, BrutalButton, BrutalBadge, cn } from '../components/ui/BrutalComponents';
import { ArrowUpRight, ArrowDownRight, Activity, Wallet, Sparkles, Download, Upload, FileSpreadsheet, Database, ChevronDown, Plus, Repeat, Target, AlertTriangle } from 'lucide-react';
import { analyzeSpending } from '../services/aiService';
import { TransactionType, Recorrencia } from '../types';
import { useTransactions } from '../contexts/TransactionsContext';
import { usePatrimonio } from '../contexts/PatrimonioContext';
import { useRecorrencias } from '../contexts/RecorrenciasContext';
import { useOrcamentos } from '../contexts/OrcamentosContext';
import { AddTransactionModal } from '../components/TransactionFormModal';
import { PatrimonioCard } from '../components/PatrimonioCard';
import { downloadCSV, downloadSQLiteBackup, selectFile, readFileAsText, readFileAsArrayBuffer, parseCSV } from '../services/exportService';
import { exportDatabase, importDatabase, importTransactions } from '../services/databaseService';
import { formatCurrency, formatDate } from '../utils/formatters';

export const Dashboard = () => {
    const { transactions, loading, getTotalIncome, getTotalExpenses, getBalance, refreshTransactions } = useTransactions();
    const { patrimonio, refreshPatrimonio } = usePatrimonio();
    const { getUpcoming, processRecorrencias } = useRecorrencias();
    const { alerts } = useOrcamentos();
    const [upcomingRecorrencias, setUpcomingRecorrencias] = useState<{ recorrencia: Recorrencia; nextDate: string }[]>([]);
    const [insight, setInsight] = useState<string | null>(null);
    const [loadingInsight, setLoadingInsight] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isDownloadOpen, setIsDownloadOpen] = useState(false);
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const downloadRef = useRef<HTMLDivElement>(null);
    const importRef = useRef<HTMLDivElement>(null);

    // Fecha dropdowns ao clicar fora
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (downloadRef.current && !downloadRef.current.contains(event.target as Node)) {
                setIsDownloadOpen(false);
            }
            if (importRef.current && !importRef.current.contains(event.target as Node)) {
                setIsImportOpen(false);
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

    // Carrega próximas recorrências e processa automaticamente
    useEffect(() => {
        const loadRecorrencias = async () => {
            try {
                // Processa recorrências pendentes ao carregar o dashboard
                await processRecorrencias();
                await refreshTransactions();
                // Carrega próximas recorrências
                const upcoming = await getUpcoming();
                setUpcomingRecorrencias(upcoming.slice(0, 5));
            } catch (error) {
                console.error('Erro ao carregar recorrencias:', error);
            }
        };
        loadRecorrencias();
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
                setImportStatus({ type: 'error', message: 'Nenhuma transacao valida encontrada no arquivo.' });
                return;
            }
            
            const count = await importTransactions(parsedTransactions);
            await refreshTransactions();
            setImportStatus({ type: 'success', message: `${count} transacoes importadas com sucesso!` });
        } catch (error) {
            console.error('Erro ao importar CSV:', error);
            setImportStatus({ type: 'error', message: 'Erro ao importar arquivo CSV.' });
        }
    };

    const handleImportSQLite = async () => {
        setIsImportOpen(false);
        
        if (!confirm('Atenção: Isso ira substituir TODOS os dados atuais. Deseja continuar?')) {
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
            setImportStatus({ type: 'error', message: 'Erro ao restaurar backup. Arquivo invalido?' });
        }
    };

    const handleGenerateInsight = async () => {
        setLoadingInsight(true);
        const result = await analyzeSpending({ maxWords: 100 });
        setInsight(result);
        setLoadingInsight(false);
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
                <div className="flex gap-4">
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
                                        <div>Transacoes (CSV)</div>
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
                                        <div>Transacoes (CSV)</div>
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

                    <BrutalButton onClick={() => setIsModalOpen(true)}>
                        <Plus size={16} className="inline mr-2" />
                        Nova Transação
                    </BrutalButton>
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

            {/* AI Insight Section */}
            <section className="bg-black text-white p-6 md:p-8 shadow-hard border-3 border-transparent relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-20 group-hover:opacity-40 transition-opacity">
                    <Sparkles size={120} strokeWidth={1} />
                </div>
                <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-4">
                        <Sparkles className="text-white animate-spin-slow" />
                        <h3 className="text-xl font-bold uppercase tracking-widest text-white">Inteligencia Artificial</h3>
                    </div>
                    {insight ? (
                        <div className="font-mono text-lg md:text-xl border-l-4 border-white pl-4 py-2 bg-white/10 mb-4">
                            "{insight}"
                        </div>
                    ) : (
                        <p className="font-mono text-sm opacity-80 mb-6 max-w-2xl">
                            Pronto para analisar seus padroes de gastos? Nosso modelo brutal ira julgar suas decisoes financeiras.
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
                                <h3 className="font-black uppercase text-lg">Alertas de Orcamento</h3>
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
                                Ver Orcamentos
                            </Link>
                        </div>
                    )}

                    {/* Upcoming Recorrencias */}
                    {upcomingRecorrencias.length > 0 && (
                        <div className="bg-white border-3 border-brutal-border p-4 shadow-hard">
                            <div className="flex items-center gap-2 mb-3">
                                <Repeat size={20} />
                                <h3 className="font-black uppercase text-lg">Proximas Recorrencias</h3>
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
                                Ver Recorrencias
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
                        <p className="text-xs font-mono font-bold mt-2 opacity-80 uppercase">Fundos Disponiveis</p>
                    </div>
                </BrutalCard>

                <BrutalCard title="Entradas (Total)">
                    <div className="flex items-center justify-between text-brutal-positive mb-4">
                        <ArrowDownRight size={32} />
                        <Activity size={24} />
                    </div>
                    <p className="text-4xl font-black tracking-tighter text-brutal-positive">R$ {formatCurrency(totalIncome)}</p>
                </BrutalCard>

                <BrutalCard title="Saidas (Total)">
                    <div className="flex items-center justify-between text-black mb-4">
                        <ArrowUpRight size={32} />
                        <Activity size={24} />
                    </div>
                    <p className="text-4xl font-black tracking-tighter">R$ {formatCurrency(totalExpenses)}</p>
                </BrutalCard>
            </div>

            {/* Recent Transactions */}
            <BrutalCard title="Ultimas Transacoes" noPadding>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-brutal-muted text-xs font-black uppercase tracking-widest border-b-3 border-brutal-border">
                                <th className="p-4 border-r-3 border-brutal-border w-32">Data</th>
                                <th className="p-4 border-r-3 border-brutal-border">Categoria</th>
                                <th className="p-4 border-r-3 border-brutal-border">Descricao</th>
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
                                        Nenhuma transacao encontrada. Adicione sua primeira transacao!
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
