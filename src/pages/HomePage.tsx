import { ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import { CinematicHero } from '../components/CinematicHero';
import { SPEXSY_PERSPECTIVE_ITEMS } from '../data/perspectiveRailData';
import { BrandStatementMarquee } from '../components/BrandStatementMarquee';
import { HomeCollections } from '../components/home/HomeCollections';
import { FeaturedEyewear } from '../components/home/FeaturedEyewear';
import { FrameDiscovery } from '../components/home/FrameDiscovery';
import { HomeContactLenses } from '../components/home/HomeContactLenses';
import { HomeMembership } from '../components/home/HomeMembership';
import { HomeEyeCare } from '../components/home/HomeEyeCare';
import { HomeStores } from '../components/home/HomeStores';
import { HomeEditorial } from '../components/home/HomeEditorial';
import { HomeFAQ } from '../components/home/HomeFAQ';
import { HomeAppointmentCTA } from '../components/home/HomeAppointmentCTA';

const DepthCarousel = lazy(() =>
  import('../components/DepthCarousel').then((mod) => ({
    default: mod.DepthCarousel,
  }))
);

function OnApproach({
  children,
  fallback,
  id,
}: {
  children: ReactNode;
  fallback: ReactNode;
  id?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!ref.current || !window.IntersectionObserver) {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} id={id}>
      {ready ? <Suspense fallback={fallback}>{children}</Suspense> : fallback}
    </div>
  );
}

export function HomePage() {
  return (
    <div className="home-content w-full min-w-0">
      {/* 1. Cinematic Hero */}
      <CinematicHero />

      {/* 2. Brand Statement Marquee */}
      <BrandStatementMarquee />

      {/* 3. Explore Collections */}
      <HomeCollections />

      {/* 4. Featured Eyewear */}
      <FeaturedEyewear />

      {/* 5. Find Your Perfect Frame & Interactive Optical Tools */}
      <FrameDiscovery />

      {/* 6. SPEXSY Perspective Rail (Lazy 3D Showcase) */}
      <OnApproach id="perspective-rail" fallback={<div className="min-h-[640px] bg-[#EEF1FF]" />}>
        <DepthCarousel id="studio-carousel" items={SPEXSY_PERSPECTIVE_ITEMS} />
      </OnApproach>

      {/* 7. Contact Lenses */}
      <HomeContactLenses />

      {/* 8. SPEXSY Membership & Rewards */}
      <HomeMembership />

      {/* 9. Professional Eye Care */}
      <HomeEyeCare />

      {/* 10. Visit Our Stores */}
      <HomeStores />

      {/* 11. Eye Care Guides */}
      <HomeEditorial />

      {/* 12. Feedback & Frequently Asked Questions */}
      <HomeFAQ />

      {/* 13. Final Appointment CTA */}
      <HomeAppointmentCTA />
    </div>
  );
}
