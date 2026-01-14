import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Orcamento, OrcamentoWithSpending } from '../types';
import {
  initDatabase,
  addOrcamento as dbAddOrcamento,
  updateOrcamento as dbUpdateOrcamento,
  deleteOrcamento as dbDeleteOrcamento,
  getCurrentMonthOrcamentosWithSpending,
  copyOrcamentosFromPreviousMonth as dbCopyOrcamentosFromPreviousMonth,
} from '../services/databaseService';

interface OrcamentosContextType {
  orcamentos: OrcamentoWithSpending[];
  loading: boolean;
  error: string | null;
  alerts: OrcamentoWithSpending[];
  addOrcamento: (orcamento: Omit<Orcamento, 'id' | 'createdAt'>) => Promise<void>;
  updateOrcamento: (orcamento: Orcamento) => Promise<void>;
  deleteOrcamento: (id: string) => Promise<void>;
  copyFromPreviousMonth: () => Promise<void>;
  refreshOrcamentos: () => Promise<void>;
}

const OrcamentosContext = createContext<OrcamentosContextType | null>(null);

export const OrcamentosProvider = ({ children }: { children: React.ReactNode }) => {
  const [orcamentos, setOrcamentos] = useState<OrcamentoWithSpending[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshOrcamentos = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getCurrentMonthOrcamentosWithSpending();
      setOrcamentos(data);
    } catch (err) {
      console.error('Error fetching orcamentos:', err);
      setError('Erro ao carregar orcamentos.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await initDatabase();
        await refreshOrcamentos();
      } catch (err) {
        console.error('Error initializing database:', err);
        setError('Erro ao inicializar banco de dados.');
        setLoading(false);
      }
    };
    init();
  }, [refreshOrcamentos]);

  const alerts = orcamentos.filter((o) => o.isNearLimit || o.isOverBudget);

  const addOrcamento = async (orcamento: Omit<Orcamento, 'id' | 'createdAt'>) => {
    try {
      await dbAddOrcamento(orcamento);
      await refreshOrcamentos();
    } catch (err) {
      console.error('Error adding orcamento:', err);
      throw new Error('Erro ao adicionar orcamento.');
    }
  };

  const updateOrcamento = async (orcamento: Orcamento) => {
    try {
      await dbUpdateOrcamento(orcamento);
      await refreshOrcamentos();
    } catch (err) {
      console.error('Error updating orcamento:', err);
      throw new Error('Erro ao atualizar orcamento.');
    }
  };

  const deleteOrcamento = async (id: string) => {
    try {
      await dbDeleteOrcamento(id);
      setOrcamentos((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      console.error('Error deleting orcamento:', err);
      throw new Error('Erro ao excluir orcamento.');
    }
  };

  const copyFromPreviousMonth = async () => {
    try {
      await dbCopyOrcamentosFromPreviousMonth();
      await refreshOrcamentos();
    } catch (err) {
      console.error('Error copying orcamentos:', err);
      throw new Error('Erro ao copiar orcamentos do mes anterior.');
    }
  };

  return (
    <OrcamentosContext.Provider
      value={{
        orcamentos,
        loading,
        error,
        alerts,
        addOrcamento,
        updateOrcamento,
        deleteOrcamento,
        copyFromPreviousMonth,
        refreshOrcamentos,
      }}
    >
      {children}
    </OrcamentosContext.Provider>
  );
};

export const useOrcamentos = (): OrcamentosContextType => {
  const context = useContext(OrcamentosContext);
  if (!context) {
    throw new Error('useOrcamentos must be used within an OrcamentosProvider');
  }
  return context;
};
