import React, { useState } from 'react';
import { BrutalCard, BrutalInput, BrutalButton, BrutalSelect, BrutalModal } from '../components/ui/BrutalComponents';
import { Plus, Pencil, Check, X, Star, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';
import { useCategorias } from '../contexts/CategoriasContext';
import { useTransactions } from '../contexts/TransactionsContext';
import { useOrcamentos } from '../contexts/OrcamentosContext';
import { useRecorrencias } from '../contexts/RecorrenciasContext';
import { Category, TransactionType } from '../types';

export const Settings = () => {
  const {
    categories,
    loading,
    error,
    getByType,
    addCategory,
    updateCategory,
    toggleCategoryActive,
    deleteCategory,
    getCategoryUsage,
    replaceCategoryReferences,
    setDefaultCategory,
  } = useCategorias();
  const { refreshTransactions } = useTransactions();
  const { refreshOrcamentos } = useOrcamentos();
  const { refreshRecorrencias } = useRecorrencias();

  const [newExpenseName, setNewExpenseName] = useState('');
  const [newIncomeName, setNewIncomeName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleteUsage, setDeleteUsage] = useState<{ transactions: number; recorrencias: number; orcamentos: number } | null>(null);
  const [replacementCategory, setReplacementCategory] = useState<string>('');

  const expenseCategories = getByType(TransactionType.EXPENSE, { includeInactive: true });
  const incomeCategories = getByType(TransactionType.INCOME, { includeInactive: true });

  const handleAddCategory = async (type: TransactionType) => {
    const name = type === TransactionType.EXPENSE ? newExpenseName.trim() : newIncomeName.trim();
    
    if (!name) {
      setFormError('Nome da categoria é obrigatório.');
      return;
    }

    // Check for duplicates
    const existing = categories.find(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.type === type
    );
    if (existing) {
      setFormError('Já existe uma categoria com esse nome.');
      return;
    }

    try {
      setActionLoading('add');
      setFormError(null);
      await addCategory({ name, type });
      
      if (type === TransactionType.EXPENSE) {
        setNewExpenseName('');
      } else {
        setNewIncomeName('');
      }
    } catch (err) {
      setFormError('Erro ao adicionar categoria.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleStartEdit = (category: Category) => {
    setEditingId(category.id);
    setEditingName(category.name);
    setFormError(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingName('');
    setFormError(null);
  };

  const handleSaveEdit = async (category: Category) => {
    if (!editingName.trim()) {
      setFormError('Nome da categoria é obrigatório.');
      return;
    }

    // Check for duplicates
    const existing = categories.find(
      (c) =>
        c.id !== category.id &&
        c.name.toLowerCase() === editingName.trim().toLowerCase() &&
        c.type === category.type
    );
    if (existing) {
      setFormError('Já existe uma categoria com esse nome.');
      return;
    }

    try {
      setActionLoading(category.id);
      setFormError(null);
      const newName = editingName.trim();

      // If name changed, cascade the rename to transactions/recorrencias/orcamentos
      if (newName !== category.name) {
        await replaceCategoryReferences(category.name, newName);
      }

      await updateCategory({ ...category, name: newName });

      // Refresh all affected contexts so UI reflects the new name
      if (newName !== category.name) {
        await Promise.all([
          refreshTransactions(),
          refreshOrcamentos(),
          refreshRecorrencias(),
        ]);
      }

      setEditingId(null);
      setEditingName('');
    } catch (err) {
      setFormError('Erro ao atualizar categoria.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleActive = async (category: Category) => {
    // Prevent deactivating the default category
    if (category.isActive && category.isDefault) {
      setFormError('Defina outra categoria como padrão antes de desativar esta.');
      return;
    }

    try {
      setActionLoading(category.id);
      setFormError(null);
      await toggleCategoryActive(category.id, !category.isActive);
    } catch (err) {
      setFormError('Erro ao atualizar status da categoria.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSetDefault = async (category: Category) => {
    if (category.isDefault) return;
    
    // Can't set inactive category as default
    if (!category.isActive) {
      setFormError('Ative a categoria antes de defini-la como padrão.');
      return;
    }

    try {
      setActionLoading(category.id);
      setFormError(null);
      await setDefaultCategory(category.id, category.type);
    } catch (err) {
      setFormError('Erro ao definir categoria padrão.');
    } finally {
      setActionLoading(null);
    }
  };

  const openDeleteModal = async (category: Category) => {
    if (category.isDefault) {
      setFormError('Não é possível excluir a categoria padrão. Defina outra antes.');
      return;
    }

    try {
      setActionLoading(category.id);
      setFormError(null);
      const usage = await getCategoryUsage(category.name);
      setDeleteUsage(usage);
      setDeleteTarget(category);
      setReplacementCategory('');
      setDeleteModalOpen(true);
    } catch (err) {
      setFormError('Erro ao verificar uso da categoria.');
    } finally {
      setActionLoading(null);
    }
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setDeleteTarget(null);
    setDeleteUsage(null);
    setReplacementCategory('');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    const usageTotal = (deleteUsage?.transactions || 0) + (deleteUsage?.recorrencias || 0) + (deleteUsage?.orcamentos || 0);
    const needsReplacement = usageTotal > 0;

    if (needsReplacement && !replacementCategory) {
      setFormError('Selecione uma categoria de substituição.');
      return;
    }

    try {
      setActionLoading(deleteTarget.id);
      setFormError(null);

      if (needsReplacement) {
        await replaceCategoryReferences(deleteTarget.name, replacementCategory);
      }

      await deleteCategory(deleteTarget.id);
      closeDeleteModal();
    } catch (err) {
      setFormError('Erro ao excluir categoria.');
    } finally {
      setActionLoading(null);
    }
  };

  const renderCategoryList = (categoryList: Category[], type: TransactionType) => {
    return (
      <div className="space-y-2">
        {categoryList.map((cat) => {
          const isEditing = editingId === cat.id;
          const isLoading = actionLoading === cat.id;

          return (
            <div
              key={cat.id}
              className={`flex items-center justify-between p-3 border-2 border-brutal-border transition-all ${
                cat.isActive ? 'bg-white' : 'bg-gray-100 opacity-60'
              } ${isLoading ? 'opacity-50' : ''}`}
            >
              <div className="flex items-center gap-3 flex-1">
                {/* Color chip */}
                <div
                  className="w-6 h-6 border-2 border-brutal-border flex-shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                
                {/* Name */}
                {isEditing ? (
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="flex-1 bg-white border-2 border-brutal-border px-2 py-1 font-mono text-sm focus:outline-none"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveEdit(cat);
                      if (e.key === 'Escape') handleCancelEdit();
                    }}
                  />
                ) : (
                  <span className={`font-bold uppercase text-sm ${!cat.isActive ? 'line-through' : ''}`}>
                    {cat.name}
                  </span>
                )}

                {/* Badges */}
                {cat.isDefault && (
                  <span className="bg-black text-white text-xs font-bold uppercase px-2 py-0.5">
                    Padrão
                  </span>
                )}
                {!cat.isActive && (
                  <span className="bg-gray-400 text-white text-xs font-bold uppercase px-2 py-0.5">
                    Inativa
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2">
                {isEditing ? (
                  <>
                    <button
                      onClick={() => handleSaveEdit(cat)}
                      disabled={isLoading}
                      className="p-1.5 border-2 border-brutal-border hover:bg-brutal-positive hover:text-white transition-colors"
                      title="Salvar"
                    >
                      <Check size={16} />
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      className="p-1.5 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                      title="Cancelar"
                    >
                      <X size={16} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => handleStartEdit(cat)}
                      disabled={isLoading}
                      className="p-1.5 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                      title="Editar nome"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      onClick={() => handleSetDefault(cat)}
                      disabled={isLoading || cat.isDefault}
                      className={`p-1.5 border-2 border-brutal-border transition-colors ${
                        cat.isDefault
                          ? 'bg-black text-white cursor-default'
                          : 'hover:bg-black hover:text-white'
                      }`}
                      title={cat.isDefault ? 'Categoria padrão' : 'Definir como padrão'}
                    >
                      <Star size={16} fill={cat.isDefault ? 'white' : 'none'} />
                    </button>
                    <button
                      onClick={() => handleToggleActive(cat)}
                      disabled={isLoading}
                      className={`p-1.5 border-2 border-brutal-border transition-colors ${
                        cat.isActive
                          ? 'hover:bg-gray-400 hover:text-white'
                          : 'hover:bg-brutal-positive hover:text-white'
                      }`}
                      title={cat.isActive ? 'Desativar' : 'Ativar'}
                    >
                      {cat.isActive ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
                    </button>
                    <button
                      onClick={() => openDeleteModal(cat)}
                      disabled={isLoading}
                      className="p-1.5 border-2 border-brutal-border hover:bg-black hover:text-white transition-colors"
                      title="Excluir"
                    >
                      <Trash2 size={16} />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="space-y-8">
        <header className="border-b-3 border-brutal-border pb-6">
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">Configurações</h2>
        </header>
        <div className="flex items-center justify-center h-64 bg-white border-3 border-brutal-border shadow-hard">
          <p className="font-bold uppercase animate-pulse">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 stagger-in">
      <header className="border-b-3 border-brutal-border pb-6">
        <h2 className="text-5xl md:text-8xl font-display uppercase tracking-tight glitch-hover">
          Configurações
        </h2>
      </header>

      {/* Error Message */}
      {(error || formError) && (
        <div className="bg-black text-white p-4 font-mono text-sm border-l-4 border-white">
          {error || formError}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Expense Categories */}
        <BrutalCard title="Categorias de Despesa" className="bg-white">
          <div className="space-y-4">
            {/* Add new category */}
            <div className="flex gap-2">
              <BrutalInput
                type="text"
                placeholder="Nova categoria..."
                value={newExpenseName}
                onChange={(e) => setNewExpenseName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCategory(TransactionType.EXPENSE);
                }}
              />
              <BrutalButton
                onClick={() => handleAddCategory(TransactionType.EXPENSE)}
                disabled={actionLoading === 'add' || !newExpenseName.trim()}
              >
                <Plus size={16} />
              </BrutalButton>
            </div>

            {/* Category list */}
            {expenseCategories.length === 0 ? (
              <p className="text-gray-500 font-mono text-sm text-center py-4">
                Nenhuma categoria de despesa.
              </p>
            ) : (
              renderCategoryList(expenseCategories, TransactionType.EXPENSE)
            )}
          </div>
        </BrutalCard>

        {/* Income Categories */}
        <BrutalCard title="Categorias de Receita" className="bg-white">
          <div className="space-y-4">
            {/* Add new category */}
            <div className="flex gap-2">
              <BrutalInput
                type="text"
                placeholder="Nova categoria..."
                value={newIncomeName}
                onChange={(e) => setNewIncomeName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCategory(TransactionType.INCOME);
                }}
              />
              <BrutalButton
                onClick={() => handleAddCategory(TransactionType.INCOME)}
                disabled={actionLoading === 'add' || !newIncomeName.trim()}
              >
                <Plus size={16} />
              </BrutalButton>
            </div>

            {/* Category list */}
            {incomeCategories.length === 0 ? (
              <p className="text-gray-500 font-mono text-sm text-center py-4">
                Nenhuma categoria de receita.
              </p>
            ) : (
              renderCategoryList(incomeCategories, TransactionType.INCOME)
            )}
          </div>
        </BrutalCard>
      </div>

      {/* Info box */}
      <div className="bg-brutal-muted border-3 border-brutal-border p-6 shadow-hard">
        <h3 className="font-black uppercase text-lg mb-2">Como funciona</h3>
        <ul className="font-mono text-sm space-y-2 text-gray-700">
          <li>• <strong>Categoria Padrão:</strong> Será pre-selecionada em novos formulários.</li>
          <li>• <strong>Desativar:</strong> A categoria não aparece em novos formulários, mas mantém dados existentes.</li>
          <li>• <strong>Cores:</strong> Atribuídas automaticamente e usadas nos gráficos.</li>
          <li>• <strong>Backup:</strong> Categorias são salvas no banco junto com seus dados.</li>
        </ul>
      </div>

      {/* Delete category modal */}
      <BrutalModal
        isOpen={deleteModalOpen}
        onClose={closeDeleteModal}
        title="Excluir Categoria"
      >
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="font-bold uppercase text-sm">
              {deleteTarget?.name}
            </p>
              <p className="text-sm text-gray-600">
                Esta categoria será excluída permanentemente.
              </p>
          </div>

          {deleteUsage && (
            <div className="bg-white border-2 border-brutal-border p-3 font-mono text-xs space-y-1">
              <p>Transações: {deleteUsage.transactions}</p>
              <p>Recorrências: {deleteUsage.recorrencias}</p>
              <p>Orçamentos: {deleteUsage.orcamentos}</p>
            </div>
          )}

          {(deleteUsage && (deleteUsage.transactions + deleteUsage.recorrencias + deleteUsage.orcamentos) > 0) && (
            <div className="space-y-2">
              <label className="block font-bold uppercase text-xs">
                Substituir por
              </label>
              <BrutalSelect
                options={(deleteTarget?.type === TransactionType.EXPENSE ? expenseCategories : incomeCategories)
                  .filter((c) => c.id !== deleteTarget?.id)
                  .map((c) => ({ value: c.name, label: c.name }))}
                value={replacementCategory}
                onChange={(e) => setReplacementCategory(e.target.value)}
              />
            </div>
          )}

          <div className="flex gap-4">
            <BrutalButton
              type="button"
              variant="outline"
              onClick={closeDeleteModal}
              className="flex-1"
            >
              Cancelar
            </BrutalButton>
            <BrutalButton
              type="button"
              variant="danger"
              onClick={handleConfirmDelete}
              disabled={actionLoading === deleteTarget?.id}
              className="flex-1"
            >
              {actionLoading === deleteTarget?.id ? 'Excluindo...' : 'Excluir'}
            </BrutalButton>
          </div>
        </div>
      </BrutalModal>
    </div>
  );
};
