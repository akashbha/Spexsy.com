import { branchQuestions } from './questions';
import { nearby } from './nearby';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { stores, type Store } from '../data/storesData';
import { calculateHaversineKm } from '../services/spexsyPlatformAdapter';
import { track } from './analytics';

export function opening(s: Store, date: Date) {
  if (!s.openingHours?.length) return '';
  const options = { timeZone: 'Asia/Kolkata' };
  const day = date.toLocaleDateString('en-IN', { ...options, weekday: 'long' });
  const time = date.toLocaleTimeString('en-GB', {
    ...options,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return s.openingHours.some((h) => h.day === day && h.opens <= time && time < h.closes)
    ? 'Open now'
    : 'Closed';
}
function Status({ store }: { store: Store }) {
  const [status, set] = useState('');
  useEffect(() => {
    const update = () => set(opening(store, new Date()));
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, [store]);
  return status ? <span>{status} · IST</span> : null;
}
export function StoreLinks({ id }: { id?: string }) {
  const { pathname } = useLocation();
  return (
    <div className="flex flex-wrap gap-3">
      {stores
        .filter((s) => !id || s.storeId === id)
        .map((s) => (
          <div key={s.slug} className="flex gap-3 items-center flex-wrap text-xs font-bold">
            <Link className="underline min-h-[44px] inline-flex items-center" to={'/stores/' + s.slug}>
              {s.locality}
            </Link>
            <Status store={s} />
            <a
              className="rounded-xl px-4 py-3 min-h-[44px] inline-flex items-center bg-[#D7F542] text-[#151515] hover:bg-[#c8e733] transition-colors"
              href={'tel:' + s.phone}
              onClick={() => track('phone_call_click')}
            >
              Call now · {s.phone}
            </a>
            <a
              className="underline py-3 min-h-[44px] inline-flex items-center"
              href={
                'https://www.google.com/maps/dir/?api=1&destination=' + s.latitude + ',' + s.longitude
              }
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('get_directions_click')}
            >
              Get directions ↗
            </a>
            {s.whatsapp && (
              <a
                className="underline py-3 min-h-[44px] inline-flex items-center"
                href={
                  'https://wa.me/' +
                  s.whatsapp.replace(/\D/g, '') +
                  '?text=' +
                  encodeURIComponent(
                    'Hello ' +
                      s.storeName +
                      ', I would like to enquire about ' +
                      (pathname === '/contact-lenses'
                        ? 'contact lenses'
                        : pathname === '/book'
                          ? 'an appointment'
                          : 'eyewear') +
                      '.',
                  )
                }
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  track('whatsapp_click');
                  if (pathname === '/contact-lenses') track('contact_lens_enquiry');
                }}
              >
                WhatsApp ↗
              </a>
            )}
          </div>
        ))}
    </div>
  );
}
export function BranchInfo({ id }: { id: string }) {
  const s = stores.find((s) => s.storeId === id);
  if (!s) return null;
  const siblingStores = stores.filter((other) => other.storeId !== id);
  const questions = branchQuestions(s);
  return (
    <div className="space-y-10 pt-10 border-t border-[#E4E0D5]">
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-5">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
              {s.locality} Optical Guide · Eyewear &amp; Fitting
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#151515]">
              Eyeglasses, sunglasses and eye care in {s.locality}
            </h2>
            <p className="text-sm text-[#52524E] leading-relaxed">
              Explore{' '}
              <Link className="underline font-semibold text-[#151515]" to="/eyeglasses">
                prescription eyeglasses
              </Link>
              ,{' '}
              <Link className="underline font-semibold text-[#151515]" to="/sunglasses">
                sunglasses (cooling glasses)
              </Link>
              ,{' '}
              <Link className="underline font-semibold text-[#151515]" to="/computer-glasses">
                computer glasses
              </Link>
              ,{' '}
              <Link className="underline font-semibold text-[#151515]" to="/kids-eyewear">
                children’s frames
              </Link>{' '}
              and{' '}
              <Link className="underline font-semibold text-[#151515]" to="/contact-lenses">
                contact lenses
              </Link>
              . Call {s.storeName} on{' '}
              <a className="underline font-semibold text-[#151515]" href={'tel:' + s.phone}>
                {s.phone}
              </a>{' '}
              to confirm a style, lens option or appointment slot before visiting. Frame purchases are completed in store.
            </p>

            {s.visitGuide?.map((sec) => (
              <section key={sec.heading} className="pt-4 border-t border-[#F2EFE7] space-y-1.5">
                <h3 className="font-display text-lg font-bold text-[#151515]">{sec.heading}</h3>
                <p className="text-sm text-[#52524E] leading-relaxed">{sec.body}</p>
              </section>
            ))}

            <div className="pt-4 border-t border-[#F2EFE7] flex flex-wrap gap-4 text-sm font-bold">
              <Link className="underline text-[#3448F5]" to="/shop">
                Shortlist frames in lookbook
              </Link>
              <Link className="underline text-[#151515]" to={'/book?store=' + s.storeId}>
                Request appointment at {s.locality}
              </Link>
              <Link className="underline text-[#151515]" to="/contact-lenses">
                Check contact lens delivery
              </Link>
            </div>
          </div>

          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-display text-2xl font-bold text-[#151515]">
              Frequently asked questions for {s.storeName}
            </h2>
            <div className="divide-y divide-[#F2EFE7]">
              {questions.map(([q, a]) => (
                <section key={q} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <h3 className="font-display text-base font-bold text-[#151515]">{q}</h3>
                  <p className="text-sm text-[#52524E] leading-relaxed">{a}</p>
                </section>
              ))}
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 space-y-4">
            <h2 className="font-display text-xl font-bold text-[#151515]">
              How to visit {s.storeName}
            </h2>
            <p className="text-sm text-[#52524E] leading-relaxed">
              {s.streetAddress}, {s.locality}, {s.city}, {s.state} {s.postalCode}.{' '}
              <a
                className="underline font-semibold text-[#3448F5]"
                href={s.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => track('get_directions_click')}
              >
                Open Google Maps listing ↗
              </a>
            </p>
            {s.transport && (
              <p className="text-sm text-[#52524E] leading-relaxed">{s.transport}</p>
            )}
            {s.parking && (
              <p className="text-sm text-[#52524E] leading-relaxed">{s.parking}</p>
            )}

            <div className="pt-3 border-t border-[#F2EFE7] space-y-2">
              <h3 className="font-display text-base font-bold text-[#151515]">
                Nearby landmarks &amp; transit starting points
              </h3>
              <p className="text-xs text-[#52524E]">
                Approximate straight-line distances for route planning in Google Maps, not road distances or delivery commitments.
              </p>
              <ul className="space-y-1.5 text-sm">
                {nearby(s).map((a) => (
                  <li key={a.name} className="flex items-center justify-between gap-2">
                    <a
                      className="underline text-[#151515] hover:text-[#3448F5]"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => track('get_directions_click')}
                      href={a.url}
                    >
                      {a.name} ↗
                    </a>
                    <span className="font-mono text-xs text-[#52524E] shrink-0">
                      ~{a.distance.toFixed(1)} km
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {siblingStores.length > 0 && (
            <div className="bg-white border border-[#E4E0D5] rounded-2xl p-6 sm:p-7 space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3448F5] font-semibold">
                Other Bengaluru Branch
              </p>
              {siblingStores.map((other) => (
                <div key={other.storeId} className="space-y-2">
                  <h3 className="font-display text-lg font-bold text-[#151515]">
                    <Link to={'/stores/' + other.slug} className="hover:underline">
                      {other.storeName}
                    </Link>
                  </h3>
                  <p className="text-xs text-[#52524E] leading-relaxed">
                    {other.streetAddress}, {other.locality} {other.postalCode}
                  </p>
                  <div className="flex flex-wrap gap-3 text-xs font-bold pt-1">
                    <Link to={'/stores/' + other.slug} className="underline text-[#3448F5]">
                      View {other.locality} Store ↗
                    </Link>
                    <Link to="/stores" className="underline text-[#151515]">
                      All Bengaluru Stores
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </section>

      {s.reviews?.map((r) => (
        <blockquote key={r.source} className="text-sm text-[#52524E] border-l-2 border-[#3448F5] pl-4">
          {r.text} <a className="underline" href={r.source}>{r.author}</a>
        </blockquote>
      ))}
    </div>
  );
}
export function Locator({ select }: { select: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const term = query
    .trim()
    .toLowerCase()
    .replace(/kenegri|kengri/g, 'kengeri')
    .replace(/mallathahalli|malathalli/g, 'mallathalli')
    .replace(/ಕೆಂಗೇರಿ/g, 'kengeri')
    .replace(/ಮಲ್ಲತ್ತಹಳ್ಳಿ/g, 'mallathalli')
    .replace(/\bbangalore\b/g, 'bengaluru')
    .replace(/\b(spexsy|best|good|top|nearby|near|me|in|at|opticals?|opticians?|shops?|stores?|spectacles?|eyeglasses|sunglasses|cooling|glasses|frames?|computer|contact|lenses?|eye|testing|checkup)\b/g, ' ')
    .replace(/[,\s]+/g, ' ')
    .trim();
  const generic = Boolean(query.trim()) && !term;
  const matches = stores.filter((s) => {
    const fields = [
      s.locality,
      s.streetAddress,
      s.postalCode,
      s.city,
      ...s.nearbyLandmarks,
      ...nearby(s).map((a) => a.name),
    ].join(' ').toLowerCase();
    return term.split(' ').every(word => fields.includes(word));
  });
  function locate() {
    const fallback = () =>
      setMessage('Location unavailable. Enter your locality or the store PIN code.');
    if (!navigator.geolocation) return fallback();
    setMessage('Checking distance…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nearest = stores
          .map((s) => ({
            s,
            d: calculateHaversineKm(coords.latitude, coords.longitude, s.latitude, s.longitude),
          }))
          .sort((a, b) => a.d - b.d)[0];
        if (!nearest) return fallback();
        setQuery(nearest.s.locality);
        select(nearest.s.storeId);
        setMessage(
          nearest.s.storeName + ' is closest · ' + nearest.d.toFixed(2) + ' km in a straight line.',
        );
      },
      fallback,
      { timeout: 8000 },
    );
  }
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-bold">Which SPEXSY optical shop is closest to me?</h2>
      <p className="text-sm">
        Compare Kengeri Satellite Town and Mallathalli by choosing Use My Location, or enter
        a locality, landmark or store PIN code. Location access is optional.
      </p>
      <div className="flex gap-3 flex-wrap">
        <input
          type="search"
          aria-label="Locality, landmark or store PIN code"
          placeholder="Locality, landmark or store PIN code"
          className="bg-white border rounded-xl p-4 min-w-0 flex-auto"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setMessage('');
          }}
        />
        <button type="button" onClick={locate} className="p-4 rounded-xl bg-[#D7F542] text-sm font-bold">
          Use My Location
        </button>
      </div>
      <p role="status">{!matches.length ? 'No matching store. Try Kengeri or Mallathalli.' :
        message || (generic ? 'Choose Use My Location to find the nearest shop, or select a branch below.' : '')}</p>
      {(term || generic) &&
        matches.map((s) => (
          <button className="text-left underline block" key={s.slug} onClick={() => select(s.storeId)}>
            {s.storeName} · {s.streetAddress}
          </button>
        ))}
    </section>
  );
}

export function RequestLink({ id, service }: { id: string; service: string }) {
  const store = stores.find((s) => s.storeId === id);
  if (!store?.whatsapp) return null;
  const trial = service === 'frame-trial';
  const eye = service === 'eye-checkup';
  const topic = trial ? 'a frame trial' : eye ? 'an eye checkup' : 'a visit';
  const text =
    'Hello ' +
    store.storeName +
    ', could I arrange ' +
    topic +
    '? Please let me know the available times.';
  return (
    <div className="space-y-2">
      <a
        className="inline-flex bg-[#D7F542] text-[#151515] rounded-xl p-4 font-bold text-sm"
        href={'https://wa.me/' + store.whatsapp + '?text=' + encodeURIComponent(text)}
        onClick={() => {
          track('whatsapp_click');
          if (trial) track('frame_trial_requested');
          if (eye) track('eye_checkup_requested');
        }}
      >
        Request {topic} on WhatsApp ↗
      </a>
      <p className="text-xs">
        Review and send the message in WhatsApp. No form details or attachments are copied.
      </p>
    </div>
  );
}
