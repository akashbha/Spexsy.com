import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Check, Clock, MapPin, Phone } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { ResilientImage } from '../components/ResilientImage';
import { StudioVideoPlayer } from '../components/StudioVideoPlayer';

export function StudioDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { studios, services, setBookingPrefill, showToast } = useSpexsy();
  const navigate = useNavigate();

  const studio = studios.find((s) => s.slug === slug);

  usePageMeta(
    studio ? studio.name : 'Studio Not Found',
    studio?.optometryNote
  );

  if (!studio) {
    return (
      <div className="max-w-3xl mx-auto px-5 py-24 text-center">
        <h1 className="font-display text-3xl font-bold">Studio not found</h1>
        <Link to="/stores" className="mt-5 inline-block text-sm font-bold text-[#3448F5]">
          Return to Studio Locator
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F6EF] min-h-screen py-12 lg:py-16">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 lg:px-12">
        <Link
          to="/stores"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#52524E] hover:text-[#151515] mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          All Bengaluru Studios
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#ECE9DF] border border-[#E4E0D5]">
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
                  alt={studio.name}
                  fallbackTitle={studio.name}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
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
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-6">
            <div>
              <p className="font-mono text-xs text-[#3448F5] font-semibold">
                {studio.city.toUpperCase()} · {studio.verificationStatus.toUpperCase()} STUDIO
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold text-[#151515]">
                {studio.name}
              </h1>
              <p className="mt-2.5 text-sm text-[#52524E] leading-relaxed">
                {studio.optometryNote}
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#F2EFE7] text-sm text-[#151515]">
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

            <div className="pt-4 border-t border-[#F2EFE7]">
              <p className="text-xs font-bold text-[#151515] mb-3">Services Planned at This Branch</p>
              <ul className="space-y-2 text-xs text-[#151515]">
                {studio.availableServiceIds.map((id) => {
                  const srv = services.find((s) => s.id === id);
                  if (!srv) return null;
                  return (
                    <li key={id} className="flex items-center gap-2">
                      <Check className="w-3.5 h-3.5 text-[#3448F5] shrink-0" />
                      <span>
                        <strong>{srv.name}</strong> (~{srv.durationMins} min)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="pt-4 border-t border-[#E4E0D5] space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setBookingPrefill({ storeId: studio.id, serviceId: 'eye-checkup' });
                  navigate('/book');
                }}
                className="w-full py-3.5 px-5 text-sm font-bold text-[#151515] bg-[#D7F542] hover:bg-[#c8e733] rounded-xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Calendar className="w-4 h-4" />
                Book Appointment at {studio.locality}
              </button>
              <button
                type="button"
                onClick={() => showToast(studio.directionsNote)}
                className="w-full py-2.5 px-4 text-xs font-semibold text-[#151515] bg-[#F8F6EF] border border-[#E4E0D5] rounded-xl cursor-pointer"
              >
                Directions Status
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
