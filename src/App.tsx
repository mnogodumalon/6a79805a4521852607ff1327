import '@/lib/sentry';
import '@/lib/stale-bundle';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import PublicPagesAdmin from '@/pages/PublicPagesAdmin';
import HandwerkerPage from '@/pages/HandwerkerPage';
import HandwerkerDetailPage from '@/pages/HandwerkerDetailPage';
import WerkzeugePage from '@/pages/WerkzeugePage';
import WerkzeugeDetailPage from '@/pages/WerkzeugeDetailPage';
import AusleihePage from '@/pages/AusleihePage';
import AusleiheDetailPage from '@/pages/AusleiheDetailPage';
import ReparaturWartungPage from '@/pages/ReparaturWartungPage';
import ReparaturWartungDetailPage from '@/pages/ReparaturWartungDetailPage';
// <custom:imports>
const IntentWerkzeugAusleihenPage = lazy(() => import('@/pages/intents/WerkzeugAusleihenPage'));
const IntentWerkzeugRueckgabePage = lazy(() => import('@/pages/intents/WerkzeugRueckgabePage'));
const IntentReparaturWartungAnlegenPage = lazy(() => import('@/pages/intents/ReparaturWartungAnlegenPage'));
// </custom:imports>

// Lazy: public pages live outside <Layout> and only load on /#/public/:slug —
// dashboard users never pay for them, anonymous visitors skip the dashboard.
const PublicPage = lazy(() => import('@/pages/public/PublicPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/:slug" element={<Suspense fallback={null}><PublicPage /></Suspense>} />
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="handwerker" element={<HandwerkerPage />} />
                <Route path="handwerker/:id" element={<HandwerkerDetailPage />} />
                <Route path="werkzeuge" element={<WerkzeugePage />} />
                <Route path="werkzeuge/:id" element={<WerkzeugeDetailPage />} />
                <Route path="ausleihe" element={<AusleihePage />} />
                <Route path="ausleihe/:id" element={<AusleiheDetailPage />} />
                <Route path="reparatur-wartung" element={<ReparaturWartungPage />} />
                <Route path="reparatur-wartung/:id" element={<ReparaturWartungDetailPage />} />
                <Route path="admin" element={<AdminPage />} />
                <Route path="verwaltung/oeffentliche-seiten" element={<PublicPagesAdmin />} />
                {/* <custom:routes> */}
                <Route path="intents/werkzeug-ausleihen" element={<Suspense fallback={null}><IntentWerkzeugAusleihenPage /></Suspense>} />
                <Route path="intents/werkzeug-rueckgabe" element={<Suspense fallback={null}><IntentWerkzeugRueckgabePage /></Suspense>} />
                <Route path="intents/reparatur-wartung-anlegen" element={<Suspense fallback={null}><IntentReparaturWartungAnlegenPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
