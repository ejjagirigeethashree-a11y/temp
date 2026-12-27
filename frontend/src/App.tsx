import React, { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { SimulationProvider } from './context/SimulationContext';
import { Layout } from './components/Layout';
import type { PageId } from './types/api';

import { CommandCentrePage } from './pages/CommandCentrePage';
import { SmartHomePage } from './pages/SmartHomePage';
import { ActivityPage } from './pages/ActivityPage';
import { RemindersPage } from './pages/RemindersPage';
import { SchedulerPage } from './pages/SchedulerPage';
import { AlertsPage } from './pages/AlertsPage';
import { DecisionCentrePage } from './pages/DecisionCentrePage';
import { AILabPage } from './pages/AILabPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('command');

  const renderPage = () => {
    switch (activePage) {
      case 'command':
        return <CommandCentrePage onNavigate={setActivePage} />;
      case 'smarthome':
        return <SmartHomePage />;
      case 'activity':
        return <ActivityPage />;
      case 'reminders':
        return <RemindersPage />;
      case 'scheduler':
        return <SchedulerPage />;
      case 'alerts':
        return <AlertsPage />;
      case 'decisions':
        return <DecisionCentrePage />;
      case 'lab':
        return <AILabPage />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <CommandCentrePage onNavigate={setActivePage} />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <SimulationProvider>
        <Layout activePage={activePage} onNavigate={setActivePage}>
          {renderPage()}
        </Layout>
      </SimulationProvider>
    </MotionConfig>
  );
}

export default App;
