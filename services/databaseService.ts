import initSqlJs, { Database } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import {
  Transaction,
  TransactionType,
  Patrimonio,
  PatrimonioHistory,
  Recorrencia,
  RecurrenceFrequency,
  Orcamento,
  OrcamentoWithSpending,
  Meta,
  MetaWithProgress,
  Category,
} from '../types';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
} from '../constants';
import { getCurrentMonthKey, getMonthDateRange } from '../utils/months';

const DB_STORAGE_KEY = 'gastos_io_db';

let db: Database | null = null;

const resolveSqlWasmFile = (file: string): string => {
  if (file === 'sql-wasm.wasm') return sqlWasmUrl;
  return file;
};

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
  time: (row[6] as string | null) ?? undefined,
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
 * Maps a database row to a Recorrencia object
 */
const rowToRecorrencia = (row: any[]): Recorrencia => ({
  id: row[0] as string,
  description: row[1] as string,
  category: row[2] as string,
  amount: row[3] as number,
  type: row[4] as TransactionType,
  frequency: row[5] as RecurrenceFrequency,
  dayOfMonth: row[6] as number,
  isActive: Boolean(row[7]),
  startDate: row[8] as string,
  endDate: row[9] as string | undefined,
  lastGeneratedDate: row[10] as string | undefined,
  createdAt: row[11] as string,
});

/**
 * Maps a database row to an Orcamento object
 */
const rowToOrcamento = (row: any[]): Orcamento => ({
  id: row[0] as string,
  category: row[1] as string,
  monthlyLimit: row[2] as number,
  alertThreshold: row[3] as number,
  month: row[4] as string,
  createdAt: row[5] as string,
});

/**
 * Maps a database row to a Meta object
 */
const rowToMeta = (row: any[]): Meta => ({
  id: row[0] as string,
  name: row[1] as string,
  targetAmount: row[2] as number,
  currentAmount: row[3] as number,
  deadline: row[4] as string | undefined,
  isCompleted: Boolean(row[5]),
  createdAt: row[6] as string,
  completedAt: row[7] as string | undefined,
});

/**
 * Maps a database row to a Category object
 */
const rowToCategory = (row: any[]): Category => ({
  id: row[0] as string,
  name: row[1] as string,
  type: row[2] as TransactionType,
  color: row[3] as string,
  isDefault: Boolean(row[4]),
  isActive: Boolean(row[5]),
  sortOrder: row[6] as number,
  createdAt: row[7] as string,
  updatedAt: row[8] as string,
});

// Color palettes for categories
const EXPENSE_COLORS = [
  '#000000', // Casa - black
  '#15803d', // Alimentacao - green
  '#dc2626', // Transporte - red
  '#7c3aed', // Lazer - purple
  '#ea580c', // Saude - orange
  '#4f46e5', // Assinaturas - indigo
  '#db2777', // Compras - pink
  '#f59e0b', // Investimentos - amber
  '#6b7280', // Outros - gray
];

const INCOME_COLORS = [
  '#059669', // Salario - emerald
  '#0d9488', // Freelance - teal
  '#0891b2', // Investimentos - cyan
  '#6b7280', // Outros - gray
];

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
    locateFile: resolveSqlWasmFile,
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
      type TEXT NOT NULL,
      time TEXT
    );
  `);

  // Migration: Add time column if it doesn't exist
  try {
    const columns = db.exec("PRAGMA table_info(transactions)");
    const hasTimeColumn = columns.length > 0 && 
      columns[0].values.some((col: any[]) => col[1] === 'time');
    
    if (!hasTimeColumn) {
      db.run("ALTER TABLE transactions ADD COLUMN time TEXT");
    }
  } catch (error) {
    console.error('Migration error:', error);
  }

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

  db.run(`
    CREATE TABLE IF NOT EXISTS recorrencias (
      id TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      frequency TEXT NOT NULL,
      dayOfMonth INTEGER NOT NULL,
      isActive INTEGER NOT NULL DEFAULT 1,
      startDate TEXT NOT NULL,
      endDate TEXT,
      lastGeneratedDate TEXT,
      createdAt TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orcamentos (
      id TEXT PRIMARY KEY,
      category TEXT NOT NULL,
      monthlyLimit REAL NOT NULL,
      alertThreshold REAL NOT NULL DEFAULT 0.8,
      month TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      UNIQUE(category, month)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS metas (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      targetAmount REAL NOT NULL,
      currentAmount REAL NOT NULL DEFAULT 0,
      deadline TEXT,
      isCompleted INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      completedAt TEXT
    );
  `);

  // Categories table
  db.run(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      color TEXT NOT NULL,
      isDefault INTEGER NOT NULL DEFAULT 0,
      isActive INTEGER NOT NULL DEFAULT 1,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      UNIQUE(name, type)
    );
  `);

  // Seed categories if table is empty
  await seedCategoriesIfEmpty(db);

  saveToLocalStorage();
  return db;
};

