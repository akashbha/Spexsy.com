import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, MapPin } from 'lucide-react';
import type { ContactLensProduct } from '../../../shared/contracts/contactLenses';
import type { StoreDeliveryConfig } from '../../../shared/contracts/delivery';
import { useSpexsy } from '../../context/SpexsyContext';
import { resolveContactLensProductImage } from '../../data/imageRegistry';
import { contactLensApi } from '../../services/contactLensApi';
import { deliveryApi } from '../../services/deliveryApi';
import type { ReconciledDeliveryCheck } from '../../utils/contactLensDelivery';
import { DeliveryCheckerSection } from './DeliveryCheckerSection';

export function HomepageDeliveryBand() {
  const { authStatus } = useSpexsy();
  const navigate = useNavigate();
  const [stores, setStores] = useState<StoreDeliveryConfig[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [lastCheck, setLastCheck] = useState<ReconciledDeliveryCheck | null>(null);

  const loadStores = useCallback(async () => {
    setStoresLoading(true);
    setStoresError(null);
    try {
      const res = await deliveryApi.listPublicStores();
      setStores(res.stores);
    } catch (err) {
      setStoresError(
        err instanceof Error ? err.message : 'Unable to reach store delivery service.'
      );
    } finally {
      setStoresLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStores();
  }, [loadStores]);

  return (
    <section className="spx-section !py-8 sm:!py-10 bg-[#F8F6EF] border-b border-[#E4E0D5]">
      <div className="spx-shell">
        <DeliveryCheckerSection
          compact
          stores={stores}
          storesLoading={storesLoading}
          storesError={storesError}
          onRetryStores={() => void loadStores()}
          isAuthenticated={authStatus === 'authenticated'}
          lastCheck={lastCheck}
          onCheckComplete={setLastCheck}
          onChooseHomeDelivery={(storeId, pin) =>
            navigate(
              `/contact-lenses?store=${encodeURIComponent(storeId)}${pin ? `&pin=${encodeURIComponent(pin)}` : ''}#catalog-browse`
            )
          }
          onChooseStorePickup={(storeId) =>
            navigate(`/contact-lenses?mode=pickup&store=${encodeURIComponent(storeId)}#request-lenses`)
          }
          onRequestSpecialDelivery={(storeId, pin) =>
            navigate(
              `/contact-lenses?store=${encodeURIComponent(storeId)}${pin ? `&pin=${encodeURIComponent(pin)}` : ''}#request-lenses`
            )
          }
        />
      </div>
    </section>
  );
}

export function HomepageContactLensShowcase() {
  const [products, setProducts] = useState<ContactLensProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    contactLensApi
      .listProducts({ sort: 'featured' })
      .then((res) => {
        if (active) setProducts(res.items.slice(0, 4));
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="spx-section bg-[#F8F6EF] border-b border-[#E4E0D5]">
      <div className="spx-shell space-y-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3448F5] font-semibold">
              PRIMARY ONLINE SERVICE · BENGALURU DELIVERY &amp; PICKUP
            </p>
            <h2 className="font-display text-[clamp(1.85rem,3.5vw,3rem)] font-bold tracking-tight leading-[1.06] text-[#151515]">
              Shop Contact Lenses &amp; Care Solutions
            </h2>
            <p className="text-sm sm:text-base text-[#52524E] leading-relaxed">
              Order verified daily, monthly, two-week, toric, multifocal, and coloured lenses online
              with eligible Bengaluru doorstep delivery or free pickup at Kengeri and Mallathalli.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/contact-lenses"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-3 rounded-xl bg-[#3448F5] hover:bg-[#2334D6] text-white text-xs sm:text-sm font-bold transition-colors"
            >
              <span>Shop Contact Lenses</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/contact-lenses#delivery-check"
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-3 rounded-xl bg-white border border-[#151515]/20 hover:border-[#151515] text-[#151515] text-xs sm:text-sm font-bold transition-colors"
            >
              <MapPin className="w-4 h-4 text-[#3448F5]" />
              <span>Check Delivery Area</span>
            </Link>
          </div>
        </div>

        {!loading && products.length > 0 && (
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {products.map((product) => {
              const resolvedImg = resolveContactLensProductImage(product);
              const isRxLens =
                product.productType !== 'solution' && product.productType !== 'accessory';
              return (
                <article
                  key={product.id}
                  className="bg-white border border-[#E4E0D5] hover:border-[#151515]/40 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3 transition-colors"
                >
                  <div className="space-y-3">
                    <Link
                      to={`/contact-lenses/product/${product.slug}`}
                      className="block aspect-[4/3] rounded-xl bg-[#F8F6EF] flex items-center justify-center p-3 overflow-hidden group"
                    >
                      <img
                        src={resolvedImg.url}
                        alt={resolvedImg.alt}
                        width={420}
                        height={315}
                        loading="lazy"
                        decoding="async"
                        className="max-h-full max-w-full object-contain transition-transform duration-200 motion-reduce:transition-none group-hover:scale-105"
                      />
                    </Link>
                    <p className="font-mono text-[11px] text-[#52524E] uppercase">
                      {product.replacementSchedule} · {product.packSize}
                    </p>
                    <h3 className="font-display text-base font-bold text-[#151515] leading-snug">
                      {product.name}
                    </h3>
                  </div>

                  <div className="pt-3 border-t border-[#F2EFE7] flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold text-[#151515]">
                      ₹{Math.round(product.sellingPricePaise / 100).toLocaleString('en-IN')}
                    </span>
                    <Link
                      to={`/contact-lenses/product/${product.slug}`}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#151515] hover:bg-[#3448F5] text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
                    >
                      <span>{isRxLens ? 'Select Options' : 'View Details'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
