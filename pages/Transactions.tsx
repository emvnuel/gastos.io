import React, { useState, useMemo } from 'react';
import { BrutalCard, BrutalInput, BrutalButton, BrutalSelect } from '../components/ui/BrutalComponents';
import { Search, Filter, Trash2, Plus, Upload, Pencil, CalendarDays, List, Copy } from 'lucide-react';
import { useTransactions } from '../contexts/TransactionsContext';
import { useCategorias } from '../contexts/CategoriasContext';
import { Transaction, TransactionType } from '../types';
import { AddTransactionModal, EditTransactionModal, CloneTransactionModal } from '../components/TransactionFormModal';
import { ImportPDFModal } from '../components/ImportPDFModal';
import { formatDate, formatCurrency } from '../utils/formatters';

type FilterType = 'all' | 'income' | 'expense';

interface TransactionGroup {
    date: string;
    formattedDate: string;
    dayOfWeek: string;
    cumulativeBalance: number;
    transactions: Transaction[];
}

const compareTransactionsByDateTimeDesc = (a: Transaction, b: Transaction): number => {
    const dateComparison = b.date.localeCompare(a.date);
    if (dateComparison !== 0) return dateComparison;

    const aHasTime = Boolean(a.time);
    const bHasTime = Boolean(b.time);

    if (aHasTime !== bHasTime) return aHasTime ? -1 : 1;
    if (aHasTime && bHasTime) return b.time!.localeCompare(a.time!);
    return 0;
};

const compareTransactionsByDateTimeAsc = (a: Transaction, b: Transaction): number => {
    const dateComparison = a.date.localeCompare(b.date);
    if (dateComparison !== 0) return dateComparison;

    const aHasTime = Boolean(a.time);
    const bHasTime = Boolean(b.time);

    if (aHasTime !== bHasTime) return aHasTime ? -1 : 1;
    if (aHasTime && bHasTime) return a.time!.localeCompare(b.time!);
    return 0;
};

