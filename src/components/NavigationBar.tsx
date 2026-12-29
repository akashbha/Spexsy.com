import { lazy, Suspense, useEffect, useRef, useState, type PointerEvent, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Compass,
  Heart,
  House,
  LogIn,
  LogOut,
  MapPin,
  Search,
  ShoppingBag,
  UserRound,
} from 'lucide-react';
import { useSpexsy } from '../context/SpexsyContext';
import { usePlatform } from '../context/PlatformContext';
import { cartApi } from '../services/cartApi';
import { SpexsyLogo } from './SpexsyLogo';
import { ResilientImage } from './ResilientImage';
import {
  ACCOUNT_MENU_SECTIONS,
  DESKTOP_MENU_KEYS,
  DESKTOP_MENUS,
  DESTINATIONS,
  MOBILE_MENU_SECTIONS,
  shortcuts,
  STORE_MENU_BRANCHES,
  type DesktopMenuKey,
  type Destination,
} from './navigation';
import { Panel, usePanel } from './Panel';
import { CompactTitle } from './PageNavigation';
import '../styles/navigation.css';

const SearchPanel = lazy(() => import('./FullscreenSearch'));
const book = DESTINATIONS.bookEyeCheckup.to;
const actions = ['Home', 'Lenses', 'Search', 'Cart', 'Account'];
const icons = [House, Compass, Search, ShoppingBag, UserRound];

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

function Links({
  items,
  replace = false,
  onSelect,
}: {
  items: Destination[];
  replace?: boolean;
  onSelect?: () => void;
}) {
  return (
    <div className="sx-links">
      {items.map(([label, to], i) => (
        <Link
          key={to + label}
          style={{ animationDelay: i * 24 + 'ms' }}
          replace={replace}
          to={to}
          onClick={onSelect}
        >
          <span>{label}</span>
          <ArrowUpRight size={15} />
        </Link>
      ))}
    </div>
  );
}

function Studios({ onSelect }: { onSelect?: () => void }) {
  return (
    <>
      {STORE_MENU_BRANCHES.map((s) => (
        <div className="sx-studio" key={s.slug}>
          <Link replace to={s.to} onClick={onSelect}>
            <MapPin size={18} />
            {s.name}
          </Link>
          <a href={s.googleMapsUrl} target="_blank" rel="noreferrer">
            Get Directions
          </a>
          <a href={'tel:' + s.phone}>Call Store</a>
        </div>
      ))}
      <Link replace className="sx-cta" to={DESTINATIONS.stores.to} onClick={onSelect}>
        {DESTINATIONS.stores.label}
      </Link>
    </>
  );
}

type ActiveDesktopMenu = DesktopMenuKey | 'Account' | '';

