import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useMe } from './lib/hooks';
import { AdminShell } from './layout/AdminShell';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Orders } from './pages/Orders';
import { Catalogue } from './pages/Catalogue';
import { Insights } from './pages/Insights';
import { Customers } from './pages/Customers';
import { Payments } from './pages/Payments';
import { Settings } from './pages/Settings';
import { PaymentRequests } from './pages/PaymentRequests';

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <RequireAuth>
                <AdminShell />
              </RequireAuth>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="orders" element={<Orders />} />
            <Route path="payment-requests" element={<PaymentRequests />} />
            <Route path="customers" element={<Customers />} />
            <Route path="catalogue" element={<Catalogue />} />
            <Route path="payments" element={<Payments />} />
            <Route path="insights" element={<Insights />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

/** Nothing of the admin renders until GET /auth/me confirms a staff session. */
function RequireAuth({ children }: { children: ReactNode }) {
  const { data, isLoading } = useMe();
  const { pathname, search } = useLocation();
  if (isLoading) return null;
  if (!data) {
    const next = encodeURIComponent(pathname + search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return children;
}
