export enum TransactionType {
  INCOME = 'INCOME',
  EXPENSE = 'EXPENSE',
}

export interface Transaction {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: TransactionType;
  time?: string; // Formato HH:mm (ex: "14:30")
}

export interface Patrimonio {
  id: string;
  value: number;
  updatedAt: string;
}

export interface PatrimonioHistory {
  id: string;
  value: number;
  createdAt: string;
  note?: string;
}

export interface ChartDataPoint {
  name: string;
  value: number;
}

export interface AIResponse {
  insight: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  actionableItem?: string;
}

export type AIInsightType = 'cashflow' | 'anomaly' | 'education' | 'general';

export interface AIInsight {
  title: string;
  message: string;
  type: AIInsightType;
}

export interface ExtractedTransaction {
  id: string;
  selected: boolean;
  date: string;
  description: string;
  category: string;
  amount: number;
  type: TransactionType;
  confidence?: number;
}

// ============================================================
// RECORRÊNCIAS (Recurring Transactions)
// ============================================================

export type RecurrenceFrequency = 'MONTHLY';

export interface Recorrencia {
  id: string;
  description: string;
  category: string;
  amount: number;
  type: TransactionType;
  frequency: RecurrenceFrequency;
  dayOfMonth: number;
  isActive: boolean;
  startDate: string;
  endDate?: string;
  lastGeneratedDate?: string;
  createdAt: string;
}

// ============================================================
// ORÇAMENTOS (Budgets)
// ============================================================

export interface Orcamento {
  id: string;
  category: string;
  monthlyLimit: number;
  alertThreshold: number;
  month: string;
  createdAt: string;
}

export interface OrcamentoWithSpending extends Orcamento {
  spent: number;
  remaining: number;
  percentUsed: number;
  isOverBudget: boolean;
  isNearLimit: boolean;
}

// ============================================================
// METAS (Goals)
// ============================================================

export interface Meta {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline?: string;
  isCompleted: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface MetaWithProgress extends Meta {
  percentComplete: number;
  amountRemaining: number;
  daysRemaining?: number;
}

// ============================================================
// CATEGORIAS (Categories)
// ============================================================

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  color: string;
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}