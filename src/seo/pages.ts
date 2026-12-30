import { ASSETS, INITIAL_SAMPLE_PRODUCTS } from '../data/catalogData';
import { stores, STUDIO_SERVICES } from '../data/storesData';
import { branchQuestions } from './questions';
import { topics } from './content';

export const origin = 'https://www.spexsy.in';
export const privatePaths = [
  '/dashboard',
  '/admin',
];
type Page = { title: string; description: string; image?: string; index: boolean; parent?: string };
export const pages: Record<string, Page> = {};
function add(
  path: string,
  title: string,
  description: string,
  index = true,
  image?: string,
  parent?: string,
) {
  if (pages[path] || !/^\/[a-z0-9/-]*$/.test(path)) throw Error('Invalid route ' + path);
  pages[path] = { title, description, index, image, parent };
}
add(
  '/',
  'Contact Lens Home Delivery & Optical Studios in Bengaluru | SPEXSY',
  'Order daily, bi-weekly, monthly, toric and coloured contact lenses with Bengaluru home delivery around Kengeri and Mallathalli or free store pickup. Explore eyeglasses and sunglasses in store.',
);
add(
  '/shop',
  'In-Store Eyewear Lookbook | SPEXSY Bengaluru',
  'Explore eyeglasses, sunglasses, computer eyewear and kids frames to try in person at SPEXSY Kengeri and Mallathalli, Bengaluru.',
);
add(
  '/book',
  'Book an Eye Checkup in Bengaluru | SPEXSY',
  'Book an eye checkup, contact lens fitting or in-store frame trial at SPEXSY Kengeri or Mallathalli.',
);
add(
  '/contact-lenses',
  'Contact Lenses & Home Delivery in Bengaluru | SPEXSY',
  'Shop daily, monthly, bi-weekly, toric, multifocal and coloured contact lenses with home delivery in eligible Bengaluru areas or store pickup at Kengeri and Mallathalli.',
);
add(
  '/contact-lenses/home-delivery',
  'Contact Lens Home Delivery Near Kengeri & Mallathalli | SPEXSY',
  'Check local Bengaluru home delivery eligibility by PIN code, landmark or GPS around SPEXSY Kengeri and Mallathalli, view active branch radius rules, or choose free store pickup.',
  true,
  '/images/temporary/contact-lenses/daily-clear-30-pack.webp',
  '/contact-lenses',
);
add(
  '/services',
  'Optical Services, Eye Examinations & Frame Repairs | SPEXSY',
  'Explore eye checkups, frame fitting, prescription lens consultations, contact lens trials and eyewear repairs at SPEXSY Kengeri and Mallathalli, Bengaluru.',
);
add(
  '/stores',
  'Find a SPEXSY Optical Shop Near You in Bengaluru',
  'Find your nearest SPEXSY optical store in Kengeri (near Hoysala Circle) or Mallathalli (NGEF Layout), Bengaluru. Check opening hours, call or get directions.',
  stores.length > 0,
);
add(
  '/eye-care',
  'Eye Care & Optical Services | SPEXSY Bengaluru',
  'Explore eye checkups, frame adjustments and prescription support. Learn how to prepare for an optical visit.',
);
add(
  '/learn',
  'Eyewear Guides & Lens Knowledge Centre | SPEXSY',
  'Find practical guides to fitting spectacles, choosing lenses, comparing coatings and looking after your glasses.',
);
add(
  '/frame-finder',
  'Frame Finder for Your Face Shape | SPEXSY',
  'Compare silhouettes for your face shape, style and fit preferences with the interactive SPEXSY Frame Finder.',
);
add(
  '/lens-lab',
  'Lens Lab | Compare Tints & Coatings | SPEXSY',
  'See an illustrative comparison of polarised, tinted and photochromic lenses in different settings.',
);
add(
  '/lens-finder',
  'Which Lenses Suit My Routine? | SPEXSY',
  'Explore lens options for desk work, travel and outdoor time with a guided questionnaire.',
);
add(
  '/quiz',
  'Eyewear Style & Vision Profile Quiz | SPEXSY',
  'Build a personal eyewear shortlist using your style choices, daily activities and frame preferences.',
);
add(
  '/care',
  'Frame Care & Eye Break Timer | SPEXSY',
  'Use a screen break timer, explore frame maintenance and find practical care tools.',
  false,
);
add(
  '/wishlist',
  'Saved Frames & Trial Shortlist | SPEXSY',
  'Review your saved SPEXSY frames, compare eyewear specifications side by side, and carry your shortlist to a Bengaluru studio.',
  false,
  undefined,
  '/shop',
);
add(
  '/repairs',
  'Track Eyewear Repair | SPEXSY Bengaluru',
  'Check the progress of an active eyewear adjustment or repair using your SPEXSY studio reference code.',
  false,
  undefined,
  '/frame-repair',
);
add(
  '/feedback',
  'Studio Visit Feedback | SPEXSY Bengaluru',
  'Share feedback from your recent visit to SPEXSY Kengeri or Mallathalli and request a studio follow-up if needed.',
  false,
  undefined,
  '/stores',
);
add(
  '/challenges',
  'Weekly Eye-Care Habits | SPEXSY',
  'Track daily optical care habits and 20-20-20 screen breaks to keep eyewear clean and balanced.',
  false,
  undefined,
  '/eye-care',
);
add('/cart', 'Contact Lens Cart | SPEXSY', 'Sign in to review your contact lens cart.', false);
add('/checkout', 'Contact Lens Checkout | SPEXSY', 'Sign in to review delivery or store pickup.', false);
add(
  '/account',
  'Member Account & Benefits | SPEXSY',
  'Sign in or create a SPEXSY member profile to manage saved styles, visit preferences, and studio requests.',
  false,
);
add(
  '/rewards/wallet',
  'SPEXSY Coins Rewards Wallet | SPEXSY',
  'View how SPEXSY Coins work in-store at Kengeri and Mallathalli, or sign in to check your member balance.',
  false,
  undefined,
  '/account',
);
add(
  '/referrals',
  'Refer a Friend | SPEXSY Rewards',
  'Sign in to view referral program rules and share SPEXSY with friends in Bengaluru.',
  false,
  undefined,
  '/account',
);
add(
  '/prescriptions',
  'Prescription Upload & Records | SPEXSY',
  'Sign in to submit or review eyewear prescriptions for in-store verification with a SPEXSY optician.',
  false,
  undefined,
  '/account',
);
add(
  '/reminders',
  'Eye-Care Visit Reminders | SPEXSY',
  'Sign in to manage personal opt-in eye-care reminder dates and communication preferences.',
  false,
  undefined,
  '/account',
);
for (const [path, t] of Object.entries(topics))
  add(
    path,
    t.title + ' | SPEXSY',
    t.summary,
    true,
    ASSETS[t.image],
    t.article ? '/learn' : path === '/about' || path === '/contact' ? undefined : '/shop',
  );
