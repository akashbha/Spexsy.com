import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Compass,
  Heart,
  House,
  MapPin,
  Search,
  UserRound,
} from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { SpexsyLogo } from './SpexsyLogo';
import { ResilientImage } from './ResilientImage';
import { groups, mega, shortcuts, type Destination } from './navigation';
import { Panel, usePanel } from './Panel';
import { stores } from '../data/storesData';
import { ASSETS } from '../data/catalogData';
import { CompactTitle } from './PageNavigation';
import '../styles/navigation.css';

const SearchPanel = lazy(() => import('./FullscreenSearch'));
const photos = [
  ASSETS.lookbookFashion,
  ASSETS.cobaltGeo,
  ASSETS.lensIndoor,
  ASSETS.boutiqueStudio,
  ASSETS.campaignLavender,
];
const book = groups.Services[0][1];
const actions = ['Home', 'Explore', 'Search', 'Saved', 'Account'];
const icons = [House, Compass, Search, Heart, UserRound];

function useShortcuts() {
  const { open } = usePanel();
  const timer = useRef<number>(undefined),
    held = useRef(false);
  const origin = useRef([0, 0]);
  function cancel() {
    clearTimeout(timer.current);
  }
  useEffect(() => {
    window.addEventListener('scroll', cancel, true);
    return () => {
      cancel();
      window.removeEventListener('scroll', cancel, true);
    };
  }, []);
  return (name: string) => ({
    onPointerDown(e: PointerEvent) {
      cancel();
      held.current = false;
      if (!e.isPrimary || e.pointerType !== 'touch') return;
      origin.current = [e.clientX, e.clientY];
      timer.current = window.setTimeout(() => {
        held.current = true;
        open(name);
      }, 500);
    },
    onPointerMove(e: PointerEvent) {
      if (Math.hypot(e.clientX - origin.current[0], e.clientY - origin.current[1]) > 10) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onClickCapture(e: MouseEvent) {
      if (held.current && e.detail) {
        held.current = false;
        e.preventDefault();
        e.stopPropagation();
      }
    },
  });
}

function Links({ items, replace = false }: { items: Destination[]; replace?: boolean }) {
  return (
    <div className="sx-links">
      {items.map(([label, to], i) => (
        <Link key={to} style={{ animationDelay: i * 30 + 'ms' }} replace={replace} to={to}>
          {label}
          <ArrowUpRight size={15} />
        </Link>
      ))}
    </div>
  );
}

function Studios() {
  return (
    <>
      {stores.map((s) => (
        <div className="sx-studio" key={s.slug}>
          <Link replace to={'/stores/' + s.slug}>
            <MapPin size={18} />
            {s.locality} Store
          </Link>
          <a href={s.googleMapsUrl} target="_blank" rel="noreferrer">
            Get Directions
          </a>
          <a href={'tel:' + s.phone}>Call Store</a>
        </div>
      ))}
      <Link replace className="sx-cta" to="/stores">
        All stores
      </Link>
    </>
  );
}

export function NavigationBar() {
  const { wishlistIds, customer, openFrameRequestModal, quickPreviewProduct, frameRequestModalPrefill } =
    useSpexsy();
  const { coinWallet } = usePlatform();
  const { panel, open, close } = usePanel();
  const { pathname: path, key } = useLocation();
  const [compact, setCompact] = useState(false),
    [down, setDown] = useState(false);
  const [menu, setMenu] = useState('');
  const header = useRef<HTMLElement>(null),
    intent = useRef<number>(undefined);
  const hold = useShortcuts();
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    function adjust() {
      document.body.classList.toggle(
        'sx-keyboard',
        !!viewport && viewport.scale === 1 && innerHeight - viewport.height > 140,
      );
    }
    viewport.addEventListener('resize', adjust);
    return () => {
      viewport.removeEventListener('resize', adjust);
      document.body.classList.remove('sx-keyboard');
    };
  }, []);
  const pinned = useRef('');
  const dedicated =
    path === '/book' || path.startsWith('/product/') || ['/dashboard', '/admin'].includes(path);
  const active =
    panel === 'search'
      ? 2
      : panel === 'saved'
        ? 3
        : path === '/'
          ? 0
          : path === '/wishlist'
            ? 3
            : /^\/(account|rewards|referrals|reminders|challenges)/.test(path)
              ? 4
              : 1;
  useEffect(() => {
    let last = scrollY,
      small = false,
      descending = false;
    function scroll() {
      const y = Math.max(scrollY, 0);
      if (small ? y < 40 : y > 80) {
        small = !small;
        setCompact(small);
      }
      if (Math.abs(last - y) > 16 || y === 0) {
        const next = y > last && y > 150;
        if (next !== descending) {
          descending = next;
          setDown(next);
        }
        last = y;
      }
    }
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    return () => window.removeEventListener('scroll', scroll);
  }, []);
  function cancel() {
    clearTimeout(intent.current);
  }
  function hide() {
    pinned.current = '';
    cancel();
    setMenu('');
  }
  useEffect(() => {
    hide();
    return cancel;
  }, [key, quickPreviewProduct, frameRequestModalPrefill]);
  useEffect(() => {
    if (!menu) return;
    const outside = (e: Event) => {
      if (!header.current?.contains(e.target as Node)) hide();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        header.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();
        hide();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [menu]);
  const request = () => {
    hide();
    if (panel) close();
    openFrameRequestModal();
  };
  const booking = (
    <Link className="sx-cta" to={book} replace={!!panel}>
      <CalendarDays size={17} />
      Book Eye Checkup
    </Link>
  );
  return (
    <>
      <div className={'sx-reserve' + (dedicated ? ' dedicated' : '')} />
      <header
        ref={header}
        className={'sx-header' + (compact ? ' compact' : '')}
        onMouseLeave={() => {
          cancel();
          intent.current = window.setTimeout(hide, 180);
        }}
      >
        <div className="sx-row">
          <Link to="/" aria-label="SPEXSY home" className="sx-brand" onFocus={hide}>
            <SpexsyLogo
              animated
              interactive
              variant="full"
              size="header"
              theme="light"
              scrolled={compact}
              ariaLabel="SPEXSY"
            />
          </Link>
          <nav aria-label="Primary navigation" className="sx-desktop">
            {Object.entries(mega).map(([label, columns], i) => (
              <div
                key={label}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') {
                    cancel();
                    intent.current = window.setTimeout(() => {
                      if (menu !== label) pinned.current = '';
                      setMenu(label);
                    }, 140);
                  }
                }}
                onPointerLeave={cancel}
              >
                <button
                  aria-expanded={menu === label}
                  onClick={() => {
                    cancel();
                    if (menu === label && pinned.current === label) hide();
                    else {
                      pinned.current = label;
                      setMenu(label);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      setMenu(label);
                      requestAnimationFrame(() =>
                        header.current?.querySelector<HTMLAnchorElement>('.sx-mega a')?.focus(),
                      );
                    }
                  }}
                >
                  {label}
                  <ChevronDown size={13} />
                </button>
                {menu === label && (
                  <div className="sx-mega" onMouseEnter={cancel}>
                    {columns.map((group) => (
                      <section key={group}>
                        <h2>{group}</h2>
                        <Links items={groups[group]} />
                        {group === 'Studios' && (
                          <button className="sx-request" onClick={request}>
                            Request a Frame ↗
                          </button>
                        )}
                      </section>
                    ))}
                    <Link className="sx-photo" to={groups[columns[0]][0][1]}>
                      <ResilientImage src={photos[i]} alt="" className="size-full object-cover" />
                      <span>
                        {groups[columns[0]][0][0]} <ArrowUpRight size={18} />
                      </span>
                    </Link>
                  </div>
                )}
              </div>
            ))}
            <Link to="/stores" onMouseEnter={hide} onFocus={hide}>
              <MapPin size={16} />
              Find a Store
            </Link>
          </nav>
          <div className="sx-tools" onMouseEnter={hide} onFocus={hide}>
            <button className="sx-icon sx-wide" aria-label="Search" onClick={() => open('search')}>
              <Search />
            </button>
            <button
              className="sx-icon sx-wide"
              aria-label={'Saved frames (' + wishlistIds.length + ')'}
              onClick={() => open('saved')}
            >
              <Heart fill={wishlistIds.length ? 'currentColor' : 'none'} />
            </button>
            <Link className="sx-icon sx-wide" aria-label="My account" to="/account">
              <UserRound />
            </Link>
            {customer.signedIn && (
              <Link className="sx-coins" to="/rewards/wallet" aria-label={coinWallet.balance + ' coins'}>
                {coinWallet.balance}
              </Link>
            )}
            <div className="sx-wide">{booking}</div>
            <button
              className="sx-icon sx-small"
              aria-label="Choose a store"
              {...hold('Store')}
              onClick={() => open('Store')}
            >
              <MapPin />
            </button>
            <button
              className="sx-icon sx-small sx-book"
              aria-label="Booking options"
              {...hold('Book')}
              onClick={() => open('Book')}
            >
              <CalendarDays />
            </button>
            <button
              className="sx-icon sx-small"
              aria-label="Open menu"
              aria-expanded={panel === 'menu'}
              onClick={() => open('menu')}
            >
              <span className="sx-burger" />
            </button>
          </div>
        </div>
        <CompactTitle compact={compact} />
      </header>
      {!dedicated && (
        <nav className={'sx-dock' + (down ? ' minimized' : '')} aria-label="Mobile navigation">
          <span style={{ transform: 'translateX(' + active * 100 + '%)' }} />
          {actions.map((label, i) => {
            const Icon = icons[i],
              content = (
                <>
                  <Icon size={20} />
                  {label}
                </>
              );
            const props = { key: label, 'aria-current': active === i ? ('page' as const) : undefined };
            const to = ['/', '/shop', '', '', '/account'][i];
            const { key, ...rest } = props;
            return to ? (
              <Link key={key} {...rest} {...(i ? hold(label) : {})} to={to}>
                {content}
              </Link>
            ) : (
              <button
                key={key}
                {...rest}
                {...(i === 3 ? hold(label) : {})}
                onClick={() => open(i === 2 ? 'search' : 'saved')}
              >
                {content}
              </button>
            );
          })}
        </nav>
      )}
      {panel === 'menu' && (
        <Panel
          kind="menu"
          title="Menu"
          brand={<SpexsyLogo size="mobile" variant="full" theme="light" />}
          close={close}
          footer={booking}
        >
          <button className="sx-search-link" onClick={() => open('search')}>
            <Search size={18} />
            Search SPEXSY
          </button>
          {Object.entries(groups).map(([title, items]) => (
            <section key={title}>
              <h2>{title}</h2>
              <Links items={items} replace />
            </section>
          ))}
          <button className="sx-request" onClick={request}>
            Request a Frame ↗
          </button>
        </Panel>
      )}
      {panel === 'search' && (
        <Suspense
          fallback={
            <Panel title="Search" close={close}>
              Loading search…
            </Panel>
          }
        >
          <SearchPanel />
        </Suspense>
      )}
      {panel && shortcuts[panel] && (
        <Panel title={panel + ' shortcuts'} close={close}>
          <Links items={shortcuts[panel]} replace />
        </Panel>
      )}
      {panel === 'Store' && (
        <Panel title="Choose a store" close={close}>
          <Studios />
        </Panel>
      )}
    </>
  );
}
