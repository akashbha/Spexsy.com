import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, StaticRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Check } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SpexsyProvider, useSpexsy } from './context/SpexsyContext';
import { PlatformProvider } from './context/PlatformContext';
import { NavigationBar } from './components/NavigationBar';
import { EditorialFooter } from './components/EditorialFooter';
import { CompareBar } from './components/CompareBar';
import { SpexsyLogo } from './components/SpexsyLogo';
import { HomePage } from './pages/HomePage';

// Lazy-load non-initial modals & floating widgets to keep initial JS lightweight
const FullscreenSearch = lazy(() =>
  import('./components/FullscreenSearch').then((mod) => ({
    default: mod.FullscreenSearch,
  })),
);
const QuickPreviewModal = lazy(() =>
  import('./components/QuickPreviewModal').then((mod) => ({
    default: mod.QuickPreviewModal,
  })),
);
const AssistanceWidget = lazy(() =>
  import('./components/AssistanceWidget').then((mod) => ({
    default: mod.AssistanceWidget,
  })),
);
const RequestFrameModal = lazy(() =>
  import('./components/RequestFrameModal').then((mod) => ({
    default: mod.RequestFrameModal,
  })),
);
const WelcomeVoucherRevealModal = lazy(() =>
  import('./components/WelcomeVoucherCard').then((mod) => ({
    default: mod.WelcomeVoucherRevealModal,
  })),
);

// Route-level code splitting for all secondary routes
const ContactLensesPage = lazy(() =>
  import('./pages/ContactLensesPage').then((mod) => ({
    default: mod.ContactLensesPage,
  })),
);
const CoinWalletPage = lazy(() =>
  import('./pages/CoinWalletPage').then((mod) => ({
    default: mod.CoinWalletPage,
  })),
);
const ShopPage = lazy(() => import('./pages/ShopPage').then((mod) => ({ default: mod.ShopPage })));
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((mod) => ({
    default: mod.ProductDetailPage,
  })),
);
const FrameFinderPage = lazy(() =>
  import('./pages/FrameFinderPage').then((mod) => ({
    default: mod.FrameFinderPage,
  })),
);
const BookAppointmentPage = lazy(() =>
  import('./pages/BookAppointmentPage').then((mod) => ({
    default: mod.BookAppointmentPage,
  })),
);
const StoresPage = lazy(() => import('./pages/StoresPage').then((mod) => ({ default: mod.StoresPage })));
const StudioDetailPage = lazy(() =>
  import('./pages/StudioDetailPage').then((mod) => ({
    default: mod.StudioDetailPage,
  })),
);
const EyeCarePage = lazy(() =>
  import('./pages/EyeCarePage').then((mod) => ({ default: mod.EyeCarePage })),
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((mod) => ({ default: mod.WishlistPage })),
);
const LensLabPage = lazy(() =>
  import('./pages/LensLabPage').then((mod) => ({ default: mod.LensLabPage })),
);
const LearnPage = lazy(() => import('./pages/LearnPage').then((mod) => ({ default: mod.LearnPage })));
const VisionQuizPage = lazy(() =>
  import('./pages/VisionQuizPage').then((mod) => ({
    default: mod.VisionQuizPage,
  })),
);
const LensFinderPage = lazy(() =>
  import('./pages/LensFinderPage').then((mod) => ({
    default: mod.LensFinderPage,
  })),
);
const PrescriptionsPage = lazy(() =>
  import('./pages/PrescriptionsPage').then((mod) => ({
    default: mod.PrescriptionsPage,
  })),
);
const ReferralsPage = lazy(() =>
  import('./pages/ReferralsPage').then((mod) => ({ default: mod.ReferralsPage })),
);
const CareHubPage = lazy(() =>
  import('./pages/CareHubPage').then((mod) => ({ default: mod.CareHubPage })),
);
const RemindersPage = lazy(() =>
  import('./pages/RemindersPage').then((mod) => ({ default: mod.RemindersPage })),
);
const RepairsPage = lazy(() =>
  import('./pages/RepairsPage').then((mod) => ({ default: mod.RepairsPage })),
);
const ChallengesPage = lazy(() =>
  import('./pages/ChallengesPage').then((mod) => ({
    default: mod.ChallengesPage,
  })),
);
const FeedbackPage = lazy(() =>
  import('./pages/FeedbackPage').then((mod) => ({ default: mod.FeedbackPage })),
);
const AccountPage = lazy(() =>
  import('./pages/AccountPage').then((mod) => ({ default: mod.AccountPage })),
);
const DashboardPage = lazy(() =>
  import('./pages/DashboardPage').then((mod) => ({ default: mod.DashboardPage })),
);

