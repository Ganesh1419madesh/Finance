import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { Layout } from './components/Layout.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { CustomersPage } from './pages/CustomersPage.tsx';
import { LoansPage } from './pages/LoansPage.tsx';
import { CollectionsPage } from './pages/CollectionsPage.tsx';
import { AutoDebitPage } from './pages/AutoDebitPage.tsx';
import { ExpensesPage } from './pages/ExpensesPage.tsx';
import { StaffPage } from './pages/StaffPage.tsx';
import { AccountingPage } from './pages/AccountingPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

function AppRoutes() {
  const { firebaseUser, appUser, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#EAF7EC] text-[#1F2937] flex items-center justify-center">
        <div className="text-sm font-medium text-[#64748B]">
          Loading DhanFlow Finance Workspace...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !appUser) {
    return <LoginScreen />;
  }

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/loans" element={<LoansPage />} />
        <Route path="/collections" element={<CollectionsPage />} />
        <Route path="/auto-debit" element={<AutoDebitPage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/staff" element={<StaffPage />} />
        <Route path="/accounting" element={<AccountingPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
