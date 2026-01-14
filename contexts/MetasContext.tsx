import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Meta, MetaWithProgress } from '../types';
import {
  initDatabase,
  addMeta as dbAddMeta,
  updateMeta as dbUpdateMeta,
  deleteMeta as dbDeleteMeta,
  addMetaContribution as dbAddMetaContribution,
  getMetasWithProgress,
} from '../services/databaseService';

interface MetasContextType {
  metas: MetaWithProgress[];
  loading: boolean;
  error: string | null;
  addMeta: (meta: Omit<Meta, 'id' | 'createdAt' | 'completedAt'>) => Promise<void>;
  updateMeta: (meta: Meta) => Promise<void>;
  addContribution: (id: string, amount: number) => Promise<void>;
  deleteMeta: (id: string) => Promise<void>;
  refreshMetas: () => Promise<void>;
}

const MetasContext = createContext<MetasContextType | null>(null);

export const MetasProvider = ({ children }: { children: React.ReactNode }) => {
  const [metas, setMetas] = useState<MetaWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshMetas = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getMetasWithProgress();
      setMetas(data);
    } catch (err) {
      console.error('Error fetching metas:', err);
      setError('Erro ao carregar metas.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await initDatabase();
        await refreshMetas();
      } catch (err) {
        console.error('Error initializing database:', err);
        setError('Erro ao inicializar banco de dados.');
        setLoading(false);
      }
    };
    init();
  }, [refreshMetas]);

  const addMeta = async (meta: Omit<Meta, 'id' | 'createdAt' | 'completedAt'>) => {
    try {
      await dbAddMeta(meta);
      await refreshMetas();
    } catch (err) {
      console.error('Error adding meta:', err);
      throw new Error('Erro ao adicionar meta.');
    }
  };

  const updateMeta = async (meta: Meta) => {
    try {
      await dbUpdateMeta(meta);
      await refreshMetas();
    } catch (err) {
      console.error('Error updating meta:', err);
      throw new Error('Erro ao atualizar meta.');
    }
  };

  const addContribution = async (id: string, amount: number) => {
    try {
      await dbAddMetaContribution(id, amount);
      await refreshMetas();
    } catch (err) {
      console.error('Error adding contribution:', err);
      throw new Error('Erro ao adicionar contribuicao.');
    }
  };

  const deleteMeta = async (id: string) => {
    try {
      await dbDeleteMeta(id);
      setMetas((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error('Error deleting meta:', err);
      throw new Error('Erro ao excluir meta.');
    }
  };

  return (
    <MetasContext.Provider
      value={{
        metas,
        loading,
        error,
        addMeta,
        updateMeta,
        addContribution,
        deleteMeta,
        refreshMetas,
      }}
    >
      {children}
    </MetasContext.Provider>
  );
};

export const useMetas = (): MetasContextType => {
  const context = useContext(MetasContext);
  if (!context) {
    throw new Error('useMetas must be used within a MetasProvider');
  }
  return context;
};