/**
 * Seeds categories from constants if the table is empty
 */
const seedCategoriesIfEmpty = async (database: Database): Promise<void> => {
  const result = database.exec('SELECT COUNT(*) FROM categories');
  const count = result.length > 0 && result[0].values[0] ? (result[0].values[0][0] as number) : 0;
  
  if (count > 0) {
    return; // Already has categories
  }

  const now = new Date().toISOString();

  // Seed expense categories
  EXPENSE_CATEGORIES.forEach((cat, index) => {
    const id = crypto.randomUUID();
    const color = EXPENSE_COLORS[index % EXPENSE_COLORS.length];
    const isDefault = index === 0 ? 1 : 0;
    
    database.run(
      `INSERT INTO categories (id, name, type, color, isDefault, isActive, sortOrder, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [id, cat.value, TransactionType.EXPENSE, color, isDefault, index, now, now]
    );
  });

  // Seed income categories
  INCOME_CATEGORIES.forEach((cat, index) => {
    const id = crypto.randomUUID();
    const color = INCOME_COLORS[index % INCOME_COLORS.length];
    const isDefault = index === 0 ? 1 : 0;
    
    database.run(
      `INSERT INTO categories (id, name, type, color, isDefault, isActive, sortOrder, createdAt, updatedAt)
       VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [id, cat.value, TransactionType.INCOME, color, isDefault, index, now, now]
    );
  });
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
    `INSERT INTO transactions (id, date, description, category, amount, type, time) 
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      newTransaction.id,
      newTransaction.date,
      newTransaction.description,
      newTransaction.category,
      newTransaction.amount,
      newTransaction.type,
      newTransaction.time || null,
    ]
  );

  saveToLocalStorage();
  return newTransaction;
};

export const getAllTransactions = async (): Promise<Transaction[]> => {
  const database = await ensureDb();
  const result = database.exec(
    `SELECT * FROM transactions
     ORDER BY
       date DESC,
       CASE WHEN time IS NULL OR time = '' THEN 1 ELSE 0 END ASC,
       time DESC,
       rowid DESC`
  );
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
     SET date = ?, description = ?, category = ?, amount = ?, type = ?, time = ?
     WHERE id = ?`,
    [
      transaction.date,
      transaction.description,
      transaction.category,
      transaction.amount,
      transaction.type,
      transaction.time || null,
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

/**
 * Verifica se o banco de dados está vazio (sem transações)
 */
export const isDatabaseEmpty = async (): Promise<boolean> => {
  const database = await ensureDb();
  const result = database.exec('SELECT COUNT(*) as count FROM transactions');
  
  if (result.length === 0 || !result[0].values || result[0].values.length === 0) {
    return true;
  }
  
  const count = result[0].values[0][0] as number;
  return count === 0;
};

export const importDatabase = async (data: Uint8Array): Promise<void> => {
  const SQL = await initSqlJs({
    locateFile: resolveSqlWasmFile,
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
      `INSERT INTO transactions (id, date, description, category, amount, type, time) 
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [id, t.date, t.description, t.category, t.amount, t.type, t.time || null]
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
  const { startDate, endDate } = getMonthDateRange(getCurrentMonthKey());
  return getTransactionsByPeriod(startDate, endDate);
};

export const getTransactionsByPeriod = async (
  startDate: string,
  endDate: string
): Promise<Transaction[]> => {
  const database = await ensureDb();

  const result = database.exec(
    `SELECT * FROM transactions 
     WHERE date >= ? AND date <= ?
     ORDER BY
       date DESC,
       CASE WHEN time IS NULL OR time = '' THEN 1 ELSE 0 END ASC,
       time DESC,
       rowid DESC`,
    [startDate, endDate]
  );

  return extractResults(result, rowToTransaction);
};

export const getCurrentMonthByCategory = async (): Promise<{ category: string; total: number; type: TransactionType }[]> => {
  return getMonthByCategory(getCurrentMonthKey());
};

export const getMonthByCategory = async (month: string): Promise<{ category: string; total: number; type: TransactionType }[]> => {
  const database = await ensureDb();
  const { startDate, endDate } = getMonthDateRange(month);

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
  const { startDate, endDate } = getMonthDateRange(getCurrentMonthKey());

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
     ORDER BY
       date DESC,
       CASE WHEN time IS NULL OR time = '' THEN 1 ELSE 0 END ASC,
       time DESC,
       rowid DESC`,
    [`%${searchTerm}%`]
  );

  return extractResults(result, rowToTransaction);
};

// ============================================================
// RECORRÊNCIAS CRUD
// ============================================================

export const addRecorrencia = async (
  recorrencia: Omit<Recorrencia, 'id' | 'createdAt' | 'lastGeneratedDate'>
): Promise<Recorrencia> => {
  const database = await ensureDb();

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const newRecorrencia: Recorrencia = {
    id,
    ...recorrencia,
    lastGeneratedDate: undefined,
    createdAt,
  };

  database.run(
    `INSERT INTO recorrencias (id, description, category, amount, type, frequency, dayOfMonth, isActive, startDate, endDate, lastGeneratedDate, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newRecorrencia.id,
      newRecorrencia.description,
      newRecorrencia.category,
      newRecorrencia.amount,
      newRecorrencia.type,
      newRecorrencia.frequency,
      newRecorrencia.dayOfMonth,
      newRecorrencia.isActive ? 1 : 0,
      newRecorrencia.startDate,
      newRecorrencia.endDate || null,
      newRecorrencia.lastGeneratedDate || null,
      newRecorrencia.createdAt,
    ]
  );

  saveToLocalStorage();
  return newRecorrencia;
};

export const getAllRecorrencias = async (): Promise<Recorrencia[]> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM recorrencias ORDER BY createdAt DESC');
  return extractResults(result, rowToRecorrencia);
};

export const getActiveRecorrencias = async (): Promise<Recorrencia[]> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM recorrencias WHERE isActive = 1 ORDER BY dayOfMonth ASC');
  return extractResults(result, rowToRecorrencia);
};

export const updateRecorrencia = async (recorrencia: Recorrencia): Promise<Recorrencia> => {
  const database = await ensureDb();

  database.run(
    `UPDATE recorrencias
     SET description = ?, category = ?, amount = ?, type = ?, frequency = ?, dayOfMonth = ?, isActive = ?, startDate = ?, endDate = ?, lastGeneratedDate = ?
     WHERE id = ?`,
    [
      recorrencia.description,
      recorrencia.category,
      recorrencia.amount,
      recorrencia.type,
      recorrencia.frequency,
      recorrencia.dayOfMonth,
      recorrencia.isActive ? 1 : 0,
      recorrencia.startDate,
      recorrencia.endDate || null,
      recorrencia.lastGeneratedDate || null,
      recorrencia.id,
    ]
  );

  saveToLocalStorage();
  return recorrencia;
};

export const toggleRecorrenciaActive = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('UPDATE recorrencias SET isActive = NOT isActive WHERE id = ?', [id]);
  saveToLocalStorage();
};

export const deleteRecorrencia = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM recorrencias WHERE id = ?', [id]);
  saveToLocalStorage();
};

let isProcessingRecorrencias = false;

export const processRecorrencias = async (): Promise<Transaction[]> => {
  // Lock para evitar execução concorrente
  if (isProcessingRecorrencias) return [];
  isProcessingRecorrencias = true;

  try {
    const database = await ensureDb();
    const recorrencias = await getActiveRecorrencias();
    const generatedTransactions: Transaction[] = [];
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    const currentDay = today.getDate();

    for (const rec of recorrencias) {
      // Check if endDate has passed
      if (rec.endDate && new Date(rec.endDate) < today) {
        continue;
      }

      // Check if startDate is in the future
      if (new Date(rec.startDate) > today) {
        continue;
      }

      // Determina o ponto de partida: mês seguinte ao último gerado, ou mês de início
      const recStartDate = new Date(rec.startDate);
      let iterYear: number;
      let iterMonth: number;

      if (rec.lastGeneratedDate) {
        const lastGenDate = new Date(rec.lastGeneratedDate);
        iterMonth = lastGenDate.getMonth() + 1;
        iterYear = lastGenDate.getFullYear();
        if (iterMonth > 11) {
          iterMonth = 0;
          iterYear++;
        }
      } else {
        iterMonth = recStartDate.getMonth();
        iterYear = recStartDate.getFullYear();
      }

      // Itera do ponto de partida até o mês atual, backfillando meses perdidos
      // (ex.: recorrência do dia 31 em mês de 30 dias quando o usuário não logou no dia)
      while (
        iterYear < currentYear ||
        (iterYear === currentYear && iterMonth <= currentMonth)
      ) {
        const daysInIterMonth = new Date(iterYear, iterMonth + 1, 0).getDate();
        const expectedDay = Math.min(rec.dayOfMonth, daysInIterMonth);
        const expectedDate = new Date(iterYear, iterMonth, expectedDay);
        const expectedDateStr = expectedDate.toISOString().split('T')[0];

        // Só gera se o dia esperado já chegou
        const isCurrentMonth = iterYear === currentYear && iterMonth === currentMonth;
        const hasArrived = isCurrentMonth ? currentDay >= expectedDay : expectedDate <= today;

        if (hasArrived) {
          // Verificação de duplicata por conteúdo: checa se já existe transação idêntica
          const existing = database.exec(
            `SELECT id FROM transactions 
             WHERE date = ? AND description = ? AND category = ? AND amount = ? AND type = ?`,
            [expectedDateStr, rec.description, rec.category, rec.amount, rec.type]
          );

          if (existing.length > 0 && existing[0].values.length > 0) {
            // Transação já existe, apenas atualizar lastGeneratedDate para evitar reprocessamento
            await updateRecorrencia({
              ...rec,
              lastGeneratedDate: expectedDateStr,
            });
          } else {
            const newTransaction = await addTransaction({
              date: expectedDateStr,
              description: rec.description,
              category: rec.category,
              amount: rec.amount,
              type: rec.type,
            });

            generatedTransactions.push(newTransaction);

            await updateRecorrencia({
              ...rec,
              lastGeneratedDate: expectedDateStr,
            });
          }
        }

        // Avança para o próximo mês
        iterMonth++;
        if (iterMonth > 11) {
          iterMonth = 0;
          iterYear++;
        }
      }
    }

    return generatedTransactions;
  } finally {
    isProcessingRecorrencias = false;
  }
};

export const getUpcomingRecorrencias = async (): Promise<{ recorrencia: Recorrencia; nextDate: string }[]> => {
  const recorrencias = await getActiveRecorrencias();
  const today = new Date();
  const upcoming: { recorrencia: Recorrencia; nextDate: string }[] = [];

  for (const rec of recorrencias) {
    if (rec.endDate && new Date(rec.endDate) < today) {
      continue;
    }

    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth();
    const currentDay = today.getDate();

    let nextYear = currentYear;
    let nextMonth = currentMonth;

    // Check if we already generated for this month
    if (rec.lastGeneratedDate) {
      const lastGenDate = new Date(rec.lastGeneratedDate);
      if (lastGenDate.getFullYear() === currentYear && lastGenDate.getMonth() === currentMonth) {
        // Already generated this month, next is next month
        nextMonth++;
        if (nextMonth > 11) {
          nextMonth = 0;
          nextYear++;
        }
      }
    } else if (currentDay > rec.dayOfMonth) {
      // Day already passed and not generated, next is next month
      nextMonth++;
      if (nextMonth > 11) {
        nextMonth = 0;
        nextYear++;
      }
    }

    const daysInMonth = new Date(nextYear, nextMonth + 1, 0).getDate();
    const nextDay = Math.min(rec.dayOfMonth, daysInMonth);
    let nextDateObj = new Date(nextYear, nextMonth, nextDay);

    // Verificar se a data calculada é anterior ao startDate
    const startDateObj = new Date(rec.startDate + 'T12:00:00');
    if (nextDateObj < startDateObj) {
      const startYear = startDateObj.getFullYear();
      const startMonth = startDateObj.getMonth();
      const daysInStartMonth = new Date(startYear, startMonth + 1, 0).getDate();
      const adjustedDay = Math.min(rec.dayOfMonth, daysInStartMonth);

      // Se o dia do mês já passou no mês de início, ir para o próximo mês
      if (adjustedDay < startDateObj.getDate()) {
        const nextStartMonth = startMonth + 1;
        if (nextStartMonth > 11) {
          nextDateObj = new Date(startYear + 1, 0, Math.min(rec.dayOfMonth, 31));
        } else {
          const daysInNextMonth = new Date(startYear, nextStartMonth + 1, 0).getDate();
          nextDateObj = new Date(startYear, nextStartMonth, Math.min(rec.dayOfMonth, daysInNextMonth));
        }
      } else {
        nextDateObj = new Date(startYear, startMonth, adjustedDay);
      }
    }

    const nextDate = nextDateObj.toISOString().split('T')[0];

    upcoming.push({ recorrencia: rec, nextDate });
  }

  return upcoming.sort((a, b) => a.nextDate.localeCompare(b.nextDate));
};

// ============================================================
// ORÇAMENTOS CRUD
// ============================================================

export const addOrcamento = async (
  orcamento: Omit<Orcamento, 'id' | 'createdAt'>
): Promise<Orcamento> => {
  const database = await ensureDb();

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const newOrcamento: Orcamento = { id, ...orcamento, createdAt };

  database.run(
    `INSERT OR REPLACE INTO orcamentos (id, category, monthlyLimit, alertThreshold, month, createdAt)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      newOrcamento.id,
      newOrcamento.category,
      newOrcamento.monthlyLimit,
      newOrcamento.alertThreshold,
      newOrcamento.month,
      newOrcamento.createdAt,
    ]
  );

  saveToLocalStorage();
  return newOrcamento;
};

export const getOrcamentosByMonth = async (month: string): Promise<Orcamento[]> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM orcamentos WHERE month = ? ORDER BY category ASC', [month]);
  return extractResults(result, rowToOrcamento);
};

export const getAvailableOrcamentoMonths = async (): Promise<string[]> => {
  const database = await ensureDb();
  const result = database.exec(
    `SELECT month
     FROM orcamentos
     GROUP BY month
     HAVING COUNT(*) > 0
     ORDER BY month DESC`
  );

  return extractResults(result, (row) => row[0] as string);
};

export const getOrcamento = async (category: string, month: string): Promise<Orcamento | null> => {
  const database = await ensureDb();
  const result = database.exec(
    'SELECT * FROM orcamentos WHERE category = ? AND month = ?',
    [category, month]
  );

  if (result.length === 0 || result[0].values.length === 0) {
    return null;
  }

  return rowToOrcamento(result[0].values[0]);
};

export const updateOrcamento = async (orcamento: Orcamento): Promise<Orcamento> => {
  const database = await ensureDb();

  database.run(
    `UPDATE orcamentos SET category = ?, monthlyLimit = ?, alertThreshold = ?, month = ? WHERE id = ?`,
    [orcamento.category, orcamento.monthlyLimit, orcamento.alertThreshold, orcamento.month, orcamento.id]
  );

  saveToLocalStorage();
  return orcamento;
};

export const deleteOrcamento = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM orcamentos WHERE id = ?', [id]);
  saveToLocalStorage();
};

