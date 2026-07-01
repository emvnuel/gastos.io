import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Orcamento, OrcamentoWithSpending } from '../types';
import {
  initDatabase,
  addOrcamento as dbAddOrcamento,
  updateOrcamento as dbUpdateOrcamento,
  deleteOrcamento as dbDeleteOrcamento,
  getOrcamentosWithSpendingByMonth,
  getAvailableOrcamentoMonths,
  copyOrcamentosFromPreviousMonth as dbCopyOrcamentosFromPreviousMonth,
} from '../services/databaseService';
import { getCurrentMonthKey, isPastMonth } from '../utils/months';

interface OrcamentosContextType {
  orcamentos: OrcamentoWithSpending[];
  loading: boolean;
  error: string | null;
  alerts: OrcamentoWithSpending[];
  selectedMonth: string;
  availableMonths: string[];
  isReadOnly: boolean;
  addOrcamento: (orcamento: Omit<Orcamento, 'id' | 'createdAt'>) => Promise<void>;
  updateOrcamento: (orcamento: Orcamento) => Promise<void>;
  deleteOrcamento: (id: string) => Promise<void>;
  copyFromPreviousMonth: () => Promise<void>;
  refreshOrcamentos: () => Promise<void>;
  setSelectedMonth: (month: string) => void;
}

const OrcamentosContext = createContext<OrcamentosContextType | null>(null);

export const OrcamentosProvider = ({ children }: { children: React.ReactNode }) => {
  const [orcamentos, setOrcamentos] = useState<OrcamentoWithSpending[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isInitialized, setIsInitialized] = useState(false);
  const [selectedMonth, setSelectedMonthState] = useState(getCurrentMonthKey());
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);

  const isReadOnly = isPastMonth(selectedMonth);

  const refreshOrcamentos = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [data, months] = await Promise.all([
        getOrcamentosWithSpendingByMonth(selectedMonth),
        getAvailableOrcamentoMonths(),
      ]);
      setOrcamentos(data);
      setAvailableMonths(months);
    } catch (err) {
      console.error('Error fetching orcamentos:', err);
      setError('Erro ao carregar orcamentos.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    const init = async () => {
      try {
        await initDatabase();
        setIsInitialized(true);
      } catch (err) {
        console.error('Error initializing database:', err);
        setError('Erro ao inicializar banco de dados.');
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    refreshOrcamentos();
  }, [isInitialized, refreshOrcamentos]);

  const alerts = orcamentos.filter((o) => o.isNearLimit || o.isOverBudget);

  const setSelectedMonth = (month: string) => {
    if (/^\d{4}-\d{2}$/.test(month)) {
      setSelectedMonthState(month);
    }
  };

  const addOrcamento = async (orcamento: Omit<Orcamento, 'id' | 'createdAt'>) => {
    if (isReadOnly || isPastMonth(orcamento.month)) {
      throw new Error('Não é permitido adicionar orçamentos em meses passados.');
    }

    try {
      await dbAddOrcamento(orcamento);
      await refreshOrcamentos();
    } catch (err) {
      console.error('Error adding orcamento:', err);
      throw new Error('Erro ao adicionar orçamento.');
    }
  };

  const updateOrcamento = async (orcamento: Orcamento) => {
    if (isPastMonth(orcamento.month)) {
      throw new Error('Não é permitido editar orçamentos de meses passados.');
    }

    try {
      await dbUpdateOrcamento(orcamento);
      await refreshOrcamentos();
    } catch (err) {
      console.error('Error updating orcamento:', err);
      throw new Error('Erro ao atualizar orçamento.');
    }
  };

  const deleteOrcamento = async (id: string) => {
    if (isReadOnly) {
      throw new Error('Não é permitido excluir orçamentos de meses passados.');
    }

    try {
      await dbDeleteOrcamento(id);
      setOrcamentos((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      console.error('Error deleting orcamento:', err);
      throw new Error('Erro ao excluir orçamento.');
    }
  };

  const copyFromPreviousMonth = async () => {
    if (isReadOnly) {
      throw new Error('Não é permitido copiar orçamentos enquanto visualiza meses passados.');
    }

    try {
      await dbCopyOrcamentosFromPreviousMonth(selectedMonth);
      await refreshOrcamentos();
    } catch (err) {
      console.error('Error copying orcamentos:', err);
      throw new Error('Erro ao copiar orçamentos do mês anterior.');
    }
  };

  return (
    <OrcamentosContext.Provider
      value={{
        orcamentos,
        loading,
        error,
        alerts,
        selectedMonth,
        availableMonths,
        isReadOnly,
        addOrcamento,
        updateOrcamento,
        deleteOrcamento,
        copyFromPreviousMonth,
        refreshOrcamentos,
        setSelectedMonth,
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
