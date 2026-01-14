import React, { useState, useEffect } from 'react';
import { BrutalModal, BrutalSelect, BrutalButton, BrutalMoneyInput, BrutalInput } from './ui/BrutalComponents';
import { Orcamento } from '../types';
import { useOrcamentos } from '../contexts/OrcamentosContext';
import { EXPENSE_CATEGORIES } from '../constants';

interface OrcamentoFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  orcamento?: Orcamento | null;
}

const ALERT_THRESHOLD_OPTIONS = [
  { value: '0.5', label: '50%' },
  { value: '0.6', label: '60%' },
  { value: '0.7', label: '70%' },
  { value: '0.8', label: '80% (Padrao)' },
  { value: '0.9', label: '90%' },
];

export const OrcamentoFormModal = ({ isOpen, onClose, orcamento }: OrcamentoFormModalProps) => {
  const { addOrcamento, updateOrcamento } = useOrcamentos();
  const isEditMode = !!orcamento;

  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].value);
  const [monthlyLimit, setMonthlyLimit] = useState(0);
  const [alertThreshold, setAlertThreshold] = useState('0.8');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  useEffect(() => {
    if (orcamento) {
      setCategory(orcamento.category);
      setMonthlyLimit(orcamento.monthlyLimit);
      setAlertThreshold(String(orcamento.alertThreshold));
      setError(null);
    } else {
      resetForm();
    }
  }, [orcamento]);

  const resetForm = () => {
    setCategory(EXPENSE_CATEGORIES[0].value);
    setMonthlyLimit(0);
    setAlertThreshold('0.8');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isNaN(monthlyLimit) || monthlyLimit <= 0) {
      setError('Limite invalido. Digite um numero positivo.');
      return;
    }

    try {
      setLoading(true);

      if (isEditMode && orcamento) {
        await updateOrcamento({
          ...orcamento,
          category,
          monthlyLimit,
          alertThreshold: Number(alertThreshold),
        });
      } else {
        await addOrcamento({
          category,
          monthlyLimit,
          alertThreshold: Number(alertThreshold),
          month: currentMonth,
        });
        resetForm();
      }

      onClose();
    } catch (err) {
      setError(isEditMode
        ? 'Erro ao atualizar orcamento. Tente novamente.'
        : 'Erro ao adicionar orcamento. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const title = isEditMode ? 'Editar Orcamento' : 'Novo Orcamento';
  const submitLabel = isEditMode ? 'Salvar' : 'Adicionar';

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Category */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Categoria
          </label>
          <BrutalSelect
            options={EXPENSE_CATEGORIES as unknown as { value: string; label: string }[]}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
        </div>

        {/* Monthly Limit */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Limite Mensal (R$)
          </label>
          <BrutalMoneyInput
            value={monthlyLimit}
            onChange={setMonthlyLimit}
            placeholder="R$ 0,00"
          />
        </div>

        {/* Alert Threshold */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Alertar Quando Atingir
          </label>
          <BrutalSelect
            options={ALERT_THRESHOLD_OPTIONS}
            value={alertThreshold}
            onChange={(e) => setAlertThreshold(e.target.value)}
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
