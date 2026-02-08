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
}

/**
 * Unified modal for adding and editing transactions.
 * Mode is determined by the presence of the `transaction` prop.
 */
export const TransactionFormModal = ({ isOpen, onClose, transaction }: TransactionFormModalProps) => {
  const { addTransaction, updateTransaction } = useTransactions();
  const { getByType, getDefaultByType } = useCategorias();
  const isEditMode = !!transaction;

  // Helper to get default category name for a type
  const getDefaultCategoryName = (t: TransactionType): string => {
    return getDefaultByType(t)?.name || '';
  };

  // Helper to get category options for select
  const getCategoryOptions = (t: TransactionType, currentCategory?: string) => {
    const activeCategories = getByType(t);
    const options = activeCategories.map(c => ({ value: c.name, label: c.name }));
    
    // If editing and current category is inactive, include it in the options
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize category when component mounts or categories load
  useEffect(() => {
    if (!category && !transaction) {
      setCategory(getDefaultCategoryName(TransactionType.EXPENSE));
    }
  }, [getDefaultByType]);

  // Populate form when transaction changes (edit mode)
  useEffect(() => {
    if (transaction) {
      setType(transaction.type);
      setDescription(transaction.description);
      setCategory(transaction.category);
      setAmount(transaction.amount);
      setDate(transaction.date);
      setError(null);
    } else {
      // Reset to defaults for add mode
      resetForm();
    }
  }, [transaction]);

  const resetForm = () => {
    setType(TransactionType.EXPENSE);
    setDescription('');
    setCategory(getDefaultCategoryName(TransactionType.EXPENSE));
    setAmount(0);
    setDate(getTodayISO());
    setError(null);
  };

  // Get category options for current type, including inactive if editing
  const categories = useMemo(() => 
    getCategoryOptions(type, isEditMode ? transaction?.category : undefined),
    [type, transaction, getByType]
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
      setError('Descricao e obrigatoria.');
      return;
    }

    if (isNaN(amount) || amount <= 0) {
      setError('Valor invalido. Digite um numero positivo.');
      return;
    }

    if (!date) {
      setError('Data e obrigatoria.');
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
        });
      } else {
        await addTransaction({
          type,
          description: description.trim(),
          category,
          amount,
          date,
        });
        resetForm();
      }

      onClose();
    } catch (err) {
      setError(isEditMode 
        ? 'Erro ao atualizar transacao. Tente novamente.' 
        : 'Erro ao adicionar transacao. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const title = isEditMode ? 'Editar Transacao' : 'Nova Transação';
  const submitLabel = isEditMode ? 'Salvar' : 'Adicionar';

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
            Descricao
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
