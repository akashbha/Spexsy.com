import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { Panel, usePanel } from './Panel';
import { ResilientImage } from './ResilientImage';
import { EmptyState, EmptyWishlist } from './EmptyState';

export function CompareBar() {
  const {
    compareIds,
    wishlistIds,
    products,
    ensureProductsLoaded,
    toggleCompare,
    toggleWishlist,
    clearCompare,
  } = useSpexsy();
  const { panel, open, close } = usePanel();
  const { pathname } = useLocation();
  const saved = panel === 'saved';
  useEffect(() => {
    if (saved || panel === 'compare') {
      ensureProductsLoaded();
    }
  }, [ensureProductsLoaded, panel, saved]);
  const selected = products.filter((p) => (saved ? wishlistIds : compareIds).includes(p.id));
  const compareReady = compareIds.length >= 2;

  return (
    <>
      {!!compareIds.length && pathname !== '/book' && (
        <button className="sx-compare" onClick={() => open('compare')}>
          {compareReady ? `Compare Ready · ${compareIds.length}/3` : `Compare · ${compareIds.length}/3 (+1)`}
        </button>
      )}
      {(saved || panel === 'compare') && (
        <Panel
          title={saved ? 'Saved frames' : 'Compare frames'}
          close={close}
          footer={
            <Link
              className="sx-cta"
              replace
              to={
                !selected.length
                  ? '/shop'
                  : saved
                    ? '/wishlist'
                    : compareReady
                      ? '/wishlist#compare'
                      : '/shop'
              }
            >
              {!selected.length
                ? 'Explore frames'
                : saved
                  ? 'View saved frames'
                  : compareReady
                    ? 'Compare Now'
                    : 'Add one more frame'}
            </Link>
          }
        >
          {!selected.length && (
            saved ? (
              <EmptyWishlist compact />
            ) : (
              <EmptyState
                variant="compare"
                compact
                title="Find the difference."
                description="Select two or more frames to compare their shape, material and fit."
                primaryAction={{ label: 'Choose Frames', to: '/shop' }}
              />
            )
          )}
          {!saved && selected.length === 1 && (
            <div className="mb-3 rounded-xl bg-[#EEF1FF] border border-[#3448F5]/25 px-4 py-3 text-xs text-[#151515]">
              <strong>Choose one more frame to compare.</strong> Pick a second silhouette in the lookbook to inspect measurements side by side.
            </div>
          )}
          {!saved && selected.length >= 2 && (
            <div className="mb-3 rounded-xl bg-[#D7F542]/45 border border-[#151515]/15 px-4 py-3 text-xs text-[#151515]">
              <strong>Your comparison is ready.</strong> Compare dimensions, weight, and lens compatibility side by side.
            </div>
          )}
          {selected.map((p) => (
            <div key={p.id} className="sx-item">
              <Link replace to={'/product/' + p.slug}>
                <ResilientImage
                  src={p.variants[0].image}
                  alt=""
                  className="w-20 h-16 object-cover rounded-xl"
                />
                <span>
                  {p.name}
                  <small>
                    {p.shape} · {p.fitSize} · {p.weightGrams}g
                  </small>
                  <small>{p.material}</small>
                </span>
              </Link>
              <button
                className="sx-icon"
                onClick={() => (saved ? toggleWishlist(p.id) : toggleCompare(p.id))}
                aria-label={'Remove ' + p.name}
              >
                <X />
              </button>
            </div>
          ))}
          {saved ? (
            <button className="sx-request" onClick={() => open('compare')}>
              Compare frames ({compareIds.length})
            </button>
          ) : (
            !!selected.length && (
              <button className="sx-request" onClick={clearCompare}>
                Clear all
              </button>
            )
          )}
        </Panel>
      )}
    </>
  );
}
