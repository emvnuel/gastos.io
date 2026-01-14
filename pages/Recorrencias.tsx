import React, { useState } from 'react';
import { BrutalCard, BrutalButton } from '../components/ui/BrutalComponents';
import { Plus, Trash2, Pencil, Pause, Play, Calendar } from 'lucide-react';
import { useRecorrencias } from '../contexts/RecorrenciasContext';
import { Recorrencia, TransactionType } from '../types';
import { RecorrenciaFormModal } from '../components/RecorrenciaFormModal';
import { formatCurrency } from '../utils/formatters';

export const Recorrencias = () => {
  const { recorrencias, loading, toggleRecorrencia, deleteRecorrencia } = useRecorrencias();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRecorrencia, setEditingRecorrencia] = useState<Recorrencia | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const handleEdit = (recorrencia: Recorrencia) => {
    setEditingRecorrencia(recorrencia);
    setIsEditModalOpen(true);
  };

  const handleCloseEditModal = () => {
    setIsEditModalOpen(false);
    setEditingRecorrencia(null);
  };

  const handleToggle = async (id: string) => {
    if (togglingId) return;
    setTogglingId(id);
    try {
      await toggleRecorrencia(id);
    } catch (error) {
      console.error('Error toggling recorrencia:', error);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    setDeletingId(id);
    try {
      await deleteRecorrencia(id);
    } catch (error) {
      console.error('Error deleting recorrencia:', error);
    } finally {
      setDeletingId(null);
    }
  };

  const activeRecorrencias = recorrencias.filter((r) => r.isActive);
  const pausedRecorrencias = recorrencias.filter((r) => !r.isActive);

  const totalMonthlyIncome = recorrencias
    .filter((r) => r.isActive && r.type === TransactionType.INCOME)
    .reduce((sum, r) => sum + r.amount, 0);

  const totalMonthlyExpenses = recorrencias
    .filter((r) => r.isActive && r.type === TransactionType.EXPENSE)
    .reduce((sum, r) => sum + r.amount, 0);

  const renderRecorrenciaCard = (r: Recorrencia) => (
    <div
      key={r.id}
      className={`bg-white border-3 border-brutal-border p-4 shadow-hard flex flex-col md:flex-row md:items-center justify-between gap-4 hover:translate-x-1 transition-transform ${!r.isActive ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center gap-4">
        <div
          className={`w-12 h-12 border-2 border-brutal-border flex items-center justify-center font-bold text-xs ${r.type === TransactionType.EXPENSE ? 'bg-brutal-muted text-black' : 'bg-brutal-positive text-white'}`}
        >
          {r.type === TransactionType.EXPENSE ? 'SAI' : 'ENT'}
        </div>
        <div>
          <h4 className="font-bold uppercase text-lg">{r.description}</h4>
          <p className="font-mono text-xs text-gray-500">
            <Calendar size={12} className="inline mr-1" />
            Dia {r.dayOfMonth} de cada mes - {r.category}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="text-right">
          <p
            className={`font-black text-2xl ${r.type === TransactionType.EXPENSE ? 'text-black' : 'text-brutal-positive'}`}
          >
            {r.type === TransactionType.EXPENSE ? '-' : '+'} {formatCurrency(r.amount)}
          </p>
          <span
            className={`text-xs font-bold uppercase px-2 py-1 border border-black ${r.isActive ? 'bg-brutal-positive text-white' : 'bg-gray-300 text-black'}`}
          >
            {r.isActive ? 'Ativa' : 'Pausada'}
          </span>
        </div>
        <button
          onClick={() => handleToggle(r.id)}
          disabled={togglingId === r.id}
          className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50"
          title={r.isActive ? 'Pausar' : 'Ativar'}
        >
          {r.isActive ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          onClick={() => handleEdit(r)}
          className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
          title="Editar"
        >
          <Pencil size={18} />
        </button>
        <button
          onClick={() => handleDelete(r.id)}
          disabled={deletingId === r.id}
          className="p-2 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors disabled:opacity-50"
          title="Excluir"
        >
          <Trash2 size={18} />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-8">
      <header className="border-b-3 border-brutal-border pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">Recorrencias</h2>
        <BrutalButton onClick={() => setIsModalOpen(true)}>
          <Plus size={16} className="inline mr-2" />
          Nova Recorrencia
        </BrutalButton>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-8 space-y-6">
          {loading ? (
            <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
              <p className="font-bold uppercase">Carregando...</p>
            </div>
          ) : recorrencias.length === 0 ? (
            <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
              <p className="font-bold uppercase text-gray-500 mb-4">
                Nenhuma recorrencia cadastrada.
              </p>
              <BrutalButton onClick={() => setIsModalOpen(true)}>
                Adicionar Primeira Recorrencia
              </BrutalButton>
            </div>
          ) : (
            <>
              {activeRecorrencias.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-black uppercase text-xl">Ativas</h3>
                  {activeRecorrencias.map(renderRecorrenciaCard)}
                </div>
              )}

              {pausedRecorrencias.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-black uppercase text-xl text-gray-500">Pausadas</h3>
                  {pausedRecorrencias.map(renderRecorrenciaCard)}
                </div>
              )}
            </>
          )}
        </div>

        <div className="md:col-span-4 space-y-6">
          <BrutalCard title="Resumo Mensal" className="bg-brutal-muted">
            <div className="space-y-4">
              <div>
                <p className="font-bold uppercase text-xs text-gray-600">Entradas Fixas</p>
                <p className="font-black text-2xl text-brutal-positive">{formatCurrency(totalMonthlyIncome)}</p>
              </div>
              <div>
                <p className="font-bold uppercase text-xs text-gray-600">Saidas Fixas</p>
                <p className="font-black text-2xl">{formatCurrency(totalMonthlyExpenses)}</p>
              </div>
              <div className="border-t-2 border-brutal-border pt-4">
                <p className="font-bold uppercase text-xs text-gray-600">Saldo Fixo</p>
                <p className={`font-black text-2xl ${totalMonthlyIncome - totalMonthlyExpenses >= 0 ? 'text-brutal-positive' : 'text-black'}`}>
                  {formatCurrency(totalMonthlyIncome - totalMonthlyExpenses)}
                </p>
              </div>
            </div>
          </BrutalCard>

          <div className="bg-white border-3 border-brutal-border p-6 shadow-hard text-black">
            <h3 className="font-black uppercase text-2xl mb-2">Estatisticas</h3>
            <div className="space-y-2 font-mono text-sm">
              <p>
                Total: <span className="font-bold">{recorrencias.length}</span>
              </p>
              <p>
                Ativas: <span className="font-bold text-brutal-positive">{activeRecorrencias.length}</span>
              </p>
              <p>
                Pausadas: <span className="font-bold text-gray-500">{pausedRecorrencias.length}</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add Recorrencia Modal */}
      <RecorrenciaFormModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      {/* Edit Recorrencia Modal */}
      <RecorrenciaFormModal
        isOpen={isEditModalOpen}
        onClose={handleCloseEditModal}
        recorrencia={editingRecorrencia}
      />
    </div>
  );
};
