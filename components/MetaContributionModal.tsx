import React, { useState } from 'react';
import { BrutalModal, BrutalButton, BrutalMoneyInput } from './ui/BrutalComponents';
import { Meta } from '../types';
import { useMetas } from '../contexts/MetasContext';
import { formatCurrency } from '../utils/formatters';

interface MetaContributionModalProps {
  isOpen: boolean;
  onClose: () => void;
  meta: Meta | null;
}

export const MetaContributionModal = ({ isOpen, onClose, meta }: MetaContributionModalProps) => {
  const { addContribution } = useMetas();

  const [amount, setAmount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setAmount(0);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!meta) return;

    if (isNaN(amount) || amount <= 0) {
      setError('Valor invalido. Digite um numero positivo.');
      return;
    }

    try {
      setLoading(true);
      await addContribution(meta.id, amount);
      resetForm();
      onClose();
    } catch (err) {
      setError('Erro ao adicionar contribuicao. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setError(null);
    resetForm();
    onClose();
  };

  if (!meta) return null;

  const remaining = meta.targetAmount - meta.currentAmount;

  return (
    <BrutalModal isOpen={isOpen} onClose={handleClose} title="Adicionar Contribuicao">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-brutal-muted p-4 border-2 border-brutal-border">
          <h4 className="font-bold uppercase text-lg">{meta.name}</h4>
          <p className="font-mono text-sm text-gray-500">
            Atual: {formatCurrency(meta.currentAmount)} / Meta: {formatCurrency(meta.targetAmount)}
          </p>
          <p className="font-mono text-sm">
            Faltam: <span className="font-bold">{formatCurrency(remaining)}</span>
          </p>
        </div>

        {/* Amount */}
        <div>
          <label className="block font-bold uppercase text-xs mb-2 tracking-wider">
            Valor da Contribuicao (R$)
          </label>
          <BrutalMoneyInput
            value={amount}
            onChange={setAmount}
            placeholder="R$ 0,00"
          />
        </div>

        {/* Quick Amount Buttons */}
        <div className="flex gap-2 flex-wrap">
          {[50, 100, 200, 500].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setAmount(value)}
              className="px-3 py-1 border-2 border-brutal-border bg-white hover:bg-black hover:text-white transition-colors font-mono text-sm"
            >
              R$ {value}
            </button>
          ))}
          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setAmount(remaining)}
              className="px-3 py-1 border-2 border-brutal-border bg-brutal-positive text-white hover:bg-black transition-colors font-mono text-sm"
            >
              Completar ({formatCurrency(remaining)})
            </button>
          )}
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
            {loading ? 'Adicionando...' : 'Adicionar'}
          </BrutalButton>
        </div>
      </form>
    </BrutalModal>
  );
};
