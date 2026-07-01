export const getCurrentMonthKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const getMonthDateRange = (monthKey: string): { startDate: string; endDate: string } => {
  const [yearString, monthString] = monthKey.split('-');
  const year = Number(yearString);
  const monthIndex = Number(monthString) - 1;

  const startDate = new Date(year, monthIndex, 1, 12);
  const endDate = new Date(year, monthIndex + 1, 0, 12);

  return {
    startDate: `${monthKey}-01`,
    endDate: `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`,
  };
};

export const formatMonthLabel = (monthKey: string): string => {
  const [yearString, monthString] = monthKey.split('-');
  const date = new Date(Number(yearString), Number(monthString) - 1, 1, 12);
  const label = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
};

export const addMonthsToMonthKey = (monthKey: string, amount: number): string => {
  const [yearString, monthString] = monthKey.split('-');
  const date = new Date(Number(yearString), Number(monthString) - 1 + amount, 1, 12);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

export const isPastMonth = (monthKey: string, referenceMonth: string = getCurrentMonthKey()): boolean => {
  return monthKey < referenceMonth;
};
