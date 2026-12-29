import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.tsx';
import './styles/globals.css';

const root = document.getElementById('root')!;

// Static preview shells for auth-gated commerce routes intentionally differ from
// the signed-in client view, so mount those fresh instead of hydrating them.
const clientRenderedRoutes = new Set(['/cart', '/checkout']);

// Load the active route chunk before hydrating so prerendered HTML stays on
// screen instead of flashing through a Suspense fallback while chunks arrive.
const routeLoaders: Array<[RegExp, () => Promise<unknown>]> = [
  [/^\/shop(\/|$)/, () => import('./pages/ShopPage')],
  [/^\/product\/[^/]+$/, () => import('./pages/ProductDetailPage')],
  [/^\/frame-finder$/, () => import('./pages/FrameFinderPage')],
  [/^\/lens-lab$/, () => import('./pages/LensLabPage')],
  [/^\/eye-care$/, () => import('./pages/EyeCarePage')],
  [/^\/wishlist$/, () => import('./pages/WishlistPage')],
  [/^\/stores\/[^/]+$/, () => import('./pages/StudioDetailPage')],
  [/^\/stores$/, () => import('./pages/StoresPage')],
  [/^\/learn$/, () => import('./pages/LearnPage')],
  [/^\/learn\/[^/]+$/, () => import('./seo/Editorial')],
  [/^\/quiz$/, () => import('./pages/VisionQuizPage')],
  [/^\/lens-finder$/, () => import('./pages/LensFinderPage')],
  [/^\/contact-lenses$/, () => import('./pages/ContactLensesPage')],
  [/^\/book$/, () => import('./pages/BookAppointmentPage')],
  [/^\/prescriptions$/, () => import('./pages/PrescriptionsPage')],
  [/^\/account$/, () => import('./pages/AccountPage')],
  [/^\/rewards\/wallet$/, () => import('./pages/CoinWalletPage')],
  [/^\/referrals$/, () => import('./pages/ReferralsPage')],
  [/^\/care$/, () => import('./pages/CareHubPage')],
  [/^\/reminders$/, () => import('./pages/RemindersPage')],
  [/^\/repairs$/, () => import('./pages/RepairsPage')],
  [/^\/challenges$/, () => import('./pages/ChallengesPage')],
  [/^\/feedback$/, () => import('./pages/FeedbackPage')],
  [/^\/(dashboard|admin)$/, () => import('./pages/DashboardPage')],
  [/^\/(eyeglasses|sunglasses|computer-glasses|kids-eyewear|about|contact|frame-repair)$/, () => import('./seo/Editorial')],
];

async function preloadRoute(pathname: string) {
  const match = routeLoaders.find(([pattern]) => pattern.test(pathname));
  if (!match) return;
  try {
    await match[1]();
  } catch {
    // Let React's normal error boundary handle a failed chunk.
  }
}

const canHydrate =
  root.hasChildNodes() &&
  Boolean(document.querySelector('link[rel=canonical]')) &&
  !location.search &&
  !clientRenderedRoutes.has(location.pathname);

if (canHydrate) {
  void preloadRoute(location.pathname).finally(() => hydrateRoot(root, <App />));
} else {
  createRoot(root).render(<App />);
}
