import { ContactLensDetailPage } from './pages/ContactLensDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AuthCallbackPage } from './pages/AuthCallbackPage';
import { useDetailSwipe } from './components/PageNavigation';
import { Component, Suspense, lazy, useEffect, useLayoutEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Link, StaticRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { ArrowRight, Calendar, Check, Home, MapPin, RefreshCw, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SpexsyProvider, useSpexsy } from './context/SpexsyContext';
import { PlatformProvider } from './context/PlatformContext';
import { NavigationBar } from './components/NavigationBar';
import { EditorialFooter } from './components/EditorialFooter';
import { CompareBar } from './components/CompareBar';
import { SpexsyLogo } from './components/SpexsyLogo';
import { HomePage } from './pages/HomePage';

// Lazy-load non-initial modals & floating widgets to keep initial JS lightweight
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
const WelcomeOfferPopup = lazy(() =>
  import('./components/WelcomeOfferPopup').then((mod) => ({
    default: mod.WelcomeOfferPopup,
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
const scrollHistory = new Map<string, number>();

function ScrollToTop() {
  const { pathname, hash, key, state } = useLocation();
  const type = useNavigationType();
  useLayoutEffect(() => {
    const remember = () => scrollHistory.set(key, window.scrollY);
    if (scrollHistory.size > 160) scrollHistory.delete(scrollHistory.keys().next().value!);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [key]);
  useLayoutEffect(() => {
    if (type !== 'POP' && (state?.panel || state?.preserveScroll)) {
      scrollHistory.set(key, scrollY);
      return;
    }
    const saved = type === 'POP' ? scrollHistory.get(key) : undefined;
    let frame = 0,
      tries = 0;
    function restore() {
      const anchor = hash && saved === undefined ? document.getElementById(hash.slice(1)) : null;
      if (anchor) anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
      else if (
        tries++ < 90 &&
        ((hash && saved === undefined) ||
          (saved && document.documentElement.scrollHeight - innerHeight < saved))
      )
        frame = requestAnimationFrame(restore);
      else window.scrollTo({ top: saved ?? 0, behavior: 'instant' });
    }
    restore();
    return () => cancelAnimationFrame(frame);
  }, [key, pathname, hash, type, state]);
  return null;
}

function RouteFallback() {
  const [showSkeleton, setShowSkeleton] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSkeleton(true), 140);
    return () => window.clearTimeout(timer);
  }, []);

  if (!showSkeleton) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="Loading page"
        className="min-h-[60vh] bg-[#F8F6EF]"
      />
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-[1440px] mx-auto min-h-[60vh] px-5 sm:px-8 lg:px-12 py-12 lg:py-16 space-y-6 motion-safe:animate-pulse"
    >
      <div className="flex items-center gap-3">
        <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#52524E]">
          Loading page
        </span>
      </div>
      <div className="h-10 w-2/3 max-w-md rounded-2xl bg-[#EAE5D8]" />
      <div className="h-4 w-full max-w-xl rounded-xl bg-[#EAE5D8]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
        <div className="h-48 rounded-2xl bg-[#EAE5D8]" />
        <div className="h-48 rounded-2xl bg-[#EAE5D8]" />
        <div className="h-48 rounded-2xl bg-[#EAE5D8]" />
      </div>
    </div>
  );
}

class RouteErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) console.error('Route load error:', error, info);
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-[#F8F6EF] min-h-[65vh] py-16 px-5 flex items-center justify-center">
          <div className="max-w-lg w-full bg-white border border-[#E4E0D5] rounded-3xl p-8 space-y-5 text-center shadow-sm">
            <SpexsyLogo variant="stacked" theme="light" size="sm" className="mx-auto items-center" />
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
              Unable to load this page
            </h1>
            <p className="text-sm text-[#52524E] leading-relaxed">
              A temporary network or browser issue interrupted loading. Try again or continue exploring our Bengaluru eyewear collections and studios.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  window.location.reload();
                }}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry Page
              </button>
              <Link
                to="/"
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                Return Home
              </Link>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function NotFoundPage() {
  return (
    <div className="bg-[#F8F6EF] min-h-[70vh] py-16 lg:py-24 px-5 flex items-center justify-center">
      <div className="max-w-2xl w-full bg-white border border-[#E4E0D5] rounded-3xl p-8 sm:p-12 space-y-6 shadow-sm">
        <div className="flex items-center gap-3">
          <SpexsyLogo variant="icon" theme="cobalt" size="sm" />
          <p className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#3448F5]">
            404 · Route Unavailable
          </p>
        </div>
        <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#151515]">
          Page not found
        </h1>
        <p className="text-sm sm:text-base text-[#52524E] leading-relaxed">
          The page you looked for may have moved or the web address has a typo. Jump straight back to our eyewear collections, Bengaluru studios, or eye checkup booking.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            to="/"
            className="inline-flex items-center justify-between min-h-[48px] px-5 py-3 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-[#F8F6EF] text-xs font-bold transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Home className="w-4 h-4 text-[#D7F542]" />
              Back to Homepage
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/shop"
            className="inline-flex items-center justify-between min-h-[48px] px-5 py-3 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] text-xs font-bold transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              Explore Eyewear
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/book"
            className="inline-flex items-center justify-between min-h-[48px] px-5 py-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#3448F5]" />
              Book Eye Checkup
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/stores"
            className="inline-flex items-center justify-between min-h-[48px] px-5 py-3 rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] text-[#151515] text-xs font-bold transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FF794A]" />
              Find a Bengaluru Store
            </span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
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
          className="sx-toast fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[75] bg-[#151515] text-[#F8F6EF] px-4 py-3 rounded-xl border border-[#F8F6EF]/15 shadow-2xl flex items-center gap-2.5 text-xs font-semibold max-w-[calc(100vw-2rem)]"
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
  const { quickPreviewProduct, frameRequestModalPrefill } = useSpexsy();

  return (
    <>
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
      <WelcomeOfferPopup />
      </Suspense>
    </>
  );
}

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

function SpexsyShell() {
  useDetailSwipe()
  const { pathname } = useLocation();
  const { compareIds } = useSpexsy();
  return (
    <div className={`min-h-[100dvh] flex flex-col bg-[#F8F6EF] text-[#151515] overflow-x-clip ${compareIds.length > 0 ? 'pb-24 sm:pb-20' : ''}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2 focus:bg-[#D7F542] focus:text-[#151515] focus:font-semibold focus:text-xs"
      >
        Skip to content
      </a>

      <NavigationBar />

      <Metadata />
      <main id="main-content" className="flex-1 min-w-0 w-full">
        <RouteErrorBoundary resetKey={pathname}>
          <PrivateGate>
            <Routes>
              {/* Eager Landing Route (Zero Suspense Shift) */}
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<LazyRoute><ShopPage /></LazyRoute>} />
              <Route path="/product/:slug" element={<LazyRoute><ProductDetailPage /></LazyRoute>} />
              <Route path="/frame-finder" element={<LazyRoute><FrameFinderPage /></LazyRoute>} />
              <Route path="/lens-lab" element={<LazyRoute><LensLabPage /></LazyRoute>} />
              <Route path="/eye-care" element={<LazyRoute><EyeCarePage /></LazyRoute>} />
              <Route path="/wishlist" element={<LazyRoute><WishlistPage /></LazyRoute>} />
              <Route path="/stores/:slug" element={<LazyRoute><StudioDetailPage /></LazyRoute>} />

              {/* Discover */}
              <Route path="/stores" element={<LazyRoute><StoresPage /></LazyRoute>} />
              <Route path="/learn" element={<LazyRoute><LearnPage /></LazyRoute>} />
              <Route path="/quiz" element={<LazyRoute><VisionQuizPage /></LazyRoute>} />
              <Route path="/lens-finder" element={<LazyRoute><LensFinderPage /></LazyRoute>} />

              {/* Contact Lenses & Delivery */}
              <Route path="/contact-lenses" element={<LazyRoute><ContactLensesPage /></LazyRoute>} />`n              <Route path="/contact-lenses/product/:slug" element={<ContactLensDetailPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />

              {/* Book */}
              <Route path="/book" element={<LazyRoute><BookAppointmentPage /></LazyRoute>} />
              <Route path="/prescriptions" element={<LazyRoute><PrescriptionsPage /></LazyRoute>} />

              {/* Rewards & Unified Customer Account */}
              <Route path="/account" element={<LazyRoute><AccountPage /></LazyRoute>} />
              <Route path="/rewards/wallet" element={<LazyRoute><CoinWalletPage /></LazyRoute>} />
              <Route path="/referrals" element={<LazyRoute><ReferralsPage /></LazyRoute>} />

              {/* Care */}
              <Route path="/care" element={<LazyRoute><CareHubPage /></LazyRoute>} />

              {/* Return */}
              <Route path="/reminders" element={<LazyRoute><RemindersPage /></LazyRoute>} />
              <Route path="/repairs" element={<LazyRoute><RepairsPage /></LazyRoute>} />
              <Route path="/challenges" element={<LazyRoute><ChallengesPage /></LazyRoute>} />
              <Route path="/feedback" element={<LazyRoute><FeedbackPage /></LazyRoute>} />

              {/* Unified Store Operations Dashboard (with /admin alias preserved) */}
              <Route path="/dashboard" element={<LazyRoute><DashboardPage /></LazyRoute>} />
              <Route path="/admin" element={<LazyRoute><DashboardPage /></LazyRoute>} />

              {Object.keys(topics).map((path) => (
                <Route key={path} path={path} element={<LazyRoute><Editorial /></LazyRoute>} />
              ))}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </PrivateGate>
        </RouteErrorBoundary>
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

