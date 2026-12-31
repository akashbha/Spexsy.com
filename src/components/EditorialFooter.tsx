import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { SITE_CONFIG } from '../config/siteConfig';
import { useSpexsy } from '../context/SpexsyContext';
import { SpexsyLogo } from './SpexsyLogo';

export function EditorialFooter() {
  const { studios } = useSpexsy();

  return (
    <footer className="bg-[#151515] text-[#F8F6EF] border-t border-white/10">
      <div className="spx-shell pt-14 sm:pt-16 pb-10">
        {/* Top Links Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 sm:gap-10 pb-12 sm:pb-14 border-b border-white/12">
          <div className="sm:col-span-2 lg:col-span-4 space-y-4">
            <SpexsyLogo
              variant="full"
              theme="dark"
              size="footer"
              animated
              trigger="inView"
              showTagline
            />
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-balance">
              Your vision. Your style. Your SPEXSY.
            </h2>
            <p className="text-sm text-white/65 max-w-sm leading-relaxed">
              <Link to="/" className="underline underline-offset-4">www.spexsy.in</Link> is the official website of SPEXSY Bengaluru. Visit our optical stores in Kengeri and Mallathalli, Karnataka, India.
            </p>
            <a
              href={`mailto:${SITE_CONFIG.supportEmail}`}
              className="inline-block mt-3 text-xs text-white/75 hover:text-[#D7F542] underline underline-offset-4"
            >
              {SITE_CONFIG.supportEmail}
            </a>
          </div>

          <div className="lg:col-span-2 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/55">
              Optical Services
            </p>
            <ul className="space-y-2 text-sm text-white/85">
              <li><Link to="/services" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">All Optical Services</Link></li>
              <li><Link to="/contact-lenses/home-delivery" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Lens Home Delivery</Link></li>
              <li><Link to="/stores" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Store Locator</Link></li>
              <li><Link to="/learn" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Eyewear Guides</Link></li>
              <li><Link to="/frame-finder" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Find Your Frame</Link></li>
              <li><Link to="/quiz" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Vision Profile Quiz</Link></li>
              <li><Link to="/lens-finder" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">What’s My Lens?</Link></li>
              <li><Link to="/lens-lab" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">SPEXSY Lens Lab</Link></li>
              <li><Link to="/book" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Book Eye Checkup</Link></li>
              <li><Link to="/prescriptions" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Submit Prescription</Link></li>
              <li><Link to="/repairs" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Track Repair</Link></li>
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/55">
              Eye Care &amp; Membership
            </p>
            <ul className="space-y-2 text-sm text-white/85">
              <li><Link to="/care?tab=companion" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Care Companion</Link></li>
              <li><Link to="/care?tab=tracker" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Frame Care Tracker</Link></li>
              <li><Link to="/care?tab=timer" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">20-20-20 Timer</Link></li>
              <li><Link to="/care?tab=simulators" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">SPEXSY Vision Lab</Link></li>
              <li><Link to="/challenges" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Weekly Challenges</Link></li>
              <li><Link to="/reminders" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Eye-Care Reminders</Link></li>
              <li><Link to="/account" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">My Account &amp; Rewards</Link></li>
              <li><Link to="/referrals" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Refer a Friend</Link></li>
              <li><Link to="/feedback" className="hover:text-[#D7F542] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D7F542] rounded transition-colors">Post-Visit Feedback</Link></li>
            </ul>
          </div>

          <div className="sm:col-span-2 lg:col-span-3 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-white/55">
              Bengaluru Studios
            </p>
            <ul className="space-y-3 text-sm text-white/85">
              {studios.map((s) => (
                <li key={s.id}>
                  <Link
                    to={`/stores/${s.slug}`}
                    className="inline-flex items-center gap-1.5 font-semibold hover:text-[#D7F542] transition-colors"
                  >
                    {s.name}
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                  <p className="text-xs text-white/55 mt-0.5">{s.addressText}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <nav className="flex flex-wrap gap-x-5 gap-y-2 py-6 text-sm text-white/85" aria-label="Collections and company">{Object.entries({"/shop":"Eyewear Lookbook","/eyeglasses":"Eyeglasses","/sunglasses":"Sunglasses","/computer-glasses":"Computer glasses","/kids-eyewear":"Kids’ eyewear","/contact-lenses":"Contact lenses","/contact-lenses/home-delivery":"Lens Delivery","/services":"Services","/eye-care":"Eye Care","/about":"About","/frame-repair":"Frame repair","/contact":"Contact"}).map(([url,label])=><Link key={url} to={url} className="hover:text-[#D7F542] transition-colors py-1">{label}</Link>)}</nav>
        {/* Creative Oversized Geometric SVG Path Wordmark */}
        <div className="py-8 sm:py-12 overflow-x-clip">
          <div aria-hidden="true" className="w-full max-w-[1280px] mx-auto px-1">
            <SpexsyLogo
              variant="wordmark"
              theme="dark"
              size="custom"
              className="w-full [&_svg]:w-full [&_svg]:h-auto opacity-95"
              ariaLabel="SPEXSY"
            />
          </div>
        </div>

        {/* Legal & Customer Shortcuts (bottom padded to clear floating studio desk button) */}
        <div className="pt-6 pb-10 sm:pb-4 border-t border-white/12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/65">
          <p className="text-center sm:text-left">
            © {new Date().getFullYear()} SPEXSY — Beyond Vision. Bengaluru studios in Kengeri &amp; Mallathalli. Check your account for appointment confirmation.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-5 shrink-0 pr-0 sm:pr-20">
            {([['Privacy policy', SITE_CONFIG.privacyUrl], ['Terms of use', SITE_CONFIG.termsUrl]] as const).map(([label, url]) => (
              <a key={label} className="min-h-[44px] inline-flex items-center hover:text-white underline"
                href={url && /^(https:\/\/|\/(?!\/))/.test(url)
                  ? url : 'mailto:' + SITE_CONFIG.supportEmail + '?subject=' + encodeURIComponent('Request ' + label)}>
                {url && /^(https:\/\/|\/(?!\/))/.test(url) ? label : 'Request ' + label.toLowerCase() + ' by email'}
              </a>
            ))}
            <Link to="/wishlist" className="min-h-[44px] inline-flex items-center hover:text-[#F8F6EF] transition-colors">
              Saved Frames
            </Link>
            <Link to="/stores" className="min-h-[44px] inline-flex items-center hover:text-[#D7F542] transition-colors font-medium">
              Bengaluru Studios
            </Link>
            <Link to="/book" className="min-h-[44px] inline-flex items-center hover:text-[#D7F542] transition-colors font-medium">
              Book Eye Checkup
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
