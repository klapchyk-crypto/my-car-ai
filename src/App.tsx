import React from 'react';
import {AdminDashboardView} from './components/AdminDashboardView';
import {AIAssistantView} from './components/AIAssistantView';
import {AppShell} from './components/AppShell';
import {AuthView} from './components/AuthView';
import {CompareQuotesView} from './components/CompareQuotesView';
import {DashboardView} from './components/DashboardView';
import {GarageView} from './components/GarageView';
import {LandingPage} from './components/LandingPage';
import {ExpensesView, MaintenanceView} from './components/MaintenanceExpensesView';
import {
  DocumentsView,
  NotificationsView,
  PartsFinderView,
} from './components/PartsDocumentsNotificationsView';
import {PartnerPortalView} from './components/PartnerPortalView';
import {OfflineIndicator} from './components/PWAControls';
import {RepairDispatcherView} from './components/RepairDispatcherView';
import {ServiceFinderView} from './components/ServiceFinderView';
import {AppProvider, useApp} from './context/AppContext';

const AppRouter: React.FC = () => {
  const {view, t} = useApp();

  if (view === 'landing') {
    return (
      <>
        <LandingPage />
        <OfflineIndicator message={t.common.offlineNotice} />
      </>
    );
  }

  if (view === 'auth') {
    return (
      <>
        <AuthView />
        <OfflineIndicator message={t.common.offlineNotice} />
      </>
    );
  }

  const renderWorkspace = () => {
    switch (view) {
      case 'dashboard':
        return <DashboardView />;
      case 'garage':
        return <GarageView />;
      case 'ai':
        return <AIAssistantView />;
      case 'dispatcher':
        return <RepairDispatcherView />;
      case 'compare':
        return <CompareQuotesView />;
      case 'services':
        return <ServiceFinderView />;
      case 'maintenance':
        return <MaintenanceView />;
      case 'expenses':
        return <ExpensesView />;
      case 'parts':
        return <PartsFinderView />;
      case 'documents':
        return <DocumentsView />;
      case 'notifications':
        return <NotificationsView />;
      case 'partner':
        return <PartnerPortalView />;
      case 'admin':
        return <AdminDashboardView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <>
      <AppShell>{renderWorkspace()}</AppShell>
      <OfflineIndicator message={t.common.offlineNotice} />
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