import { Metadata, PrivateGate } from './seo/Metadata';
import { topics } from './seo/content';
import { RelatedReading } from './seo/RelatedReading';
const Editorial = lazy(() => import('./seo/Editorial'));
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const targetId = hash.slice(1);
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash]);

  return null;
}

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#F8F6EF] text-[#151515]">
      <div className="flex flex-col items-center gap-3.5">
        <SpexsyLogo variant="stacked" theme="light" size="md" />
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#555555]">
          Loading Studio Experience
        </span>
      </div>
    </div>
  );
}

function GlobalToast() {
  const { toastMessage } = useSpexsy();

  return (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 12 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[75] bg-[#151515] text-[#F8F6EF] px-4 py-3 rounded-xl border border-[#F8F6EF]/15 shadow-2xl flex items-center gap-2.5 text-xs font-semibold max-w-[calc(100vw-2rem)]"
        >
          <span className="w-5 h-5 rounded-full bg-[#D7F542] text-[#151515] flex items-center justify-center shrink-0">
            <Check className="w-3 h-3 stroke-[2.5]" />
          </span>
          <span className="truncate">{toastMessage}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function LazyGlobalOverlays() {
  const { searchOpen, quickPreviewProduct, frameRequestModalPrefill } = useSpexsy();

  return (
    <>
      {searchOpen && (
        <Suspense fallback={null}>
          <FullscreenSearch />
        </Suspense>
      )}
      {quickPreviewProduct && (
        <Suspense fallback={null}>
          <QuickPreviewModal />
        </Suspense>
      )}
      {frameRequestModalPrefill && (
        <Suspense fallback={null}>
          <RequestFrameModal />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <WelcomeVoucherRevealModal />
      </Suspense>
      <Suspense fallback={null}>
        <AssistanceWidget />
      </Suspense>
    </>
  );
}

function SpexsyShell() {
  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F8F6EF] text-[#151515] overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#D7F542] focus:text-[#151515] focus:font-semibold focus:text-xs"
      >
        Skip to content
      </a>

      <NavigationBar />

      <Metadata />
      <main id="main-content" className="flex-1">
        <Suspense fallback={<RouteFallback />}>
          <PrivateGate>
            <Routes>
              {/* Preserved Core Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/frame-finder" element={<FrameFinderPage />} />
              <Route path="/lens-lab" element={<LensLabPage />} />
              <Route path="/eye-care" element={<EyeCarePage />} />
              <Route path="/wishlist" element={<WishlistPage />} />
              <Route path="/stores/:slug" element={<StudioDetailPage />} />

              {/* Discover */}
              <Route path="/stores" element={<StoresPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/quiz" element={<VisionQuizPage />} />
              <Route path="/lens-finder" element={<LensFinderPage />} />

              {/* Contact Lenses & Delivery */}
              <Route path="/contact-lenses" element={<ContactLensesPage />} />

              {/* Book */}
              <Route path="/book" element={<BookAppointmentPage />} />
              <Route path="/prescriptions" element={<PrescriptionsPage />} />

              {/* Rewards & Unified Customer Account */}
              <Route path="/account" element={<AccountPage />} />
              <Route path="/rewards/wallet" element={<CoinWalletPage />} />
              <Route path="/referrals" element={<ReferralsPage />} />

              {/* Care */}
              <Route path="/care" element={<CareHubPage />} />

              {/* Return */}
              <Route path="/reminders" element={<RemindersPage />} />
              <Route path="/repairs" element={<RepairsPage />} />
              <Route path="/challenges" element={<ChallengesPage />} />
              <Route path="/feedback" element={<FeedbackPage />} />

              {/* Unified Store Operations Dashboard (with /admin alias preserved) */}
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/admin" element={<DashboardPage />} />

              {Object.keys(topics).map((path) => (
                <Route key={path} path={path} element={<Editorial />} />
              ))}
              <Route
                path="*"
                element={
                  <div className="p-12">
                    <h1 className="font-display text-3xl">Page not found</h1>
                    <a href="/">Return home</a>
                  </div>
                }
              />
            </Routes>
          </PrivateGate>
        </Suspense>
        <RelatedReading />
      </main>

      <EditorialFooter />

      <LazyGlobalOverlays />
      <CompareBar />
      <GlobalToast />
    </div>
  );
}

export default function App({ url }: { url?: string }) {
  const app = (
    <SpexsyProvider>
      <PlatformProvider>
        <ScrollToTop />
        <SpexsyShell />
      </PlatformProvider>
    </SpexsyProvider>
  );
  return url ? <StaticRouter location={url}>{app}</StaticRouter> : <BrowserRouter>{app}</BrowserRouter>;
}
