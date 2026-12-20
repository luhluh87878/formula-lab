import React from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { Layout } from './components/Layout';
import { DashboardPage } from './pages/DashboardPage';
import { LibraryPage } from './pages/LibraryPage';
import { ClozeQuizPage } from './pages/ClozeQuizPage';
import { MultipleChoiceQuizPage } from './pages/MultipleChoiceQuizPage';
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
            <Route path="cloze" element={<ClozeQuizPage />} />
            <Route path="quiz" element={<MultipleChoiceQuizPage />} />
            <Route path="analytics" element={<AnalyticsPage />} />
            <Route path="import" element={<ImportCenterPage />} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  );
}

export default App;
