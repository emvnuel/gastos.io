import React, { useMemo } from 'react';
import { BrutalCard } from '../components/ui/BrutalComponents';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import { useTransactions } from '../contexts/TransactionsContext';
import { usePatrimonio } from '../contexts/PatrimonioContext';
import { Transaction, TransactionType, PatrimonioHistory } from '../types';
import { TrendingUp, Calendar, Percent, ArrowUpRight, BarChart3, Layers, DollarSign } from 'lucide-react';

interface ChartData {
  name: string;
  income: number;
  expense: number;
}

interface CategoryData {
  category: string;
  amount: number;
  count: number;
  percentage: number;
}

interface CategoryTrendData {
  month: string;
  [category: string]: number | string;
}

const WEEKDAYS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];
const MONTHS = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

// Category colors for neo-brutalist palette
const CATEGORY_COLORS: Record<string, string> = {
  'Moradia': '#000000',
  'Alimentacao': '#15803d',
  'Transporte': '#dc2626',
  'Lazer': '#7c3aed',
  'Saude': '#ea580c',
  'Educacao': '#0891b2',
  'Assinaturas': '#4f46e5',
  'Compras': '#db2777',
  'Contas': '#65a30d',
  'Investimentos': '#f59e0b',
  'Outros': '#6b7280',
};

// Helper para criar Date sem problemas de fuso horário
const parseLocalDate = (dateString: string): Date => {
  // Adiciona T12:00:00 para evitar que meia-noite UTC vire dia anterior
  return new Date(`${dateString}T12:00:00`);
};

// Get data for the last 7 days
const getWeeklyData = (transactions: Transaction[]): ChartData[] => {
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  // Initialize data for last 7 days
  const dailyData: ChartData[] = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(sevenDaysAgo);
    date.setDate(sevenDaysAgo.getDate() + i);
    dailyData.push({
      name: WEEKDAYS[date.getDay()],
      income: 0,
      expense: 0,
    });
  }

  // Aggregate transactions
  transactions.forEach((t) => {
    const transactionDate = parseLocalDate(t.date);
    if (transactionDate >= sevenDaysAgo && transactionDate <= today) {
      const diffDays = Math.floor((transactionDate.getTime() - sevenDaysAgo.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays < 7) {
        if (t.type === TransactionType.INCOME) {
          dailyData[diffDays].income += t.amount;
        } else {
          dailyData[diffDays].expense += t.amount;
        }
      }
    }
  });

  return dailyData;
};

// Get data for the last 6 months
const getMonthlyData = (transactions: Transaction[]): ChartData[] => {
  const today = new Date();
  const monthlyData: ChartData[] = [];

  // Generate last 6 months
  for (let i = 5; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
    monthlyData.push({
      name: MONTHS[date.getMonth()],
      income: 0,
      expense: 0,
    });
  }

  // Aggregate transactions
  transactions.forEach((t) => {
    const transactionDate = parseLocalDate(t.date);
    const monthsDiff = (today.getFullYear() - transactionDate.getFullYear()) * 12 + (today.getMonth() - transactionDate.getMonth());
    
    if (monthsDiff >= 0 && monthsDiff < 6) {
      const index = 5 - monthsDiff;
      if (t.type === TransactionType.INCOME) {
        monthlyData[index].income += t.amount;
      } else {
        monthlyData[index].expense += t.amount;
      }
    }
  });

  return monthlyData;
};

