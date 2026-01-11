import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Reports } from './pages/Reports';
import { TransactionsProvider } from './contexts/TransactionsContext';
import { PatrimonioProvider } from './contexts/PatrimonioContext';

const SettingsPlaceholder = () => (
    <div className="p-8 border-3 border-brutal-border bg-white shadow-hard">
        <h1 className="text-4xl font-black uppercase mb-4">Configuracoes</h1>
        <p className="font-mono">A configuracao do sistema e restrita nesta demonstracao.</p>
    </div>
);

const App = () => {
  return (
    <TransactionsProvider>
      <PatrimonioProvider>
        <HashRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/settings" element={<SettingsPlaceholder />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </HashRouter>
      </PatrimonioProvider>
    </TransactionsProvider>
  );
};

export default App;