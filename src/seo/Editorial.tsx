import {useBack} from '../components/PageNavigation'
import { Link, useLocation } from 'react-router-dom';
import { topics, guides } from './content';
import { ASSETS } from '../data/catalogData';
import { ResilientImage } from '../components/ResilientImage';
import { published } from './pages';
import { StoreLinks } from './Locator';
import { ContextualCTA } from '../components/EditorialOffer';

export function GuideLinks() {
  return (
    <section className="space-y-5">
      <h2 className="font-display text-3xl font-bold">Practical eyewear guides</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {Object.entries(guides).map(([path, t]) => (
          <Link
            key={path}
            to={path}
            className="rounded-2xl border border-[#E4E0D5] bg-white p-5 font-bold hover:bg-[#D7F542]"
          >
            {t.title} ↗
          </Link>
        ))}
      </div>
    </section>
  );
}
export default function Editorial() {
  const { pathname } = useLocation();
  const back=useBack()
  const t = topics[pathname];
  if (!t) return null;
  return (
    <article className="mx-auto max-w-6xl px-5 py-14 grid gap-10 lg:grid-cols-5">
      <div className="lg:col-span-3 space-y-7">
        {t.article&&<button className="sx-chip" onClick={back}>← Back</button>}
        <p className="font-mono text-xs text-[#3448F5]">
          SPEXSY · {t.article ? 'THE VISION EDIT' : 'BEYOND VISION'}
        </p>
        <h1 className="font-display font-bold text-4xl md:text-5xl tracking-tight">{t.title}</h1>
        <p className="text-lg">{t.summary}</p>
        {t.article && (
          <p className="text-xs">
            By SPEXSY · Published and updated <time dateTime={published}>21 December 2026</time>
          </p>
        )}
        {t.sections.map(([heading, body]) => (
          <section key={heading}>
            <h2 className="font-display text-2xl font-bold mb-2">{heading}</h2>
            <p className="leading-7 text-[#52524E]">{body}</p>
          </section>
        ))}
        {t.source && (
          <a className="block underline" href={t.source}>
            Further reading from {new URL(t.source).hostname}
          </a>
        )}
        {!t.article && pathname !== '/about' && <StoreLinks />}
        {(pathname === '/computer-glasses' ||
          pathname === '/kids-eyewear' ||
          pathname === '/sunglasses' ||
          pathname === '/eyeglasses') && (
          <ContextualCTA
            context={
              pathname === '/computer-glasses'
                ? 'computer'
                : pathname === '/kids-eyewear'
                  ? 'kids'
                  : pathname === '/sunglasses'
                    ? 'sunglasses'
                    : 'eyeglasses'
            }
          />
        )}
        <div className="flex gap-4 flex-wrap items-center text-sm font-bold">
          <Link className="bg-[#D7F542] px-5 py-3 rounded-xl" to={t.link}>
            {t.action} ↗
          </Link>
          <Link to="/stores">Find a store</Link>
          <Link to="/learn">All guides</Link>
        </div>
      </div>
      <div className="lg:col-span-2">
        <ResilientImage
          priority
          src={ASSETS[t.image]}
          alt={altText[t.image] || 'SPEXSY eyewear'}
          className="w-full rounded-3xl"
        />
      </div>
    </article>
  );
}

const altText: Partial<Record<keyof typeof ASSETS, string>> = {
  macroAcetate: 'Close-up of an acetate frame',
  cobaltGeo: 'Cobalt blue geometric spectacles',
  amberSun: 'Amber sunglasses',
  kidsComputer: 'Children’s eyewear and a computer',
  lensIndoor: 'Desk with computer screen',
  lensOutdoor: 'Outdoor view from a vehicle',
  goldTitanium: 'Gold titanium spectacles',
  mintCrystal: 'Translucent mint frames',
  coralCat: 'Coral cat-eye glasses',
  lookbookFashion: 'SPEXSY eyewear lookbook',
};