// Get current month category data for expenses
const getCurrentMonthCategoryData = (transactions: Transaction[]): CategoryData[] => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  
  // Filter current month expenses only
  const currentMonthExpenses = transactions.filter(t => {
    const transactionDate = parseLocalDate(t.date);
    return (
      t.type === TransactionType.EXPENSE &&
      transactionDate.getFullYear() === currentYear &&
      transactionDate.getMonth() === currentMonth
    );
  });
  
  // Aggregate by category
  const categoryMap = new Map<string, { amount: number; count: number }>();
  
  currentMonthExpenses.forEach(t => {
    const existing = categoryMap.get(t.category) || { amount: 0, count: 0 };
    categoryMap.set(t.category, {
      amount: existing.amount + t.amount,
      count: existing.count + 1,
    });
  });
  
  // Calculate total for percentages
  const totalAmount = Array.from(categoryMap.values())
    .reduce((sum, item) => sum + item.amount, 0);
  
  // Convert to array with percentages
  const result: CategoryData[] = Array.from(categoryMap.entries())
    .map(([category, data]) => ({
      category,
      amount: data.amount,
      count: data.count,
      percentage: totalAmount > 0 ? (data.amount / totalAmount) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
  
  return result;
};

// Get category spending trends for last 6 months
const getCategoryTrends = (transactions: Transaction[]): CategoryTrendData[] => {
  const today = new Date();
  const trendData: CategoryTrendData[] = [];
  
  // Initialize 6 months
  for (let i = 5; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const monthData: CategoryTrendData = {
      month: MONTHS[date.getMonth()],
    };
    trendData.push(monthData);
  }
  
  // Aggregate transactions into months
  transactions
    .filter(t => t.type === TransactionType.EXPENSE)
    .forEach(t => {
      const transactionDate = parseLocalDate(t.date);
      const monthsDiff = (today.getFullYear() - transactionDate.getFullYear()) * 12 
        + (today.getMonth() - transactionDate.getMonth());
      
      if (monthsDiff >= 0 && monthsDiff < 6) {
        const index = 5 - monthsDiff;
        const currentValue = trendData[index][t.category];
        trendData[index][t.category] = (typeof currentValue === 'number' ? currentValue : 0) + t.amount;
      }
    });
  
  return trendData;
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border-3 border-brutal-border p-3 shadow-hard">
        <p className="font-black uppercase mb-2">{label}</p>
        {payload.map((entry: any, index: number) => {
          const isIncome = entry.dataKey === 'income';
          return (
            <p key={index} className={`font-mono text-sm ${isIncome ? 'text-brutal-positive' : 'text-black'}`}>
              {isIncome ? 'ENTRADAS' : 'SAÍDAS'}: R$ {entry.value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </p>
          );
        })}
      </div>
    );
  }
  return null;
};

// Process patrimonio history for chart
const processPatrimonioData = (history: PatrimonioHistory[]) => {
  return history.map((entry) => {
    const date = new Date(entry.createdAt);
    return {
      name: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      value: entry.value,
      fullDate: entry.createdAt,
    };
  });
};

const PatrimonioTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const date = new Date(payload[0].payload.fullDate);
    const formattedDate = date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    
    return (
      <div className="bg-white border-3 border-brutal-border p-3 shadow-hard">
        <p className="font-black uppercase mb-2 text-xs">{formattedDate}</p>
        <p className="font-mono text-sm text-brutal-positive">
          R$ {payload[0].value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
        </p>
      </div>
    );
  }
  return null;
};

const CategoryPieTooltip = ({ active, payload }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="bg-white border-3 border-brutal-border p-3 shadow-hard">
        <p className="font-black uppercase mb-2">{data.category}</p>
        <p className="font-mono text-sm">
          R$ {data.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
        </p>
        <p className="font-mono text-xs text-gray-600 mt-1">
          {data.percentage.toFixed(1)}% do total
        </p>
        <p className="font-mono text-xs text-gray-600">
          {data.count} transações
        </p>
      </div>
    );
  }
  return null;
};

const CategoryTrendTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border-3 border-brutal-border p-3 shadow-hard max-w-xs">
        <p className="font-black uppercase mb-2">{label}</p>
        {payload
          .filter((entry: any) => entry.value > 0)
          .sort((a: any, b: any) => b.value - a.value)
          .map((entry: any, index: number) => (
            <p key={index} className="font-mono text-sm" style={{ color: entry.color }}>
              {entry.name}: R$ {entry.value.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
            </p>
          ))}
      </div>
    );
  }
  return null;
};

