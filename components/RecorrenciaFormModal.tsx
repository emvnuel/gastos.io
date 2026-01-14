import React, { useState, useEffect } from 'react';
import { BrutalModal, BrutalInput, BrutalSelect, BrutalButton, BrutalMoneyInput } from './ui/BrutalComponents';
import { Recorrencia, TransactionType } from '../types';
import { useRecorrencias } from '../contexts/RecorrenciasContext';
import {
  TYPE_OPTIONS,
  getCategoriesForType,
  getDefaultCategoryForType
} from '../constants';
import { getTodayISO } from '../utils/formatters';

interface RecorrenciaFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  recorrencia?: Recorrencia | null;
}

const DAY_OF_MONTH_OPTIONS = Array.from({ length: 31 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

export const RecorrenciaFormModal = ({ isOpen, onClose, recorrencia }: RecorrenciaFormModalProps) => {
  const { addRecorrencia, updateRecorrencia } = useRecorrencias();
  const isEditMode = !!recorrencia;

  const [type, setType] = useState<TransactionType>(TransactionType.EXPENSE);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(getDefaultCategoryForType(TransactionType.EXPENSE));
  const [amount, setAmount] = useState(0);
  const [dayOfMonth, setDayOfMonth] = useState(1);
  const [startDate, setStartDate] = useState(getTodayISO());
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (recorrencia) {
      setType(recorrencia.type);
      setDescription(recorrencia.description);
      setCategory(recorrencia.category);
      setAmount(recorrencia.amount);
      setDayOfMonth(recorrencia.dayOfMonth);
      setStartDate(recorrencia.startDate);
      setEndDate(recorrencia.endDate || '');
      setError(null);
    } else {
      resetForm();
    }
  }, [recorrencia]);

  const resetForm = () => {
    setType(TransactionType.EXPENSE);
    setDescription('');
    setCategory(getDefaultCategoryForType(TransactionType.EXPENSE));
    setAmount(0);
    setDayOfMonth(1);
    setStartDate(getTodayISO());
    setEndDate('');
    setError(null);
  };

  const categories = getCategoriesForType(type);

  const handleTypeChange = (newType: TransactionType) => {
    setType(newType);
    const newCategories = getCategoriesForType(newType);
    const categoryExists = newCategories.some(c => c.value === category);
    if (!categoryExists) {
      setCategory(getDefaultCategoryForType(newType));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!description.trim()) {
      setError('Descricao e obrigatoria.');
      return;
    }

    if (isNaN(amount) || amount <= 0) {
      setError('Valor invalido. Digite um numero positivo.');
      return;
    }

    if (!startDate) {
      setError('Data de inicio e obrigatoria.');
      return;
    }

    try {
      setLoading(true);

      if (isEditMode && recorrencia) {
        await updateRecorrencia({
          ...recorrencia,
          type,
          description: description.trim(),
          category,
          amount,
          dayOfMonth,
          startDate,
          endDate: endDate || undefined,
        });
      } else {
        await addRecorrencia({
          type,
          description: description.trim(),
          category,
          amount,
          frequency: 'MONTHLY',
          dayOfMonth,
          isActive: true,
          startDate,
          endDate: endDate || undefined,
        });
        resetForm();
      }

      onClose();
    } catch (err) {
      setError(isEditMode
        ? 'Erro ao atualizar recorrencia. Tente novamente.'
        : 'Erro ao adicionar recorrencia. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const title = isEditMode ? 'Editar Recorrencia' : 'Nova Recorrencia';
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
            placeholder="Ex: Netflix, Aluguel, Salario..."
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

        {/* Day of Month */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Dia do Mes
          </label>
          <BrutalSelect
            options={DAY_OF_MONTH_OPTIONS}
            value={String(dayOfMonth)}
            onChange={(e) => setDayOfMonth(Number(e.target.value))}
          />
        </div>

        {/* Start Date */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Data de Inicio
          </label>
          <BrutalInput
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            required
          />
        </div>

        {/* End Date (Optional) */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Data de Fim (Opcional)
          </label>
          <BrutalInput
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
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
