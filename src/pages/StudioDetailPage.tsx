import { useEffect } from 'react';
import {StoreLinks,BranchInfo} from '../seo/Locator'
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, Clock, MapPin, Phone, Truck } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { ResilientImage } from '../components/ResilientImage';
import { LiveStoreMap } from '../components/LiveStoreMap';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';
import { EmptyState } from '../components/EmptyState';
import { formatDeliveryChargeLabel } from '../utils/contactLensDelivery';

export function StudioDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const {
    studios,
    services,
    setBookingPrefill,
    deliveryStores,
    ensureDeliveryStoresLoaded,
  } = useSpexsy();
  const navigate = useNavigate();

  useEffect(() => {
    ensureDeliveryStoresLoaded();
  }, [ensureDeliveryStoresLoaded]);

  const studio = studios.find((s) => s.slug === slug);
  const deliveryStoreId =
    studio?.id === 'spexsy-mallathalli' ? 'mallathalli' : studio?.id === 'spexsy-kengeri' ? 'kengeri' : null;
  const deliveryCfg = deliveryStoreId
    ? deliveryStores.find((cfg) => cfg.storeId === deliveryStoreId)
    : undefined;


  if (!studio) {
    return (
      <div className="max-w-2xl mx-auto px-5 py-20">
        <EmptyState
          variant="not-found"
          headingAs="h1"
          eyebrow="STUDIO UNAVAILABLE"
          title="We couldn't find that studio."
          description="Explore our verified Bengaluru locations in Kengeri and Mallathalli or return to the homepage."
          primaryAction={{ label: 'Find a Bengaluru Store', to: '/stores' }}
          secondaryAction={{ label: 'Back to Home', to: '/' }}
        />
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell">
        <Link
          to="/stores"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-[#52524E] hover:text-[#151515] mb-6"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          All Bengaluru Studios
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-6 order-2 lg:order-1">
            <div className="relative aspect-[16/10] rounded-2xl overflow-hidden bg-[#ECE9DF] border border-[#E4E0D5]">
              {studio.tourVideoUrl ? (
                <StudioVideoPlayer
                  src={studio.tourVideoUrl}
                  poster={studio.heroImage}
                  title={studio.name}
                  label={studio.tourVideoLabel || 'Illustrative Studio Concept Film'}
                />
              ) : (
                <ResilientImage
                  src={studio.heroImage}
                  alt={`${studio.name} illustrative studio concept`}
                  fallbackTitle={studio.name}
                  className="w-full h-full object-cover"
                />
              )}
              {studio.galleryImages.length === 0 && (
                <span className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#151515]/80 text-[#F8F6EF] font-mono text-[10px] font-semibold">
                  Illustrative concept visual · Verified store photos coming soon
                </span>
              )}
            </div>
            {studio.galleryImages.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                {studio.galleryImages.map((img, i) => (
                  <div
                    key={`${studio.id}-img-${i}`}
                    className="aspect-[4/3] rounded-xl overflow-hidden bg-white border border-[#E4E0D5]"
                  >
                    <ResilientImage
                      src={img}
                      alt={`${studio.name} visual ${i + 1}`}
                      fallbackTitle={studio.locality}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
            <LiveStoreMap
              studios={[studio]}
              activeStudio={studio}
              heightClass="min-h-[300px] sm:min-h-[340px]"
            />
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-6 order-1 lg:order-2">
            <div>
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                {studio.city.toUpperCase()} · {studio.verificationStatus.toUpperCase()} STUDIO
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold text-[#151515]">
                SPEXSY Optical Store in {studio.locality}, Bengaluru
              </h1>
              <p className="mt-2.5 text-sm text-[#52524E] leading-relaxed">
                {studio.optometryNote}
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#F2EFE7] text-sm text-[#151515]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-1" aria-hidden="true" />
                <span>{studio.addressText}</span>
              </p>
              <p className="flex items-start gap-2.5">
                <Clock className="w-4 h-4 text-[#3448F5] shrink-0 mt-1" aria-hidden="true" />
                <span>{studio.hoursText}</span>
              </p>
              <p className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-[#151515] shrink-0 mt-1" aria-hidden="true" />
                <a href={`tel:${studio.phoneText}`} className="underline hover:text-[#3448F5]">
                  {studio.phoneText}
                </a>
              </p>
            </div>

            <div className="pt-4 border-t border-[#F2EFE7]">
              <p className="text-xs font-bold text-[#151515] mb-3">Optical services</p>
              <ul className="space-y-2 text-xs text-[#151515]">
                {studio.availableServiceIds.map((id) => {
                  const srv = services.find((s) => s.id === id);
                  if (!srv) return null;
                  return (
                    <li key={id} className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-[#3448F5] shrink-0" aria-hidden="true" />
                      <span>
                        <strong>{srv.name}</strong> (~{srv.durationMins} min)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#F2EFE7] space-y-2">
              <p className="text-xs font-bold text-[#151515]">Contact Lens Delivery &amp; Pickup</p>
              {deliveryCfg ? (
                <div className="rounded-xl bg-[#F8F6EF] border border-[#E4E0D5] p-3.5 text-xs space-y-1.5">
                  <p className="font-semibold text-[#151515] inline-flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-[#3448F5]" />
                    {deliveryCfg.deliveryEnabled
                      ? `Local Delivery active within ${deliveryCfg.radiusKm} km · ${formatDeliveryChargeLabel(deliveryCfg.deliveryChargePaise)}`
                      : 'Local home delivery currently paused'}
                  </p>
                  <p className="text-[#52524E]">
                    {deliveryCfg.pickupEnabled
                      ? 'Free Store Pickup supported at this branch.'
                      : 'Branch pickup paused.'}{' '}
                    <Link
                      to="/contact-lenses/home-delivery"
                      className="font-bold text-[#3448F5] underline"
                    >
                      Check Delivery Area
                    </Link>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-[#52524E]">
                  Check live delivery eligibility for your PIN on the{' '}
                  <Link
                    to="/contact-lenses/home-delivery"
                    className="font-bold text-[#3448F5] underline"
                  >
                    Home Delivery page
                  </Link>
                  .
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[#E4E0D5] space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                  navigate('/book?store='+studio.id);
                }}
                className="w-full min-h-[48px] py-3.5 px-5 text-sm font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer transition-colors active:scale-[0.98]"
              >
                <Calendar className="w-4 h-4" aria-hidden="true" />
                Book Eye Checkup at {studio.locality}
              </button>
              <StoreLinks id={studio.id}/>
            </div>
          </div>
        </div>

        <div className="mt-10">
          <BranchInfo id={studio.id}/>
        </div>
      </div>
    </div>
  );
}
