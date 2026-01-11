import React, { useState, useEffect } from 'react';
import { BrutalModal, BrutalInput, BrutalSelect, BrutalButton, BrutalMoneyInput } from './ui/BrutalComponents';
import { Transaction, TransactionType } from '../types';
import { useTransactions } from '../contexts/TransactionsContext';
import { 
  EXPENSE_CATEGORIES, 
  INCOME_CATEGORIES, 
  TYPE_OPTIONS, 
  getCategoriesForType,
  getDefaultCategoryForType 
} from '../constants';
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
  const isEditMode = !!transaction;
  
  const [type, setType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(getDefaultCategoryForType(TransactionType.EXPENSE));
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(getTodayISO());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    setCategory(getDefaultCategoryForType(TransactionType.EXPENSE));
    setAmount(0);
    setDate(getTodayISO());
    setError(null);
  };

  const categories = getCategoriesForType(type);

  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    // Check if current category exists in new type's categories
    const newCategories = getCategoriesForType(newType);
    const categoryExists = newCategories.some(c => c.value === category);
    if (!categoryExists) {
      setCategory(getDefaultCategoryForType(newType));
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