for (const p of INITIAL_SAMPLE_PRODUCTS)
  add(
    '/product/' + p.slug,
    p.name + ' · ' + p.shape + ' ' + p.category + ' | SPEXSY',
    [
      p.variants[0].name,
      p.material,
      p.weightGrams + ' g',
      p.fitSize + ' fit',
      Object.values(p.dimensions).join('–') + ' mm',
    ].join(' · ') +
      '. ' +
      p.subtitle,
    !p.isSampleProduct,
    p.variants[0].image,
    '/shop',
  );
for (const s of stores) {
  if (
    !s.streetAddress ||
    !/^\d{6}$/.test(s.postalCode) ||
    !/^\+91\d{10}$/.test(s.phone) ||
    !s.googleMapsUrl.startsWith('https://') ||
    !s.description ||
    !Number.isFinite(s.latitude) ||
    !Number.isFinite(s.longitude) ||
    Math.abs(s.latitude) > 90 ||
    Math.abs(s.longitude) > 180
  )
    throw Error('Incomplete store ' + s.storeId);
  add(
    '/stores/' + s.slug,
    'Optical Shop in ' + s.locality + ', ' + s.city + ' | SPEXSY',
    s.description,
    true,
    s.images[0],
    '/stores',
  );
}
export function crumbs(path: string) {
  const parent = pages[path]?.parent;
  return ['/', ...(parent ? [parent] : []), ...(path === '/' ? [] : [path])].map((url) => ({
    url,
    name: url === '/' ? 'Home' : pages[url]?.title.split(' | ')[0] || 'SPEXSY',
  }));
}
export function metadata(path: string, filter = false) {
  const page = pages[path];
  const isDynamicContactLens = path.startsWith('/contact-lenses/product/');
  const url = origin + path;
  const title =
    page?.title ??
    (isDynamicContactLens
      ? 'Contact Lens Product | SPEXSY'
      : privatePaths.includes(path)
        ? 'Private area | SPEXSY'
        : 'Page not found | SPEXSY');
  const description =
    page?.description ??
    (isDynamicContactLens
      ? 'View SPEXSY contact lens specifications, pack options, and Bengaluru store pickup or local delivery details.'
      : 'Return to SPEXSY eyewear discovery.');
  const image = new URL(page?.image || '/og-spexsy-brand.png', origin).href;
  const org = { '@id': origin + '/#organization' };
  const s = stores.find((store) => path === '/stores/' + store.slug);
  const serviceDescriptions: Record<string, { name: string; serviceType: string; description: string }> = {
    '/eyeglasses': {
      name: 'Prescription Eyeglasses & Spectacle Fitting',
      serviceType: 'Optical Eyewear & Prescription Fitting',
      description: 'In-store prescription spectacles, frame sizing and bridge calibration at SPEXSY Kengeri and Mallathalli.',
    },
    '/sunglasses': {
      name: 'Sunglasses & Cooling Glasses',
      serviceType: 'Sunglasses & Prescription Sun Lenses',
      description: 'Outdoor, polarised and prescription sunglasses available to explore and fit at SPEXSY Bengaluru stores.',
    },
    '/computer-glasses': {
      name: 'Computer Glasses & Screen Lens Fitting',
      serviceType: 'Computer & Desk Eyewear Consultation',
      description: 'Lightweight frames and anti-reflective lens consultations tailored to desk and study distances in Bengaluru.',
    },
    '/kids-eyewear': {
      name: 'Children’s Spectacles & Junior Frame Fitting',
      serviceType: 'Kids Eyewear & Growth Adjustments',
      description: 'Flexible TR-90 frames and guided sizing for children at SPEXSY Kengeri and Mallathalli.',
    },
    '/contact-lenses': {
      name: 'Contact Lenses, Fitting & Local Fulfilment',
      serviceType: 'Contact Lens Consultation & Local Delivery',
      description: 'Daily, bi-weekly, monthly, toric, multifocal and coloured contact lenses with store pickup and radius-checked local delivery in Bengaluru.',
    },
    '/contact-lenses/home-delivery': {
      name: 'Local Contact Lens Home Delivery in Bengaluru',
      serviceType: 'Contact Lens Home Delivery & Store Pickup',
      description: 'Address and PIN-verified local doorstep contact lens delivery near SPEXSY Kengeri and Mallathalli plus free in-store pickup.',
    },
    '/services': {
      name: 'SPEXSY Optical Care, Examinations & Frame Repair',
      serviceType: 'Optometry, Frame Fitting & Eyewear Maintenance',
      description: 'In-studio eye checkups, frame fitting, lens consultations, contact lens trials and eyewear repair across Bengaluru.',
    },
    '/book': {
      name: 'In-Store Eye Checkup & Frame Trial Appointments',
      serviceType: 'Eye Checkup & Optical Consultation',
      description: 'Request an eye checkup, contact lens consultation, frame trial or repair assessment at SPEXSY Kengeri or Mallathalli.',
    },
    '/frame-repair': {
      name: 'Spectacle Frame Repair & Alignment',
      serviceType: 'Eyewear Repair & Adjustment',
      description: 'Hinge screw replacement, nose-pad tuning and frame alignment assessment at SPEXSY Bengaluru stores.',
    },
  };
  const pageService = serviceDescriptions[path];
  const graph: object[] = [
    {
      ...org,
      '@type': 'Organization',
      name: 'SPEXSY',
      slogan: 'Beyond Vision',
      description: 'Eyewear and optical stores in Kengeri and Mallathalli, Bengaluru, Karnataka, India.',
      email: 'spexsy.support@gmail.com',
      areaServed: { '@type': 'City', name: 'Bengaluru' },
      department: path === '/' || path === '/about' || path === '/stores'
        ? stores.map(store => ({
            '@type': 'Optician',
            '@id': origin + '/#' + store.storeId,
            name: store.storeName,
            url: origin + '/stores/' + store.slug,
            telephone: store.phone,
            hasMap: store.googleMapsUrl,
            address: {
              '@type': 'PostalAddress',
              streetAddress: store.streetAddress + ', ' + store.locality,
              addressLocality: store.city,
              addressRegion: store.state,
              postalCode: store.postalCode || undefined,
              addressCountry: 'IN',
            },
          }))
        : undefined,
      url: origin + '/',
      logo: origin + '/brand/spexsy-logo.png',
    },
    {
      '@type': 'WebSite',
      '@id': origin + '/#website',
      name: 'SPEXSY',
      alternateName: ['SPEXSY Bengaluru', 'SPEXSY Opticals', 'spexsy.in'],
      url: origin + '/',
      publisher: org,
      inLanguage: 'en-IN',
    },
    {
      '@type': 'WebPage',
      '@id': url + '#page',
      about: path === '/' || path === '/about' ? org : undefined,
      mainEntity: s ? { '@id': origin + '/#' + s.storeId } : undefined,
      url,
      name: title,
      description,
      isPartOf: { '@id': origin + '/#website' },
      inLanguage: 'en-IN',
    },
  ];
  if (pageService)
    graph.push({
      '@type': 'Service',
      '@id': url + '#service',
      name: pageService.name,
      serviceType: pageService.serviceType,
      description: pageService.description,
      provider: org,
      areaServed: { '@type': 'City', name: 'Bengaluru' },
      url,
    });
  if (page && path !== '/')
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs(path).map(({ url, name }, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name,
        item: origin + url,
      })),
    });
  const t = topics[path];
  if (t?.article)
    graph.push({
      '@type': 'Article',
      headline: t.title,
      description,
      image,
      mainEntityOfPage: url,
      author: org,
      publisher: org,
      datePublished: published,
      dateModified: published,
    });
  const p = INITIAL_SAMPLE_PRODUCTS.find((p) => path === '/product/' + p.slug);
  if (p && !p.isSampleProduct)
    graph.push({
      '@type': 'Product',
      name: p.name,
      url,
      image: p.variants.map((v) => origin + v.image),
      description: p.description,
      color: p.variants.map((v) => v.name),
      material: p.material,
      size: p.fitSize,
      weight: { '@type': 'QuantitativeValue', value: p.weightGrams, unitCode: 'GRM' },
      brand: { '@type': 'Brand', name: 'SPEXSY' },
    });
  if (s)
    graph.push({
      '@type': 'FAQPage',
      mainEntity: branchQuestions(s).map(([name, text]) => ({
        '@type': 'Question',
        name,
        acceptedAnswer: { '@type': 'Answer', text },
      })),
    });
  if (s)
    graph.push({
      '@type': 'Optician',
      '@id': origin + '/#' + s.storeId,
      branchCode: s.storeId,
      name: s.storeName,
      description: s.description,
      url,
      parentOrganization: org,
      image: s.images.length ? s.images.map((i) => new URL(i, origin).href) : undefined,
      telephone: s.phone,
      email: s.email,
      hasMap: s.googleMapsUrl,
      sameAs: s.googleMapsUrl,
      areaServed: [
        { '@type': 'Place', name: s.locality + ', ' + s.city },
        { '@type': 'City', name: s.city },
      ],
      address: {
        '@type': 'PostalAddress',
        streetAddress: s.streetAddress + ', ' + s.locality,
        addressLocality: s.city,
        addressRegion: s.state,
        postalCode: s.postalCode || undefined,
        addressCountry: 'IN',
      },
      geo: { '@type': 'GeoCoordinates', latitude: s.latitude, longitude: s.longitude },
      openingHoursSpecification: s.openingHours?.map((h) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: 'https://schema.org/' + h.day,
        opens: h.opens,
        closes: h.closes,
      })),
      makesOffer: STUDIO_SERVICES.filter((v) => s.services.includes(v.id)).map((v) => ({
        '@type': 'Offer',
        itemOffered: { '@type': 'Service', name: v.name },
      })),
    });
  const tags: Record<string, string> = {
    description,
    robots: page?.index && !filter ? 'index,follow,max-image-preview:large' : 'noindex,follow',
    'og:title': title,
    'og:description': description,
    'og:image': image,
    'og:site_name': 'SPEXSY',
    'og:type': t?.article ? 'article' : 'website',
    'og:locale': 'en_IN',
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
  };
  if (page) tags['og:url'] = url;
  return {
    title,
    tags,
    canonical: page ? url : '',
    json: page
      ? JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c')
      : '',
  };
}
export const published = '2026-12-27T21:50:00+05:30';
