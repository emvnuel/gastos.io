import React from 'react';
import { MetaWithProgress } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Pencil, Trash2, Plus, CheckCircle, Calendar } from 'lucide-react';

interface MetaCardProps {
  meta: MetaWithProgress;
  onEdit: () => void;
  onDelete: () => void;
  onContribute: () => void;
  isDeleting?: boolean;
}

export const MetaCard: React.FC<MetaCardProps> = ({ meta, onEdit, onDelete, onContribute, isDeleting }) => {
  const percentDisplay = Math.round(meta.percentComplete);
  const progressColor =
    meta.isCompleted || percentDisplay > 0 ? 'bg-brutal-positive' : 'bg-gray-300';
  const progressBadgeColor =
    meta.isCompleted || percentDisplay > 0 ? 'bg-brutal-positive text-white' : 'bg-gray-300 text-black';

  return (
    <div className={`bg-white border-3 border-brutal-border p-4 shadow-hard ${meta.isCompleted ? 'opacity-70' : ''}`}>
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-bold uppercase text-lg flex items-center gap-2">
            {meta.name}
            {meta.isCompleted && <CheckCircle size={16} className="text-brutal-positive" />}
          </h4>
          {meta.deadline && (
            <p className="font-mono text-xs text-gray-500 flex items-center gap-1">
              <Calendar size={12} />
              Prazo: {formatDate(meta.deadline)}
              {meta.daysRemaining !== undefined && meta.daysRemaining > 0 && (
                <span className="ml-1">({meta.daysRemaining} dias)</span>
              )}
              {meta.daysRemaining !== undefined && meta.daysRemaining <= 0 && !meta.isCompleted && (
                <span className="ml-1 text-black font-bold">(Vencido!)</span>
              )}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1">
          {!meta.isCompleted && (
            <button
              onClick={onContribute}
              className="p-1 border border-brutal-border hover:bg-brutal-positive hover:text-white transition-colors"
              title="Adicionar contribuição"
            >
              <Plus size={14} />
            </button>
          )}
          <button
            onClick={onEdit}
            className="p-1 border border-brutal-border hover:bg-black hover:text-white transition-colors"
            title="Editar"
          >
            <Pencil size={14} />
          </button>
          <button
            onClick={onDelete}
            disabled={isDeleting}
            className="p-1 border border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50"
            title="Excluir"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="w-full h-6 border-2 border-brutal-border bg-gray-100">
          <div
            className={`h-full ${progressColor} transition-all duration-300`}
            style={{ width: `${percentDisplay}%` }}
          />
        </div>
      </div>

      {/* Stats */}
      <div className="flex justify-between font-mono text-sm">
        <div>
          <span className="text-gray-500">Atual:</span>{' '}
          <span className="font-bold">{formatCurrency(meta.currentAmount)}</span>
        </div>
        <div>
          <span className="text-gray-500">Meta:</span>{' '}
          <span className="font-bold">{formatCurrency(meta.targetAmount)}</span>
        </div>
      </div>

      {/* Progress Percentage */}
      <div className="mt-3 text-center">
        <span
          className={`text-xs font-bold uppercase px-3 py-1 border border-black ${progressBadgeColor}`}
        >
          {meta.isCompleted ? 'Concluída!' : `${percentDisplay}% concluído`}
        </span>
      </div>

      {/* Remaining Amount */}
      {!meta.isCompleted && meta.amountRemaining > 0 && (
        <p className="mt-3 text-center font-mono text-xs text-gray-500">
          Faltam {formatCurrency(meta.amountRemaining)}
        </p>
      )}
    </div>
  );
};
