import React from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Transactions } from './pages/Transactions';
import { Reports } from './pages/Reports';
import { Recorrencias } from './pages/Recorrencias';
import { Orcamentos } from './pages/Orcamentos';
import { Settings } from './pages/Settings';
import { TransactionsProvider } from './contexts/TransactionsContext';
import { PatrimonioProvider } from './contexts/PatrimonioContext';
import { RecorrenciasProvider } from './contexts/RecorrenciasContext';
import { OrcamentosProvider } from './contexts/OrcamentosContext';
import { MetasProvider } from './contexts/MetasContext';
import { CategoriasProvider } from './contexts/CategoriasContext';

const App = () => {
  return (
    <CategoriasProvider>
      <TransactionsProvider>
        <PatrimonioProvider>
          <RecorrenciasProvider>
            <OrcamentosProvider>
              <MetasProvider>
                <HashRouter>
                  <Layout>
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/transactions" element={<Transactions />} />
                      <Route path="/recorrencias" element={<Recorrencias />} />
                      <Route path="/orcamentos" element={<Orcamentos />} />
                      <Route path="/reports" element={<Reports />} />
                      <Route path="/settings" element={<Settings />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </Layout>
                </HashRouter>
              </MetasProvider>
            </OrcamentosProvider>
          </RecorrenciasProvider>
        </PatrimonioProvider>
      </TransactionsProvider>
    </CategoriasProvider>
  );
};

export default App;