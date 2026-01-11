import initSqlJs, { Database } from 'sql.js';
import { Transaction, TransactionType, Patrimonio, PatrimonioHistory } from '../types';

const DB_STORAGE_KEY = 'gastos_io_db';

let db: Database | null = null;

export const initDatabase = async (): Promise<Database> => {
  if (db) return db;

  const SQL = await initSqlJs({
    locateFile: (file) => `https://sql.js.org/dist/${file}`,
  });

  // Try to restore from localStorage
  const savedDb = localStorage.getItem(DB_STORAGE_KEY);
  if (savedDb) {
    try {
      const uint8Array = new Uint8Array(JSON.parse(savedDb));
      db = new SQL.Database(uint8Array);
    } catch (error) {
      console.error('Error restoring database:', error);
      db = new SQL.Database();
    }
  } else {
    db = new SQL.Database();
  }

  // Create table if not exists
  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL
    );
  `);

  // Create patrimonio table if not exists
  db.run(`
    CREATE TABLE IF NOT EXISTS patrimonio (
      id TEXT PRIMARY KEY,
      value REAL NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);

  // Create patrimonio_history table if not exists
  db.run(`
    CREATE TABLE IF NOT EXISTS patrimonio_history (
      id TEXT PRIMARY KEY,
      value REAL NOT NULL,
      createdAt TEXT NOT NULL,
      note TEXT
    );
  `);

  saveToLocalStorage();
  return db;
};

const saveToLocalStorage = (): void => {
  if (!db) return;
  const data = db.export();
  const array = Array.from(data);
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(array));
};

