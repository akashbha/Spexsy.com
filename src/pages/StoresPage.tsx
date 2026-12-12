import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  MapPin,
  MessageCircle,
  Phone,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { WHATSAPP_CONFIG } from '../data/storesData';
import { STORE_MAP_META } from '../data/platformData';
import { useSpexsy } from '../context/SpexsyContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { ResilientImage } from '../components/ResilientImage';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';
import { SpexsyLogo } from '../components/SpexsyLogo';

export function StoresPage() {
  usePageMeta(
    'Smart Store Locator — SPEXSY Bengaluru Studios',
    'Explore SPEXSY optical studios in Kengeri and Mallathalli, Bengaluru with interactive map selection, repair capabilities, and in-store appointment booking.'
  );

  const { studios, services, setBookingPrefill, showToast } = useSpexsy();
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    studios[0]?.id || 'spexsy-kengeri'
  );
  const navigate = useNavigate();

  const activeStudio =
    studios.find((s) => s.id === selectedStoreId) || studios[0];
  const activeMapMeta = STORE_MAP_META[activeStudio.id];

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12 space-y-10">
        {/* Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2.5">
              <SpexsyLogo variant="icon" theme="cobalt" size="xs" />
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                DISCOVER · SMART STORE LOCATOR · BENGALURU
              </p>
            </div>
            <h1 className="mt-2 font-display text-[clamp(2.2rem,4.2vw,3.6rem)] font-bold tracking-tight leading-[1.03] text-[#151515]">
              Two Bengaluru optical studios built around natural light &amp; personal care.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#52524E] leading-relaxed">
              Select either studio on the interactive map or below to inspect available services, repair capabilities, and request an in-store visit. Exact street addresses, hours, and phone numbers remain configurable until verified.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {studios.map((st) => {
              const active = st.id === activeStudio.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setSelectedStoreId(st.id)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#151515] text-[#D7F542]'
                      : 'bg-white text-[#151515] border border-[#E4E0D5] hover:border-[#151515]'
                  }`}
                >
                  {st.locality} Studio
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Bengaluru Map + Active Studio Spotlight */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Interactive Stylised Vector Map */}
          <div className="lg:col-span-7 bg-[#151515] text-[#F8F6EF] rounded-2xl p-6 sm:p-8 flex flex-col justify-between relative overflow-hidden min-h-[380px]">
            <div className="flex items-center justify-between gap-3 relative z-10">
              <div>
                <p className="font-mono text-[11px] text-[#D7F542]">
                  INTERACTIVE STUDIO MAP · WEST &amp; SOUTHWEST BENGALURU
                </p>
                <p className="text-xs text-white/65 mt-0.5">
                  Click a studio marker to switch branch details and booking links
                </p>
              </div>
              <Compass className="w-5 h-5 text-[#D7F542] shrink-0" />
            </div>

            {/* Map Canvas */}
            <div className="relative flex-1 my-5 rounded-xl border border-white/15 bg-[#1D1E26] overflow-hidden min-h-[240px]">
              {/* Stylised Bengaluru Road Grid & Corridors */}
              <svg
                viewBox="0 0 600 320"
                className="w-full h-full object-cover opacity-55"
                aria-hidden="true"
              >
                <defs>
                  <pattern
                    id="mapGrid"
                    width="40"
                    height="40"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 40 0 L 0 0 0 40"
                      fill="none"
                      stroke="#F8F6EF"
                      strokeOpacity="0.1"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="600" height="320" fill="url(#mapGrid)" />
                {/* Outer Ring Road & Mysore Road stylised curves */}
                <path
                  d="M 40 280 Q 170 210 295 145 T 560 70"
                  fill="none"
                  stroke="#3448F5"
                  strokeWidth="3"
                  strokeDasharray="6 4"
                />
                <path
                  d="M 110 30 Q 250 110 330 135 T 510 285"
                  fill="none"
                  stroke="#D7F542"
                  strokeOpacity="0.45"
                  strokeWidth="2.5"
                />
                <text
                  x="60"
                  y="296"
                  fill="#F8F6EF"
                  fillOpacity="0.4"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  MYSORE RD CORRIDOR
                </text>
                <text
                  x="335"
                  y="62"
                  fill="#F8F6EF"
                  fillOpacity="0.4"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  OUTER RING / NAGARBHAVI
                </text>
              </svg>

              {/* Interactive Animated Markers */}
              {studios.map((st) => {
                const meta = STORE_MAP_META[st.id] || { xPct: 50, yPct: 50 };
                const isSelected = st.id === activeStudio.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStoreId(st.id)}
                    style={{ left: `${meta.xPct}%`, top: `${meta.yPct}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus-visible:outline-none"
                    aria-label={`Select ${st.name}`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="store-pin-pulse"
                        className="absolute -inset-3 rounded-full bg-[#D7F542]/30"
                        animate={{ scale: [1, 1.35, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      />
                    )}
                    <div
                      className={`relative flex items-center gap-1.5 sm:gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl border font-mono text-[11px] sm:text-xs font-bold shadow-xl transition-transform whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#D7F542] text-[#151515] border-[#151515] scale-105'
                          : 'bg-[#151515] text-[#F8F6EF] border-white/30 hover:border-[#D7F542]'
                      }`}
                    >
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{st.locality}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/75 relative z-10">
              <span>{activeMapMeta?.landmarkHint}</span>
              <span className="font-mono text-[#D7F542]">
                {activeStudio.verificationStatus === 'verified'
                  ? 'Verified Pin'
                  : 'Configurable Provisional Coordinates'}
              </span>
            </div>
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
                    <Wrench className="w-3 h-3" />
                    In-Store Repair Bench
                  </span>
                )}
              </div>

              <h2 className="font-display text-2xl font-bold text-[#151515]">
                {activeStudio.name}
              </h2>

              {activeStudio.tourVideoUrl && (
                <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#E4E0D5]">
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
                  <span>{activeStudio.phoneText}</span>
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
                        <CheckCircle2 className="w-3 h-3 text-[#3448F5]" />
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
                    navigate('/book');
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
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
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-xs font-bold text-[#F8F6EF] bg-[#151515] hover:bg-[#3448F5] rounded-xl cursor-pointer transition-colors"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Book Repair
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => showToast(activeStudio.directionsNote)}
                  className="text-xs font-bold text-[#151515] hover:text-[#3448F5] cursor-pointer"
                >
                  Get Directions (Provisional)
                </button>
                <Link
                  to={`/stores/${activeStudio.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#3448F5] hover:underline"
                >
                  Full Studio Details
                  <ArrowRight className="w-3.5 h-3.5" />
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
                whileHover={{ y: -3 }}
                transition={{ duration: 0.2 }}
                onClick={() => setSelectedStoreId(studio.id)}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col justify-between cursor-pointer transition-all ${
                  selected
                    ? 'border-[#151515] shadow-lg'
                    : 'border-[#E4E0D5] hover:border-[#151515]/50'
                }`}
              >
                <div>
                  <div className="relative aspect-[16/9] bg-[#ECE9DF] overflow-hidden">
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
                      {hasRepair && (
                        <span className="bg-white/95 text-[#151515] px-2.5 py-1 rounded-md font-mono text-[11px] font-bold inline-flex items-center gap-1">
                          <Wrench className="w-3 h-3 text-[#3448F5]" />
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
                        <span>{studio.phoneText}</span>
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className="px-6 sm:px-8 pb-7 pt-4 border-t border-[#F2EFE7] flex flex-wrap gap-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                      navigate('/book');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Book Appointment
                  </button>

                  <button
                    type="button"
                    onClick={() => showToast(studio.directionsNote)}
                    className="px-4 py-2.5 text-xs font-semibold text-[#151515] bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] rounded-xl cursor-pointer"
                  >
                    Get Directions
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      showToast(
                        WHATSAPP_CONFIG.phoneNumber
                          ? `WhatsApp ready: ${WHATSAPP_CONFIG.phoneNumber}`
                          : 'WhatsApp contact requires configuring a verified official SPEXSY number.'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-[#151515] bg-[#F8F6EF] border border-[#E4E0D5] hover:border-[#151515] rounded-xl cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>

                  <Link
                    to={`/stores/${studio.slug}`}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-[#3448F5] hover:underline py-2.5"
                  >
                    Studio Page
                    <ArrowRight className="w-3.5 h-3.5" />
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
