import React, { useState, useEffect, useMemo } from 'react';
import { BrutalModal, BrutalInput, BrutalSelect, BrutalButton, BrutalMoneyInput } from './ui/BrutalComponents';
import { Transaction, TransactionType } from '../types';
import { useTransactions } from '../contexts/TransactionsContext';
import { useCategorias } from '../contexts/CategoriasContext';
import { TYPE_OPTIONS } from '../constants';
import { getTodayISO } from '../utils/formatters';

interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Transaction to edit. If null, modal is in "add" mode */
  transaction?: Transaction | null;
  /** Transaction to clone. If provided, modal is in "clone" mode */
  cloneFromTransaction?: Transaction | null;
}

/**
 * Unified modal for adding, editing, and cloning transactions.
 * Mode is determined by the presence of `transaction` or `cloneFromTransaction` props.
 */
export const TransactionFormModal = ({ isOpen, onClose, transaction, cloneFromTransaction }: TransactionFormModalProps) => {
  const { addTransaction, updateTransaction } = useTransactions();
  const { getByType, getDefaultByType } = useCategorias();
  const isEditMode = !!transaction;
  const isCloneMode = !!cloneFromTransaction;

  // Helper to get default category name for a type
  const getDefaultCategoryName = (t: TransactionType): string => {
    return getDefaultByType(t)?.name || '';
  };

  // Helper to get category options for select
  const getCategoryOptions = (t: TransactionType, currentCategory?: string) => {
    const activeCategories = getByType(t);
    const options = activeCategories.map(c => ({ value: c.name, label: c.name }));
    
    // If editing/cloning and current category is inactive, include it in the options
    if (currentCategory && !activeCategories.some(c => c.name === currentCategory)) {
      const inactiveCategories = getByType(t, { includeInactive: true });
      const inactiveCategory = inactiveCategories.find(c => c.name === currentCategory);
      if (inactiveCategory) {
        options.push({ value: inactiveCategory.name, label: `${inactiveCategory.name} (inativa)` });
      }
    }
    
    return options;
  };
  
  const [type, setType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(getTodayISO());
  const [time, setTime] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize category when component mounts or categories load
  useEffect(() => {
    if (!category && !transaction && !cloneFromTransaction) {
      setCategory(getDefaultCategoryName(TransactionType.EXPENSE));
    }
  }, [getDefaultByType]);

  // Populate form when transaction or cloneFromTransaction changes
  useEffect(() => {
    if (transaction) {
      setType(transaction.type);
      setDescription(transaction.description);
      setCategory(transaction.category);
      setAmount(transaction.amount);
      setDate(transaction.date);
      setTime(transaction.time || '');
      setError(null);
    } else if (cloneFromTransaction) {
      setType(cloneFromTransaction.type);
      setDescription(cloneFromTransaction.description);
      setCategory(cloneFromTransaction.category);
      setAmount(cloneFromTransaction.amount);
      setDate(cloneFromTransaction.date);
      setTime(cloneFromTransaction.time || '');
      setError(null);
    } else {
      // Reset to defaults for add mode
      resetForm();
    }
  }, [transaction, cloneFromTransaction]);

  const resetForm = () => {
    setType(TransactionType.EXPENSE);
    setDescription('');
    setCategory(getDefaultCategoryName(TransactionType.EXPENSE));
    setAmount(0);
    setDate(getTodayISO());
    setTime('');
    setError(null);
  };

  // Get category options for current type, including inactive if editing or cloning
  const categories = useMemo(() => 
    getCategoryOptions(type, isEditMode ? transaction?.category : isCloneMode ? cloneFromTransaction?.category : undefined),
    [type, transaction, cloneFromTransaction, getByType]
  );

  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    // Check if current category exists in new type's categories
    const newCategories = getCategoryOptions(newType);
    const categoryExists = newCategories.some(c => c.value === category);
    if (!categoryExists) {
      setCategory(getDefaultCategoryName(newType));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!description.trim()) {
      setError('Descrição é obrigatória.');
      return;
    }

    if (isNaN(amount) || amount <= 0) {
      setError('Valor inválido. Digite um número positivo.');
      return;
    }

    if (!date) {
      setError('Data é obrigatória.');
      return;
    }

    try {
      setLoading(true);
      
      if (isEditMode && transaction) {
        await updateTransaction({
          id: transaction.id,
          type,
          description: description.trim(),
          category,
          amount,
          date,
          time: time || undefined,
        });
      } else {
        await addTransaction({
          type,
          description: description.trim(),
          category,
          amount,
          date,
          time: time || undefined,
        });
        resetForm();
      }

      onClose();
    } catch (err) {
      setError(isEditMode 
        ? 'Erro ao atualizar transação. Tente novamente.' 
        : 'Erro ao adicionar transação. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const title = isEditMode ? 'Editar Transação' : isCloneMode ? 'Clonar Transação' : 'Nova Transação';
  const submitLabel = isEditMode ? 'Salvar' : isCloneMode ? 'Clonar' : 'Adicionar';

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Type Selection */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Tipo
          </label>
          <BrutalSelect
            options={TYPE_OPTIONS as unknown as { value: string; label: string }[]}
            value={type}
            onChange={(e) => handleTypeChange(e.target.value as TransactionType)}
          />
        </div>

        {/* Description */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Descrição
          </label>
          <BrutalInput
            type="text"
            placeholder="Ex: Aluguel, Supermercado..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        {/* Category */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Categoria
          </label>
          <BrutalSelect
            options={categories as unknown as { value: string; label: string }[]}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>

        {/* Amount */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Valor (R$)
          </label>
          <BrutalMoneyInput
            value={amount}
            onChange={setAmount}
            placeholder="R$ 0,00"
          />
        </div>

        {/* Date */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Data
          </label>
          <BrutalInput
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        {/* Time */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Hora (opcional)
          </label>
          <BrutalInput
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            placeholder="00:00"
          />
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-black text-white p-3 font-mono text-sm border-l-4 border-white">
            {error}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-4 pt-4">
          <BrutalButton
            type="button"
            variant="outline"
            onClick={handleClose}
            className="flex-1"
          >
            Cancelar
          </BrutalButton>
          <BrutalButton
            type="submit"
            disabled={loading}
            className="flex-1"
          >
            {loading ? 'Salvando...' : submitLabel}
          </BrutalButton>
        </div>
      </form>
    </BrutalModal>
  );
};

// Convenience wrappers for backwards compatibility
export const AddTransactionModal = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => (
  <TransactionFormModal isOpen={isOpen} onClose={onClose} transaction={null} />
);

export const EditTransactionModal = ({ 
  isOpen, 
  onClose, 
  transaction 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  transaction: Transaction | null;
}) => (
  <TransactionFormModal isOpen={isOpen} onClose={onClose} transaction={transaction} />
);

export const CloneTransactionModal = ({ 
  isOpen, 
  onClose, 
  transaction 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  transaction: Transaction | null;
}) => (
  <TransactionFormModal isOpen={isOpen} onClose={onClose} cloneFromTransaction={transaction} />
);