export const addTransaction = async (
  transaction: Omit<Transaction, 'id'>
): Promise<Transaction> => {
  if (!db) {
    await initDatabase();
  }

  const id = crypto.randomUUID();
  const newTransaction: Transaction = { id, ...transaction };

  db!.run(
    `INSERT INTO transactions (id, date, description, category, amount, type) 
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      newTransaction.id,
      newTransaction.date,
      newTransaction.description,
      newTransaction.category,
      newTransaction.amount,
      newTransaction.type,
    ]
  );

  saveToLocalStorage();
  return newTransaction;
};

export const getAllTransactions = async (): Promise<Transaction[]> => {
  if (!db) {
    await initDatabase();
  }

  const result = db!.exec('SELECT * FROM transactions ORDER BY date DESC');

  if (result.length === 0) {
    return [];
  }

  const transactions: Transaction[] = result[0].values.map((row) => ({
    id: row[0] as string,
    date: row[1] as string,
    description: row[2] as string,
    category: row[3] as string,
    amount: row[4] as number,
    type: row[5] as TransactionType,
  }));

  return transactions;
};

export const deleteTransaction = async (id: string): Promise<void> => {
  if (!db) {
    await initDatabase();
  }

  db!.run('DELETE FROM transactions WHERE id = ?', [id]);
  saveToLocalStorage();
};

export const getTransactionById = async (
  id: string
): Promise<Transaction | null> => {
  if (!db) {
    await initDatabase();
  }

  const result = db!.exec('SELECT * FROM transactions WHERE id = ?', [id]);

  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }

  const row = result[0].values[0];
  return {
    id: row[0] as string,
    date: row[1] as string,
    description: row[2] as string,
    category: row[3] as string,
    amount: row[4] as number,
    type: row[5] as TransactionType,
  };
};

export const updateTransaction = async (
  transaction: Transaction
): Promise<Transaction> => {
  if (!db) {
    await initDatabase();
  }

  db!.run(
    `UPDATE transactions 
     SET date = ?, description = ?, category = ?, amount = ?, type = ?
     WHERE id = ?`,
    [
      transaction.date,
      transaction.description,
      transaction.category,
      transaction.amount,
      transaction.type,
      transaction.id,
    ]
  );

  saveToLocalStorage();
  return transaction;
};

// Utility to clear all data (useful for testing)
export const clearAllTransactions = async (): Promise<void> => {
  if (!db) {
    await initDatabase();
  }

  db!.run('DELETE FROM transactions');
  saveToLocalStorage();
};

// Patrimonio functions
const PATRIMONIO_ID = 'main_patrimonio';

export const getPatrimonio = async (): Promise<Patrimonio | null> => {
  if (!db) {
    await initDatabase();
  }

  const result = db!.exec('SELECT * FROM patrimonio WHERE id = ?', [PATRIMONIO_ID]);

  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }

  const row = result[0].values[0];
  return {
    id: row[0] as string,
    value: row[1] as number,
    updatedAt: row[2] as string,
  };
};

export const updatePatrimonio = async (value: number): Promise<Patrimonio> => {
  if (!db) {
    await initDatabase();
  }

  const updatedAt = new Date().toISOString();
  const existing = await getPatrimonio();

  if (existing) {
    db!.run(
      `UPDATE patrimonio SET value = ?, updatedAt = ? WHERE id = ?`,
      [value, updatedAt, PATRIMONIO_ID]
    );
  } else {
    db!.run(
      `INSERT INTO patrimonio (id, value, updatedAt) VALUES (?, ?, ?)`,
      [PATRIMONIO_ID, value, updatedAt]
    );
  }

  saveToLocalStorage();
  
  // Add to history automatically (after saveToLocalStorage)
  await addPatrimonioHistory(value);

  return { id: PATRIMONIO_ID, value, updatedAt };
};

// Patrimonio History functions
export const addPatrimonioHistory = async (value: number, note?: string): Promise<PatrimonioHistory> => {
  if (!db) {
    await initDatabase();
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  db!.run(
    `INSERT INTO patrimonio_history (id, value, createdAt, note) VALUES (?, ?, ?, ?)`,
    [id, value, createdAt, note || null]
  );

  saveToLocalStorage();
  return { id, value, createdAt, note };
};

export const getPatrimonioHistory = async (limit?: number): Promise<PatrimonioHistory[]> => {
  if (!db) {
    await initDatabase();
  }

  const query = limit 
    ? `SELECT * FROM patrimonio_history ORDER BY createdAt DESC LIMIT ${limit}`
    : `SELECT * FROM patrimonio_history ORDER BY createdAt ASC`;

  const result = db!.exec(query);

  if (result.length === 0) {
    return [];
  }

  const history: PatrimonioHistory[] = result[0].values.map((row) => ({
    id: row[0] as string,
    value: row[1] as number,
    createdAt: row[2] as string,
    note: row[3] as string | undefined,
  }));

  return history;
};

export const deletePatrimonioHistory = async (id: string): Promise<void> => {
  if (!db) {
    await initDatabase();
  }

  db!.run('DELETE FROM patrimonio_history WHERE id = ?', [id]);
  saveToLocalStorage();
};

// Export database as Uint8Array for backup/download
export const exportDatabase = async (): Promise<Uint8Array> => {
  if (!db) {
    await initDatabase();
  }
  return db!.export();
};

// Import database from Uint8Array backup
export const importDatabase = async (data: Uint8Array): Promise<void> => {
  const SQL = await initSqlJs({
    locateFile: (file) => `https://sql.js.org/dist/${file}`,
  });
  
  // Fecha o banco atual se existir
  if (db) {
    db.close();
  }
  
  // Cria novo banco a partir do backup
  db = new SQL.Database(data);
  
  // Salva no localStorage
  saveToLocalStorage();
};

