import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- CARD ---
export const BrutalCard = ({ children, className, title, noPadding = false }: { children?: React.ReactNode, className?: string, title?: string, noPadding?: boolean }) => {
  return (
    <div className={cn("bg-white border-3 border-brutal-border shadow-hard transition-transform hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-hard-lg", className)}>
      {title && (
        <div className="border-b-3 border-brutal-border bg-brutal-muted px-4 py-3 flex justify-between items-center">
          <h3 className="font-bold uppercase tracking-wider text-sm">{title}</h3>
          <div className="w-3 h-3 bg-black rounded-full" />
        </div>
      )}
      <div className={cn(noPadding ? "" : "p-6")}>
        {children}
      </div>
    </div>
  );
};

// --- BUTTON ---
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  children?: React.ReactNode;
}

export const BrutalButton = ({ children, className, variant = 'primary', ...props }: ButtonProps) => {
  const variants = {
    primary: "bg-black text-white hover:bg-gray-800",
    secondary: "bg-brutal-muted text-black border-3 border-black hover:bg-white",
    outline: "bg-transparent border-3 border-brutal-border hover:bg-black hover:text-white",
    danger: "bg-white text-black border-3 border-black hover:bg-gray-100 decoration-wavy underline"
  };

  return (
    <button 
      className={cn(
        "px-6 py-3 font-bold uppercase tracking-widest border-2 border-transparent transition-all active:translate-y-1 active:shadow-none shadow-hard text-sm",
        variants[variant],
        className
      )} 
      {...props}
    >
      {children}
    </button>
  );
};

// --- INPUT ---
export const BrutalInput = (props: React.InputHTMLAttributes<HTMLInputElement>) => {
  return (
    <input 
      className="w-full bg-white border-3 border-brutal-border p-4 font-mono text-sm focus:outline-none focus:ring-4 focus:ring-black/10 placeholder:text-gray-400 focus:shadow-hard transition-all"
      {...props}
    />
  );
};

// --- MONEY INPUT ---
interface MoneyInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value?: number;
  onChange?: (value: number) => void;
  locale?: string;
  currency?: string;
}

const createMoneyFormatter = (locale: string, currency: string) =>
  new Intl.NumberFormat(locale, {
    currency,
    currencyDisplay: 'symbol',
    currencySign: 'standard',
    style: 'currency',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const BrutalMoneyInput = ({
  value,
  onChange,
  locale = 'pt-BR',
  currency = 'BRL',
  className,
  placeholder = 'R$ 0,00',
  ...props
}: MoneyInputProps) => {
  const formatter = React.useMemo(() => createMoneyFormatter(locale, currency), [locale, currency]);

  const formatValue = React.useCallback(
    (numericValue: number): string => {
      if (!numericValue || numericValue === 0) return '';
      return formatter.format(numericValue);
    },
    [formatter]
  );

  const [displayValue, setDisplayValue] = React.useState(() => formatValue(value ?? 0));

  // Sync display value with external value prop
  React.useEffect(() => {
    setDisplayValue(formatValue(value ?? 0));
  }, [value, formatValue]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    const digits = inputValue.replace(/\D/g, '');
    
    if (!digits) {
      setDisplayValue('');
      onChange?.(0);
      return;
    }
    
    const numericValue = Number(digits) / 100;
    setDisplayValue(formatter.format(numericValue));
    onChange?.(numericValue);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      className={cn(
        "w-full bg-white border-3 border-brutal-border p-4 font-mono text-sm focus:outline-none focus:ring-4 focus:ring-black/10 placeholder:text-gray-400 focus:shadow-hard transition-all text-black",
        className
      )}
      placeholder={placeholder}
      value={displayValue}
      onChange={handleChange}
      {...props}
    />
  );
};

// --- BADGE ---
export const BrutalBadge = ({ text, type = 'neutral' }: { text: string, type?: 'success' | 'warning' | 'danger' | 'neutral' }) => {
    const colors = {
        success: 'bg-brutal-positive text-white border-black',
        warning: 'bg-gray-200 text-black border-black',
        danger: 'bg-black text-white border-black',
        neutral: 'bg-white text-black border-black'
    };
    return (
        <span className={cn("px-2 py-1 text-xs font-bold border-2 uppercase", colors[type])}>
            {text}
        </span>
    );
};

// --- SELECT ---
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options: { value: string; label: string }[];
}

export const BrutalSelect = ({ options, className, ...props }: SelectProps) => {
  return (
    <select
      className={cn(
        "w-full bg-white border-3 border-brutal-border p-4 font-mono text-sm focus:outline-none focus:ring-4 focus:ring-black/10 focus:shadow-hard transition-all cursor-pointer appearance-none",
        "bg-[url('data:image/svg+xml;charset=US-ASCII,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2224%22%20height%3D%2224%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%223%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpolyline%20points%3D%226%209%2012%2015%2018%209%22%3E%3C%2Fpolyline%3E%3C%2Fsvg%3E')] bg-no-repeat bg-[right_1rem_center] bg-[length:1.5rem]",
        className
      )}
      {...props}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
};

// --- MODAL OVERLAY ---
export const BrutalModal = ({ 
  isOpen, 
  onClose, 
  title, 
  children 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  title: string; 
  children: React.ReactNode;
}) => {
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      
      {/* Modal */}
      <div 
        className="relative bg-white border-3 border-brutal-border shadow-hard-lg w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b-3 border-brutal-border bg-brutal-muted px-6 py-4 flex justify-between items-center sticky top-0">
          <h2 className="font-black uppercase tracking-wider text-lg">{title}</h2>
          <button 
            onClick={onClose}
            className="w-8 h-8 bg-black text-white font-bold flex items-center justify-center hover:bg-gray-800 transition-colors"
          >
            X
          </button>
        </div>
        
        {/* Content */}
        <div className="p-6">
          {children}
        </div>
      </div>
    </div>
  );
};
