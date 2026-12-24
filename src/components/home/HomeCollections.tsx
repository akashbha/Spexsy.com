import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { COLLECTIONS } from '../../data/catalogData';
import { ResilientImage } from '../ResilientImage';

export function HomeCollections() {
  return (
    <section className="py-16 lg:py-24 bg-[#F8F6EF]">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
          <div>
            <p className="font-mono text-xs text-[#3448F5] font-semibold uppercase tracking-[0.16em]">
              Explore Collections
            </p>
            <h2 className="mt-2 font-display text-[clamp(2rem,4vw,3.3rem)] font-bold tracking-tight leading-[1.04] text-[#151515] text-balance">
              Six distinct silhouettes. Built for real Indian days.
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-sm font-bold text-[#151515] hover:text-[#3448F5] transition-colors whitespace-nowrap"
          >
            Explore Full Lookbook
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Asymmetric Editorial Grid (2 large lead panels + 4 expressive cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-5 sm:gap-6">
          <Link
            to={`/shop?collection=${COLLECTIONS[0].slug}`}
            className="group sm:col-span-2 lg:col-span-7 relative rounded-2xl overflow-hidden bg-[#ECE9DF] min-h-[320px] sm:min-h-[400px] lg:min-h-[440px] flex flex-col justify-end p-6 sm:p-8"
          >
            <ResilientImage
              src={COLLECTIONS[0].image}
              alt={COLLECTIONS[0].title}
              fallbackTitle={COLLECTIONS[0].title}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/82 via-[#151515]/25 to-transparent" />
            <div className="relative z-10 text-[#F8F6EF] max-w-md">
              <p className="font-mono text-xs text-[#D7F542]">{COLLECTIONS[0].kicker}</p>
              <h3 className="mt-1 font-display text-3xl sm:text-4xl font-bold">
                {COLLECTIONS[0].title}
              </h3>
              <p className="mt-2 text-sm text-white/85">{COLLECTIONS[0].description}</p>
            </div>
          </Link>

          <Link
            to={`/shop?collection=${COLLECTIONS[1].slug}`}
            className="group sm:col-span-2 lg:col-span-5 relative rounded-2xl overflow-hidden bg-[#FF794A] min-h-[320px] sm:min-h-[400px] lg:min-h-[440px] flex flex-col justify-end p-6 sm:p-8"
          >
            <ResilientImage
              src={COLLECTIONS[1].image}
              alt={COLLECTIONS[1].title}
              fallbackTitle={COLLECTIONS[1].title}
              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#151515]/82 via-[#151515]/25 to-transparent" />
            <div className="relative z-10 text-[#F8F6EF]">
              <p className="font-mono text-xs text-[#FF794A]">{COLLECTIONS[1].kicker}</p>
              <h3 className="mt-1 font-display text-3xl font-bold">
                {COLLECTIONS[1].title}
              </h3>
              <p className="mt-2 text-sm text-white/85">{COLLECTIONS[1].description}</p>
            </div>
          </Link>

          {COLLECTIONS.slice(2).map((col) => (
            <Link
              key={col.slug}
              to={`/shop?collection=${col.slug}`}
              className="group lg:col-span-3 rounded-2xl overflow-hidden border border-[#E4E0D5] flex flex-col justify-between transition-transform duration-200 hover:-translate-y-1"
              style={{ backgroundColor: col.accentBg, color: col.accentText }}
            >
              <div className="aspect-[4/3] overflow-hidden bg-black/5">
                <ResilientImage
                  src={col.image}
                  alt={col.title}
                  fallbackTitle={col.title}
                  className="w-full h-full object-cover transition-transform duration-400 group-hover:scale-105"
                />
              </div>
              <div className="p-5 flex flex-col justify-between flex-1">
                <div>
                  <p className="font-mono text-[11px] opacity-75">{col.kicker}</p>
                  <h3 className="mt-1 font-display text-xl font-bold">{col.title}</h3>
                  <p className="mt-1.5 text-xs opacity-85 leading-relaxed">
                    {col.description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold">
                  Explore
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