export const getCurrentMonthOrcamentosWithSpending = async (): Promise<OrcamentoWithSpending[]> => {
  return getOrcamentosWithSpendingByMonth(getCurrentMonthKey());
};

export const getOrcamentosWithSpendingByMonth = async (month: string): Promise<OrcamentoWithSpending[]> => {
  const orcamentos = await getOrcamentosByMonth(month);
  const categorySpending = await getMonthByCategory(month);

  return orcamentos.map((orc) => {
    const spending = categorySpending.find(
      (cs) => cs.category === orc.category && cs.type === 'EXPENSE'
    );
    const spent = spending?.total || 0;
    const remaining = orc.monthlyLimit - spent;
    const percentUsed = orc.monthlyLimit > 0 ? spent / orc.monthlyLimit : 0;

    return {
      ...orc,
      spent,
      remaining,
      percentUsed,
      isOverBudget: percentUsed >= 1,
      isNearLimit: percentUsed >= orc.alertThreshold && percentUsed < 1,
    };
  });
};

export const copyOrcamentosFromPreviousMonth = async (targetMonth?: string): Promise<Orcamento[]> => {
  const now = new Date();
  const currentMonth = targetMonth ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [year, month] = currentMonth.split('-').map(Number);
  const prevDate = new Date(year, month - 1, 1);
  const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  const prevOrcamentos = await getOrcamentosByMonth(prevMonth);
  const newOrcamentos: Orcamento[] = [];

  for (const orc of prevOrcamentos) {
    const existing = await getOrcamento(orc.category, currentMonth);
    if (!existing) {
      const newOrc = await addOrcamento({
        category: orc.category,
        monthlyLimit: orc.monthlyLimit,
        alertThreshold: orc.alertThreshold,
        month: currentMonth,
      });
      newOrcamentos.push(newOrc);
    }
  }

  return newOrcamentos;
};

