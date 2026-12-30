import { Link, useLocation } from 'react-router-dom';
import { topics } from './content';

// Match a visitor's current task with a useful next step.
const reading: Record<string, string[]> = {
  '/': ['choose-an-optical-store', 'face-shape', 'eye-checkup-visit'],
  '/shop': ['frame-size', 'college-glasses', 'lightweight-eyeglasses'],
  '/stores': ['choose-an-optical-store', 'eye-checkup-visit'],
  '/stores/bengaluru-kengeri': ['kengeri-eye-checkup', 'college-glasses'],
  '/stores/bengaluru-mallathalli': ['eye-checkup-visit', 'childrens-frame-fit'],
  '/book': ['eye-checkup-visit', 'spectacle-prescription'],
  '/services': ['eye-checkup-visit', 'spectacle-lens-types', 'replace-or-repair'],
  '/contact-lenses': ['contacts-or-glasses', 'eye-checkup-visit'],
  '/contact-lenses/home-delivery': ['contacts-or-glasses', 'choose-an-optical-store'],
  '/about': ['choose-an-optical-store', 'face-shape'],
  '/contact': ['choose-an-optical-store', 'kengeri-eye-checkup'],
  '/eye-care': ['cleaning-spectacles', 'replace-or-repair'],
  '/frame-finder': ['face-shape', 'frame-size'],
  '/lens-lab': ['spectacle-lens-types', 'travel-sunglasses'],
  '/lens-finder': ['spectacle-prescription', 'spectacle-lens-types'],
  '/quiz': ['desk-fitting', 'contacts-or-glasses'],
  '/eyeglasses': ['frame-size', 'spectacle-lens-types', 'face-shape'],
  '/sunglasses': ['travel-sunglasses', 'face-shape'],
  '/computer-glasses': ['desk-fitting', 'college-glasses'],
  '/kids-eyewear': ['childrens-frame-fit', 'cleaning-spectacles'],
  '/frame-repair': ['replace-or-repair', 'cleaning-spectacles'],
  '/learn/childrens-frame-fit': ['frame-size', 'replace-or-repair'],
  '/learn/lightweight-eyeglasses': ['college-glasses', 'desk-fitting'],
  '/learn/kengeri-eye-checkup': ['choose-an-optical-store', 'eye-checkup-visit'],
  '/learn/choose-an-optical-store': ['kengeri-eye-checkup', 'frame-size'],
  '/learn/frame-size': ['face-shape', 'lightweight-eyeglasses'],
  '/learn/contacts-or-glasses': ['eye-checkup-visit', 'cleaning-spectacles'],
  '/learn/eye-checkup-visit': ['spectacle-prescription', 'kengeri-eye-checkup'],
  '/learn/travel-sunglasses': ['cleaning-spectacles', 'face-shape'],
  '/learn/cleaning-spectacles': ['replace-or-repair', 'frame-size'],
};

export function RelatedReading() {
  const { pathname } = useLocation();
  const slugs = reading[pathname];
  if (!slugs) return null;
  return (
    <nav aria-label="Related eyewear guides" className="mx-auto max-w-6xl px-5 py-8">
      <h2 className="font-display text-2xl font-bold">Related eyewear guides</h2>
      <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
        {slugs.map(slug => {
          const path = '/learn/' + slug;
          return (
            <li key={slug}>
              <Link className="text-sm font-bold underline underline-offset-4" to={path}>
                {topics[path].title}
              </Link>
            </li>
          );
        })}
      </ul>
      {pathname.startsWith('/learn/') && (
        <div className="mt-5 pt-4 border-t border-[#E4E0D5] flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-[#52524E]">
          <Link className="underline text-[#151515]" to="/stores/bengaluru-kengeri">
            SPEXSY Kengeri Store
          </Link>
          <Link className="underline text-[#151515]" to="/stores/bengaluru-mallathalli">
            SPEXSY Mallathalli Store
          </Link>
          <Link className="underline text-[#151515]" to="/book">
            Book an Eye Checkup
          </Link>
          <Link className="underline text-[#151515]" to="/stores">
            Find Nearest Optical Store
          </Link>
        </div>
      )}
    </nav>
  );
}
