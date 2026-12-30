import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Search, X, ArrowUpRight } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { useDebouncedValue } from '../hooks/useMotionQuality';
import { topics } from '../seo/content';
import { SEARCHABLE_DESTINATIONS, STORE_MENU_BRANCHES } from './navigation';
import { Panel, usePanel } from './Panel';
import { ResilientImage } from './ResilientImage';
import { EmptyState, SearchSuggestions } from './EmptyState';

const suggestions = [
  'Round Frames',
  'Rectangle Frames',
  'Aviator',
  'Cat-Eye',
  'Lightweight Frames',
  'Computer Glasses',
  ...STORE_MENU_BRANCHES.map((b) => b.locality + ' Store'),
];
const links = [
  ...SEARCHABLE_DESTINATIONS,
  ...Object.entries(topics).map(([path, item]) => [item.title, path]),
];
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’ -]/g, '')
    .replace(/frames?$/, '');
const previous = new Map<string, string>();

export default function SearchPanel() {
  const { products, ensureProductsLoaded, recordSearch, recentSearches } = useSpexsy();
  useEffect(() => {
    ensureProductsLoaded();
  }, [ensureProductsLoaded]);
  const { key } = useLocation();
  const [query, setQuery] = useState(previous.get(key) || '');
  const term = useDebouncedValue(query, 150);
  const input = useRef<HTMLInputElement>(null);
  const { close } = usePanel();
  const q = normalize(term.trim());
  const matches = products.filter(
    (p) =>
      [
        p.name,
        p.subtitle,
        p.category,
        p.category === 'Computer' ? 'Computer Glasses' : p.category === 'Kids' ? 'Kids Eyewear' : '',
        p.shape,
        p.material,
        ...p.variants.flatMap((v) => [v.name, v.colorFamily]),
      ].some((s) => normalize(s).includes(q)) ||
      (q === 'lightweight' && p.weightGrams <= 15),
  );
  const destinations = links.filter(([name]) => normalize(name).includes(q));
  function remember() {
    if (previous.size > 20) previous.delete(previous.keys().next().value!);
    previous.set(key, query);
    recordSearch(query);
  }
  return (
    <Panel title="Search" kind="search" close={close}>
      <div
        className="sx-results"
        onKeyDown={(e) => {
          if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key) || e.nativeEvent.isComposing) return;
          const elements = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>('input,[data-result]'),
          );
          const i = elements.indexOf(e.target as HTMLElement);
          if (i < 0) return;
          if (e.key === 'Enter') {
            if (!i && term === query) elements[1]?.click();
            return;
          }
          e.preventDefault();
          elements[(i + (e.key === 'ArrowDown' ? 1 : -1) + elements.length) % elements.length]?.focus();
        }}
      >
        <div className="sx-field">
          <Search size={21} />
          <input
            ref={input}
            type="search"
            value={query}
            placeholder="Frames, guides, stores…"
            aria-label="Search SPEXSY"
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              aria-label="Clear search"
              onClick={() => {
                setQuery('');
                input.current?.focus();
              }}
            >
              <X size={18} />
            </button>
          )}
        </div>
        {!query.trim() ? (
          <>
            {[recentSearches, suggestions].map(
              (list, i) =>
                list.length > 0 && (
                  <section key={i}>
                    <h2>{i ? 'Popular searches' : 'Recent searches'}</h2>
                    {list.map((name) => (
                      <button
                        key={name}
                        data-result
                        className="sx-chip"
                        onClick={() => {
                          setQuery(name);
                          input.current?.focus();
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  </section>
                ),
            )}
          </>
        ) : term !== query ? (
          <p role="status">Searching…</p>
        ) : (
          <>
            <div role="status" className="sr-only">
              {matches.length + destinations.length} matches
            </div>
            {matches.map((p) => (
              <Link key={p.id} data-result onClick={remember} to={'/product/' + p.slug}>
                <ResilientImage
                  src={p.variants[0].image}
                  alt=""
                  className="w-16 h-12 rounded-lg object-cover"
                />
                <span>
                  {p.name}
                  <small>
                    {p.category} · {p.shape}
                    {p.isSampleProduct ? ' · Sample design' : ''}
                  </small>
                </span>
                <ArrowUpRight />
              </Link>
            ))}
            {destinations.map(([name, path]) => (
              <Link key={name + path} data-result onClick={remember} to={path}>
                {name}
                <ArrowUpRight />
              </Link>
            ))}
            {q === 'aviator' && (
              <Link data-result onClick={remember} to="/?shape=aviator#find-your-shape">
                Explore the Aviator shape <ArrowUpRight />
              </Link>
            )}
            {!products.length && (
              <EmptyState
                variant="error"
                compact
                statusRole="alert"
                title="Frame data unavailable."
                description="Try reloading or contact a Bengaluru studio for immediate frame availability."
                primaryAction={{ label: 'Find a Store', to: '/stores' }}
              />
            )}
            {!matches.length && !destinations.length && q !== 'aviator' && (
              <div className="py-3">
                <EmptyState
                  variant="search"
                  compact
                  title="We couldn't find a match."
                  description="No matches yet. Try a different frame shape, colour or collection."
                  primaryAction={{
                    label: 'Clear Search',
                    onClick: () => {
                      setQuery('');
                      input.current?.focus();
                    },
                  }}
                  secondaryAction={{ label: 'Explore All Frames', to: '/shop' }}
                >
                  <SearchSuggestions
                    compact
                    suggestions={['Round Frames', 'Cat-Eye', 'Geometric', 'Computer Glasses']}
                    onSelectTerm={(termText) => {
                      setQuery(termText);
                      input.current?.focus();
                    }}
                  />
                </EmptyState>
              </div>
            )}
            <Link data-result to="/shop">
              Explore all frames <ArrowUpRight />
            </Link>
          </>
        )}
      </div>
    </Panel>
  );
}
