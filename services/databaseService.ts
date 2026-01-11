import initSqlJs, { Database } from 'sql.js';
import { Transaction, TransactionType, Patrimonio, PatrimonioHistory } from '../types';

const DB_STORAGE_KEY = 'gastos_io_db';

let db: Database | null = null;

// ============================================================
// HELPER FUNCTIONS
// ============================================================

/**
 * Ensures the database is initialized and returns it
 */
const ensureDb = async (): Promise<Database> => {
  if (!db) {
    await initDatabase();
  }
  return db!;
};

/**
 * Maps a database row to a Transaction object
 */
const rowToTransaction = (row: any[]): Transaction => ({
  id: row[0] as string,
  date: row[1] as string,
  description: row[2] as string,
  category: row[3] as string,
  amount: row[4] as number,
  type: row[5] as TransactionType,
});

/**
 * Maps a database row to a PatrimonioHistory object
 */
const rowToPatrimonioHistory = (row: any[]): PatrimonioHistory => ({
  id: row[0] as string,
  value: row[1] as number,
  createdAt: row[2] as string,
  note: row[3] as string | undefined,
});

/**
 * Extracts results from SQL query result and maps with provided mapper
 * Returns empty array if no results
 */
const extractResults = <T>(result: any[], mapper: (row: any[]) => T): T[] => {
  if (result.length === 0 || !result[0].values) {
    return [];
  }
  return result[0].values.map(mapper);
};

// ============================================================
// DATABASE INITIALIZATION
// ============================================================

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

  // Create tables if not exist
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

  db.run(`
    CREATE TABLE IF NOT EXISTS patrimonio (
      id TEXT PRIMARY KEY,
      value REAL NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);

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

// ============================================================
// TRANSACTION CRUD
// ============================================================

export const addTransaction = async (
  transaction: Omit<Transaction, 'id'>
): Promise<Transaction> => {
  const database = await ensureDb();
  
  const id = crypto.randomUUID();
  const newTransaction: Transaction = { id, ...transaction };

  database.run(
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
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM transactions ORDER BY date DESC');
  return extractResults(result, rowToTransaction);
};

export const deleteTransaction = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM transactions WHERE id = ?', [id]);
  saveToLocalStorage();
};

export const getTransactionById = async (
  id: string
): Promise<Transaction | null> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM transactions WHERE id = ?', [id]);

  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }

  return rowToTransaction(result[0].values[0]);
};

export const updateTransaction = async (
  transaction: Transaction
): Promise<Transaction> => {
  const database = await ensureDb();

  database.run(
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

export const clearAllTransactions = async (): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM transactions');
  saveToLocalStorage();
};

// ============================================================
// PATRIMONIO CRUD
// ============================================================

const PATRIMONIO_ID = 'main_patrimonio';

export const getPatrimonio = async (): Promise<Patrimonio | null> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM patrimonio WHERE id = ?', [PATRIMONIO_ID]);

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
  const database = await ensureDb();

  const updatedAt = new Date().toISOString();
  const existing = await getPatrimonio();

  if (existing) {
    database.run(
      `UPDATE patrimonio SET value = ?, updatedAt = ? WHERE id = ?`,
      [value, updatedAt, PATRIMONIO_ID]
    );
  } else {
    database.run(
      `INSERT INTO patrimonio (id, value, updatedAt) VALUES (?, ?, ?)`,
      [PATRIMONIO_ID, value, updatedAt]
    );
  }

  saveToLocalStorage();
  
  // Add to history automatically
  await addPatrimonioHistory(value);

  return { id: PATRIMONIO_ID, value, updatedAt };
};

// ============================================================
// PATRIMONIO HISTORY
// ============================================================

export const addPatrimonioHistory = async (value: number, note?: string): Promise<PatrimonioHistory> => {
  const database = await ensureDb();

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();

  database.run(
    `INSERT INTO patrimonio_history (id, value, createdAt, note) VALUES (?, ?, ?, ?)`,
    [id, value, createdAt, note || null]
  );

  saveToLocalStorage();
  return { id, value, createdAt, note };
};

export const getPatrimonioHistory = async (limit?: number): Promise<PatrimonioHistory[]> => {
  const database = await ensureDb();

  const query = limit 
    ? `SELECT * FROM patrimonio_history ORDER BY createdAt DESC LIMIT ${limit}`
    : `SELECT * FROM patrimonio_history ORDER BY createdAt ASC`;

  const result = database.exec(query);
  return extractResults(result, rowToPatrimonioHistory);
};

export const deletePatrimonioHistory = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM patrimonio_history WHERE id = ?', [id]);
  saveToLocalStorage();
};

// ============================================================
// DATABASE IMPORT/EXPORT
// ============================================================

export const exportDatabase = async (): Promise<Uint8Array> => {
  const database = await ensureDb();
  return database.export();
};

export const importDatabase = async (data: Uint8Array): Promise<void> => {
  const SQL = await initSqlJs({
    locateFile: (file) => `https://sql.js.org/dist/${file}`,
  });
  
  if (db) {
    db.close();
  }
  
  db = new SQL.Database(data);
  saveToLocalStorage();
};

