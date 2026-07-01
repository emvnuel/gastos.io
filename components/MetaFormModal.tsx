import React, { useState, useEffect } from 'react';
import { BrutalModal, BrutalInput, BrutalButton, BrutalMoneyInput } from './ui/BrutalComponents';
import { Meta } from '../types';
import { useMetas } from '../contexts/MetasContext';

interface MetaFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  meta?: Meta | null;
}

export const MetaFormModal = ({ isOpen, onClose, meta }: MetaFormModalProps) => {
  const { addMeta, updateMeta } = useMetas();
  const isEditMode = !!meta;

  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState(0);
  const [currentAmount, setCurrentAmount] = useState(0);
  const [deadline, setDeadline] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (meta) {
      setName(meta.name);
      setTargetAmount(meta.targetAmount);
      setCurrentAmount(meta.currentAmount);
      setDeadline(meta.deadline || '');
      setError(null);
    } else {
      resetForm();
    }
  }, [meta]);

  const resetForm = () => {
    setName('');
    setTargetAmount(0);
    setCurrentAmount(0);
    setDeadline('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Nome da meta é obrigatório.');
      return;
    }

    if (isNaN(targetAmount) || targetAmount <= 0) {
      setError('Valor alvo inválido. Digite um número positivo.');
      return;
    }

    try {
      setLoading(true);

      if (isEditMode && meta) {
        await updateMeta({
          ...meta,
          name: name.trim(),
          targetAmount,
          currentAmount,
          deadline: deadline || undefined,
        });
      } else {
        await addMeta({
          name: name.trim(),
          targetAmount,
          currentAmount,
          deadline: deadline || undefined,
          isCompleted: false,
        });
        resetForm();
      }

      onClose();
    } catch (err) {
      setError(isEditMode
        ? 'Erro ao atualizar meta. Tente novamente.'
        : 'Erro ao adicionar meta. Tente novamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const title = isEditMode ? 'Editar Meta' : 'Nova Meta';
  const submitLabel = isEditMode ? 'Salvar' : 'Adicionar';

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title={title}>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Name */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Nome da Meta
          </label>
          <BrutalInput
            type="text"
            placeholder="Ex: Viagem, Reserva de Emergência..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        {/* Target Amount */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Valor Alvo (R$)
          </label>
          <BrutalMoneyInput
            value={targetAmount}
            onChange={setTargetAmount}
            placeholder="R$ 0,00"
          />
        </div>

        {/* Current Amount */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Valor Atual (R$)
          </label>
          <BrutalMoneyInput
            value={currentAmount}
            onChange={setCurrentAmount}
            placeholder="R$ 0,00"
          />
        </div>

        {/* Deadline */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Prazo (Opcional)
          </label>
          <BrutalInput
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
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
