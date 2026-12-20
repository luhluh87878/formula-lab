import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { LibraryPage } from './pages/LibraryPage';
import { MemoryCenterPage } from './pages/MemoryCenterPage';
import { KnowledgeGraphPage } from './pages/KnowledgeGraphPage';
import { DerivationLabPage } from './pages/DerivationLabPage';
import { ApplicationLabPage } from './pages/ApplicationLabPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { ImportCenterPage } from './pages/ImportCenterPage';

export function App() {
  return (
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<DashboardPage />} />
            <Route path="library" element={<LibraryPage />} />
            <Route path="memory" element={<MemoryCenterPage />} />
            <Route path="graph" element={<KnowledgeGraphPage />} />
            <Route path="derivation" element={<DerivationLabPage />} />
            <Route path="application" element={<ApplicationLabPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="import" element={<ImportCenterPage />} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}

export default App;
