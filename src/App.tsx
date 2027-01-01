import { useDetailSwipe } from './components/PageNavigation';
import { Component, Suspense, lazy, useEffect, useLayoutEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { BrowserRouter, Link, Navigate, StaticRouter, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Check, Home, MapPin, RefreshCw, ShoppingBag } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { SpexsyProvider, useSpexsy } from './context/SpexsyContext';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { NavigationBar } from './components/NavigationBar';
import { EditorialFooter } from './components/EditorialFooter';
import { CompareBar } from './components/CompareBar';
import { usePanel } from './components/Panel';
import { OffersTrigger } from './components/offers/OffersTrigger';
import { SpexsyLogo } from './components/SpexsyLogo';
import { EmptyState } from './components/EmptyState';
import { HomePage } from './pages/HomePage';
import { ContactLensDetailPage } from './pages/ContactLensDetailPage';

const ContactLensHomeDeliveryPage = lazy(() =>
  import('./pages/ContactLensHomeDeliveryPage').then((mod) => ({
    default: mod.ContactLensHomeDeliveryPage,
  })),
);
const CartPage = lazy(() => import('./pages/CartPage').then((mod) => ({ default: mod.CartPage })));
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((mod) => ({ default: mod.CheckoutPage })),
);
const AuthCallbackPage = lazy(() =>
  import('./pages/AuthCallbackPage').then((mod) => ({ default: mod.AuthCallbackPage })),
);
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((mod) => ({ default: mod.ServicesPage })),
);
const EyewearShowcasePage = lazy(() =>
  import('./pages/EyewearShowcasePage').then((mod) => ({ default: mod.EyewearShowcasePage })),
);
const AboutPage = lazy(() =>
  import('./pages/AboutPage').then((mod) => ({ default: mod.AboutPage })),
);
const ContactPage = lazy(() =>
  import('./pages/ContactPage').then((mod) => ({ default: mod.ContactPage })),
);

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
const OffersModal = lazy(() =>
  import('./components/offers/OffersModal').then((mod) => ({
    default: mod.OffersModal,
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
        className="min-h-screen bg-[#F8F6EF]"
      />
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-[1440px] mx-auto min-h-[60vh] px-5 sm:px-8 lg:px-12 py-12 lg:py-16 space-y-6"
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
    const msg = (arguments[0] as Error)?.message || '';
    if (msg.includes('Failed to fetch dynamically imported module') || msg.includes('Importing a module script failed') || msg.includes('Loading chunk')) {
      try {
        if (!sessionStorage.getItem('spexsy_chunk_reload')) {
          sessionStorage.setItem('spexsy_chunk_reload', '1');
          window.location.reload();
          return;
        }
      } catch {}
    }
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
          <div className="max-w-xl w-full">
            <EmptyState
              variant="error"
              headingAs="h1"
              eyebrow="Connection Interrupted"
              title="Something interrupted your connection."
              description="We couldn't finish loading this view, though your saved frames and non-sensitive progress remain intact. Try reloading or return to the homepage."
              statusRole="alert"
              primaryAction={{
                label: 'Try Again',
                icon: <RefreshCw className="w-4 h-4" />,
                onClick: () => {
                  this.setState({ hasError: false });
                  window.location.reload();
                },
              }}
              secondaryAction={{
                label: 'Return to Home',
                icon: <Home className="w-4 h-4" />,
                to: '/',
              }}
            />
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
      <div className="max-w-2xl w-full">
        <EmptyState
          variant="not-found"
          headingAs="h1"
          eyebrow="404 · Page Not Found"
          title="Looks like we lost focus."
          description="Let's help you find what you're looking for — explore our eyewear collections, locate a Bengaluru studio, or jump back home."
          primaryAction={{
            label: 'Back to Home',
            icon: <Home className="w-4 h-4" />,
            to: '/',
          }}
          secondaryAction={{
            label: 'Explore Eyewear',
            icon: <ShoppingBag className="w-4 h-4" />,
            to: '/shop',
          }}
          tertiaryAction={{
            label: 'Find a Store',
            icon: <MapPin className="w-4 h-4" />,
            to: '/stores',
          }}
        />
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
          className="sx-toast fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-[75] bg-[#151515] text-[#F8F6EF] px-4 py-3 rounded-xl border border-[#F8F6EF]/15 shadow-[0_18px_48px_-24px_rgba(21,21,21,0.32)] flex items-center gap-2.5 text-xs font-semibold max-w-[calc(100vw-2rem)]"
        >
          <span className="w-5 h-5 rounded-full bg-[#D7F542] text-[#151515] flex items-center justify-center shrink-0">
            <Check className="w-4 h-4 stroke-[2.5]" />
          </span>
          <span className="truncate">{toastMessage}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function LazyGlobalOverlays() {
  const { pathname } = useLocation();
  const { panel } = usePanel();
  const { newlyIssuedVoucherModal } = usePlatform();
  const { quickPreviewProduct, frameRequestModalPrefill } = useSpexsy();
  const isStaffRoute =
    pathname === '/dashboard' ||
    pathname.startsWith('/dashboard/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/');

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
      {!isStaffRoute && <OffersTrigger />}
      {!isStaffRoute && panel === 'offers' && !newlyIssuedVoucherModal && (
        <Suspense fallback={null}>
          <OffersModal />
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

function CustomerCartRoute({ checkout = false }: { checkout?: boolean }) {
  const { authStatus, customer } = useSpexsy();
  if (authStatus === 'authenticated') {
    return checkout ? <CheckoutPage key={customer.customerId} /> : <CartPage key={customer.customerId} />;
  }
  return (
    <section className="min-h-screen bg-[#F8F6EF] px-5 py-16">
      <div className="mx-auto max-w-lg rounded-2xl bg-white p-8 space-y-4">
        <h1 className="font-display text-2xl font-bold">Contact Lens {checkout ? 'Checkout' : 'Cart'}</h1>
        {authStatus === 'checking' ? <p role="status">Checking your session…</p> : (
          <Link to={checkout ? '/account?redirect=/checkout' : '/account?redirect=/cart'}
            className="inline-flex px-4 py-3 rounded-xl bg-[#D7F542] text-[#151515] text-sm font-bold">
            Sign In to Continue
          </Link>
        )}
      </div>
    </section>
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
              <Route path="/contact-lenses" element={<LazyRoute><ContactLensesPage /></LazyRoute>} />
              <Route
                path="/contact-lenses/home-delivery"
                element={<LazyRoute><ContactLensHomeDeliveryPage /></LazyRoute>}
              />
              <Route path="/contact-lenses/product/:slug" element={<ContactLensDetailPage />} />
              <Route path="/cart" element={<LazyRoute><CustomerCartRoute /></LazyRoute>} />
              <Route path="/checkout" element={<LazyRoute><CustomerCartRoute checkout /></LazyRoute>} />
              <Route path="/auth/callback" element={<LazyRoute><AuthCallbackPage /></LazyRoute>} />

              {/* Optical Services & Company */}
              <Route path="/services" element={<LazyRoute><ServicesPage /></LazyRoute>} />
              <Route path="/about" element={<LazyRoute><AboutPage /></LazyRoute>} />
              <Route path="/contact" element={<LazyRoute><ContactPage /></LazyRoute>} />

              {/* Dedicated Eyewear Category Showcase Pages */}
              <Route path="/eyeglasses" element={<LazyRoute><EyewearShowcasePage /></LazyRoute>} />
              <Route path="/sunglasses" element={<LazyRoute><EyewearShowcasePage /></LazyRoute>} />
              <Route path="/computer-glasses" element={<LazyRoute><EyewearShowcasePage /></LazyRoute>} />
              <Route path="/kids-eyewear" element={<LazyRoute><EyewearShowcasePage /></LazyRoute>} />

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

              {/* Unified Store Operations Dashboard (/admin redirects to /dashboard) */}
              <Route path="/dashboard" element={<LazyRoute><DashboardPage /></LazyRoute>} />
              <Route path="/admin" element={<Navigate to="/dashboard" replace />} />

              {Object.keys(topics)
                .filter(
                  (path) =>
                    ![
                      '/eyeglasses',
                      '/sunglasses',
                      '/computer-glasses',
                      '/kids-eyewear',
                      '/about',
                      '/contact',
                    ].includes(path),
                )
                .map((path) => (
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

