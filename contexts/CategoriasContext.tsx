import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Category, TransactionType } from '../types';
import {
  initDatabase,
  getAllCategories,
  getCategoriesByType as dbGetCategoriesByType,
  addCategory as dbAddCategory,
  updateCategory as dbUpdateCategory,
  toggleCategoryActive as dbToggleCategoryActive,
  deleteCategory as dbDeleteCategory,
  setDefaultCategory as dbSetDefaultCategory,
  getDefaultCategory as dbGetDefaultCategory,
  getCategoryUsage as dbGetCategoryUsage,
  replaceCategoryReferences as dbReplaceCategoryReferences,
} from '../services/databaseService';

interface CategoriasContextType {
  categories: Category[];
  loading: boolean;
  error: string | null;
  refreshCategories: () => Promise<void>;
  // Helpers
  getByType: (type: TransactionType, options?: { includeInactive?: boolean }) => Category[];
  getDefaultByType: (type: TransactionType) => Category | null;
  getCategoryColor: (name: string, type?: TransactionType) => string;
  // Actions
  addCategory: (data: { name: string; type: TransactionType }) => Promise<Category>;
  updateCategory: (category: Category) => Promise<Category>;
  toggleCategoryActive: (id: string, isActive: boolean) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  getCategoryUsage: (name: string) => Promise<{ transactions: number; recorrencias: number; orcamentos: number }>;
  replaceCategoryReferences: (oldName: string, newName: string) => Promise<void>;
  setDefaultCategory: (id: string, type: TransactionType) => Promise<void>;
}

const CategoriasContext = createContext<CategoriasContextType | null>(null);

export const CategoriasProvider = ({ children }: { children: React.ReactNode }) => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshCategories = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getAllCategories();
      setCategories(data);
    } catch (err) {
      console.error('Error fetching categories:', err);
      setError('Erro ao carregar categorias.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      try {
        await initDatabase();
        await refreshCategories();
      } catch (err) {
        console.error('Error initializing database for categories:', err);
        setError('Erro ao inicializar banco de dados.');
        setLoading(false);
      }
    };
    init();
  }, [refreshCategories]);

  // Helper: Get categories by type
  const getByType = useCallback(
    (type: TransactionType, options?: { includeInactive?: boolean }): Category[] => {
      const includeInactive = options?.includeInactive ?? false;
      return categories
        .filter((c) => c.type === type && (includeInactive || c.isActive))
        .sort((a, b) => a.sortOrder - b.sortOrder);
    },
    [categories]
  );

  // Helper: Get default category by type
  const getDefaultByType = useCallback(
    (type: TransactionType): Category | null => {
      // Find the default category
      const defaultCat = categories.find((c) => c.type === type && c.isDefault && c.isActive);
      if (defaultCat) return defaultCat;

      // Fallback to first active category
      const firstActive = categories
        .filter((c) => c.type === type && c.isActive)
        .sort((a, b) => a.sortOrder - b.sortOrder)[0];
      
      return firstActive || null;
    },
    [categories]
  );

  // Helper: Get category color by name
  const getCategoryColor = useCallback(
    (name: string, type?: TransactionType): string => {
      const cat = categories.find(
        (c) => c.name === name && (type === undefined || c.type === type)
      );
      return cat?.color || '#6b7280'; // fallback gray
    },
    [categories]
  );

  // Action: Add category
  const addCategory = async (data: { name: string; type: TransactionType }): Promise<Category> => {
    try {
      const newCategory = await dbAddCategory(data);
      setCategories((prev) => [...prev, newCategory]);
      return newCategory;
    } catch (err) {
      console.error('Error adding category:', err);
      throw new Error('Erro ao adicionar categoria.');
    }
  };

  // Action: Update category
  const updateCategory = async (category: Category): Promise<Category> => {
    try {
      const updatedCategory = await dbUpdateCategory(category);
      setCategories((prev) =>
        prev.map((c) => (c.id === updatedCategory.id ? updatedCategory : c))
      );
      return updatedCategory;
    } catch (err) {
      console.error('Error updating category:', err);
      throw new Error('Erro ao atualizar categoria.');
    }
  };

  // Action: Toggle category active state
  const toggleCategoryActive = async (id: string, isActive: boolean): Promise<void> => {
    try {
      await dbToggleCategoryActive(id, isActive);
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isActive, updatedAt: new Date().toISOString() } : c))
      );
    } catch (err) {
      console.error('Error toggling category active:', err);
      throw new Error('Erro ao atualizar status da categoria.');
    }
  };

  // Action: Delete category (hard delete)
  const deleteCategory = async (id: string): Promise<void> => {
    try {
      await dbDeleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      console.error('Error deleting category:', err);
      throw new Error('Erro ao excluir categoria.');
    }
  };

  const getCategoryUsage = async (name: string): Promise<{ transactions: number; recorrencias: number; orcamentos: number }> => {
    try {
      return await dbGetCategoryUsage(name);
    } catch (err) {
      console.error('Error fetching category usage:', err);
      throw new Error('Erro ao verificar uso da categoria.');
    }
  };

  const replaceCategoryReferences = async (oldName: string, newName: string): Promise<void> => {
    try {
      await dbReplaceCategoryReferences(oldName, newName);
    } catch (err) {
      console.error('Error replacing category references:', err);
      throw new Error('Erro ao substituir categoria nas transações.');
    }
  };

  // Action: Set default category
  const setDefaultCategory = async (id: string, type: TransactionType): Promise<void> => {
    try {
      await dbSetDefaultCategory(id, type);
      setCategories((prev) =>
        prev.map((c) => {
          if (c.type === type) {
            return { ...c, isDefault: c.id === id, updatedAt: new Date().toISOString() };
          }
          return c;
        })
      );
    } catch (err) {
      console.error('Error setting default category:', err);
      throw new Error('Erro ao definir categoria padrao.');
    }
  };

  return (
    <CategoriasContext.Provider
      value={{
        categories,
        loading,
        error,
        refreshCategories,
        getByType,
        getDefaultByType,
        getCategoryColor,
        addCategory,
        updateCategory,
        toggleCategoryActive,
        deleteCategory,
        getCategoryUsage,
        replaceCategoryReferences,
        setDefaultCategory,
      }}
    >
      {children}
    </CategoriasContext.Provider>
  );
};

export const useCategorias = (): CategoriasContextType => {
  const context = useContext(CategoriasContext);
  if (!context) {
    throw new Error('useCategorias must be used within a CategoriasProvider');
  }
  return context;
};