export const importTransactions = async (
  transactions: Omit<Transaction, 'id'>[]
): Promise<number> => {
  const database = await ensureDb();
  
  let imported = 0;
  
  for (const t of transactions) {
    const id = crypto.randomUUID();
    
    database.run(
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
// SQL QUERY HELPERS
// ============================================================

export interface SQLResult {
  columns: string[];
  values: any[][];
}

export const runQuery = async (sql: string, params?: any[]): Promise<SQLResult[]> => {
  const database = await ensureDb();
  return database.exec(sql, params);
};

export const runStatement = async (sql: string, params?: any[]): Promise<void> => {
  const database = await ensureDb();
  database.run(sql, params);
  saveToLocalStorage();
};

// ============================================================
// TRANSACTION QUERIES
// ============================================================

export const getCurrentMonthTransactions = async (): Promise<Transaction[]> => {
  const database = await ensureDb();

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  const endDate = `${year}-${month}-31`;

  const result = database.exec(
    `SELECT * FROM transactions 
     WHERE date >= ? AND date <= ?
     ORDER BY date DESC`,
    [startDate, endDate]
  );

  return extractResults(result, rowToTransaction);
};

export const getTransactionsByPeriod = async (
  startDate: string,
  endDate: string
): Promise<Transaction[]> => {
  const database = await ensureDb();

  const result = database.exec(
    `SELECT * FROM transactions 
     WHERE date >= ? AND date <= ?
     ORDER BY date DESC`,
    [startDate, endDate]
  );

  return extractResults(result, rowToTransaction);
};

export const getCurrentMonthByCategory = async (): Promise<{ category: string; total: number; type: TransactionType }[]> => {
  const database = await ensureDb();

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  const endDate = `${year}-${month}-31`;

  const result = database.exec(
    `SELECT category, SUM(amount) as total, type 
     FROM transactions 
     WHERE date >= ? AND date <= ?
     GROUP BY category, type
     ORDER BY total DESC`,
    [startDate, endDate]
  );

  return extractResults(result, (row) => ({
    category: row[0] as string,
    total: row[1] as number,
    type: row[2] as TransactionType,
  }));
};

export const getCurrentMonthTotals = async (): Promise<{ income: number; expenses: number; balance: number }> => {
  const database = await ensureDb();

  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const startDate = `${year}-${month}-01`;
  const endDate = `${year}-${month}-31`;

  const result = database.exec(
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

export const getMonthlyTotals = async (months: number = 12): Promise<{ month: string; income: number; expenses: number }[]> => {
  const database = await ensureDb();

  const result = database.exec(
    `SELECT 
       strftime('%Y-%m', date) as month,
       COALESCE(SUM(CASE WHEN type = 'INCOME' THEN amount ELSE 0 END), 0) as income,
       COALESCE(SUM(CASE WHEN type = 'EXPENSE' THEN amount ELSE 0 END), 0) as expenses
     FROM transactions 
     WHERE date >= date('now', '-${months} months')
     GROUP BY strftime('%Y-%m', date)
     ORDER BY month ASC`
  );

  return extractResults(result, (row) => ({
    month: row[0] as string,
    income: row[1] as number,
    expenses: row[2] as number,
  }));
};

export const searchTransactions = async (searchTerm: string): Promise<Transaction[]> => {
  const database = await ensureDb();

  const result = database.exec(
    `SELECT * FROM transactions 
     WHERE description LIKE ?
     ORDER BY date DESC`,
    [`%${searchTerm}%`]
  );

  return extractResults(result, rowToTransaction);
};

// Debug exports for browser console
if (typeof window !== 'undefined') {
  (window as any).__gastosDB = {
    getDb: () => db,
    runQuery,
    runStatement,
  };
}
