import React, { useState } from 'react';
import { BrutalMoneyInput, BrutalButton } from './ui/BrutalComponents';
import { Landmark, Pencil, Check, X } from 'lucide-react';
import { usePatrimonio } from '../contexts/PatrimonioContext';

export const PatrimonioCard = () => {
  const { patrimonio, loading, updatePatrimonio } = usePatrimonio();
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatCurrency = (value: number) => {
    return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleStartEdit = () => {
    setInputValue(patrimonio ? patrimonio.value : 0);
    setIsEditing(true);
    setError(null);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setError(null);
  };

  const handleSave = async () => {
    if (isNaN(inputValue) || inputValue < 0) {
      setError('Valor invalido. Digite um numero positivo.');
      return;
    }

    try {
      setSaving(true);
      await updatePatrimonio(inputValue);
      setIsEditing(false);
      setError(null);
    } catch (err) {
      setError('Erro ao salvar. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSave();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  };

  if (loading) {
    return (
      <div className="bg-black text-white p-6 shadow-hard border-3 border-transparent">
        <div className="flex items-center gap-3 mb-4">
          <Landmark className="w-6 h-6" />
          <h3 className="font-black uppercase tracking-wider">Patrimonio</h3>
        </div>
        <p className="font-mono text-sm opacity-80">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="bg-black text-white p-6 shadow-hard border-3 border-transparent relative overflow-hidden group">
      <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
        <Landmark size={100} strokeWidth={1} />
      </div>
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Landmark className="w-6 h-6" />
            <h3 className="font-black uppercase tracking-wider">Patrimonio Total</h3>
          </div>
          {!isEditing && (
            <button
              onClick={handleStartEdit}
              className="p-2 border-2 border-white/30 hover:border-white hover:bg-white hover:text-black transition-colors"
              title="Editar patrimonio"
            >
              <Pencil size={16} />
            </button>
          )}
        </div>

        {isEditing ? (
          <div className="space-y-4">
            <div className="flex gap-2">
              <div className="flex-1">
                <BrutalMoneyInput
                  value={inputValue}
                  onChange={setInputValue}
                  placeholder="R$ 0,00"
                  onKeyDown={handleKeyDown}
                  autoFocus
                />
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="p-3 bg-brutal-positive text-white border-3 border-brutal-border hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-hard transition-all disabled:opacity-50"
                title="Salvar"
              >
                <Check size={20} />
              </button>
              <button
                onClick={handleCancel}
                disabled={saving}
                className="p-3 bg-white text-black border-3 border-brutal-border hover:bg-brutal-muted transition-colors disabled:opacity-50"
                title="Cancelar"
              >
                <X size={20} />
              </button>
            </div>
            {error && (
              <p className="text-sm font-mono bg-white/20 px-3 py-2 border-l-4 border-white">
                {error}
              </p>
            )}
          </div>
        ) : (
          <div>
            <p className="text-4xl md:text-5xl font-black tracking-tighter">
              R$ {patrimonio ? formatCurrency(patrimonio.value) : '0,00'}
            </p>
            {patrimonio?.updatedAt && (
              <p className="text-xs font-mono mt-3 opacity-60">
                Atualizado em: {formatDate(patrimonio.updatedAt)}
              </p>
            )}
            {!patrimonio && (
              <p className="text-sm font-mono mt-3 opacity-80">
                Clique no icone de edicao para definir seu patrimonio.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
