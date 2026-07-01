import React, { useState, useEffect, useMemo } from 'react';
import { BrutalModal, BrutalSelect, BrutalButton, BrutalMoneyInput, BrutalInput } from './ui/BrutalComponents';
import { Orcamento, TransactionType } from '../types';
import { useOrcamentos } from '../contexts/OrcamentosContext';
import { useCategorias } from '../contexts/CategoriasContext';
import { getCurrentMonthKey, isPastMonth } from '../utils/months';

interface OrcamentoFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  orcamento?: Orcamento | null;
}

const ALERT_THRESHOLD_OPTIONS = [
  { value: '0.5', label: '50%' },
  { value: '0.6', label: '60%' },
  { value: '0.7', label: '70%' },
  { value: '0.8', label: '80% (Padrão)' },
  { value: '0.9', label: '90%' },
];

export const OrcamentoFormModal = ({ isOpen, onClose, orcamento }: OrcamentoFormModalProps) => {
  const { addOrcamento, updateOrcamento, orcamentos, isReadOnly } = useOrcamentos();
  const { getByType } = useCategorias();
  const isEditMode = !!orcamento;

  // Get expense categories from context
  const expenseCategories = useMemo(() => 
    getByType(TransactionType.EXPENSE).map(c => ({ value: c.name, label: c.name })),
    [getByType]
  );

  const [category, setCategory] = useState('');
  const [monthlyLimit, setMonthlyLimit] = useState(0);
  const [alertThreshold, setAlertThreshold] = useState('0.8');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentMonth = getCurrentMonthKey();
  const isEditingPastMonth = Boolean(orcamento && isPastMonth(orcamento.month));

  // Filtra categorias já usadas em orçamentos do mês atual
  const availableCategories = useMemo(() => {
    if (isEditMode) {
      // Modo edição: todas categorias exceto outras já usadas (mantém a atual do orçamento)
      // Also include inactive category if this budget uses one
      const baseCategories = [...expenseCategories];
      if (orcamento && !baseCategories.some(c => c.value === orcamento.category)) {
        const allCategories = getByType(TransactionType.EXPENSE, { includeInactive: true });
        const inactiveCategory = allCategories.find(c => c.name === orcamento.category);
        if (inactiveCategory) {
          baseCategories.push({ value: inactiveCategory.name, label: `${inactiveCategory.name} (inativa)` });
        }
      }
      return baseCategories.filter(
        cat => !orcamentos.some(o => o.category === cat.value && o.id !== orcamento?.id)
      );
    }
    // Modo criação: remove categorias já usadas
    const usedCategories = orcamentos.map(o => o.category);
    return expenseCategories.filter(cat => !usedCategories.includes(cat.value));
  }, [orcamentos, isEditMode, orcamento, expenseCategories, getByType]);

  // Reset/populate form whenever the modal opens.
  // Keyed on `isOpen` so external orcamentos updates never clobber the
  // user's in-progress selection (which was causing the saved category to
  // silently remain selected and overwrite the previous budget on the next submit).
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (orcamento) {
      setCategory(orcamento.category);
      setMonthlyLimit(orcamento.monthlyLimit);
      setAlertThreshold(String(orcamento.alertThreshold));
    } else {
      setMonthlyLimit(0);
      setAlertThreshold('0.8');
      setCategory(availableCategories[0]?.value || '');
    }
  }, [isOpen, orcamento]);

  // While the modal is open in create mode, ensure a valid category is
  // selected once the category list finishes loading (or becomes populated
  // after the initial render).
  useEffect(() => {
    if (!isOpen || orcamento) return;
    setCategory((prev) => {
      if (prev && availableCategories.some((c) => c.value === prev)) return prev;
      return availableCategories[0]?.value || '';
    });
  }, [isOpen, orcamento, availableCategories]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isNaN(monthlyLimit) || monthlyLimit <= 0) {
      setError('Limite inválido. Digite um número positivo.');
      return;
    }

    if (isReadOnly || isEditingPastMonth) {
      setError('Meses passados estão disponíveis apenas para visualização.');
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
      }

      onClose();
    } catch (err) {
      setError(isEditMode
        ? 'Erro ao atualizar orçamento. Tente novamente.'
        : 'Erro ao adicionar orçamento. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const title = isEditMode ? 'Editar Orçamento' : 'Novo Orçamento';
  const submitLabel = isEditMode ? 'Salvar' : 'Adicionar';
  const isLocked = isReadOnly || isEditingPastMonth;
  const isSubmitDisabled = loading || isLocked;

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title={title}>
      {!isEditMode && availableCategories.length === 0 ? (
        <div className="text-center py-8">
          <p className="font-bold uppercase text-gray-500 mb-4">
            Todas as categorias já possuem orçamento para este mês.
          </p>
          <BrutalButton
            type="button"
            onClick={handleClose}
          >
            Fechar
          </BrutalButton>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Category */}
          <div>
            <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
              Categoria
            </label>
            <BrutalSelect
              options={availableCategories as unknown as { value: string; label: string }[]}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              disabled={availableCategories.length === 0 || isLocked}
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
              disabled={isLocked}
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
              disabled={isLocked}
            />
          </div>

          {/* Error Message */}
          {isLocked && (
            <div className="bg-brutal-muted p-3 font-mono text-sm border-l-4 border-black">
              Meses passados estão disponíveis apenas para visualização.
            </div>
          )}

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
              disabled={isSubmitDisabled}
              className="flex-1"
            >
              {loading ? 'Salvando...' : submitLabel}
            </BrutalButton>
          </div>
        </form>
      )}
    </BrutalModal>
  );
};
