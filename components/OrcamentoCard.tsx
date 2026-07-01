import React from 'react';
import { OrcamentoWithSpending } from '../types';
import { formatCurrency } from '../utils/formatters';
import { AlertTriangle, Lock, Pencil, Trash2 } from 'lucide-react';

interface OrcamentoCardProps {
  orcamento: OrcamentoWithSpending;
  onEdit: () => void;
  onDelete: () => void;
  isDeleting?: boolean;
  isReadOnly?: boolean;
}

export const OrcamentoCard: React.FC<OrcamentoCardProps> = ({ orcamento, onEdit, onDelete, isDeleting, isReadOnly = false }) => {
  const percentDisplay = Math.min(100, Math.round(orcamento.percentUsed * 100));

  const getProgressColor = () => {
    if (orcamento.isOverBudget) return 'bg-black';
    if (orcamento.isNearLimit) return 'bg-yellow-500';
    return 'bg-brutal-positive';
  };

  return (
    <div className="bg-white border-3 border-brutal-border p-4 shadow-hard">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-bold uppercase text-lg">{orcamento.category}</h4>
          <p className="font-mono text-xs text-gray-500">
            Limite: {formatCurrency(orcamento.monthlyLimit)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(orcamento.isNearLimit || orcamento.isOverBudget) && (
            <AlertTriangle
              size={20}
              className={orcamento.isOverBudget ? 'text-black' : 'text-yellow-500'}
            />
          )}
          {isReadOnly && <Lock size={16} className="text-gray-500" />}
          <button
            onClick={onEdit}
            disabled={isReadOnly}
            className="p-1 border border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-black"
            title={isReadOnly ? 'Somente leitura' : 'Editar'}
          >
            <Pencil size={14} />
          </button>
          <button
            onClick={onDelete}
            disabled={isDeleting || isReadOnly}
            className="p-1 border border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:hover:text-black"
            title={isReadOnly ? 'Somente leitura' : 'Excluir'}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="w-full h-6 border-2 border-brutal-border bg-gray-100">
          <div
            className={`h-full ${getProgressColor()} transition-all duration-300`}
            style={{ width: `${percentDisplay}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="flex justify-between font-mono text-sm">
        <div>
          <span className="text-gray-500">Gasto:</span>{' '}
          <span className="font-bold">{formatCurrency(orcamento.spent)}</span>
        </div>
        <div>
          <span className="text-gray-500">Restante:</span>{' '}
          <span className={`font-bold ${orcamento.remaining < 0 ? 'text-black' : 'text-brutal-positive'}`}>
            {formatCurrency(Math.max(0, orcamento.remaining))}
          </span>
        </div>
      </div>

      {/* Status */}
      <div className="mt-3 text-center">
        <span
          className={`text-xs font-bold uppercase px-3 py-1 border border-black ${
            orcamento.isOverBudget
              ? 'bg-black text-white'
              : orcamento.isNearLimit
              ? 'bg-yellow-500 text-black'
              : 'bg-brutal-positive text-white'
          }`}
        >
          {orcamento.isOverBudget
            ? 'Estourado!'
            : orcamento.isNearLimit
            ? `${percentDisplay}% usado`
            : `${percentDisplay}% usado`}
        </span>
      </div>
    </div>
  );
};
