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
  secondaryValue?: number;
}

export interface AIResponse {
  insight: string;
  sentiment: 'positive' | 'negative' | 'neutral';
  actionableItem?: string;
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