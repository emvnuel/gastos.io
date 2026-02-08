import React, { useState, useMemo } from 'react';
import { BrutalCard, BrutalInput, BrutalButton, BrutalSelect } from '../components/ui/BrutalComponents';
import { Search, Filter, Trash2, Plus, Upload, Pencil } from 'lucide-react';
import { useTransactions } from '../contexts/TransactionsContext';
import { useCategorias } from '../contexts/CategoriasContext';
import { Transaction, TransactionType } from '../types';
import { AddTransactionModal, EditTransactionModal } from '../components/TransactionFormModal';
import { ImportPDFModal } from '../components/ImportPDFModal';
import { formatDate } from '../utils/formatters';

type FilterType = 'all' | 'income' | 'expense';

export const Transactions = () => {
    const { transactions, loading, deleteTransaction } = useTransactions();
    const { getByType } = useCategorias();
    const [searchTerm, setSearchTerm] = useState('');
    const [filter, setFilter] = useState<FilterType>('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [selectedMonth, setSelectedMonth] = useState<string>('all');
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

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
    const filteredTransactions = transactions
        .filter((t) => {
            // Filter by type
            if (filter === 'income' && t.type !== TransactionType.INCOME) return false;
            if (filter === 'expense' && t.type !== TransactionType.EXPENSE) return false;

            // Filter by month
            if (selectedMonth !== 'all') {
                // Adiciona T12:00:00 para evitar problemas de fuso horário
                const date = new Date(`${t.date}T12:00:00`);
                const transactionMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                if (transactionMonth !== selectedMonth) return false;
            }

            // Filter by category
            if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;

            // Filter by search term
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
        .sort((a, b) => new Date(`${b.date}T12:00:00`).getTime() - new Date(`${a.date}T12:00:00`).getTime());

    const filterOptions: { key: FilterType; label: string }[] = [
        { key: 'all', label: 'Todas Transacoes' },
        { key: 'income', label: 'Apenas Entradas' },
        { key: 'expense', label: 'Apenas Saidas' },
    ];

    return (
        <div className="space-y-8">
            <header className="border-b-3 border-brutal-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
                <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">Transacoes</h2>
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
                                placeholder="BUSCAR TRANSACAO..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                            <Search className="absolute right-4 top-1/2 -translate-y-1/2 opacity-50" />
                        </div>
                        <button className="bg-white border-3 border-brutal-border p-4 shadow-hard hover:bg-brutal-muted">
                            <Filter />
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
                                        ? 'Nenhuma transacao encontrada com esses filtros.' 
                                        : 'Nenhuma transacao cadastrada.'}
                                </p>
                                <BrutalButton onClick={() => setIsModalOpen(true)}>
                                    Adicionar Primeira Transacao
                                </BrutalButton>
                            </div>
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
                                            onClick={() => handleEdit(t)}
                                            className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                                            title="Editar transacao"
                                        >
                                            <Pencil size={18} />
                                        </button>
                                        <button 
                                            onClick={() => handleDelete(t.id)}
                                            disabled={deletingId === t.id}
                                            className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50"
                                            title="Excluir transacao"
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
                        <h3 className="font-black uppercase text-2xl mb-2">Resumo</h3>
                        <div className="space-y-2 font-mono text-sm">
                            <p>Total de transacoes: <span className="font-bold">{transactions.length}</span></p>
                            <p>Entradas: <span className="font-bold text-brutal-positive">
                                {transactions.filter(t => t.type === TransactionType.INCOME).length}
                            </span></p>
                            <p>Saidas: <span className="font-bold">
                                {transactions.filter(t => t.type === TransactionType.EXPENSE).length}
                            </span></p>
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

            {/* Import PDF Modal */}
            <ImportPDFModal 
                isOpen={isImportModalOpen} 
                onClose={() => setIsImportModalOpen(false)} 
            />
        </div>
    );
};
