import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Patrimonio, PatrimonioHistory } from '../types';
import {
  initDatabase,
  getPatrimonio as dbGetPatrimonio,
  updatePatrimonio as dbUpdatePatrimonio,
  getPatrimonioHistory as dbGetPatrimonioHistory,
} from '../services/databaseService';

interface PatrimonioContextType {
  patrimonio: Patrimonio | null;
  patrimonioHistory: PatrimonioHistory[];
  loading: boolean;
  error: string | null;
  updatePatrimonio: (value: number) => Promise<void>;
  refreshPatrimonio: () => Promise<void>;
  refreshHistory: () => Promise<void>;
}

const PatrimonioContext = createContext<PatrimonioContextType | null>(null);

export const PatrimonioProvider = ({ children }: { children: React.ReactNode }) => {
  const [patrimonio, setPatrimonio] = useState<Patrimonio | null>(null);
  const [patrimonioHistory, setPatrimonioHistory] = useState<PatrimonioHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshPatrimonio = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await dbGetPatrimonio();
      setPatrimonio(data);
    } catch (err) {
      console.error('Error fetching patrimonio:', err);
      setError('Erro ao carregar patrimônio.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshHistory = useCallback(async () => {
    try {
      const history = await dbGetPatrimonioHistory();
      setPatrimonioHistory(history);
    } catch (err) {
      console.error('Error fetching patrimonio history:', err);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await initDatabase();
        await refreshPatrimonio();
        await refreshHistory();
      } catch (err) {
        console.error('Error initializing database:', err);
        setError('Erro ao inicializar banco de dados.');
        setLoading(false);
      }
    };
    init();
  }, [refreshPatrimonio, refreshHistory]);

  const updatePatrimonio = async (value: number) => {
    try {
      const updated = await dbUpdatePatrimonio(value);
      setPatrimonio(updated);
      await refreshHistory(); // Refresh history after update
    } catch (err) {
      console.error('Error updating patrimonio:', err);
      throw new Error('Erro ao atualizar patrimônio.');
    }
  };

  return (
    <PatrimonioContext.Provider
      value={{
        patrimonio,
        patrimonioHistory,
        loading,
        error,
        updatePatrimonio,
        refreshPatrimonio,
        refreshHistory,
      }}
    >
      {children}
    </PatrimonioContext.Provider>
  );
};

export const usePatrimonio = (): PatrimonioContextType => {
  const context = useContext(PatrimonioContext);
  if (!context) {
    throw new Error('usePatrimonio must be used within a PatrimonioProvider');
  }
  return context;
};
