import React, { useState } from 'react';
import { BrutalCard, BrutalButton } from '../components/ui/BrutalComponents';
import { Plus, Copy, Target, PiggyBank } from 'lucide-react';
import { useOrcamentos } from '../contexts/OrcamentosContext';
import { useMetas } from '../contexts/MetasContext';
import { Orcamento, Meta } from '../types';
import { OrcamentoFormModal } from '../components/OrcamentoFormModal';
import { OrcamentoCard } from '../components/OrcamentoCard';
import { MetaFormModal } from '../components/MetaFormModal';
import { MetaCard } from '../components/MetaCard';
import { MetaContributionModal } from '../components/MetaContributionModal';
import { MonthSelector } from '../components/MonthSelector';
import { formatCurrency } from '../utils/formatters';
import { formatMonthLabel } from '../utils/months';

export const Orcamentos = () => {
  const {
    orcamentos,
    loading: loadingOrcamentos,
    deleteOrcamento,
    copyFromPreviousMonth,
    alerts,
    selectedMonth,
    availableMonths,
    setSelectedMonth,
    isReadOnly,
  } = useOrcamentos();
  const { metas, loading: loadingMetas, deleteMeta } = useMetas();

  const [isOrcamentoModalOpen, setIsOrcamentoModalOpen] = useState(false);
  const [isEditOrcamentoModalOpen, setIsEditOrcamentoModalOpen] = useState(false);
  const [editingOrcamento, setEditingOrcamento] = useState<Orcamento | null>(null);
  const [deletingOrcamentoId, setDeletingOrcamentoId] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);

  const [isMetaModalOpen, setIsMetaModalOpen] = useState(false);
  const [isEditMetaModalOpen, setIsEditMetaModalOpen] = useState(false);
  const [editingMeta, setEditingMeta] = useState<Meta | null>(null);
  const [isContributionModalOpen, setIsContributionModalOpen] = useState(false);
  const [contributingMeta, setContributingMeta] = useState<Meta | null>(null);
  const [deletingMetaId, setDeletingMetaId] = useState<string | null>(null);

  const handleEditOrcamento = (orcamento: Orcamento) => {
    setEditingOrcamento(orcamento);
    setIsEditOrcamentoModalOpen(true);
  };

  const handleCloseEditOrcamentoModal = () => {
    setIsEditOrcamentoModalOpen(false);
    setEditingOrcamento(null);
  };

  const handleDeleteOrcamento = async (id: string) => {
    if (deletingOrcamentoId) return;
    setDeletingOrcamentoId(id);
    try {
      await deleteOrcamento(id);
    } catch (error) {
      console.error('Error deleting orcamento:', error);
    } finally {
      setDeletingOrcamentoId(null);
    }
  };

  const handleCopyFromPreviousMonth = async () => {
    if (copying) return;
    setCopying(true);
    try {
      await copyFromPreviousMonth();
    } catch (error) {
      console.error('Error copying orcamentos:', error);
    } finally {
      setCopying(false);
    }
  };

  const handleEditMeta = (meta: Meta) => {
    setEditingMeta(meta);
    setIsEditMetaModalOpen(true);
  };

  const handleCloseEditMetaModal = () => {
    setIsEditMetaModalOpen(false);
    setEditingMeta(null);
  };

  const handleContribute = (meta: Meta) => {
    setContributingMeta(meta);
    setIsContributionModalOpen(true);
  };

  const handleCloseContributionModal = () => {
    setIsContributionModalOpen(false);
    setContributingMeta(null);
  };

  const handleDeleteMeta = async (id: string) => {
    if (deletingMetaId) return;
    setDeletingMetaId(id);
    try {
      await deleteMeta(id);
    } catch (error) {
      console.error('Error deleting meta:', error);
    } finally {
      setDeletingMetaId(null);
    }
  };

  const totalBudget = orcamentos.reduce((sum, o) => sum + o.monthlyLimit, 0);
  const totalSpent = orcamentos.reduce((sum, o) => sum + o.spent, 0);

  const activeMetas = metas.filter((m) => !m.isCompleted);
  const completedMetas = metas.filter((m) => m.isCompleted);

  const currentMonthLabel = formatMonthLabel(selectedMonth);

  return (
    <div className="space-y-8">
      <header className="border-b-3 border-brutal-border pb-6">
        <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">
          Orçamentos & Metas
        </h2>
        <p className="font-mono text-sm text-gray-500 mt-2">
          {currentMonthLabel}
        </p>
      </header>

      <MonthSelector
        selectedMonth={selectedMonth}
        onMonthChange={setSelectedMonth}
        isReadOnly={isReadOnly}
        availableMonths={availableMonths}
      />

      {/* Alerts */}
      {!isReadOnly && alerts.length > 0 && (
        <div className="bg-yellow-100 border-3 border-black p-4 shadow-hard">
          <h3 className="font-black uppercase text-lg mb-2">Alertas</h3>
          <ul className="space-y-1 font-mono text-sm">
            {alerts.map((a) => (
              <li key={a.id}>
                {a.isOverBudget
                  ? `${a.category}: Orçamento estourado! (${formatCurrency(a.spent)} / ${formatCurrency(a.monthlyLimit)})`
                  : `${a.category}: Próximo do limite (${Math.round(a.percentUsed * 100)}%)`}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Orçamentos Section */}
      <section className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h3 className="text-2xl md:text-3xl font-black uppercase flex items-center gap-2">
            <Target size={28} />
            Orçamentos do Mês
          </h3>
          <div className="flex gap-3">
            <BrutalButton
              variant="secondary"
              onClick={handleCopyFromPreviousMonth}
              disabled={copying || isReadOnly}
              title={isReadOnly ? 'Meses passados são somente leitura' : undefined}
            >
              <Copy size={16} className="inline mr-2" />
              {copying ? 'Copiando...' : 'Copiar Mês Anterior'}
            </BrutalButton>
            <BrutalButton
              onClick={() => setIsOrcamentoModalOpen(true)}
              disabled={isReadOnly}
              title={isReadOnly ? 'Meses passados são somente leitura' : undefined}
            >
              <Plus size={16} className="inline mr-2" />
              Novo Orçamento
            </BrutalButton>
          </div>
        </div>

        {loadingOrcamentos ? (
          <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
            <p className="font-bold uppercase">Carregando...</p>
          </div>
        ) : orcamentos.length === 0 ? (
          <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
            <p className="font-bold uppercase text-gray-500 mb-4">
              Nenhum orçamento definido para este mês.
            </p>
            <BrutalButton
              onClick={() => setIsOrcamentoModalOpen(true)}
              disabled={isReadOnly}
              title={isReadOnly ? 'Meses passados são somente leitura' : undefined}
            >
              Definir Primeiro Orçamento
            </BrutalButton>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {orcamentos.map((o) => (
              <OrcamentoCard
                key={o.id}
                orcamento={o}
                onEdit={() => handleEditOrcamento(o)}
                onDelete={() => handleDeleteOrcamento(o.id)}
                isDeleting={deletingOrcamentoId === o.id}
                isReadOnly={isReadOnly}
              />
            ))}
          </div>
        )}

        {/* Budget Summary */}
        {orcamentos.length > 0 && (
          <BrutalCard title="Resumo" className="bg-brutal-muted">
            <div className="grid grid-cols-3 gap-4 text-center">
              <div>
                <p className="font-bold uppercase text-xs text-gray-600">Orçamento Total</p>
                <p className="font-black text-xl">{formatCurrency(totalBudget)}</p>
              </div>
              <div>
                <p className="font-bold uppercase text-xs text-gray-600">Gasto Total</p>
                <p className="font-black text-xl">{formatCurrency(totalSpent)}</p>
              </div>
              <div>
                <p className="font-bold uppercase text-xs text-gray-600">Disponível</p>
                <p className={`font-black text-xl ${totalBudget - totalSpent >= 0 ? 'text-brutal-positive' : 'text-black'}`}>
                  {formatCurrency(Math.max(0, totalBudget - totalSpent))}
                </p>
              </div>
            </div>
          </BrutalCard>
        )}
      </section>

      {/* Metas Section */}
      <section className="space-y-6 border-t-3 border-brutal-border pt-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h3 className="text-2xl md:text-3xl font-black uppercase flex items-center gap-2">
            <PiggyBank size={28} />
            Metas de Economia
          </h3>
          <BrutalButton onClick={() => setIsMetaModalOpen(true)}>
            <Plus size={16} className="inline mr-2" />
            Nova Meta
          </BrutalButton>
        </div>

        {loadingMetas ? (
          <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
            <p className="font-bold uppercase">Carregando...</p>
          </div>
        ) : metas.length === 0 ? (
          <div className="bg-white border-3 border-brutal-border p-8 shadow-hard text-center">
            <p className="font-bold uppercase text-gray-500 mb-4">
              Nenhuma meta cadastrada.
            </p>
            <BrutalButton onClick={() => setIsMetaModalOpen(true)}>
              Criar Primeira Meta
            </BrutalButton>
          </div>
        ) : (
          <>
            {activeMetas.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-black uppercase text-xl">Em Andamento</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeMetas.map((m) => (
                    <MetaCard
                      key={m.id}
                      meta={m}
                      onEdit={() => handleEditMeta(m)}
                      onDelete={() => handleDeleteMeta(m.id)}
                      onContribute={() => handleContribute(m)}
                      isDeleting={deletingMetaId === m.id}
                    />
                  ))}
                </div>
              </div>
            )}

            {completedMetas.length > 0 && (
              <div className="space-y-4">
                <h4 className="font-black uppercase text-xl text-gray-500">Concluídas</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {completedMetas.map((m) => (
                    <MetaCard
                      key={m.id}
                      meta={m}
                      onEdit={() => handleEditMeta(m)}
                      onDelete={() => handleDeleteMeta(m.id)}
                      onContribute={() => {}}
                      isDeleting={deletingMetaId === m.id}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Orcamento Modals */}
      <OrcamentoFormModal isOpen={isOrcamentoModalOpen} onClose={() => setIsOrcamentoModalOpen(false)} />
      <OrcamentoFormModal
        isOpen={isEditOrcamentoModalOpen}
        onClose={handleCloseEditOrcamentoModal}
        orcamento={editingOrcamento}
      />

      {/* Meta Modals */}
      <MetaFormModal isOpen={isMetaModalOpen} onClose={() => setIsMetaModalOpen(false)} />
      <MetaFormModal
        isOpen={isEditMetaModalOpen}
        onClose={handleCloseEditMetaModal}
        meta={editingMeta}
      />
      <MetaContributionModal
        isOpen={isContributionModalOpen}
        onClose={handleCloseContributionModal}
        meta={contributingMeta}
      />
    </div>
  );
};
