export interface FrameShapeItem {
  id: string;
  slug: string;
  name: string;
  shortLabel: string;
  indexLabel: string;
  tagline: string;
  editorialSummary: string;
  materialNote: string;
  image: string;
  alt: string;
  surfaceBg: string;
  cardStageBg: string;
  accentHex: string;
  accentOnDark: string;
  characteristics: [string, string, string];
  stylingSuggestions: [string, string, string];
  suggestedTrialFrameIds: string[];
}

export const FRAME_SHAPES: FrameShapeItem[] = [
  {
    id: 'shape-square',
    slug: 'square',
    name: 'Square',
    shortLabel: 'Square',
    indexLabel: '01',
    tagline: 'Bold and contemporary.',
    editorialSummary:
      'Architectural right angles and generous lens height give square silhouettes unmistakable presence—sharp, composed, and effortlessly current from studio desks to city evenings.',
    materialNote: 'Sculpted Bio-Acetate · Mint & Crystal Inspiration',
    image: '/src/assets/images/frame_mint_crystal_1797092104073.jpg',
    alt: 'Bold contemporary translucent mint and crystal square eyeglasses on a matte stone plinth',
    surfaceBg: '#F4F7EC',
    cardStageBg: '#EBF0E0',
    accentHex: '#3448F5',
    accentOnDark: '#D7F542',
    characteristics: [
      'Structured vertical corners and equalised lens proportions',
      'Confident browline presence that frames the eyes clearly',
      'Clean planar bevels that catch natural studio light',
    ],
    stylingSuggestions: [
      'Frequently chosen to add crisp geometric contrast to softer facial contours',
      'Pairs naturally with tailored shirts, minimalist knitwear, and clean monochromes',
      'Try translucent crystal or muted tones for bold structure without visual heaviness',
    ],
    suggestedTrialFrameIds: ['spx-pulse-screen'],
  },
  {
    id: 'shape-rectangle',
    slug: 'rectangle',
    name: 'Rectangle',
    shortLabel: 'Rectangle',
    indexLabel: '02',
    tagline: 'Clean and sophisticated.',
    editorialSummary:
      'Longer horizontal lines and disciplined proportions make rectangular frames a quiet staple—delivering understated clarity that transitions seamlessly across formal and everyday wardrobes.',
    materialNote: 'Matte Obsidian & Brushed Gunmetal Inspiration',
    image: '/src/assets/images/shape_rectangle_frame_1797135952177.jpg',
    alt: 'Clean architectural matte black and brushed gunmetal rectangular optical frames on travertine',
    surfaceBg: '#F4F3EE',
    cardStageBg: '#E9E6DC',
    accentHex: '#151515',
    accentOnDark: '#D7F542',
    characteristics: [
      'Elongated horizontal silhouette with refined temple geometry',
      'Low-profile rim depth for an uncluttered, composed look',
      'Balanced bridge placement suited to extended daily wear',
    ],
    stylingSuggestions: [
      'Often preferred by wearers who enjoy crisp lines and subtle length across the face',
      'Complements structured blazers, monochrome palettes, and modern office dressing',
      'Matte finishes soften reflections and keep the look calm in bright indoor lighting',
    ],
    suggestedTrialFrameIds: ['spx-aero-titanium'],
  },
  {
    id: 'shape-round',
    slug: 'round',
    name: 'Round',
    shortLabel: 'Round',
    indexLabel: '03',
    tagline: 'Timeless and expressive.',
    editorialSummary:
      'Pure circular geometry rooted in classic art and design studios—softening sharp angles with an approachable, creative character that feels both heritage and fresh.',
    materialNote: 'Brushed Champagne Gold Titanium Inspiration',
    image: '/src/assets/images/frame_gold_titanium_1797092103464.jpg',
    alt: 'Timeless brushed champagne gold titanium round eyeglasses with teal temple tips on ivory stone',
    surfaceBg: '#F9F6EE',
    cardStageBg: '#EFEAE0',
    accentHex: '#3448F5',
    accentOnDark: '#D7F542',
    characteristics: [
      'Continuous circular rims with zero hard exterior corners',
      'Slender wire or sculpted acetate profiles that highlight eye expression',
      'Distinctive arched keyhole or delicate metal nose bridge',
    ],
    stylingSuggestions: [
      'Popular for introducing organic curves alongside angular jawlines or structured features',
      'Works effortlessly with textured linen, creative casual layers, and warm neutral tones',
      'Fine metallic rims feel airy and intellectual; thicker acetate leans artistic and bold',
    ],
    suggestedTrialFrameIds: ['spx-aero-titanium'],
  },
  {
    id: 'shape-cat-eye',
    slug: 'cat-eye',
    name: 'Cat-Eye',
    shortLabel: 'Cat-Eye',
    indexLabel: '04',
    tagline: 'Confident and elegant.',
    editorialSummary:
      'Defined by an unmistakable upward sweep at the outer temples, cat-eye silhouettes bring sculptural lift, editorial poise, and expressive energy to every glance.',
    materialNote: 'High-Gloss Coral Acetate Inspiration',
    image: '/src/assets/images/frame_coral_cateye_1797092102384.jpg',
    alt: 'Confident sculpted coral-red cat-eye optical eyeglasses resting on a round alabaster pedestal',
    surfaceBg: '#FDF1EC',
    cardStageBg: '#F7E3DA',
    accentHex: '#E05324',
    accentOnDark: '#FF794A',
    characteristics: [
      'Swept-up outer temple corners creating an instant visual lift',
      'Tapered lower rim curve for fluid sculptural balance',
      'Expressive browline silhouette that draws focus upward',
    ],
    stylingSuggestions: [
      'A favourite editorial choice for adding poised contour and cheekline emphasis',
      'Elevates simple tees and denim just as easily as festive or evening silhouettes',
      'Deep jewel hues or coral tones make a vibrant focal piece; soft tortoises stay versatile',
    ],
    suggestedTrialFrameIds: ['spx-kinetix-cat'],
  },
  {
    id: 'shape-aviator',
    slug: 'aviator',
    name: 'Aviator',
    shortLabel: 'Aviator',
    indexLabel: '05',
    tagline: 'Iconic and adventurous.',
    editorialSummary:
      'Recognisable anywhere for its signature double bridge and softly contoured teardrop lenses—blending open-road heritage with crisp, lightweight modern eyewear proportions.',
    materialNote: 'Champagne Titanium Double-Bridge Inspiration',
    image: '/src/assets/images/shape_aviator_frame_1797135951030.jpg',
    alt: 'Iconic brushed gold double-bridge aviator optical glasses on a sunlit limestone block',
    surfaceBg: '#FBF3E7',
    cardStageBg: '#F2E5D3',
    accentHex: '#D95D2B',
    accentOnDark: '#FF794A',
    characteristics: [
      'Signature straight top bar paired with an arched lower bridge',
      'Generous teardrop lens field offering wide visual framing',
      'Featherweight metallic construction with adjustable nose pads',
    ],
    stylingSuggestions: [
      'Naturally complements relaxed weekend tailoring, denim jackets, and travel wardrobes',
      'Clear optical aviators bring effortless vintage character to everyday indoor looks',
      'Warm gold tones flatter sunlit palettes; brushed steel creates a cooler technical edge',
    ],
    suggestedTrialFrameIds: ['spx-solaris-04'],
  },
  {
    id: 'shape-geometric',
    slug: 'geometric',
    name: 'Geometric',
    shortLabel: 'Geometric',
    indexLabel: '06',
    tagline: 'Distinctive and experimental.',
    editorialSummary:
      'Chamfered bevels and multi-faceted hexagonal contours turn everyday eyewear into wearable architecture—crafted for thinkers, makers, and anyone who enjoys a bold visual signature.',
    materialNote: 'Electric Cobalt Faceted Bio-Acetate Inspiration',
    image: '/src/assets/images/frame_cobalt_geo_1797092101514.jpg',
    alt: 'Distinctive electric cobalt geometric polygonal acetate frames on a white circular plinth',
    surfaceBg: '#EEF1FF',
    cardStageBg: '#E1E6FF',
    accentHex: '#3448F5',
    accentOnDark: '#D7F542',
    characteristics: [
      'Faceted polygonal crown edges with crisp chamfered transitions',
      'Unexpected angles that feel sculptural from both front and profile',
      'High-impact colour depth that catches directional daylight',
    ],
    stylingSuggestions: [
      'Ideal when you want eyewear to act as the focal conversation piece of your look',
      'Balances clean minimal outfits with an art-gallery graphic edge',
      'Cobalt blue or architectural tortoise highlights the polygonal facet lines best',
    ],
    suggestedTrialFrameIds: ['spx-prism-01'],
  },
  {
    id: 'shape-browline',
    slug: 'browline',
    name: 'Browline',
    shortLabel: 'Browline',
    indexLabel: '07',
    tagline: 'Classic and refined.',
    editorialSummary:
      'Inspired by mid-century clubmaster heritage, browline frames anchor the gaze with a rich sculpted upper rim while keeping the lower silhouette airy in fine polished metal.',
    materialNote: 'Havana Tortoise & Brushed Gold Inspiration',
    image: '/src/assets/images/shape_browline_frame_1797135954414.jpg',
    alt: 'Classic Havana tortoiseshell and brushed gold browline clubmaster eyeglasses on a plaster cylinder',
    surfaceBg: '#F6F3EC',
    cardStageBg: '#EBE5D8',
    accentHex: '#151515',
    accentOnDark: '#D7F542',
    characteristics: [
      'Mixed-material contrast: sculpted acetate brow over fine metal lower rim',
      'Strong upper-face framing that naturally mirrors the brow',
      'Precision rivet accents and adjustable nose-pad comfort',
    ],
    stylingSuggestions: [
      'A timeless bridge between classic heritage tailoring and contemporary smart-casual dress',
      'Adds visual emphasis along the upper third of the face without feeling heavy below',
      'Havana amber paired with warm brushed metal brings rich editorial warmth',
    ],
    suggestedTrialFrameIds: ['spx-solaris-04'],
  },
  {
    id: 'shape-oval',
    slug: 'oval',
    name: 'Oval',
    shortLabel: 'Oval',
    indexLabel: '08',
    tagline: 'Soft and understated.',
    editorialSummary:
      'Smooth elliptical proportions with gently tapered rims create an effortless harmony—subtle, refined, and quietly adaptable to almost any mood or personal rhythm.',
    materialNote: 'Translucent Lavender-Smoke Acetate Inspiration',
    image: '/src/assets/images/shape_oval_frame_1797135953711.jpg',
    alt: 'Soft understated translucent lavender-smoke oval optical frames resting on a matte lilac stone block',
    surfaceBg: '#F3EEFF',
    cardStageBg: '#E7DFFF',
    accentHex: '#3448F5',
    accentOnDark: '#DCD2FF',
    characteristics: [
      'Gently elongated curves with balanced width-to-height proportion',
      'Soft perimeter edges that blend seamlessly with natural features',
      'Lightweight visual footprint ideal for calm, understated styling',
    ],
    stylingSuggestions: [
      'Often selected to soften sharper angles with an easy, unobtrusive silhouette',
      'Translucent lavender, smoke, or pale champagne hues keep the aesthetic airy',
      'Pairs effortlessly with relaxed everyday layers and minimalist jewellery',
    ],
    suggestedTrialFrameIds: ['spx-pulse-screen'],
  },
  {
    id: 'shape-oversized',
    slug: 'oversized',
    name: 'Oversized',
    shortLabel: 'Oversized',
    indexLabel: '09',
    tagline: 'Expressive and fashionable.',
    editorialSummary:
      'Generous sculpted proportions and lush bio-acetate volume transform optical wear into an unapologetic runway statement—delivering expansive lens perspective and unmistakable confidence.',
    materialNote: 'Warm Cognac Tortoise Sculpted Acetate Inspiration',
    image: '/src/assets/images/shape_oversized_frame_1797135954456.jpg',
    alt: 'Expressive oversized glossy cognac tortoiseshell eyewear on a stepped sandstone plinth',
    surfaceBg: '#FDF2E9',
    cardStageBg: '#F5E2D2',
    accentHex: '#D95D2B',
    accentOnDark: '#FF794A',
    characteristics: [
      'Expanded lens aperture with bold, sculpted temple width',
      'Rich acetate thickness showcasing translucent tortoise depth',
      'High-fashion focal balance built for expressive visual presence',
    ],
    stylingSuggestions: [
      'A natural statement piece with monochrome silhouettes, resort layers, or trench tailoring',
      'Try in-store to confirm comfortable cheek clearance and balanced weight across the bridge',
      'Warm cognac and honey tints add editorial glow without overwhelming softer palettes',
    ],
    suggestedTrialFrameIds: ['spx-solaris-04'],
  },
  {
    id: 'shape-rimless',
    slug: 'rimless',
    name: 'Rimless',
    shortLabel: 'Rimless',
    indexLabel: '10',
    tagline: 'Minimal and lightweight.',
    editorialSummary:
      'Stripping eyewear back to pure optical essence—precision-mounted crystal lenses suspended on whisper-light titanium hardware for a barely-there feel and unobstructed clarity.',
    materialNote: 'Featherweight Titanium & Cobalt Temple Inspiration',
    image: '/src/assets/images/shape_rimless_frame_1797135955091.jpg',
    alt: 'Minimal featherweight rimless optical eyeglasses with silver bridge and cobalt titanium temples on white ceramic',
    surfaceBg: '#EDF4FA',
    cardStageBg: '#DFECF6',
    accentHex: '#3448F5',
    accentOnDark: '#D7F542',
    characteristics: [
      'Zero outer lens rim for an open, unobstructed field of view',
      'Precision-drilled lens mounts with slender titanium bridge & temples',
      'Featherweight comfort suited to all-day screen and studio focus',
    ],
    stylingSuggestions: [
      'Ideal for wearers who want optical refinement that lets their natural features lead',
      'Subtle temple colour accents—like matte cobalt—add quiet design detail from the side',
      'Pairs seamlessly with crisp formal attire, active days, and ultra-minimal aesthetics',
    ],
    suggestedTrialFrameIds: ['spx-aero-titanium'],
  },
];
