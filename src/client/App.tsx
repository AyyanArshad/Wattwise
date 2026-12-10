import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';

const LoginPage = lazy(() => import('./pages/AuthPages').then((page) => ({ default: page.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((page) => ({ default: page.RegisterPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((page) => ({ default: page.DashboardPage })));
const AppliancesPage = lazy(() => import('./pages/AppliancesPage').then((page) => ({ default: page.AppliancesPage })));
const ApplianceEditorPage = lazy(() => import('./pages/AppliancesPage').then((page) => ({ default: page.ApplianceEditorPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((page) => ({ default: page.ReportsPage })));
const ThresholdPage = lazy(() => import('./pages/ThresholdPage').then((page) => ({ default: page.ThresholdPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((page) => ({ default: page.SettingsPage })));

function Protected({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  if (status === 'loading') return <div className="screen-loader"><span className="spinner" />Checking your session…</div>;
  return status === 'authenticated' ? children : <Navigate to="/login" replace />;
}

function Guest({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  if (status === 'loading') return <div className="screen-loader"><span className="spinner" />Checking your session…</div>;
  return status === 'authenticated' ? <Navigate to="/" replace /> : children;
}

export function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Suspense fallback={<div className="screen-loader"><span className="spinner" />Loading Watt-Wise…</div>}>
            <Routes>
              <Route path="/login" element={<Guest><LoginPage /></Guest>} />
              <Route path="/register" element={<Guest><RegisterPage /></Guest>} />
              <Route path="/" element={<Protected><AppShell /></Protected>}>
                <Route index element={<DashboardPage />} />
                <Route path="appliances" element={<AppliancesPage />} />
                <Route path="appliances/new" element={<ApplianceEditorPage />} />
                <Route path="appliances/:id/edit" element={<ApplianceEditorPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="threshold" element={<ThresholdPage />} />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="*" element={<div className="empty-state"><h2>Page not found</h2><p>That Watt-Wise page does not exist.</p><a className="button button-primary" href="/">Return home</a></div>} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