// Importa transações (adiciona às existentes)
export const importTransactions = async (
  transactions: Omit<Transaction, 'id'>[]
): Promise<number> => {
  if (!db) {
    await initDatabase();
  }
  
  let imported = 0;
  
  for (const t of transactions) {
    const id = crypto.randomUUID();
    
    db!.run(
      `INSERT INTO transactions (id, date, description, category, amount, type) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, t.date, t.description, t.category, t.amount, t.type]
    );
    
    imported++;
  }
  
  saveToLocalStorage();
  return imported;
};

// ============================================================
// FUNÇÕES SQL DIRETAS
// ============================================================

export interface SQLResult {
  columns: string[];
  values: any[][];
}

/**
 * Executa uma query SQL SELECT e retorna os resultados
 */
export const runQuery = async (sql: string, params?: any[]): Promise<SQLResult[]> => {
  if (!db) {
    await initDatabase();
  }
  return db!.exec(sql, params);
};

/**
 * Executa uma query SQL de modificação (INSERT, UPDATE, DELETE)
 */
export const runStatement = async (sql: string, params?: any[]): Promise<void> => {
  if (!db) {
    await initDatabase();
  }
  db!.run(sql, params);
  saveToLocalStorage();
};

/**
 * Retorna transações do mês atual usando SQL
 */
export const getCurrentMonthTransactions = async (): Promise<Transaction[]> => {
  if (!db) {
    await initDatabase();
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  const endDate = `${year}-${month}-31`;

  const result = db!.exec(
    `SELECT * FROM transactions 
     WHERE date >= ? AND date <= ?
     ORDER BY date DESC`,
    [startDate, endDate]
  );

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row) => ({
    id: row[0] as string,
    date: row[1] as string,
    description: row[2] as string,
    category: row[3] as string,
    amount: row[4] as number,
    type: row[5] as TransactionType,
  }));
};

/**
 * Retorna transações filtradas por período usando SQL
 */
export const getTransactionsByPeriod = async (
  startDate: string,
  endDate: string
): Promise<Transaction[]> => {
  if (!db) {
    await initDatabase();
  }

  const result = db!.exec(
    `SELECT * FROM transactions 
     WHERE date >= ? AND date <= ?
     ORDER BY date DESC`,
    [startDate, endDate]
  );

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row) => ({
    id: row[0] as string,
    date: row[1] as string,
    description: row[2] as string,
    category: row[3] as string,
    amount: row[4] as number,
    type: row[5] as TransactionType,
  }));
};

/**
 * Retorna soma de transações agrupadas por categoria (mês atual)
 */
export const getCurrentMonthByCategory = async (): Promise<{ category: string; total: number; type: TransactionType }[]> => {
  if (!db) {
    await initDatabase();
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  const endDate = `${year}-${month}-31`;

  const result = db!.exec(
    `SELECT category, SUM(amount) as total, type 
     FROM transactions 
     WHERE date >= ? AND date <= ?
     GROUP BY category, type
     ORDER BY total DESC`,
    [startDate, endDate]
  );

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row) => ({
    category: row[0] as string,
    total: row[1] as number,
    type: row[2] as TransactionType,
  }));
};

/**
 * Retorna totais do mês atual (receitas, despesas, saldo)
 */
export const getCurrentMonthTotals = async (): Promise<{ income: number; expenses: number; balance: number }> => {
  if (!db) {
    await initDatabase();
  }

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  const endDate = `${year}-${month}-31`;

  const result = db!.exec(
    `SELECT 
       COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0) as income,
       COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0) as expenses
     FROM transactions 
     WHERE date >= ? AND date <= ?`,
    [startDate, endDate]
  );

  if (result.length === 0 || result[0].values.length === 0) {
    return { income: 0, expenses: 0, balance: 0 };
  }

  const income = result[0].values[0][0] as number;
  const expenses = result[0].values[0][1] as number;

  return {
    income,
    expenses,
    balance: income - expenses,
  };
};

/**
 * Retorna totais por mês (para gráficos históricos)
 */
export const getMonthlyTotals = async (months: number = 12): Promise<{ month: string; income: number; expenses: number }[]> => {
  if (!db) {
    await initDatabase();
  }

  const result = db!.exec(
    `SELECT 
       strftime('%Y-%m', date) as month,
       COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0) as income,
       COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0) as expenses
     FROM transactions 
     WHERE date >= date('now', '-${months} months')
     GROUP BY strftime('%Y-%m', date)
     ORDER BY month ASC`
  );

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row) => ({
    month: row[0] as string,
    income: row[1] as number,
    expenses: row[2] as number,
  }));
};

/**
 * Busca transações por descrição (LIKE)
 */
export const searchTransactions = async (searchTerm: string): Promise<Transaction[]> => {
  if (!db) {
    await initDatabase();
  }

  const result = db!.exec(
    `SELECT * FROM transactions 
     WHERE description LIKE ?
     ORDER BY date DESC`,
    [`%${searchTerm}%`]
  );

  if (result.length === 0) {
    return [];
  }

  return result[0].values.map((row) => ({
    id: row[0] as string,
    date: row[1] as string,
    description: row[2] as string,
    category: row[3] as string,
    amount: row[4] as number,
    type: row[5] as TransactionType,
  }));
};

// Expor db globalmente para debug no console do browser
if (typeof window !== 'undefined') {
  (window as any).__gastosDB = {
    getDb: () => db,
    runQuery,
    runStatement,
  };
}
