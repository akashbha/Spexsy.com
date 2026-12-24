import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { Panel, usePanel } from './Panel';
import { ResilientImage } from './ResilientImage';

export function CompareBar() {
  const { compareIds, wishlistIds, products, toggleCompare, toggleWishlist, clearCompare } = useSpexsy();
  const { panel, open, close } = usePanel();
  const { pathname } = useLocation();
  const saved = panel === 'saved';
  const selected = products.filter((p) => (saved ? wishlistIds : compareIds).includes(p.id));
  return (
    <>
      {!!compareIds.length && pathname !== '/book' && (
        <button className="sx-compare" onClick={() => open('compare')}>
          Compare · {compareIds.length}/3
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
              to={selected.length ? (saved ? '/wishlist' : '/wishlist#compare') : '/shop'}
            >
              {!selected.length
                ? 'Explore frames'
                : saved
                  ? 'View saved frames'
                  : 'Compare side by side'}
            </Link>
          }
        >
          {!selected.length && (
            <p>
              {saved
                ? 'Tap the heart on a frame to save it here.'
                : 'Select Compare on up to three frames.'}
            </p>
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
