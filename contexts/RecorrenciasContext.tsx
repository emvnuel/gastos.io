import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Recorrencia, Transaction } from '../types';
import {
  initDatabase,
  getAllRecorrencias,
  addRecorrencia as dbAddRecorrencia,
  updateRecorrencia as dbUpdateRecorrencia,
  deleteRecorrencia as dbDeleteRecorrencia,
  toggleRecorrenciaActive as dbToggleRecorrenciaActive,
  processRecorrencias as dbProcessRecorrencias,
  getUpcomingRecorrencias as dbGetUpcomingRecorrencias,
} from '../services/databaseService';

interface RecorrenciasContextType {
  recorrencias: Recorrencia[];
  loading: boolean;
  error: string | null;
  addRecorrencia: (recorrencia: Omit<Recorrencia, 'id' | 'createdAt' | 'lastGeneratedDate'>) => Promise<void>;
  updateRecorrencia: (recorrencia: Recorrencia) => Promise<void>;
  toggleRecorrencia: (id: string) => Promise<void>;
  deleteRecorrencia: (id: string) => Promise<void>;
  processRecorrencias: () => Promise<Transaction[]>;
  getUpcoming: () => Promise<{ recorrencia: Recorrencia; nextDate: string }[]>;
  refreshRecorrencias: () => Promise<void>;
}

const RecorrenciasContext = createContext<RecorrenciasContextType | null>(null);

export const RecorrenciasProvider = ({ children }: { children: React.ReactNode }) => {
  const [recorrencias, setRecorrencias] = useState<Recorrencia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshRecorrencias = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getAllRecorrencias();
      setRecorrencias(data);
    } catch (err) {
      console.error('Error fetching recorrencias:', err);
      setError('Erro ao carregar recorrencias.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await initDatabase();
        await refreshRecorrencias();
      } catch (err) {
        console.error('Error initializing database:', err);
        setError('Erro ao inicializar banco de dados.');
        setLoading(false);
      }
    };
    init();
  }, [refreshRecorrencias]);

  const addRecorrencia = async (
    recorrencia: Omit<Recorrencia, 'id' | 'createdAt' | 'lastGeneratedDate'>
  ) => {
    try {
      const newRecorrencia = await dbAddRecorrencia(recorrencia);
      setRecorrencias((prev) => [newRecorrencia, ...prev]);
    } catch (err) {
      console.error('Error adding recorrencia:', err);
      throw new Error('Erro ao adicionar recorrência.');
    }
  };

  const updateRecorrencia = async (recorrencia: Recorrencia) => {
    try {
      const updatedRecorrencia = await dbUpdateRecorrencia(recorrencia);
      setRecorrencias((prev) =>
        prev.map((r) => (r.id === updatedRecorrencia.id ? updatedRecorrencia : r))
      );
    } catch (err) {
      console.error('Error updating recorrencia:', err);
      throw new Error('Erro ao atualizar recorrência.');
    }
  };

  const toggleRecorrencia = async (id: string) => {
    try {
      await dbToggleRecorrenciaActive(id);
      setRecorrencias((prev) =>
        prev.map((r) => (r.id === id ? { ...r, isActive: !r.isActive } : r))
      );
    } catch (err) {
      console.error('Error toggling recorrencia:', err);
      throw new Error('Erro ao alternar recorrência.');
    }
  };

  const deleteRecorrencia = async (id: string) => {
    try {
      await dbDeleteRecorrencia(id);
      setRecorrencias((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      console.error('Error deleting recorrencia:', err);
      throw new Error('Erro ao excluir recorrência.');
    }
  };

  const processRecorrencias = async (): Promise<Transaction[]> => {
    try {
      const transactions = await dbProcessRecorrencias();
      await refreshRecorrencias();
      return transactions;
    } catch (err) {
      console.error('Error processing recorrencias:', err);
      throw new Error('Erro ao processar recorrências.');
    }
  };

  const getUpcoming = async () => {
    try {
      return await dbGetUpcomingRecorrencias();
    } catch (err) {
      console.error('Error getting upcoming recorrencias:', err);
      throw new Error('Erro ao buscar próximas recorrências.');
    }
  };

  return (
    <RecorrenciasContext.Provider
      value={{
        recorrencias,
        loading,
        error,
        addRecorrencia,
        updateRecorrencia,
        toggleRecorrencia,
        deleteRecorrencia,
        processRecorrencias,
        getUpcoming,
        refreshRecorrencias,
      }}
    >
      {children}
    </RecorrenciasContext.Provider>
  );
};

export const useRecorrencias = (): RecorrenciasContextType => {
  const context = useContext(RecorrenciasContext);
  if (!context) {
    throw new Error('useRecorrencias must be used within a RecorrenciasProvider');
  }
  return context;
};
