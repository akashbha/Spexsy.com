import { useEffect, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { StudioBranch } from '../types/spexsy';

interface LiveStoreMapProps {
  studios: StudioBranch[];
  activeStudio: StudioBranch;
  onSelectStudio?: (studioId: string) => void;
  eager?: boolean;
  heightClass?: string;
}

export function buildGoogleMapEmbedUrl(studio: StudioBranch): string {
  const { lat, lng } = studio.coordinates;
  const label = encodeURIComponent(studio.name);
  return `https://maps.google.com/maps?q=${lat},${lng}+(${label})&ll=${lat},${lng}&z=17&hl=en&output=embed`;
}

export function buildGoogleDirectionsUrl(studio: StudioBranch): string {
  const { lat, lng } = studio.coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function LiveStoreMap({
  studios,
  activeStudio,
  onSelectStudio,
  eager = false,
  heightClass = 'min-h-[340px] sm:min-h-[400px]',
}: LiveStoreMapProps) {
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const embedUrl = buildGoogleMapEmbedUrl(activeStudio);
  const directionsUrl = buildGoogleDirectionsUrl(activeStudio);
  const placeUrl = activeStudio.directionsNote || directionsUrl;
  const isLoaded = loadedSrc === embedUrl;

  useEffect(() => {
    setLoadedSrc(null);
  }, [embedUrl]);

  return (
    <div className="bg-[#151515] text-[#F8F6EF] rounded-2xl p-5 sm:p-7 flex flex-col justify-between gap-4 border border-white/10">
      {/* Map Header & Branch Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] font-bold tracking-[0.06em] text-[#D7F542]">
            LIVE GOOGLE MAP · BENGALURU STUDIOS
          </p>
          <p className="text-xs text-white/70 mt-0.5">
            {studios.length > 1
              ? 'Select a branch to focus its verified Google Maps pin and directions'
              : `Verified store location for ${activeStudio.name}`}
          </p>
        </div>

        {studios.length > 1 && onSelectStudio && (
          <div
            role="tablist"
            aria-label="Switch store location on Google Map"
            className="inline-flex flex-wrap items-center gap-1.5 bg-white/8 p-1 rounded-xl border border-white/12 self-start sm:self-auto"
          >
            {studios.map((st) => {
              const selected = st.id === activeStudio.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onSelectStudio(st.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] ${
                    selected
                      ? 'bg-[#D7F542] text-[#151515]'
                      : 'text-[#F8F6EF]/85 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span>{st.locality}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Interactive Google Maps Frame */}
      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-white/15 bg-[#1D1E26]`}
      >
        {!isLoaded && (
          <div
            aria-hidden="true"
            className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#1D1E26] text-white/70 text-xs pointer-events-none"
          >
            <MapPin className="w-5 h-5 text-[#D7F542] animate-pulse" />
            <span>Loading {activeStudio.name} on Google Maps…</span>
          </div>
        )}

        <iframe
          key={activeStudio.id}
          src={embedUrl}
          title={`Live Google Map location of ${activeStudio.name}, ${activeStudio.locality}, Bengaluru`}
          loading={eager ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
          onLoad={() => setLoadedSrc(embedUrl)}
          className="relative z-10 w-full h-full min-h-[340px] sm:min-h-[400px] border-0"
        />
      </div>

      {/* Address & Verified Direct Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs pt-1">
        <div className="space-y-1 text-white/80">
          <p className="leading-relaxed">{activeStudio.addressText}</p>
          <p className="font-mono text-[11px] text-[#D7F542] tabular-nums">
            {activeStudio.verificationStatus === 'verified' ? 'Verified Pin' : 'Provisional Coordinates'} ·{' '}
            {activeStudio.coordinates.lat.toFixed(6)}, {activeStudio.coordinates.lng.toFixed(6)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={placeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[#F8F6EF] font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Open in Maps</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#D7F542] hover:bg-[#c8e733] text-[#151515] font-bold inline-flex items-center gap-1.5 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>Get Directions</span>
          </a>
        </div>
      </div>
    </div>
  );
}
