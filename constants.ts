import { TransactionType } from './types';

// Category options for select dropdowns (with label/value format)
export const EXPENSE_CATEGORIES = [
  { value: 'Moradia', label: 'Moradia' },
  { value: 'Alimentacao', label: 'Alimentacao' },
  { value: 'Transporte', label: 'Transporte' },
  { value: 'Lazer', label: 'Lazer' },
  { value: 'Saude', label: 'Saude' },
  { value: 'Educacao', label: 'Educacao' },
  { value: 'Assinaturas', label: 'Assinaturas' },
  { value: 'Compras', label: 'Compras' },
  { value: 'Contas', label: 'Contas' },
  { value: 'Investimentos', label: 'Investimentos' },
  { value: 'Outros', label: 'Outros' },
] as const;

export const INCOME_CATEGORIES = [
  { value: 'Salario', label: 'Salario' },
  { value: 'Freelance', label: 'Freelance' },
  { value: 'Investimentos', label: 'Investimentos' },
  { value: 'Outros', label: 'Outros' },
] as const;

export const TYPE_OPTIONS = [
  { value: TransactionType.EXPENSE, label: 'Despesa' },
  { value: TransactionType.INCOME, label: 'Receita' },
] as const;

// Plain string arrays for AI service prompts
export const EXPENSE_CATEGORY_NAMES = EXPENSE_CATEGORIES.map(c => c.value);
export const INCOME_CATEGORY_NAMES = INCOME_CATEGORIES.map(c => c.value);

// Default categories by type
export const DEFAULT_EXPENSE_CATEGORY = 'Moradia';
export const DEFAULT_INCOME_CATEGORY = 'Salario';

/**
 * Get categories based on transaction type
 */
export const getCategoriesForType = (type: TransactionType) => {
  return type === TransactionType.EXPENSE ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
};

/**
 * Get default category based on transaction type
 */
export const getDefaultCategoryForType = (type: TransactionType) => {
  return type === TransactionType.EXPENSE ? DEFAULT_EXPENSE_CATEGORY : DEFAULT_INCOME_CATEGORY;
};
