import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/AppLayout';
import Orders from './pages/Orders';
import POS from './pages/POS';
import Kitchen from './pages/Kitchen';
import Settings from './pages/Settings';
import AuthGuard from './components/AuthGuard';
import POSOpeningProvider from './components/POSOpeningProvider';
import ScreenSizeProvider from './components/ScreenSizeProvider';
import KotAlertListener from './components/KotAlertListener';
import { ToastProvider } from '@ury/ui';
import { usePOSStore } from './store/pos-store';
import { useRootStore } from './store/root-store';
import { useEffect } from 'react';
import { getActiveLanguage } from './i18n';

function useIsKitchenOnlyUser(): boolean {
  const user = useRootStore((s) => s.user);
  if (!user || user.name === 'Administrator') return false;
  const roles = user.roles || [];
  const hasCashierOrManager = roles.some((r) =>
    ['URY Cashier', 'URY Manager', 'URY Admin', 'System Manager'].includes(r)
  );
  return !hasCashierOrManager && roles.includes('URY Captain');
}

function DefaultPosRoute() {
  const isKitchenOnly = useIsKitchenOnlyUser();
  return <Navigate to={isKitchenOnly ? '/kitchen' : '/pos'} replace />;
}

function CashierRouteGuard({ children }: { children: React.ReactNode }) {
  const isKitchenOnly = useIsKitchenOnlyUser();
  if (isKitchenOnly) {
    return <Navigate to="/kitchen" replace />;
  }
  return <>{children}</>;
}

function App() {
  const {
    initializeApp
  } = usePOSStore();
  
  useEffect(() => {
    initializeApp();
  }, [initializeApp]);

  useEffect(() => {
    const lang = getActiveLanguage();
    const isRtl = ['ar', 'he', 'fa', 'ur', 'ku'].includes(lang);
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = lang || 'en';
  }, []);
  return (
    <>
      <ToastProvider />
      <KotAlertListener />
      <ScreenSizeProvider>
        <AuthGuard>
          <Router basename="/pos">
            <POSOpeningProvider>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route index element={<DefaultPosRoute />} />
                  <Route
                    path="/pos"
                    element={
                      <CashierRouteGuard>
                        <POS />
                      </CashierRouteGuard>
                    }
                  />
                  <Route
                    path="/orders"
                    element={
                      <CashierRouteGuard>
                        <Orders />
                      </CashierRouteGuard>
                    }
                  />
                  <Route path="/kitchen" element={<Kitchen />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="*" element={<DefaultPosRoute />} />
                </Route>
              </Routes>
            </POSOpeningProvider>
          </Router>
        </AuthGuard>
      </ScreenSizeProvider>
    </>
  );
}

export default App;
