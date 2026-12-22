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
    <div className="flex flex-wrap gap-4">
      {stores
        .filter((s) => !id || s.storeId === id)
        .map((s) => (
          <div key={s.slug} className="flex gap-3 items-center flex-wrap text-xs font-bold">
            <Link className="underline" to={'/stores/' + s.slug}>
              {s.locality}
            </Link>
            <Status store={s} />
            <a
              className="rounded-xl px-4 py-3 bg-[#D7F542] text-[#151515]"
              href={'tel:' + s.phone}
              onClick={() => track('phone_call_click')}
            >
              Call now · {s.phone}
            </a>
            <a
              className="underline py-3"
              href={
                'https://www.google.com/maps/dir/?api=1&destination=' + s.latitude + ',' + s.longitude
              }
              onClick={() => track('get_directions_click')}
            >
              Get directions ↗
            </a>
            {s.whatsapp && (
              <a
                className="underline"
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
                onClick={() => {
                  track('whatsapp_click');
                  if (pathname === '/contact-lenses') track('contact_lens_enquiry');
                }}
              >
                WhatsApp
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
  return (
    <section className="space-y-3 text-sm pt-6">
      <h2 className="font-display text-xl font-bold">Eyeglasses and sunglasses in {s.locality}</h2>
      <p>
        Compare <Link className="underline" to="/eyeglasses">prescription spectacles</Link>,{' '}
        <Link className="underline" to="/sunglasses">sunglasses (cooling glasses)</Link>,{' '}
        <Link className="underline" to="/computer-glasses">computer glasses</Link> and{' '}
        <Link className="underline" to="/kids-eyewear">children’s frames</Link>.
        Call {s.storeName} to check a style or size before visiting.
      </p>
      <h3 className="font-bold">Where is the shop?</h3>
      <p>
        {s.streetAddress}.{' '}
        <a className="underline" href={s.googleMapsUrl}>
          View on Google Maps
        </a>
      </p>
      {s.transport && <p>{s.transport}</p>}
      {s.parking && <p>{s.parking}</p>}
      <h3 className="font-bold">Nearby starting points</h3>
      <p>Approximate straight-line distances, not road distances or delivery guarantees.</p>
      <ul>
        {nearby(s).map((a) => (
          <li key={a.name}>
            <a className="underline" onClick={() => track('get_directions_click')} href={a.url}>
              {a.name}
            </a>{' '}
            · {a.distance.toFixed(1)} km
          </li>
        ))}
      </ul>
      {branchQuestions(s).map(([q, a]) => (
        <section key={q}>
          <h3 className="font-bold">{q}</h3>
          <p>{a}</p>
        </section>
      ))}
      <Link className="underline" to="/shop">
        Shortlist frames
      </Link>{' '}
      ·{' '}
      <Link className="underline" to="/contact-lenses">
        Check contact lens delivery
      </Link>
      {s.reviews?.map((r) => (
        <blockquote key={r.source}>
          {r.text} <a href={r.source}>{r.author}</a>
        </blockquote>
      ))}
    </section>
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
    .replace(/\b(spexsy|nearby|near|me|in|opticals?|opticians?|shops?|stores?|spectacles?|eyeglasses|sunglasses|cooling|glasses|eye|testing|checkup)\b/g, ' ')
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