// ============================================================
// METAS CRUD
// ============================================================

export const addMeta = async (
  meta: Omit<Meta, 'id' | 'createdAt' | 'completedAt'>
): Promise<Meta> => {
  const database = await ensureDb();

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const newMeta: Meta = { id, ...meta, createdAt, completedAt: undefined };

  database.run(
    `INSERT INTO metas (id, name, targetAmount, currentAmount, deadline, isCompleted, createdAt, completedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newMeta.id,
      newMeta.name,
      newMeta.targetAmount,
      newMeta.currentAmount,
      newMeta.deadline || null,
      newMeta.isCompleted ? 1 : 0,
      newMeta.createdAt,
      newMeta.completedAt || null,
    ]
  );

  saveToLocalStorage();
  return newMeta;
};

export const getAllMetas = async (): Promise<Meta[]> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM metas ORDER BY createdAt DESC');
  return extractResults(result, rowToMeta);
};

export const getActiveMetas = async (): Promise<Meta[]> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM metas WHERE isCompleted = 0 ORDER BY deadline ASC');
  return extractResults(result, rowToMeta);
};

export const updateMeta = async (meta: Meta): Promise<Meta> => {
  const database = await ensureDb();

  database.run(
    `UPDATE metas SET name = ?, targetAmount = ?, currentAmount = ?, deadline = ?, isCompleted = ?, completedAt = ? WHERE id = ?`,
    [
      meta.name,
      meta.targetAmount,
      meta.currentAmount,
      meta.deadline || null,
      meta.isCompleted ? 1 : 0,
      meta.completedAt || null,
      meta.id,
    ]
  );

  saveToLocalStorage();
  return meta;
};

export const addMetaContribution = async (id: string, amount: number): Promise<Meta> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM metas WHERE id = ?', [id]);

  if (result.length === 0 || result[0].values.length === 0) {
    throw new Error('Meta não encontrada.');
  }

  const meta = rowToMeta(result[0].values[0]);
  const newAmount = meta.currentAmount + amount;
  const isCompleted = newAmount >= meta.targetAmount;

  const updatedMeta: Meta = {
    ...meta,
    currentAmount: newAmount,
    isCompleted,
    completedAt: isCompleted ? new Date().toISOString() : undefined,
  };

  return updateMeta(updatedMeta);
};

export const deleteMeta = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM metas WHERE id = ?', [id]);
  saveToLocalStorage();
};

export const getMetasWithProgress = async (): Promise<MetaWithProgress[]> => {
  const metas = await getAllMetas();
  const today = new Date();

  return metas.map((meta) => {
    const percentComplete = meta.targetAmount > 0 ? (meta.currentAmount / meta.targetAmount) * 100 : 0;
    const amountRemaining = Math.max(0, meta.targetAmount - meta.currentAmount);

    let daysRemaining: number | undefined;
    if (meta.deadline) {
      const deadline = new Date(meta.deadline);
      const diffTime = deadline.getTime() - today.getTime();
      daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }

    return {
      ...meta,
      percentComplete: Math.min(100, percentComplete),
      amountRemaining,
      daysRemaining,
    };
  });
};

// ============================================================
// CATEGORIES CRUD
// ============================================================

/**
 * Gets all categories
 */
export const getAllCategories = async (): Promise<Category[]> => {
  const database = await ensureDb();
  const result = database.exec('SELECT * FROM categories ORDER BY type, sortOrder ASC');
  return extractResults(result, rowToCategory);
};

/**
 * Gets categories by type
 * @param type - TransactionType.EXPENSE or TransactionType.INCOME
 * @param options - { includeInactive: boolean } - whether to include inactive categories
 */
export const getCategoriesByType = async (
  type: TransactionType,
  options?: { includeInactive?: boolean }
): Promise<Category[]> => {
  const database = await ensureDb();
  const includeInactive = options?.includeInactive ?? false;
  
  const query = includeInactive
    ? 'SELECT * FROM categories WHERE type = ? ORDER BY sortOrder ASC'
    : 'SELECT * FROM categories WHERE type = ? AND isActive = 1 ORDER BY sortOrder ASC';
  
  const result = database.exec(query, [type]);
  return extractResults(result, rowToCategory);
};

/**
 * Adds a new category
 */
export const addCategory = async (data: {
  name: string;
  type: TransactionType;
}): Promise<Category> => {
  const database = await ensureDb();
  
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  
  // Get max sortOrder for this type
  const maxOrderResult = database.exec(
    'SELECT MAX(sortOrder) FROM categories WHERE type = ?',
    [data.type]
  );
  const maxOrder = maxOrderResult.length > 0 && maxOrderResult[0].values[0][0] != null
    ? (maxOrderResult[0].values[0][0] as number)
    : -1;
  
  // Get next color from palette
  const countResult = database.exec(
    'SELECT COUNT(*) FROM categories WHERE type = ?',
    [data.type]
  );
  const count = countResult.length > 0 ? (countResult[0].values[0][0] as number) : 0;
  const colors = data.type === TransactionType.EXPENSE ? EXPENSE_COLORS : INCOME_COLORS;
  const color = colors[count % colors.length];
  
  const newCategory: Category = {
    id,
    name: data.name,
    type: data.type,
    color,
    isDefault: false,
    isActive: true,
    sortOrder: maxOrder + 1,
    createdAt: now,
    updatedAt: now,
  };
  
  database.run(
    `INSERT INTO categories (id, name, type, color, isDefault, isActive, sortOrder, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      newCategory.id,
      newCategory.name,
      newCategory.type,
      newCategory.color,
      newCategory.isDefault ? 1 : 0,
      newCategory.isActive ? 1 : 0,
      newCategory.sortOrder,
      newCategory.createdAt,
      newCategory.updatedAt,
    ]
  );
  
  saveToLocalStorage();
  return newCategory;
};

