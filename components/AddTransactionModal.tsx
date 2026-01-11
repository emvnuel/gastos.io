import React, { useState } from 'react';
import { BrutalModal, BrutalInput, BrutalSelect, BrutalButton, BrutalMoneyInput } from './ui/BrutalComponents';
import { TransactionType } from '../types';
import { useTransactions } from '../contexts/TransactionsContext';

const EXPENSE_CATEGORIES = [
  { value: 'Moradia', label: 'Moradia' },
  { value: 'Alimentacao', label: 'Alimentacao' },
  { value: 'Transporte', label: 'Transporte' },
  { value: 'Lazer', label: 'Lazer' },
  { value: 'Saude', label: 'Saude' },
  { value: 'Educacao', label: 'Educacao' },
  { value: 'Outros', label: 'Outros' },
];

const INCOME_CATEGORIES = [
  { value: 'Salario', label: 'Salario' },
  { value: 'Freelance', label: 'Freelance' },
  { value: 'Investimentos', label: 'Investimentos' },
  { value: 'Outros', label: 'Outros' },
];

const TYPE_OPTIONS = [
  { value: TransactionType.EXPENSE, label: 'Despesa' },
  { value: TransactionType.INCOME, label: 'Receita' },
];

interface AddTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AddTransactionModal = ({ isOpen, onClose }: AddTransactionModalProps) => {
  const { addTransaction } = useTransactions();
  
  const [type, setType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Moradia');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categories = type === TransactionType.EXPENSE ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;

  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    // Reset category when type changes
    if (newType === TransactionType.EXPENSE) {
      setCategory('Moradia');
    } else {
      setCategory('Salario');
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
      await addTransaction({
        type,
        description: description.trim(),
        category,
        amount,
        date,
      });

      // Reset form and close
      setDescription('');
      setAmount(0);
      setDate(new Date().toISOString().split('T')[0]);
      setType(TransactionType.EXPENSE);
      setCategory('Moradia');
      onClose();
    } catch (err) {
      setError('Erro ao adicionar transacao. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title="Nova Transação">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Type Selection */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Tipo
          </label>
          <BrutalSelect
            options={TYPE_OPTIONS}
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
            options={categories}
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
            {loading ? 'Salvando...' : 'Adicionar'}
          </BrutalButton>
        </div>
      </form>
    </BrutalModal>
  );
};