export const Reports = () => {
  const { transactions, loading, getTotalIncome, getTotalExpenses, getBalance } = useTransactions();
  const { patrimonioHistory, loading: patrimonioLoading } = usePatrimonio();

  // Process data for charts
  const weeklyData = useMemo(() => getWeeklyData(transactions), [transactions]);
  const monthlyData = useMemo(() => getMonthlyData(transactions), [transactions]);
  
  // Process patrimonio data
  const patrimonioChartData = useMemo(() => processPatrimonioData(patrimonioHistory), [patrimonioHistory]);

  // Calculate patrimonio metrics
  const patrimonioMetrics = useMemo(() => {
    if (patrimonioHistory.length === 0) {
      return null;
    }

    const current = patrimonioHistory[patrimonioHistory.length - 1].value;
    const first = patrimonioHistory[0].value;
    const variation = current - first;
    const variationPercent = first !== 0 ? ((variation / first) * 100) : 0;

    // Calculate monthly average growth
    let monthlyGrowth = 'N/A';
    if (patrimonioHistory.length >= 2) {
      const firstDate = new Date(patrimonioHistory[0].createdAt);
      const lastDate = new Date(patrimonioHistory[patrimonioHistory.length - 1].createdAt);
      const monthsDiff = Math.max(1, (lastDate.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24 * 30));
      const avgGrowth = variation / monthsDiff;
      monthlyGrowth = `R$ ${avgGrowth.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}/mês`;
    }

    const lastUpdate = new Date(patrimonioHistory[patrimonioHistory.length - 1].createdAt);
    const lastUpdateStr = lastUpdate.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });

    return {
      current,
      variation,
      variationPercent,
      monthlyGrowth,
      lastUpdate: lastUpdateStr,
    };
  }, [patrimonioHistory]);

  // Calculate real metrics
  const metrics = useMemo(() => {
    const totalIncome = getTotalIncome();
    const totalExpenses = getTotalExpenses();
    const balance = getBalance();

    // Profit margin: (income - expenses) / income * 100
    let profitMargin = 'N/A';
    if (totalIncome > 0) {
      const margin = ((totalIncome - totalExpenses) / totalIncome) * 100;
      profitMargin = `${margin.toFixed(0)}%`;
    }

    // Burn rate: average daily expenses
    let burnRate = 'R$0/d';
    if (transactions.length > 0 && totalExpenses > 0) {
      const expenses = transactions.filter(t => t.type === TransactionType.EXPENSE);
      if (expenses.length > 0) {
        const dates = expenses.map(t => parseLocalDate(t.date).getTime());
        const minDate = Math.min(...dates);
        const maxDate = Math.max(...dates);
        const daysDiff = Math.max(1, Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)) + 1);
        const dailyAvg = totalExpenses / daysDiff;
        burnRate = `R$${dailyAvg.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}/d`;
      }
    }

    // Runway: balance / monthly average expenses
    let runway = '∞';
    if (totalExpenses > 0 && balance > 0) {
      const expenses = transactions.filter(t => t.type === TransactionType.EXPENSE);
      if (expenses.length > 0) {
        const dates = expenses.map(t => parseLocalDate(t.date).getTime());
        const minDate = Math.min(...dates);
        const maxDate = Math.max(...dates);
        const monthsDiff = Math.max(1, Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24 * 30)));
        const monthlyAvg = totalExpenses / monthsDiff;
        const months = balance / monthlyAvg;
        runway = `${months.toFixed(0)} M`;
      }
    } else if (balance <= 0) {
      runway = '0 M';
    }

    return { profitMargin, burnRate, runway };
  }, [transactions, getTotalIncome, getTotalExpenses, getBalance]);

  // Category analytics data
  const categoryData = useMemo(() => getCurrentMonthCategoryData(transactions), [transactions]);

  const categoryMetrics = useMemo(() => {
    if (categoryData.length === 0) return null;
    
    const totalAmount = categoryData.reduce((sum, item) => sum + item.amount, 0);
    const avgPerCategory = totalAmount / categoryData.length;
    
    return {
      totalCategories: categoryData.length,
      topCategory: categoryData[0],
      avgPerCategory,
      monthTotal: totalAmount,
    };
  }, [categoryData]);

  const trendData = useMemo(() => getCategoryTrends(transactions), [transactions]);

  const topCategories = useMemo(() => categoryData.slice(0, 5), [categoryData]);

  // Loading state
  if (loading) {
    return (
      <div className="space-y-8">
        <header className="border-b-3 border-brutal-border pb-6">
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">Relatórios</h2>
        </header>
        <div className="flex items-center justify-center h-64 bg-white border-3 border-brutal-border shadow-hard">
          <p className="font-bold uppercase animate-pulse">Carregando dados...</p>
        </div>
      </div>
    );
  }

  // Empty state
  if (transactions.length === 0) {
    return (
      <div className="space-y-8">
        <header className="border-b-3 border-brutal-border pb-6">
          <h2 className="text-4xl md:text-6xl font-black uppercase tracking-tighter">Relatórios</h2>
        </header>
        <div className="flex flex-col items-center justify-center h-64 bg-white border-3 border-brutal-border shadow-hard p-8">
          <p className="font-bold uppercase text-gray-500 mb-2">Nenhuma transacao encontrada</p>
          <p className="font-mono text-sm text-gray-400">Adicione transacoes para visualizar os relatorios.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 stagger-in">
      <header className="border-b-3 border-brutal-border pb-6">
        <h2 className="text-5xl md:text-8xl font-display uppercase tracking-tight glitch-hover">Relatórios</h2>
      </header>

      {/* Patrimonio Section */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b-3 border-brutal-border pb-4">
          <TrendingUp className="w-8 h-8" />
          <h3 className="text-2xl md:text-3xl font-black uppercase tracking-tighter">Evolução do Patrimônio</h3>
        </div>

        {patrimonioLoading ? (
          <div className="flex items-center justify-center h-64 bg-white border-3 border-brutal-border shadow-hard">
            <p className="font-bold uppercase animate-pulse">Carregando histórico...</p>
          </div>
        ) : patrimonioHistory.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 bg-white border-3 border-brutal-border shadow-hard p-8">
            <p className="font-bold uppercase text-gray-500 mb-2">Nenhum histórico encontrado</p>
            <p className="font-mono text-sm text-gray-400 text-center">
              Atualize seu patrimônio no painel para começar a acompanhar sua evolução.
            </p>
          </div>
        ) : (
          <>
            {/* Patrimonio Chart */}
            <BrutalCard title="Histórico Temporal">
              <div className="h-[300px] w-full font-mono text-xs">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={patrimonioChartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                    <XAxis 
                      dataKey="name" 
                      stroke="#000" 
                      tick={{ fill: '#000', fontWeight: 'bold' }} 
                    />
                    <YAxis 
                      stroke="#000" 
                      tick={{ fill: '#000' }}
                      tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`}
                    />
                    <Tooltip content={<PatrimonioTooltip />} />
                    <Line 
                      type="monotone" 
                      dataKey="value" 
                      stroke="#15803d" 
                      strokeWidth={3}
                      dot={{ fill: '#000', stroke: '#fff', strokeWidth: 2, r: 5 }}
                      activeDot={{ r: 7 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </BrutalCard>

            {/* Patrimonio Metrics */}
            {patrimonioMetrics && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Current Value */}
                <div className="bg-black text-white border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-widest text-sm opacity-60">Atual</span>
                    <TrendingUp size={20} className="opacity-60" />
                  </div>
                  <span className="text-4xl font-black tracking-tighter">
                    R$ {(patrimonioMetrics.current / 1000).toFixed(0)}k
                  </span>
                </div>

                {/* Total Variation */}
                <div className={`border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40 ${
                  patrimonioMetrics.variation >= 0 ? 'bg-brutal-positive text-white' : 'bg-white text-black'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-widest text-sm opacity-60">Variação Total</span>
                    <ArrowUpRight size={20} className="opacity-60" />
                  </div>
                  <div>
                    <span className="text-4xl font-black tracking-tighter">
                      {patrimonioMetrics.variation >= 0 ? '+' : ''}
                      {patrimonioMetrics.variationPercent.toFixed(1)}%
                    </span>
                    <p className="text-xs font-mono mt-1 opacity-80">
                      R$ {patrimonioMetrics.variation.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>

                {/* Monthly Growth */}
                <div className="bg-brutal-muted text-black border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-widest text-sm opacity-60">Crescimento Médio</span>
                    <Percent size={20} className="opacity-60" />
                  </div>
                  <span className="text-3xl font-black tracking-tighter">
                    {patrimonioMetrics.monthlyGrowth}
                  </span>
                </div>

                {/* Last Update */}
                <div className="bg-white text-black border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase tracking-widest text-sm opacity-60">Última Atualização</span>
                    <Calendar size={20} className="opacity-60" />
                  </div>
                  <span className="text-2xl font-black tracking-tighter">
                    {patrimonioMetrics.lastUpdate}
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Transaction Charts Section */}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <BrutalCard title="Volume Semanal">
          <div className="h-[300px] w-full font-mono text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis dataKey="name" stroke="#000" tick={{ fill: '#000', fontWeight: 'bold' }} />
                <YAxis stroke="#000" tick={{ fill: '#000' }} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
                <Bar dataKey="expense" fill="#000000" radius={[0, 0, 0, 0]} barSize={40} />
                <Bar dataKey="income" fill="#15803d" radius={[0, 0, 0, 0]} stroke="#000" strokeWidth={2} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </BrutalCard>

        <BrutalCard title="Consolidado Mensal">
          <div className="h-[300px] w-full font-mono text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                <XAxis dataKey="name" stroke="#000" tick={{ fill: '#000', fontWeight: 'bold' }} />
                <YAxis stroke="#000" tick={{ fill: '#000' }} />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: 'transparent' }} />
                <Bar dataKey="expense" fill="#000000" radius={[0, 0, 0, 0]} barSize={30} />
                <Bar dataKey="income" fill="#15803d" radius={[0, 0, 0, 0]} stroke="#000" strokeWidth={2} barSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </BrutalCard>
      </div>

      {/* Category Analytics Section */}
      <section className="space-y-6">
        <div className="flex items-center gap-3 border-b-3 border-brutal-border pb-4">
          <BarChart3 className="w-8 h-8" />
          <h3 className="text-2xl md:text-3xl font-black uppercase tracking-tighter">
            Análise por Categoria
          </h3>
        </div>
        
        {categoryData.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 bg-white border-3 border-brutal-border shadow-hard p-8">
            <BarChart3 size={48} className="text-gray-300 mb-4" />
            <p className="font-bold uppercase text-gray-500 mb-2">
              Nenhuma despesa no mês atual
            </p>
            <p className="font-mono text-sm text-gray-400 text-center">
              Adicione transações de despesa para visualizar a análise por categoria.
            </p>
          </div>
        ) : (
          <>
            {/* Metrics Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {/* Card 1: Total Categories */}
              <div className="bg-black text-white border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-widest text-sm opacity-60">
                    Categorias Ativas
                  </span>
                  <Layers size={20} className="opacity-60" />
                </div>
                <span className="text-5xl font-black tracking-tighter">
                  {categoryMetrics?.totalCategories}
                </span>
              </div>

              {/* Card 2: Top Category */}
              <div className="bg-brutal-negative text-white border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-widest text-sm opacity-60">
                    Maior Gasto
                  </span>
                  <TrendingUp size={20} className="opacity-60" />
                </div>
                <div>
                  <span className="text-3xl font-black tracking-tighter block">
                    {categoryMetrics?.topCategory?.category || 'N/A'}
                  </span>
                  <p className="text-xs font-mono mt-1 opacity-80">
                    R$ {categoryMetrics?.topCategory?.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              {/* Card 3: Average per Category */}
              <div className="bg-brutal-muted text-black border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-widest text-sm opacity-60">
                    Média por Categoria
                  </span>
                  <DollarSign size={20} className="opacity-60" />
                </div>
                <span className="text-4xl font-black tracking-tighter">
                  R$ {categoryMetrics?.avgPerCategory.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                </span>
              </div>

              {/* Card 4: Month Total */}
              <div className="bg-white text-black border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40">
                <div className="flex items-center justify-between">
                  <span className="font-bold uppercase tracking-widest text-sm opacity-60">
                    Total do Mês
                  </span>
                  <Calendar size={20} className="opacity-60" />
                </div>
                <span className="text-4xl font-black tracking-tighter">
                  R$ {categoryMetrics?.monthTotal.toLocaleString('pt-BR', { minimumFractionDigits: 0 })}
                </span>
              </div>
            </div>

            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Pie Chart */}
              <BrutalCard title="Distribuição por Categoria">
                <div className="h-[300px] w-full font-mono text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryData}
                        dataKey="amount"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ category, percentage }) => 
                          `${category}: ${percentage.toFixed(1)}%`
                        }
                        labelLine={true}
                      >
                        {categoryData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={CATEGORY_COLORS[entry.category] || '#6b7280'} 
                            stroke="#000"
                            strokeWidth={2}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CategoryPieTooltip />} />
                      <Legend 
                        iconType="rect"
                        formatter={(value) => (
                          <span className="font-mono text-xs uppercase">{value}</span>
                        )}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </BrutalCard>

              {/* Line Chart - Trends */}
              <BrutalCard title="Evolução Mensal (Top 5)">
                <div className="h-[300px] w-full font-mono text-xs">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                      <XAxis 
                        dataKey="month" 
                        stroke="#000" 
                        tick={{ fill: '#000', fontWeight: 'bold' }} 
                      />
                      <YAxis 
                        stroke="#000" 
                        tick={{ fill: '#000' }}
                        tickFormatter={(value) => `R$ ${(value / 1000).toFixed(0)}k`}
                      />
                      <Tooltip content={<CategoryTrendTooltip />} />
                      <Legend 
                        iconType="line"
                        formatter={(value) => (
                          <span className="font-mono text-xs uppercase">{value}</span>
                        )}
                      />
                      {topCategories.map((cat) => (
                        <Line
                          key={cat.category}
                          type="monotone"
                          dataKey={cat.category}
                          stroke={CATEGORY_COLORS[cat.category] || '#6b7280'}
                          strokeWidth={3}
                          dot={{ fill: CATEGORY_COLORS[cat.category] || '#6b7280', stroke: '#000', strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </BrutalCard>
            </div>

            {/* Detailed Table */}
            <BrutalCard title="Detalhamento Completo" noPadding>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px]">
                  <thead>
                    <tr className="bg-brutal-muted border-b-3 border-brutal-border">
                      <th className="text-left p-4 font-bold uppercase tracking-wider text-xs">
                        Categoria
                      </th>
                      <th className="text-right p-4 font-bold uppercase tracking-wider text-xs">
                        Valor
                      </th>
                      <th className="text-right p-4 font-bold uppercase tracking-wider text-xs">
                        %
                      </th>
                      <th className="text-right p-4 font-bold uppercase tracking-wider text-xs">
                        Qtd
                      </th>
                      <th className="text-right p-4 font-bold uppercase tracking-wider text-xs">
                        Média
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryData.map((item) => (
                      <tr 
                        key={item.category} 
                        className="border-b-3 border-brutal-border hover:bg-brutal-muted transition-colors"
                      >
                        <td className="p-4 font-mono text-sm font-bold">
                          <div className="flex items-center gap-2">
                            <div 
                              className="w-4 h-4 border-2 border-black" 
                              style={{ backgroundColor: CATEGORY_COLORS[item.category] || '#6b7280' }}
                            />
                            {item.category}
                          </div>
                        </td>
                        <td className="p-4 font-mono text-sm text-right">
                          R$ {item.amount.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-4 font-mono text-sm text-right">
                          {item.percentage.toFixed(1)}%
                        </td>
                        <td className="p-4 font-mono text-sm text-right">
                          {item.count}
                        </td>
                        <td className="p-4 font-mono text-sm text-right text-gray-600">
                          R$ {(item.amount / item.count).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </BrutalCard>
          </>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {[
          { l: 'Margem de Lucro', v: metrics.profitMargin, c: 'bg-black text-white' },
          { l: 'Taxa de Queima', v: metrics.burnRate, c: 'bg-white text-black' },
          { l: 'Pista (Meses)', v: metrics.runway, c: 'bg-brutal-muted text-black' },
        ].map((stat, i) => (
          <div key={i} className={`border-3 border-brutal-border p-6 shadow-hard flex flex-col justify-between h-40 ${stat.c}`}>
            <span className="font-bold uppercase tracking-widest text-sm opacity-60">{stat.l}</span>
            <span className="text-5xl font-black tracking-tighter">{stat.v}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