/**
 * Updates a category
 */
export const updateCategory = async (category: Category): Promise<Category> => {
  const database = await ensureDb();
  
  const updatedCategory = {
    ...category,
    updatedAt: new Date().toISOString(),
  };
  
  database.run(
    `UPDATE categories SET name = ?, color = ?, isDefault = ?, isActive = ?, sortOrder = ?, updatedAt = ? WHERE id = ?`,
    [
      updatedCategory.name,
      updatedCategory.color,
      updatedCategory.isDefault ? 1 : 0,
      updatedCategory.isActive ? 1 : 0,
      updatedCategory.sortOrder,
      updatedCategory.updatedAt,
      updatedCategory.id,
    ]
  );
  
  saveToLocalStorage();
  return updatedCategory;
};

/**
 * Toggles category active state
 */
export const toggleCategoryActive = async (id: string, isActive: boolean): Promise<void> => {
  const database = await ensureDb();
  const now = new Date().toISOString();
  
  database.run(
    'UPDATE categories SET isActive = ?, updatedAt = ? WHERE id = ?',
    [isActive ? 1 : 0, now, id]
  );
  
  saveToLocalStorage();
};

/**
 * Deletes a category (hard delete)
 */
export const deleteCategory = async (id: string): Promise<void> => {
  const database = await ensureDb();
  database.run('DELETE FROM categories WHERE id = ?', [id]);
  saveToLocalStorage();
};

