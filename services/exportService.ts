import { Transaction, TransactionType } from '../types';

// ============================================
// EXPORT FUNCTIONS
// ============================================

/**
 * Converte transações para formato CSV
 */
export const transactionsToCSV = (transactions: Transaction[]): string => {
  // Headers em português
  const headers = ['Data', 'Descricao', 'Categoria', 'Valor', 'Tipo'];
  
  const rows = transactions.map((t) => {
    const tipo = t.type === TransactionType.INCOME ? 'Receita' : 'Despesa';
    // Formata valor com sinal
    const valorFormatado = t.type === TransactionType.INCOME 
      ? t.amount.toFixed(2) 
      : (-t.amount).toFixed(2);
    
    // Escapa aspas duplas e envolve campos com vírgulas em aspas
    const escapeCsvField = (field: string): string => {
      if (field.includes(',') || field.includes('"') || field.includes('\n')) {
        return `"${field.replace(/"/g, '""')}"`;
      }
      return field;
    };

    return [
      t.date,
      escapeCsvField(t.description),
      escapeCsvField(t.category),
      valorFormatado,
      tipo,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
};

/**
 * Dispara download de arquivo CSV
 */
export const downloadCSV = (transactions: Transaction[], filename?: string): void => {
  const csv = transactionsToCSV(transactions);
  
  // Adiciona BOM para compatibilidade com Excel (UTF-8)
  const BOM = '\uFEFF';
  const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
  
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  
  // Nome do arquivo com data atual
  const date = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = filename || `gastos-io-transacoes-${date}.csv`;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
};

/**
 * Dispara download do backup SQLite
 */
export const downloadSQLiteBackup = (databaseData: Uint8Array, filename?: string): void => {
  const blob = new Blob([databaseData], { type: 'application/x-sqlite3' });
  
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  
  // Nome do arquivo com data atual
  const date = new Date().toISOString().split('T')[0];
  link.href = url;
  link.download = filename || `gastos-io-backup-${date}.db`;
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
};

// ============================================
// IMPORT FUNCTIONS
// ============================================

export interface ImportResult {
  success: boolean;
  message: string;
  count?: number;
}

/**
 * Abre seletor de arquivo e retorna o conteúdo
 */
export const selectFile = (accept: string): Promise<File | null> => {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0] || null;
      resolve(file);
    };
    
    input.oncancel = () => resolve(null);
    input.click();
  });
};

/**
 * Lê arquivo como texto
 */
export const readFileAsText = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
    reader.readAsText(file);
  });
};

/**
 * Lê arquivo como ArrayBuffer (para SQLite)
 */
export const readFileAsArrayBuffer = (file: File): Promise<Uint8Array> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(new Error('Erro ao ler arquivo'));
    reader.readAsArrayBuffer(file);
  });
};

/**
 * Parseia CSV e retorna transações
 */
export const parseCSV = (csvContent: string): Omit<Transaction, 'id'>[] => {
  // Remove BOM se existir
  const content = csvContent.replace(/^\uFEFF/, '');
  
  const lines = content.split(/\r?\n/).filter(line => line.trim());
  
  if (lines.length < 2) {
    throw new Error('Arquivo CSV vazio ou sem dados');
  }
  
  // Pula o header
  const dataLines = lines.slice(1);
  
  const transactions: Omit<Transaction, 'id'>[] = [];
  
  for (let i = 0; i < dataLines.length; i++) {
    const line = dataLines[i].trim();
    if (!line) continue;
    
    // Parse CSV considerando campos entre aspas
    const fields = parseCSVLine(line);
    
    if (fields.length < 5) {
      console.warn(`Linha ${i + 2} ignorada: campos insuficientes`);
      continue;
    }
    
    const [date, description, category, valorStr, tipoStr] = fields;
    
    // Parse do valor (pode ter sinal negativo)
    const valor = parseFloat(valorStr.replace(',', '.'));
    if (isNaN(valor)) {
      console.warn(`Linha ${i + 2} ignorada: valor inválido "${valorStr}"`);
      continue;
    }
    
    // Determina tipo baseado no valor ou texto
    let type: TransactionType;
    const tipoLower = tipoStr.toLowerCase().trim();
    
    if (tipoLower === 'receita' || tipoLower === 'income') {
      type = TransactionType.INCOME;
    } else if (tipoLower === 'despesa' || tipoLower === 'expense') {
      type = TransactionType.EXPENSE;
    } else if (valor >= 0) {
      type = TransactionType.INCOME;
    } else {
      type = TransactionType.EXPENSE;
    }
    
    transactions.push({
      date: date.trim(),
      description: description.trim(),
      category: category.trim(),
      amount: Math.abs(valor),
      type,
    });
  }
  
  return transactions;
};

/**
 * Parse de uma linha CSV respeitando campos entre aspas
 */
const parseCSVLine = (line: string): string[] => {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];
    
    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        // Aspas escapadas
        current += '"';
        i++;
      } else if (char === '"') {
        // Fim do campo entre aspas
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        // Início do campo entre aspas
        inQuotes = true;
      } else if (char === ',') {
        // Fim do campo
        fields.push(current);
        current = '';
      } else {
        current += char;
      }
    }
  }
  
  // Adiciona o último campo
  fields.push(current);
  
  return fields;
};
