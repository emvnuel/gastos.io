import React from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { BrutalBadge, cn } from './ui/BrutalComponents';
import { getCurrentMonthKey, formatMonthLabel } from '../utils/months';

interface MonthSelectorProps {
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  isReadOnly: boolean;
  availableMonths: string[];
}

export const MonthSelector = ({ selectedMonth, onMonthChange, isReadOnly, availableMonths }: MonthSelectorProps) => {
  const currentMonth = getCurrentMonthKey();
  const currentMonthOption = availableMonths.includes(currentMonth) ? [] : [{ value: currentMonth, label: formatMonthLabel(currentMonth) }];
  const options = [...currentMonthOption, ...availableMonths.map((month) => ({ value: month, label: formatMonthLabel(month) }))]
    .sort((left, right) => right.value.localeCompare(left.value));
  const currentIndex = options.findIndex((option) => option.value === selectedMonth);
  const previousMonth = currentIndex >= 0 ? options[currentIndex + 1]?.value : undefined;
  const nextMonth = currentIndex > 0 ? options[currentIndex - 1]?.value : undefined;

  return (
    <div className="bg-brutal-muted border-3 border-brutal-border p-4 shadow-hard">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="font-black uppercase text-sm tracking-widest">Período</p>
          <p className="font-mono text-xs text-gray-600 mt-1">Navegue pelos últimos meses para comparar seus limites.</p>
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          {isReadOnly && <BrutalBadge text="Somente leitura" type="warning" />}
          <div className="flex items-center gap-2">
            <button
              type="button"
              className={cn(
                'px-4 py-3 font-bold uppercase tracking-widest border-3 border-brutal-border bg-transparent text-sm',
                'shadow-hard transition-all duration-150 hover:bg-black hover:text-white hover:shadow-hard-lg hover:translate-x-[-2px] hover:translate-y-[-2px]',
                'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:bg-transparent disabled:hover:text-black'
              )}
              onClick={() => previousMonth && onMonthChange(previousMonth)}
              disabled={!previousMonth}
              aria-label="Ver mês anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="min-w-[220px]">
              <select
                className={cn(
                  "w-full bg-white border-3 border-brutal-border p-4 font-mono text-sm focus:outline-none focus:ring-4 focus:ring-black/10 focus:shadow-hard transition-all cursor-pointer appearance-none",
                  "bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%223%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E')] bg-no-repeat bg-[right_1rem_center] bg-[length:1.5rem]"
                )}
                value={selectedMonth}
                onChange={(event) => onMonthChange(event.target.value)}
                aria-label="Selecionar mês do orçamento"
              >
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={cn(
                'px-4 py-3 font-bold uppercase tracking-widest border-3 border-brutal-border bg-transparent text-sm',
                'shadow-hard transition-all duration-150 hover:bg-black hover:text-white hover:shadow-hard-lg hover:translate-x-[-2px] hover:translate-y-[-2px]',
                'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:bg-transparent disabled:hover:text-black'
              )}
              onClick={() => nextMonth && onMonthChange(nextMonth)}
              disabled={!nextMonth}
              aria-label="Ver mês seguinte"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {isReadOnly && (
        <div className="mt-4 flex items-start gap-2 border-2 border-brutal-border bg-white px-3 py-2 font-mono text-xs uppercase">
          <Lock size={14} className="mt-0.5 shrink-0" />
          <span>Meses anteriores exibem o histórico real, mas não podem ser alterados.</span>
        </div>
      )}
    </div>
  );
};