/**
 * Sets a category as default for its type (clears previous default)
 */
export const setDefaultCategory = async (id: string, type: TransactionType): Promise<void> => {
  const database = await ensureDb();
  const now = new Date().toISOString();
  
  // Clear current default for this type
  database.run(
    'UPDATE categories SET isDefault = 0, updatedAt = ? WHERE type = ? AND isDefault = 1',
    [now, type]
  );
  
  // Set new default
  database.run(
    'UPDATE categories SET isDefault = 1, updatedAt = ? WHERE id = ?',
    [now, id]
  );
  
  saveToLocalStorage();
};

/**
 * Gets the default category for a type
 */
export const getDefaultCategory = async (type: TransactionType): Promise<Category | null> => {
  const database = await ensureDb();
  const result = database.exec(
    'SELECT * FROM categories WHERE type = ? AND isDefault = 1 LIMIT 1',
    [type]
  );
  
  if (result.length === 0 || result[0].values.length === 0) {
    // Fallback to first active category
    const fallbackResult = database.exec(
      'SELECT * FROM categories WHERE type = ? AND isActive = 1 ORDER BY sortOrder ASC LIMIT 1',
      [type]
    );
    
    if (fallbackResult.length === 0 || fallbackResult[0].values.length === 0) {
      return null;
    }
    
    return rowToCategory(fallbackResult[0].values[0]);
  }
  
  return rowToCategory(result[0].values[0]);
};