export function NavigationBar() {
  const {
    wishlistIds,
    customer,
    signOutCustomer,
    openFrameRequestModal,
    quickPreviewProduct,
    frameRequestModalPrefill,
  } = useSpexsy();
  const { coinWallet } = usePlatform();
  const { panel, open, close } = usePanel();
  const { pathname: path, search, hash, key } = useLocation();
  const reducedMotion = useReducedMotion();
  const [compact, setCompact] = useState(false),
    [down, setDown] = useState(false);
  const [menu, setMenu] = useState<ActiveDesktopMenu>('');
  const [expandedMobile, setExpandedMobile] = useState<string>('contact-lenses');
  const [cartQty, setCartQty] = useState<number>(0);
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

  const pinned = useRef<ActiveDesktopMenu>('');
  const dedicated =
    path === '/book' ||
    path.startsWith('/product/') ||
    ['/dashboard', '/admin', '/checkout'].includes(path);
  const active =
    panel === 'search'
      ? 2
      : path === '/cart' || path === '/checkout'
        ? 3
        : path === '/'
          ? 0
          : path.startsWith('/contact-lenses')
            ? 1
            : /^\/(account|rewards|referrals|reminders|challenges)/.test(path)
              ? 4
              : 1;

  useEffect(() => {
    if (!customer.signedIn) {
      setCartQty(0);
      return;
    }
    let activeReq = true;
    cartApi
      .getCart()
      .then((res) => {
        if (activeReq) setCartQty(res.cart.totalQuantity);
      })
      .catch(() => {
        if (activeReq) setCartQty(0);
      });
    return () => {
      activeReq = false;
    };
  }, [customer.signedIn, path]);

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

  const focusFirstOnMount = useRef<ActiveDesktopMenu | ''>('');
  useEffect(() => {
    if (!menu || focusFirstOnMount.current !== menu) return;
    focusFirstOnMount.current = '';
    const panelId =
      menu === 'Account'
        ? 'sx-menu-account'
        : `sx-menu-${menu.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    header.current?.querySelector<HTMLAnchorElement>(`#${panelId} a`)?.focus();
  }, [menu]);

  function cancel() {
    clearTimeout(intent.current);
  }

  function hide() {
    pinned.current = '';
    cancel();
    setMenu('');
  }

  function scheduleOpen(next: ActiveDesktopMenu) {
    cancel();
    intent.current = window.setTimeout(() => {
      if (menu !== next) pinned.current = '';
      setMenu(next);
    }, 95);
  }

  function scheduleClose() {
    cancel();
    intent.current = window.setTimeout(hide, 180);
  }

  useEffect(() => {
    hide();
    return cancel;
  }, [key, path, search, hash, quickPreviewProduct, frameRequestModalPrefill]);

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

  const isNavActive = (menuKey: DesktopMenuKey) => {
    if (menuKey === 'Eyewear') return path.startsWith('/shop') || path.startsWith('/product/');
    if (menuKey === 'Contact Lenses') return path.startsWith('/contact-lenses');
    if (menuKey === 'Discover')
      return ['/frame-finder', '/quiz', '/lens-lab', '/lens-finder', '/learn', '/eye-care', '/care'].some((p) =>
        path.startsWith(p),
      );
    if (menuKey === 'Services')
      return ['/repairs', '/prescriptions', '/contact'].some((p) => path.startsWith(p));
    if (menuKey === 'Find a Store') return path.startsWith('/stores');
    return false;
  };

  const panelMotionProps = reducedMotion
    ? {
        initial: { opacity: 1, y: 0 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 1, y: 0 },
        transition: { duration: 0 },
      }
    : {
        initial: { opacity: 0, y: -6 },
        animate: { opacity: 1, y: 0, transition: { duration: 0.21, ease: [0.22, 1, 0.36, 1] as const } },
        exit: { opacity: 0, y: -4, transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] as const } },
      };

  const activeDesktopDef = menu && menu !== 'Account' ? DESKTOP_MENUS[menu] : null;

  return (
    <>
      <div className={'sx-reserve' + (dedicated ? ' dedicated' : '')} />
      <header
        ref={header}
        className={'sx-header' + (compact ? ' compact' : '')}
        onMouseLeave={scheduleClose}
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

          {/* Centered Desktop Primary Navigation: Contact Lenses · Eyewear · Services · Discover · Find a Store */}
          <nav aria-label="Primary navigation" className="sx-desktop">
            {DESKTOP_MENU_KEYS.map((label) => {
              const isOpen = menu === label;
              const panelId = `sx-menu-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
              return (
                <div
                  key={label}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') scheduleOpen(label);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType === 'mouse') scheduleClose();
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    data-active={isNavActive(label) || undefined}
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
                        pinned.current = label;
                        focusFirstOnMount.current = label;
                        setMenu(label);
                        if (menu === label) {
                          header.current?.querySelector<HTMLAnchorElement>(`#${panelId} a`)?.focus();
                        }
                      }
                    }}
                  >
                    {label}
                    <ChevronDown size={13} aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Desktop & Mobile Utility Controls */}
          <div className="sx-tools">
            <button
              type="button"
              className="sx-icon sx-wide"
              aria-label="Search"
              onMouseEnter={hide}
              onFocus={hide}
              onClick={() => open('search')}
            >
              <Search />
            </button>
            <button
              type="button"
              className="sx-icon sx-wide"
              aria-label={'Saved frames (' + wishlistIds.length + ')'}
              onMouseEnter={hide}
              onFocus={hide}
              onClick={() => open('saved')}
            >
              <Heart fill={wishlistIds.length ? 'currentColor' : 'none'} />
            </button>

            <Link
              to="/cart"
              className="sx-icon sx-wide relative"
              aria-label={cartQty > 0 ? `Contact lens cart (${cartQty})` : 'Contact lens cart'}
              onMouseEnter={hide}
              onFocus={hide}
            >
              <ShoppingBag />
              {cartQty > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#3448F5] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                  {cartQty}
                </span>
              )}
            </Link>

            {/* Account Dropdown Trigger (replaces top-level Rewards menu cleanly) */}
            <div
              className="sx-wide sx-account-wrap"
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') scheduleOpen('Account');
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'mouse') scheduleClose();
              }}
            >
              <button
                type="button"
                className="sx-icon"
                aria-label="My account"
                aria-expanded={menu === 'Account'}
                aria-controls="sx-menu-account"
                onClick={() => {
                  cancel();
                  if (menu === 'Account' && pinned.current === 'Account') hide();
                  else {
                    pinned.current = 'Account';
                    setMenu('Account');
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    pinned.current = 'Account';
                    focusFirstOnMount.current = 'Account';
                    setMenu('Account');
                    if (menu === 'Account') {
                      header.current?.querySelector<HTMLAnchorElement>('#sx-menu-account a')?.focus();
                    }
                  }
                }}
              >
                <UserRound />
              </button>
            </div>

            {customer.signedIn && (
              <Link
                className="sx-coins"
                to={DESTINATIONS.rewardsWallet.to}
                aria-label={coinWallet.balance + ' coins'}
                onMouseEnter={hide}
                onFocus={hide}
              >
                {coinWallet.balance}
              </Link>
            )}

            <div className="sx-wide" onMouseEnter={hide} onFocus={hide}>
              {booking}
            </div>

            {/* Compact Mobile Utility Actions */}
            <button
              type="button"
              className="sx-icon sx-small"
              aria-label="Choose a store"
              {...hold('Store')}
              onClick={() => open('Store')}
            >
              <MapPin />
            </button>
            <button
              type="button"
              className="sx-icon sx-small sx-book"
              aria-label="Booking options"
              {...hold('Book')}
              onClick={() => open('Book')}
            >
              <CalendarDays />
            </button>
            <button
              type="button"
              className="sx-icon sx-small"
              aria-label="Open menu"
              aria-expanded={panel === 'menu'}
              onClick={() => open('menu')}
            >
              <span className="sx-burger" />
            </button>
          </div>
        </div>

        {/* Single Active Desktop Mega Dropdown (Eyewear, Contact Lenses, Discover, Services, Find a Store, or Account) */}
        <AnimatePresence>
          {activeDesktopDef && (
            <motion.div
              key={activeDesktopDef.key}
              id={`sx-menu-${activeDesktopDef.key.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
              className={`sx-mega sx-mega--${activeDesktopDef.variant}`}
              onMouseEnter={cancel}
              onMouseLeave={scheduleClose}
              {...panelMotionProps}
            >
              {activeDesktopDef.variant === 'stores' ? (
                <div className="sx-mega-stores">
                  <div className="sx-mega-store-grid">
                    {STORE_MENU_BRANCHES.map((branch) => (
                      <div className="sx-store-card" key={branch.id}>
                        <div>
                          <p className="sx-store-kicker">BENGALURU STUDIO</p>
                          <h3>{branch.name}</h3>
                          <p className="sx-store-meta">{branch.landmark}</p>
                        </div>
                        <Link
                          className="sx-store-action"
                          to={branch.to}
                          onClick={hide}
                        >
                          View Store <ArrowUpRight size={15} />
                        </Link>
                      </div>
                    ))}
                  </div>
                  <div className="sx-mega-store-footer">
                    <Link to={DESTINATIONS.stores.to} onClick={hide} className="sx-store-all">
                      {DESTINATIONS.stores.label} <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {activeDesktopDef.columns.map((col) => (
                    <section key={col.heading}>
                      <h2>{col.heading}</h2>
                      <Links items={col.items} onSelect={hide} />
                      {col.includesFrameRequest && (
                        <button type="button" className="sx-request" onClick={request}>
                          Request a Frame <ArrowUpRight size={15} />
                        </button>
                      )}
                    </section>
                  ))}

                  {activeDesktopDef.featured && (
                    <Link
                      className="sx-photo"
                      to={activeDesktopDef.featured.to}
                      onClick={hide}
                    >
                      <ResilientImage
                        src={activeDesktopDef.featured.image}
                        alt={activeDesktopDef.featured.alt}
                        className="size-full object-cover"
                      />
                      <span>
                        <small>{activeDesktopDef.featured.eyebrow}</small>
                        <strong>
                          {activeDesktopDef.featured.title} <ArrowUpRight size={17} />
                        </strong>
                      </span>
                    </Link>
                  )}
                </>
              )}
            </motion.div>
          )}

          {menu === 'Account' && (
            <motion.div
              key="Account"
              id="sx-menu-account"
              className="sx-mega sx-mega--account"
              onMouseEnter={cancel}
              onMouseLeave={scheduleClose}
              {...panelMotionProps}
            >
              <div className="sx-mega-account-grid">
                {ACCOUNT_MENU_SECTIONS.map((col) => (
                  <section key={col.heading}>
                    <h2>{col.heading}</h2>
                    <Links items={col.items} onSelect={hide} />
                  </section>
                ))}
              </div>
              <div className="sx-account-auth">
                {customer.signedIn ? (
                  <>
                    <div className="sx-account-status">
                      <strong>{customer.name || 'SPEXSY Member'}</strong>
                      <span>{coinWallet.balance} SPEXSY Coins</span>
                    </div>
                    <button
                      type="button"
                      className="sx-auth-btn"
                      onClick={() => {
                        hide();
                        void signOutCustomer();
                      }}
                    >
                      <LogOut size={15} />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <>
                    <span className="sx-account-guest">
                      Sign in for requests, rewards &amp; appointments
                    </span>
                    <div className="sx-auth-actions">
                      <Link
                        to={DESTINATIONS.myProfile.to}
                        onClick={hide}
                        className="sx-auth-link"
                      >
                        <LogIn size={15} />
                        Sign In / Register
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <CompactTitle compact={compact} />
      </header>

      {/* Mobile Floating Dock (Home · Lenses · Search · Cart · Account) */}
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
            const props = {
              key: label,
              'aria-current': active === i ? ('page' as const) : undefined,
            };
            const to = ['/', '/contact-lenses', '', '/cart', '/account'][i];
            const holdKey = i === 1 ? 'Contact Lenses' : label;
            const { key: itemKey, ...rest } = props;
            return to ? (
              <Link
                key={itemKey}
                {...rest}
                {...(i ? hold(holdKey) : {})}
                to={to}
                aria-label={label === 'Cart' ? 'Contact lens cart' : label === 'Lenses' ? 'Contact Lenses' : label}
              >
                {content}
              </Link>
            ) : (
              <button
                type="button"
                key={itemKey}
                {...rest}
                onClick={() => open('search')}
              >
                {content}
              </button>
            );
          })}
        </nav>
      )}

      {/* Clean Accordion Mobile Menu */}
      {panel === 'menu' && (
        <Panel
          kind="menu"
          title="Menu"
          brand={<SpexsyLogo size="mobile" variant="full" theme="light" />}
          close={close}
          footer={booking}
        >
          <button type="button" className="sx-search-link" onClick={() => open('search')}>
            <Search size={18} />
            Search SPEXSY
          </button>

          <div className="sx-mobile-accordions">
            {MOBILE_MENU_SECTIONS.map((sec) => {
              const isOpen = expandedMobile === sec.id;
              const regionId = `sx-mobile-sec-${sec.id}`;
              return (
                <div className="sx-m-acc" key={sec.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={regionId}
                    onClick={() => setExpandedMobile(isOpen ? '' : sec.id)}
                    className="sx-m-acc-trigger"
                  >
                    <span>{sec.label}</span>
                    <ChevronDown size={16} aria-hidden="true" />
                  </button>

                  {isOpen && (
                    <div id={regionId} className="sx-m-acc-body">
                      {sec.storesView ? (
                        <Studios onSelect={close} />
                      ) : (
                        sec.groups.map((col) => (
                          <section key={col.heading}>
                            <h2>{col.heading}</h2>
                            <Links items={col.items} replace onSelect={close} />
                            {col.includesFrameRequest && (
                              <button type="button" className="sx-request" onClick={request}>
                                Request a Frame <ArrowUpRight size={15} />
                              </button>
                            )}
                          </section>
                        ))
                      )}
                      {sec.accountView && (
                        <div className="sx-m-auth">
                          {customer.signedIn ? (
                            <button
                              type="button"
                              className="sx-auth-btn"
                              onClick={() => {
                                close();
                                void signOutCustomer();
                              }}
                            >
                              <LogOut size={15} />
                              Sign Out ({customer.name || 'Member'})
                            </button>
                          ) : (
                            <Link
                              to={DESTINATIONS.myProfile.to}
                              replace
                              onClick={close}
                              className="sx-auth-link"
                            >
                              <LogIn size={15} />
                              Sign In / Register
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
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
          <Studios onSelect={close} />
        </Panel>
      )}
    </>
  );
}
