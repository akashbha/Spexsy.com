import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ExternalLink, MapPin, Phone } from 'lucide-react';
import { useSpexsy } from '../../context/SpexsyContext';
import { ResilientImage } from '../ResilientImage';
import { StudioVideoPlayer } from '../StudioVideoPlayer';

export function HomeStores() {
  const { studios, setBookingPrefill } = useSpexsy();
  const navigate = useNavigate();

  return (
    <section className="py-16 lg:py-24 bg-[#151515] text-[#F8F6EF]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="font-mono text-xs text-[#D7F542] font-semibold uppercase tracking-[0.16em]">
              Visit Our Stores · Bengaluru
            </p>
            <h2 className="mt-2 font-display text-[clamp(2rem,3.8vw,3.2rem)] font-bold tracking-tight leading-[1.04] text-balance">
              Visit SPEXSY in Kengeri and Mallathalli.
            </h2>
          </div>
          <Link
            to="/stores"
            className="inline-flex items-center gap-2 text-xs font-bold text-[#D7F542] hover:underline whitespace-nowrap"
          >
            Explore All Studios
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {studios.map((studio) => {
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${studio.coordinates.lat},${studio.coordinates.lng}`;
            const telHref = `tel:${studio.phoneText.replace(/[^\d+]/g, '')}`;

            return (
              <div
                key={studio.id}
                className="bg-white/5 border border-white/12 rounded-2xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/9] overflow-hidden bg-black/30">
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
                        alt={`${studio.name} studio`}
                        fallbackTitle={studio.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute top-3 left-3 bg-[#151515]/88 text-[#F8F6EF] px-3 py-1 rounded-md text-[11px] font-mono">
                      {studio.locality} · Bengaluru
                    </div>
                  </div>

                  <div className="p-6 sm:p-7 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h3 className="font-display text-2xl font-bold">
                        <Link to={`/stores/${studio.slug}`} className="hover:underline">
                          {studio.name}
                        </Link>
                      </h3>
                      <span className="font-mono text-[11px] text-[#D7F542]">
                        {studio.verificationStatus === 'verified' ? 'Verified' : 'Provisional'}
                      </span>
                    </div>

                    <p className="text-sm text-white/80 flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#FF794A] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{studio.addressText}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/70">
                      <span>Hours: {studio.hoursText}</span>
                      <a
                        href={telHref}
                        className="inline-flex items-center gap-1 text-white/85 hover:text-[#D7F542] transition-colors"
                      >
                        <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                        {studio.phoneText}
                      </a>
                    </div>
                  </div>
                </div>

                <div className="px-6 sm:px-7 pb-6 pt-3 border-t border-white/10 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                      navigate('/book');
                    }}
                    className="min-h-[42px] px-4 py-2 text-xs font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-lg cursor-pointer transition-colors"
                  >
                    Book Appointment
                  </button>
                  <Link
                    to={`/stores/${studio.slug}`}
                    className="min-h-[42px] inline-flex items-center px-4 py-2 text-xs font-semibold text-[#F8F6EF] border border-white/25 hover:border-white rounded-lg transition-colors"
                  >
                    View Store
                  </Link>
                  <a
                    href={mapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white/85 hover:text-[#D7F542] border border-white/15 hover:border-[#D7F542] rounded-lg transition-colors"
                  >
                    Get Directions
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