/**
 * Gets category names by type (for AI service)
 */
export const getCategoryNamesByType = async (type: TransactionType): Promise<string[]> => {
  const categories = await getCategoriesByType(type);
  return categories.map(c => c.name);
};

/**
 * Gets category usage counts across entities
 */
export const getCategoryUsage = async (categoryName: string): Promise<{
  transactions: number;
  recorrencias: number;
  orcamentos: number;
}> => {
  const database = await ensureDb();
  const getCount = (result: any[]): number => {
    if (result.length === 0 || !result[0].values || result[0].values.length === 0) return 0;
    return (result[0].values[0][0] as number) || 0;
  };

  const transactionsResult = database.exec(
    'SELECT COUNT(*) FROM transactions WHERE category = ?',
    [categoryName]
  );
  const recorrenciasResult = database.exec(
    'SELECT COUNT(*) FROM recorrencias WHERE category = ?',
    [categoryName]
  );
  const orcamentosResult = database.exec(
    'SELECT COUNT(*) FROM orcamentos WHERE category = ?',
    [categoryName]
  );

  return {
    transactions: getCount(transactionsResult),
    recorrencias: getCount(recorrenciasResult),
    orcamentos: getCount(orcamentosResult),
  };
};

/**
 * Replaces category references across entities (transactions, recorrencias, orcamentos)
 */
export const replaceCategoryReferences = async (
  oldName: string,
  newName: string
): Promise<void> => {
  const database = await ensureDb();

  try {
    database.run('BEGIN TRANSACTION');

    database.run('UPDATE transactions SET category = ? WHERE category = ?', [newName, oldName]);
    database.run('UPDATE recorrencias SET category = ? WHERE category = ?', [newName, oldName]);
    database.run('UPDATE orcamentos SET category = ? WHERE category = ?', [newName, oldName]);

    database.run('COMMIT');
    saveToLocalStorage();
  } catch (error) {
    try {
      database.run('ROLLBACK');
    } catch (rollbackError) {
      console.error('Rollback error:', rollbackError);
    }
    throw error;
  }
};

// Debug exports for browser console
if (typeof window !== 'undefined') {
  (window as any).__gastosDB = {
    getDb: () => db,
    runQuery,
    runStatement,
  };
}