export const Transactions = () => {
    const { transactions, loading, deleteTransaction } = useTransactions();
    const { getByType } = useCategorias();
    const [searchTerm, setSearchTerm] = useState('');
    const [filter, setFilter] = useState<FilterType>('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [isCloneModalOpen, setIsCloneModalOpen] = useState(false);
    const [cloningTransaction, setCloningTransaction] = useState<Transaction | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [selectedMonth, setSelectedMonth] = useState<string>('all');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');
    const [showDailyBalance, setShowDailyBalance] = useState(false);

    // Extrair meses únicos das transações
    const monthOptions = React.useMemo(() => {
        const monthsSet = new Map<string, string>();
        
        transactions.forEach((t) => {
            // Adiciona T12:00:00 para evitar problemas de fuso horário
            const date = new Date(`${t.date}T12:00:00`);
            const year = date.getFullYear();
            const month = date.getMonth();
            const key = `${year}-${String(month + 1).padStart(2, '0')}`;
            
            if (!monthsSet.has(key)) {
                const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                // Capitalizar primeira letra
                const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1);
                monthsSet.set(key, capitalizedLabel);
            }
        });

        // Ordenar do mais recente para o mais antigo
        const sortedMonths = Array.from(monthsSet.entries())
            .sort((a, b) => b[0].localeCompare(a[0]))
            .map(([value, label]) => ({ value, label }));

        return [{ value: 'all', label: 'Todos os meses' }, ...sortedMonths];
    }, [transactions]);

    // Criar opções de categoria baseado no tipo de filtro selecionado
    const categoryOptions = useMemo(() => {
        // Get dynamic categories
        const expenseCategories = getByType(TransactionType.EXPENSE, { includeInactive: true })
            .map(c => ({ value: c.name, label: c.name }));
        const incomeCategories = getByType(TransactionType.INCOME, { includeInactive: true })
            .map(c => ({ value: c.name, label: c.name }));

        let categories: { value: string; label: string }[] = [];

        if (filter === 'expense') {
            categories = expenseCategories;
        } else if (filter === 'income') {
            categories = incomeCategories;
        } else {
            // Quando "all", combinar categorias removendo duplicatas
            // Also include categories that appear in transactions but may be inactive
            const allCategories = [...expenseCategories, ...incomeCategories];
            const uniqueCategories = new Map<string, string>();
            allCategories.forEach(c => uniqueCategories.set(c.value, c.label));
            
            // Add any categories from transactions that might not be in the list
            transactions.forEach(t => {
                if (!uniqueCategories.has(t.category)) {
                    uniqueCategories.set(t.category, t.category);
                }
            });
            
            categories = Array.from(uniqueCategories.entries()).map(([value, label]) => ({ value, label }));
        }

        return [{ value: 'all', label: 'Todas as categorias' }, ...categories];
    }, [filter, getByType, transactions]);

    const handleFilterChange = (newFilter: FilterType) => {
        setFilter(newFilter);
        setSelectedCategory('all'); // Resetar categoria ao mudar tipo
    };

    const handleEdit = (transaction: Transaction) => {
        setEditingTransaction(transaction);
        setIsEditModalOpen(true);
    };

    const handleCloseEditModal = () => {
        setIsEditModalOpen(false);
        setEditingTransaction(null);
    };

    const handleClone = (transaction: Transaction) => {
        setCloningTransaction(transaction);
        setIsCloneModalOpen(true);
    };

    const handleCloseCloneModal = () => {
        setIsCloneModalOpen(false);
        setCloningTransaction(null);
    };

    const handleDelete = async (id: string) => {
        if (deletingId) return;
        setDeletingId(id);
        try {
            await deleteTransaction(id);
        } catch (error) {
            console.error('Error deleting transaction:', error);
        } finally {
            setDeletingId(null);
        }
    };

    // Filter and sort transactions (most recent first)
    const filteredTransactions = useMemo(() => transactions
        .map((t, index) => ({ t, index }))
        .filter(({ t }) => {
            if (filter === 'income' && t.type !== TransactionType.INCOME) return false;
            if (filter === 'expense' && t.type !== TransactionType.EXPENSE) return false;

            if (selectedMonth !== 'all') {
                const date = new Date(`${t.date}T12:00:00`);
                const transactionMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                if (transactionMonth !== selectedMonth) return false;
            }

            if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;

            if (searchTerm) {
                const search = searchTerm.toLowerCase();
                return (
                    t.description.toLowerCase().includes(search) ||
                    t.category.toLowerCase().includes(search) ||
                    t.id.toLowerCase().includes(search)
                );
            }

            return true;
        })
        .sort((a, b) => {
            const result = compareTransactionsByDateTimeDesc(a.t, b.t);
            if (result !== 0) return result;
            return a.index - b.index;
        })
        .map(({ t }) => t), [transactions, filter, selectedMonth, selectedCategory, searchTerm]);

    // Calcular saldo acumulado por data (baseado em TODAS as transações, não as filtradas)
    const cumulativeBalanceByDate = useMemo(() => {
        const sorted = [...transactions]
            .map((t, index) => ({ t, index }))
            .sort((a, b) => {
                const result = compareTransactionsByDateTimeAsc(a.t, b.t);
                if (result !== 0) return result;
                return a.index - b.index;
            })
            .map(({ t }) => t);
        const balanceMap = new Map<string, number>();
        let cumulative = 0;
        for (const t of sorted) {
            cumulative += t.type === TransactionType.INCOME ? t.amount : -t.amount;
            balanceMap.set(t.date, cumulative);
        }
        return balanceMap;
    }, [transactions]);

    // Agrupar transações filtradas por dia
    const groupedTransactions = useMemo(() => {
        const groups: TransactionGroup[] = [];
        let currentDate = '';
        let currentGroup: TransactionGroup | null = null;

        for (const t of filteredTransactions) {
            if (t.date !== currentDate) {
                currentDate = t.date;
                const dateObj = new Date(`${t.date}T12:00:00`);
                const dayOfWeek = dateObj.toLocaleDateString('pt-BR', { weekday: 'long' });
                currentGroup = {
                    date: t.date,
                    formattedDate: formatDate(t.date),
                    dayOfWeek: dayOfWeek.charAt(0).toUpperCase() + dayOfWeek.slice(1),
                    cumulativeBalance: cumulativeBalanceByDate.get(t.date) ?? 0,
                    transactions: [],
                };
                groups.push(currentGroup);
            }
            currentGroup!.transactions.push(t);
        }
        return groups;
    }, [filteredTransactions, cumulativeBalanceByDate]);

    const filterOptions: { key: FilterType; label: string }[] = [
        { key: 'all', label: 'Todas Transações' },
        { key: 'income', label: 'Apenas Entradas' },
        { key: 'expense', label: 'Apenas Saídas' },
    ];

    const filteredSummary = useMemo(() => {
        let income = 0;
        let expense = 0;
        for (const t of filteredTransactions) {
            if (t.type === TransactionType.INCOME) {
                income += t.amount;
            } else if (t.type === TransactionType.EXPENSE) {
                expense += t.amount;
            }
        }
        return { income, expense, balance: income - expense };
    }, [filteredTransactions]);

    return (
        <div className="space-y-8">
            <header className="border-b-3 border-brutal-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">Transações</h2>
                <div className="flex gap-3">
                    <BrutalButton variant="secondary" onClick={() => setIsImportModalOpen(true)}>
                        <Upload size={16} className="inline mr-2" />
                        Importar Extrato
                    </BrutalButton>
                    <BrutalButton onClick={() => setIsModalOpen(true)}>
                        <Plus size={16} className="inline mr-2" />
                        Nova Transação
                    </BrutalButton>
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-8 space-y-6">
                    <div className="flex gap-4">
                        <div className="flex-1 relative">
                            <BrutalInput 
                                placeholder="BUSCAR TRANSAÇÃO..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <Search className="absolute right-4 top-1/2 -translate-y-1/2 opacity-50" />
                        </div>
                        <button className="bg-white border-3 border-brutal-border p-4 shadow-hard hover:bg-brutal-muted">
                            <Filter />
                        </button>
                        <button 
                            onClick={() => setShowDailyBalance(!showDailyBalance)}
                            className={`border-3 border-brutal-border p-4 shadow-hard transition-colors ${showDailyBalance ? 'bg-black text-white' : 'bg-white hover:bg-brutal-muted'}`}
                            title={showDailyBalance ? 'Visualização em lista' : 'Agrupar por dia com saldo'}
                        >
                            {showDailyBalance ? <List /> : <CalendarDays />}
                        </button>
                    </div>

                    <div className="space-y-4">
                        {loading ? (
                            <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
                                <p className="font-bold uppercase">Carregando...</p>
                            </div>
                        ) : filteredTransactions.length === 0 ? (
                            <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
                                <p className="font-bold uppercase text-gray-500 mb-4">
                                    {searchTerm || filter !== 'all' 
                                        ? 'Nenhuma transação encontrada com esses filtros.' 
                                        : 'Nenhuma transação cadastrada.'}
                                </p>
                                <BrutalButton onClick={() => setIsModalOpen(true)}>
                                    Adicionar Primeira Transação
                                </BrutalButton>
                            </div>
                        ) : showDailyBalance ? (
                            groupedTransactions.map((group) => (
                                <div key={group.date} className="space-y-0">
                                    {/* Cabeçalho do dia com saldo acumulado */}
                                    <div className="bg-brutal-muted border-3 border-brutal-border p-3 flex items-center justify-between shadow-hard">
                                        <div className="flex items-center gap-3">
                                            <span className="font-black uppercase text-sm">{group.formattedDate}</span>
                                            <span className="font-mono text-xs text-gray-500">{group.dayOfWeek}</span>
                                        </div>
                                        <div className="text-right">
                                            <span className="font-mono text-[10px] text-gray-500 uppercase block">Saldo acumulado</span>
                                            <p className={`font-black text-lg font-mono ${group.cumulativeBalance >= 0 ? 'text-brutal-positive' : 'text-black'}`}>
                                                {group.cumulativeBalance < 0 ? '- ' : ''}R$ {formatCurrency(Math.abs(group.cumulativeBalance))}
                                            </p>
                                        </div>
                                    </div>
                                    {/* Transações do dia */}
                                    {group.transactions.map((t) => (
                                        <div 
                                            key={t.id} 
                                            className="bg-white border-3 border-t-0 border-brutal-border p-4 shadow-hard flex flex-col md:flex-row md:items-center justify-between gap-4 hover:translate-x-1 transition-transform group"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`w-12 h-12 border-2 border-brutal-border flex items-center justify-center font-bold text-xs transition-colors ${t.type === TransactionType.EXPENSE ? 'bg-brutal-muted text-black' : 'bg-brutal-positive text-white'}`}>
                                                    {t.type === TransactionType.EXPENSE ? 'SAI' : 'ENT'}
                                                </div>
                                                <div>
                                                    <h4 className="font-bold uppercase text-lg">{t.description}</h4>
                                                    <p className="font-mono text-xs text-gray-500">{formatDate(t.date)} - {t.category}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className="text-right">
                                                    <p className={`font-black text-2xl ${t.type === TransactionType.EXPENSE ? 'text-black' : 'text-brutal-positive'}`}>
                                                        {t.type === TransactionType.EXPENSE ? '-' : '+'} R$ {t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                                    </p>
                                                    <span className="text-xs font-bold uppercase bg-gray-100 text-black px-2 py-1 border border-black">
                                                        {t.type === TransactionType.EXPENSE ? 'Despesa' : 'Receita'}
                                                    </span>
                                                </div>
                                                <button 
                                                    onClick={() => handleClone(t)}
                                                    className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                                                    title="Clonar transação"
                                                >
                                                    <Copy size={18} />
                                                </button>
                                                <button 
                                                    onClick={() => handleEdit(t)}
                                                    className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                                                    title="Editar transação"
                                                >
                                                    <Pencil size={18} />
                                                </button>
                                                <button 
                                                    onClick={() => handleDelete(t.id)}
                                                    disabled={deletingId === t.id}
                                                    className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50"
                                                    title="Excluir transação"
                                                >
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ))
                        ) : (
                            filteredTransactions.map((t) => (
                                <div 
                                    key={t.id} 
                                    className="bg-white border-3 border-brutal-border p-4 shadow-hard flex flex-col md:flex-row md:items-center justify-between gap-4 hover:translate-x-1 transition-transform group"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`w-12 h-12 border-2 border-brutal-border flex items-center justify-center font-bold text-xs transition-colors ${t.type === TransactionType.EXPENSE ? 'bg-brutal-muted text-black' : 'bg-brutal-positive text-white'}`}>
                                            {t.type === TransactionType.EXPENSE ? 'SAI' : 'ENT'}
                                        </div>
                                        <div>
                                            <h4 className="font-bold uppercase text-lg">{t.description}</h4>
                                            <p className="font-mono text-xs text-gray-500">{formatDate(t.date)} - {t.category}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="text-right">
                                            <p className={`font-black text-2xl ${t.type === TransactionType.EXPENSE ? 'text-black' : 'text-brutal-positive'}`}>
                                                {t.type === TransactionType.EXPENSE ? '-' : '+'} R$ {t.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                            </p>
                                            <span className="text-xs font-bold uppercase bg-gray-100 text-black px-2 py-1 border border-black">
                                                {t.type === TransactionType.EXPENSE ? 'Despesa' : 'Receita'}
                                            </span>
                                        </div>
                                        <button 
                                            onClick={() => handleClone(t)}
                                            className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                                            title="Clonar transação"
                                        >
                                            <Copy size={18} />
                                        </button>
                                        <button
                                            onClick={() => handleEdit(t)}
                                            className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                                            title="Editar transação"
                                        >
                                            <Pencil size={18} />
                                        </button>
                                        <button
                                            onClick={() => handleDelete(t.id)}
                                            disabled={deletingId === t.id}
                                            className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50"
                                            title="Excluir transação"
                                        >
                                            <Trash2 size={18} />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                <div className="md:col-span-4 space-y-6">
                    <BrutalCard title="Filtrar Por" className="bg-brutal-muted">
                        <div className="space-y-4">
                            <div>
                                <label className="font-bold uppercase text-xs mb-2 block">Mês</label>
                                <BrutalSelect
                                    options={monthOptions}
                                    value={selectedMonth}
                                    onChange={(e) => setSelectedMonth(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="font-bold uppercase text-xs mb-2 block">Categoria</label>
                                <BrutalSelect
                                    options={categoryOptions}
                                    value={selectedCategory}
                                    onChange={(e) => setSelectedCategory(e.target.value)}
                                />
                            </div>
                            <div className="border-t-2 border-brutal-border pt-4 space-y-3">
                                {filterOptions.map((f) => (
                                    <label 
                                        key={f.key} 
                                        className="flex items-center gap-3 cursor-pointer group"
                                        onClick={() => handleFilterChange(f.key)}
                                    >
                                        <div className={`w-6 h-6 border-3 border-brutal-border flex items-center justify-center ${filter === f.key ? 'bg-black' : 'bg-white'}`}>
                                            {filter === f.key && <div className="w-3 h-3 bg-white" />}
                                        </div>
                                        <span className="font-bold uppercase text-sm group-hover:translate-x-1 transition-transform">{f.label}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    </BrutalCard>
                    
                    <div className="bg-white border-3 border-brutal-border p-6 shadow-hard text-black">
                        <h3 className="font-black uppercase text-2xl mb-2">Resumo Filtrado</h3>
                        <div className="space-y-2 font-mono text-sm">
                            <p>Quantidade: <span className="font-bold">{filteredTransactions.length}</span></p>
                            <p>Entradas: <span className="font-bold text-brutal-positive">
                                R$ {formatCurrency(filteredSummary.income)}
                            </span></p>
                            <p>Saídas: <span className="font-bold">
                                R$ {formatCurrency(filteredSummary.expense)}
                            </span></p>
                            <div className="border-t-2 border-brutal-border pt-2 mt-2">
                                <p>Saldo: <span className={`font-bold ${filteredSummary.balance >= 0 ? 'text-brutal-positive' : 'text-black'}`}>
                                    {filteredSummary.balance < 0 ? '- ' : ''}R$ {formatCurrency(Math.abs(filteredSummary.balance))}
                                </span></p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Add Transaction Modal */}
            <AddTransactionModal 
                isOpen={isModalOpen} 
                onClose={() => setIsModalOpen(false)} 
            />

            {/* Edit Transaction Modal */}
            <EditTransactionModal 
                isOpen={isEditModalOpen} 
                onClose={handleCloseEditModal}
                transaction={editingTransaction}
            />

            {/* Clone Transaction Modal */}
            <CloneTransactionModal 
                isOpen={isCloneModalOpen} 
                onClose={handleCloseCloneModal}
                transaction={cloningTransaction}
            />

            {/* Import PDF Modal */}
            <ImportPDFModal 
                isOpen={isImportModalOpen} 
                onClose={() => setIsImportModalOpen(false)} 
            />
        </div>
    );
};
