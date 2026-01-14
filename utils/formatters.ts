/**
 * Shared formatting utilities for Gastos.io
 * All functions use Brazilian Portuguese (pt-BR) locale
 */

/**
 * Format a number as Brazilian currency (R$)
 * @param value - The number to format
 * @returns Formatted string like "1.234,56"
 */
export const formatCurrency = (value: number): string => {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

/**
 * Format a date string to Brazilian format (DD/MM/YYYY)
 * @param dateString - ISO date string (YYYY-MM-DD) or any valid date string
 * @returns Formatted string like "15/03/2024"
 */
export const formatDate = (dateString: string): string => {
  // Adiciona T12:00:00 para evitar problemas de fuso horário
  // Quando a data é YYYY-MM-DD, o JS interpreta como meia-noite UTC,
  // causando exibição do dia anterior em fusos negativos (ex: Brasil UTC-3)
  const normalizedDate = dateString.includes('T') ? dateString : `${dateString}T12:00:00`;
  const date = new Date(normalizedDate);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

/**
 * Format a date string to Brazilian format with time (DD/MM/YYYY HH:mm)
 * @param dateString - ISO date string or any valid date string
 * @returns Formatted string like "15/03/2024 14:30"
 */
export const formatDateTime = (dateString: string): string => {
  // Adiciona T12:00:00 para evitar problemas de fuso horário
  const normalizedDate = dateString.includes('T') ? dateString : `${dateString}T12:00:00`;
  const date = new Date(normalizedDate);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/**
 * Get current date in ISO format (YYYY-MM-DD)
 * Useful for date input default values
 */
export const getTodayISO = (): string => {
  return new Date().toISOString().split('T')[0];
};

/**
 * Get confidence level styling based on confidence value
 * @param confidence - Confidence value between 0 and 1
 * @returns Tailwind CSS classes for the confidence badge
 */
export const getConfidenceStyle = (confidence: number): string => {
  if (confidence >= 0.8) {
    return 'bg-green-100 border-green-500 text-green-700';
  }
  if (confidence >= 0.5) {
    return 'bg-yellow-100 border-yellow-500 text-yellow-700';
  }
  return 'bg-red-100 border-red-500 text-red-700';
};
