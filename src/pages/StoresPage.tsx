import {SwipeTabs} from '../components/PageNavigation'
import {useSearchParams} from 'react-router-dom'
import {Locator,StoreLinks} from '../seo/Locator'
import {track} from '../seo/analytics'

import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';

import { useSpexsy } from '../context/SpexsyContext';
import { LiveStoreMap } from '../components/LiveStoreMap';
import { ResilientImage } from '../components/ResilientImage';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';
import { SpexsyLogo } from '../components/SpexsyLogo';

export function StoresPage() {

  const { studios, services, setBookingPrefill } = useSpexsy();
  const [params, setParams] = useSearchParams();
  const selectedStoreId = params.get('studio') || studios[0]?.id;
  const setSelectedStoreId = (id: string) => {
    const next = new URLSearchParams(params);
    next.set('studio', id);
    setParams(next, { replace: true, state: { preserveScroll: true } });
    track('store_selected');
  };

  const navigate = useNavigate();

  const activeStudio =
    studios.find((s) => s.id === selectedStoreId) || studios[0];


  return (
    <div className="bg-[#F8F6EF] min-h-screen spx-section">
      <div className="spx-shell space-y-10">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                DISCOVER · SMART STORE LOCATOR · BENGALURU
              </p>
            </div>
            <h1 className="mt-2 font-display text-[clamp(1.9rem,3.8vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515]">
              Find a SPEXSY Store
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#52524E] leading-relaxed">
              Search by locality, landmark or store PIN code. Choose a branch to call, get directions or arrange a visit.
            </p>
          </div>

          <SwipeTabs label="studio" items={studios.map(s=>s.locality)} index={studios.indexOf(activeStudio)} select={i=>setSelectedStoreId(studios[i].id)}/>
        </div>

        <Locator select={setSelectedStoreId}/>
        {/* Live Google Map + Active Studio Spotlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <LiveStoreMap
              studios={studios}
              activeStudio={activeStudio}
              onSelectStudio={setSelectedStoreId}
              eager
              heightClass="flex-1 min-h-[360px] sm:min-h-[440px]"
            />
          </div>

          {/* Selected Studio Quick Action Panel */}
          <motion.div
            key={activeStudio.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-[11px] font-bold text-[#3448F5]">
                  SELECTED BRANCH
                </span>
                {activeStudio.availableServiceIds.includes('eyewear-repair') && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#D7F542]/45 text-[#151515] text-[11px] font-bold">
                    <Wrench className="w-4 h-4" aria-hidden="true" />
                    In-Store Repair Bench
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl font-bold text-[#151515]">
                {activeStudio.name}
              </h2>

              {activeStudio.tourVideoUrl && (
                <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#E4E0D5]">
                  <StudioVideoPlayer
                    src={activeStudio.tourVideoUrl}
                    poster={activeStudio.heroImage}
                    title={activeStudio.name}
                    label={activeStudio.tourVideoLabel || 'Studio Fly-Through Tour'}
                    compact
                  />
                </div>
              )}

              <div className="space-y-2.5 text-sm text-[#52524E]">
                <p className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-1" />
                  <span>{activeStudio.addressText}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#3448F5] shrink-0 mt-1" />
                  <span>{activeStudio.hoursText}</span>
                </p>
                <p className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-[#151515] shrink-0 mt-1" />
                  <a href={`tel:${activeStudio.phoneText}`} className="underline hover:text-[#3448F5]">
                    {activeStudio.phoneText}
                  </a>
                </p>
              </div>

              <div className="pt-3 border-t border-[#F2EFE7] space-y-2">
                <p className="text-xs font-bold text-[#151515]">Capabilities &amp; Services</p>
                <div className="flex flex-wrap gap-1.5">
                  {activeStudio.availableServiceIds.map((id) => {
                    const srv = services.find((s) => s.id === id);
                    if (!srv) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8F6EF] border border-[#E4E0D5] text-[11px] font-semibold text-[#151515]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#3448F5]" aria-hidden="true" />
                        {srv.name}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-3 border-t border-[#F2EFE7]">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setBookingPrefill({
                      storeId: activeStudio.id,
                      serviceId: 'eye-checkup',
                    });
                    navigate('/book?store='+activeStudio.id);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-3 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer transition-colors active:scale-[0.98]"
                >
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                  Book Eye Checkup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBookingPrefill({
                      storeId: activeStudio.id,
                      serviceId: 'eyewear-repair',
                    });
                    navigate('/book?service=eyewear-repair');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-3 text-xs font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl cursor-pointer transition-colors active:scale-[0.98]"
                >
                  <Wrench className="w-4 h-4" aria-hidden="true" />
                  Book Repair
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <StoreLinks id={activeStudio.id} />
                <Link
                  to={`/stores/${activeStudio.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#3448F5] hover:underline"
                >
                  Full Studio Details
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Full Store Cards Comparison */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {studios.map((studio) => {
            const selected = studio.id === activeStudio.id;
            const hasRepair = studio.availableServiceIds.includes('eyewear-repair');
            return (
              <motion.article
                key={studio.id}
                whileHover={{ y: -2 }}
                transition={{ duration: 0.2 }}
                aria-current={selected ? 'true' : undefined}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col justify-between transition-colors ${
                  selected
                    ? 'border-[#151515]'
                    : 'border-[#E4E0D5] hover:border-[#151515]/50'
                }`}
              >
                <div>
                  <div className="relative aspect-[16/10] bg-[#ECE9DF] overflow-hidden">
                    {studio.tourVideoUrl ? (
                      <StudioVideoPlayer
                        src={studio.tourVideoUrl}
                        poster={studio.heroImage}
                        title={studio.name}
                        label={studio.tourVideoLabel || 'Studio Fly-Through Tour'}
                      />
                    ) : (
                      <ResilientImage
                        src={studio.heroImage}
                        alt={`${studio.name} illustrative studio concept`}
                        fallbackTitle={studio.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute top-4 left-4 flex flex-wrap gap-2">
                      <span className="bg-[#151515]/85 text-[#D7F542] px-3 py-1 rounded-md font-mono text-[11px] font-semibold">
                        {studio.verificationStatus === 'verified'
                          ? 'Verified Branch'
                          : 'Provisional Entry'}
                      </span>
                      {studio.galleryImages.length === 0 && (
                        <span className="bg-[#151515]/80 text-[#F8F6EF] px-2.5 py-1 rounded-md font-mono text-[10px]">
                          Illustrative concept visual
                        </span>
                      )}
                      {hasRepair && (
                        <span className="bg-white/95 text-[#151515] px-2.5 py-1 rounded-md font-mono text-[11px] font-bold inline-flex items-center gap-1">
                          <Wrench className="w-4 h-4 text-[#3448F5]" aria-hidden="true" />
                          Repairs Supported
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 space-y-4">
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
                      {studio.name}
                    </h2>

                    <div className="space-y-2 text-sm text-[#52524E]">
                      <p className="flex items-start gap-2.5">
                        <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-1" />
                        <span>{studio.addressText}</span>
                      </p>
                      <p className="flex items-start gap-2.5">
                        <Clock className="w-4 h-4 text-[#3448F5] shrink-0 mt-1" />
                        <span>{studio.hoursText}</span>
                      </p>
                      <p className="flex items-start gap-2.5">
                        <Phone className="w-4 h-4 text-[#151515] shrink-0 mt-1" />
                        <a href={`tel:${studio.phoneText}`} className="underline hover:text-[#3448F5]">
                          {studio.phoneText}
                        </a>
                      </p>
                    </div>
                  </div>
                </div>

                <div className="px-6 sm:px-8 pb-7 pt-4 border-t border-[#F2EFE7] flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStoreId(studio.id);
                      setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                      navigate('/book?store='+studio.id);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer transition-colors active:scale-[0.98]"
                  >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                    Book Appointment
                  </button>

                  <StoreLinks id={studio.id}/>
                  <Link
                    to={`/stores/${studio.slug}`}
                    onClick={() => setSelectedStoreId(studio.id)}
                    className="ml-auto inline-flex items-center gap-1 min-h-[44px] text-xs font-bold text-[#3448F5] hover:underline"
                  >
                    Studio Page
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
