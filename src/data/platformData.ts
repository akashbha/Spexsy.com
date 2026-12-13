import { ASSETS } from './catalogData';
import {
  CareActivityLog,
  CareTaskItem,
  ChallengeTask,
  CoinWalletState,
  ContactLensRequest,
  CustomerMembership,
  EyeCareReminder,
  FrameRequest,
  PrescriptionSubmission,
  ReferralEntry,
  RewardConfig,
  StaffAuditEntry,
  TrackedRepair,
  VisitFeedback,
  WelcomeVoucher,
} from '../types/platform';
import { getOffsetIstDateKey } from '../services/spexsyPlatformAdapter';

// ---------------------------------------------------------------------------
// Feature 01 — Bengaluru Store Map Coordinates (Illustrative relative layout)
// ---------------------------------------------------------------------------
export const STORE_MAP_META: Record<
  string,
  {
    xPct: number;
    yPct: number;
    landmarkHint: string;
    supportsRepair: boolean;
    supportsEyeCheckup: boolean;
    directionsQuery: string;
  }
> = {
  'spexsy-kengeri': {
    xPct: 28,
    yPct: 68,
    landmarkHint: 'Southwest Bengaluru · Mysore Road Corridor (Provisional pin)',
    supportsRepair: true,
    supportsEyeCheckup: true,
    directionsQuery: 'Kengeri, Bengaluru, Karnataka',
  },
  'spexsy-mallathalli': {
    xPct: 54,
    yPct: 38,
    landmarkHint: 'West Bengaluru · Nagarbhavi / Mallathalli Ring (Provisional pin)',
    supportsRepair: true,
    supportsEyeCheckup: true,
    directionsQuery: 'Mallathalli, Bengaluru, Karnataka',
  },
};

// ---------------------------------------------------------------------------
// Feature 02 — Lens Knowledge Centre (/learn)
// ---------------------------------------------------------------------------
export interface LearnModule {
  id: string;
  category: 'Lens Types' | 'Lens Coatings' | 'Eyewear Maintenance' | 'Cleaning & Hygiene';
  kicker: string;
  title: string;
  summary: string;
  visualAccent: string;
  image: string;
  keyTakeaways: string[];
  studioTip: string;
  videoPreview: {
    duration: string;
    chapters: string[];
  };
}

export const LEARN_MODULES: LearnModule[] = [
  {
    id: 'single-vision-vs-progressive',
    category: 'Lens Types',
    kicker: 'OPTICAL GEOMETRY',
    title: 'Single Vision, Bifocal & Progressive Lenses Explained',
    summary:
      'Understand how different optical zones support distance viewing, reading comfort, and seamless transitions across daily tasks.',
    visualAccent: '#3448F5',
    image: ASSETS.lensIndoor,
    keyTakeaways: [
      'Single vision lenses provide one uniform optical power across the full lens surface for either distance or near tasks.',
      'Progressive lenses blend distance, intermediate (screen), and near zones without a visible dividing line.',
      'Your optometrist checks posture, frame tilt, and pupil height in-store before recommending a lens geometry.',
    ],
    studioTip:
      'Bring your everyday work device distance measurements (e.g., laptop vs desktop) to your SPEXSY studio consultation.',
    videoPreview: {
      duration: '02:15 Interactive Walkthrough',
      chapters: ['How light focuses through a lens', 'Comparing viewing corridors', 'Why frame fit affects progressive comfort'],
    },
  },
  {
    id: 'photochromic-and-polarised',
    category: 'Lens Types',
    kicker: 'OUTDOOR & COMMUTE',
    title: 'Photochromic Adaptive vs Polarised Sun Lenses',
    summary:
      'Compare UV-reactive everyday lenses that darken outdoors against dedicated polarised sun filters built for bright horizontal glare.',
    visualAccent: '#D7F542',
    image: ASSETS.lensOutdoor,
    keyTakeaways: [
      'Photochromic lenses stay clear indoors and darken progressively when exposed to outdoor UV light.',
      'Polarised sun lenses incorporate a directional filter that reduces harsh reflections off wet roads, water, and windscreens.',
      'Inside cars, standard UV-blocking windshields limit how dark classic photochromic lenses become—ask our optician about driving options.',
    ],
    studioTip:
      'Try the interactive SPEXSY Vision Lab simulator to compare glare and adaptive transitions before your visit.',
    videoPreview: {
      duration: '01:50 Visual Demo',
      chapters: ['UV activation outdoors', 'How horizontal road glare forms', 'Choosing between one pair or two'],
    },
  },
  {
    id: 'anti-reflective-coatings',
    category: 'Lens Coatings',
    kicker: 'SURFACE SCIENCE',
    title: 'Anti-Reflective, Hydrophobic & Scratch-Resistant Layers',
    summary:
      'Explore the microscopic multi-layer stack applied to modern optical lenses to reduce surface reflections, dust cling, and smudges.',
    visualAccent: '#DCD2FF',
    image: ASSETS.macroAcetate,
    keyTakeaways: [
      'Anti-reflective (AR) layers allow more light through the lens and cut distracting mirror-like reflections on video calls and night roads.',
      'Hydrophobic & oleophobic top coats encourage water droplets and skin oils to bead away for faster cleaning.',
      'Hard coats strengthen everyday durability against minor dust abrasion—though lenses still need proper microfibre care.',
    ],
    studioTip:
      'Never use household ammonia or acetone glass cleaners—they can degrade anti-reflective coating stacks over time.',
    videoPreview: {
      duration: '02:30 Coating Breakdown',
      chapters: ['Base lens substrate', 'Hard-coat scratch barrier', 'Multi-layer AR & smudge shield'],
    },
  },
  {
    id: 'blue-light-and-screen-comfort',
    category: 'Lens Coatings',
    kicker: 'DIGITAL HABITS',
    title: 'Screen Comfort Coatings & Balanced Desk Ergonomics',
    summary:
      'A clear, honest guide to what anti-reflective and subtle digital-comfort filters do—and why lighting and breaks matter equally.',
    visualAccent: '#FF794A',
    image: ASSETS.kidsComputer,
    keyTakeaways: [
      'Screen comfort coatings pair anti-reflective clarity with mild high-energy visible light filtering to soften harsh LED glare.',
      'Lens coatings alone do not replace blinking frequently, keeping screens at arm’s length, or following the 20-20-20 habit.',
      'Discuss your true evening screen hours during your SPEXSY eye checkup for balanced optical advice.',
    ],
    studioTip:
      'Pair your lenses with our built-in 20-20-20 Timer in the Care Hub for steady workday comfort.',
    videoPreview: {
      duration: '01:45 Ergonomic Guide',
      chapters: ['Overhead glare vs monitor position', 'Subtle warm tint vs clear AR', 'Daily break rhythm'],
    },
  },
  {
    id: 'acetate-titanium-care',
    category: 'Eyewear Maintenance',
    kicker: 'FRAME LONGEVITY',
    title: 'Caring for Bio-Acetate & Beta-Titanium Frames',
    summary:
      'Protect frame alignment, hinge tension, and polished acetate lustre across Bengaluru humidity and travel.',
    visualAccent: '#D7F542',
    image: ASSETS.goldTitanium,
    keyTakeaways: [
      'Always use both hands when putting on or removing frames to keep temple hinges symmetric.',
      'Avoid resting glasses on top of your head or leaving bio-acetate frames on hot car dashboards where heat can warp fit.',
      'Drop into Kengeri or Mallathalli for complimentary periodic screw tightening and nose-pad tuning.',
    ],
    studioTip:
      'Log your frame checks inside the Frame Care Tracker to remember when your screws or nose pads were last adjusted.',
    videoPreview: {
      duration: '01:35 Workshop Care',
      chapters: ['Two-hand removal technique', 'Heat & car dashboard warning', 'When to visit a studio for adjustment'],
    },
  },
  {
    id: 'lens-cleaning-hygiene',
    category: 'Cleaning & Hygiene',
    kicker: 'DAILY RITUAL',
    title: 'The 3-Step Scratch-Free Lens Cleaning Ritual',
    summary:
      'Why dry shirt-wiping causes micro-scratches and how a 20-second rinse keeps coatings crystal clear for years.',
    visualAccent: '#3448F5',
    image: ASSETS.mintCrystal,
    keyTakeaways: [
      'Step 1: Rinse lenses gently under lukewarm tap water to float away microscopic dust grit before touching the surface.',
      'Step 2: Apply a lens-safe optical spray (or one drop of mild lotion-free dish soap) and massage gently around nose pads.',
      'Step 3: Pat dry using a clean, freshly washed microfibre cloth—never paper towels, tissues, or rough cotton shirts.',
    ],
    studioTip:
      'Wash your microfibre pouch weekly with mild soap and air dry—dirty cloths transfer trapped grit back onto lenses.',
    videoPreview: {
      duration: '01:20 Cleaning Ritual',
      chapters: ['Lukewarm water pre-rinse', 'Cleaning nose pads & bridges', 'Proper microfibre drying'],
    },
  },
];

// ---------------------------------------------------------------------------
// Feature 04 — Verified SPEXSY Lens Options (/lens-finder)
// ---------------------------------------------------------------------------
export interface VerifiedLensOption {
  id: string;
  name: string;
  category: string;
  tagline: string;
  bestFor: string[];
  characteristics: {
    glareControl: number; // 1-5 illustrative rating
    indoorClarity: number;
    outdoorAdaptability: number;
    uvProtection: number;
  };
  idealWhen: string;
  accentHex: string;
}

export const VERIFIED_LENS_OPTIONS: VerifiedLensOption[] = [
  {
    id: 'spexsy-clear-ar',
    name: 'Clear Multi-Coat Anti-Reflective',
    category: 'Everyday Optical',
    tagline: 'Crisp everyday transparency with multi-layer reflection reduction.',
    bestFor: ['Daily reading & office', 'Students & meetings', 'Night driving reflection comfort'],
    characteristics: { glareControl: 3, indoorClarity: 5, outdoorAdaptability: 2, uvProtection: 4 },
    idealWhen: 'You spend most of your day indoors, want natural true colour, and dislike reflections in photos or overhead lights.',
    accentHex: '#3448F5',
  },
  {
    id: 'spexsy-screen-comfort',
    name: 'Digital Screen Comfort Lens',
    category: 'Screen & Study',
    tagline: 'Anti-reflective clarity tuned for prolonged monitor, tablet, and smartphone hours.',
    bestFor: ['6+ hours daily screens', 'Late-evening desk work', 'Designers, coders & students'],
    characteristics: { glareControl: 4, indoorClarity: 5, outdoorAdaptability: 2, uvProtection: 4 },
    idealWhen: 'Long laptop and phone sessions dominate your routine and you want calm indoor contrast with anti-smudge coating.',
    accentHex: '#FF794A',
  },
  {
    id: 'spexsy-photochromic',
    name: 'Photochromic Adaptive Lens',
    category: 'Indoor-to-Outdoor',
    tagline: 'Clear inside your workspace, automatically shading outdoors in UV sunlight.',
    bestFor: ['Mixed indoor/outdoor days', 'Walking & errands', 'One-pair convenience'],
    characteristics: { glareControl: 4, indoorClarity: 4, outdoorAdaptability: 5, uvProtection: 5 },
    idealWhen: 'You frequently move between indoor studios and sunny Bengaluru streets and prefer not carrying a second sun pair.',
    accentHex: '#D7F542',
  },
  {
    id: 'spexsy-polarised-sun',
    name: 'Polarised Sun Lens',
    category: 'Outdoor & Commute',
    tagline: 'Directional glare filter built for bright roads, highways, and sunny travel.',
    bestFor: ['Daytime driving & riding', 'Bright afternoon glare', 'Outdoor weekends'],
    characteristics: { glareControl: 5, indoorClarity: 2, outdoorAdaptability: 5, uvProtection: 5 },
    idealWhen: 'Harsh horizontal glare off asphalt, car bonnets, or water bothers you during daytime commutes or travel.',
    accentHex: '#151515',
  },
  {
    id: 'spexsy-studio-tinted',
    name: 'Custom Studio Tinted Lens',
    category: 'Fashion & Comfort',
    tagline: 'Controlled amber, emerald, or warm colour washes for bright light and personal expression.',
    bestFor: ['Statement eyewear styling', 'Moderate sun sensitivity', 'Creative everyday looks'],
    characteristics: { glareControl: 3, indoorClarity: 3, outdoorAdaptability: 4, uvProtection: 5 },
    idealWhen: 'You want an expressive fashion tint paired with UV protection tailored to your chosen SPEXSY frame.',
    accentHex: '#DCD2FF',
  },
];

// ---------------------------------------------------------------------------
// Feature 10 — Care Companion Guides (/care?tab=companion)
// ---------------------------------------------------------------------------
export const CARE_COMPANION_GUIDES = [
  {
    id: 'frame-cleaning',
    title: 'Frame Cleaning Ritual',
    stepCount: 4,
    summary: 'Keep bio-acetate glossy and beta-titanium bridges free of skin oils and Bengaluru dust.',
    steps: [
      'Hold the frame by the bridge rather than the temples while rinsing under cool or lukewarm water.',
      'Use a tiny drop of mild lotion-free liquid soap around nose pads and temple tips where sweat builds up.',
      'Rinse thoroughly so no soap residue remains inside hinge joints.',
      'Dry completely with a dedicated soft microfibre cloth before folding into a hard case.',
    ],
  },
  {
    id: 'lens-cleaning',
    title: 'Scratch-Free Lens Hygiene',
    stepCount: 3,
    summary: 'Protect multi-layer anti-reflective and hydrophobic coatings every day.',
    steps: [
      'Always wet or mist lenses with optical spray before wiping—dry dust particles act like fine sandpaper.',
      'Wipe gently in wide, light motions using a freshly washed microfibre cloth.',
      'Avoid tissues, paper napkins, alcohol wipes, or clothing hems which leave micro-abrasions.',
    ],
  },
  {
    id: 'storage-guidance',
    title: 'Safe Storage & Travel',
    stepCount: 3,
    summary: 'Prevent accidental crushing, hinge twists, and lens-down scuffs.',
    steps: [
      'Store frames inside a rigid SPEXSY hard case whenever they are off your face.',
      'If placing glasses briefly on a desk, fold temples and rest them frame-up—never lenses-down.',
      'Keep eyewear away from hot car dashboards, steam vents, and harsh hairspray or perfume mists.',
    ],
  },
  {
    id: 'adjustment-guidance',
    title: 'Fit & Adjustment Guidance',
    stepCount: 3,
    summary: 'Know when to let a trained SPEXSY optician re-align your frame.',
    steps: [
      'Never bend cold acetate frames forcefully at home—improper bending stresses bridges and hinges.',
      'Notice red marks on your nose bridge, temple pinching, or frames sliding down when looking at a laptop.',
      'Book a quick in-store Frame Fitting & Adjustment at Kengeri or Mallathalli for heated precision tuning.',
    ],
  },
];

export const COMMON_EYEWEAR_PROBLEMS = [
  {
    problem: 'Glasses keep sliding down my nose',
    cause: 'Usually caused by stretched temple ends or nose pads needing slight inward angling.',
    solution: 'Clean skin oils from the bridge first; if slipping persists, visit our studio for a 10-minute temple tip and pad rebalance.',
  },
  {
    problem: 'Frame sits crooked on one side',
    cause: 'Common after one-handed removal or accidental pressure in a bag.',
    solution: 'Avoid twisting the bridge yourself. Our workshop bench aligns temple pantoscopic tilt symmetrically.',
  },
  {
    problem: 'Persistent smudges even after wiping',
    cause: 'Microfibre cloth may have accumulated skin oils or fabric softener residue.',
    solution: 'Hand-wash your microfibre cloth in mild soap, rinse thoroughly, air dry, and use lukewarm water + optical spray on lenses.',
  },
  {
    problem: 'Loose temple screw or wobbly hinge',
    cause: 'Normal daily opening and closing gradually loosens micro-screws.',
    solution: 'Stop wearing loosely hanging frames so the screw isn’t lost; book a quick Eyewear Repair visit at Kengeri or Mallathalli.',
  },
];

// ---------------------------------------------------------------------------
// Initial Clearly Labelled Demo Seeds (In-Memory Only — Zero localStorage PII)
// ---------------------------------------------------------------------------
export function createInitialMembership(): CustomerMembership {
  return {
    customerId: 'demo-cust-01',
    memberCode: 'SPX-BLR-0482',
    tierLabel: 'SPEXSY Studio Member (Preview)',
    joinedLabel: 'Demo Preview Member · Unified Across Kengeri & Mallathalli',
    homeStoreId: 'spexsy-kengeri',
    verifiedVisitsCount: 1,
    hasVerifiedPurchase: false, // Strictly unlocks Refer a Friend only when Staff verifies a purchase in /dashboard!
    verifiedPurchases: [],
    rewards: [
      {
        id: 'rew-welcome-01',
        type: 'welcome',
        title: 'SPEXSY Welcome Privilege',
        couponCode: 'SPX-WEL-0482',
        benefitSummary: 'Configured in-store welcome benefit (exact value per verified store policy)',
        eligibilityNote: 'Eligible on first verified visit at SPEXSY Kengeri or Mallathalli',
        expiryLabel: 'Validity governed by official store policy (configurable)',
        status: 'Available',
      },
      {
        id: 'rew-birthday-01',
        type: 'birthday',
        title: 'SPEXSY Birthday Privilege',
        couponCode: 'SPX-BDY-0482',
        benefitSummary: 'Configured birthday month eyewear privilege (exact terms verified in store)',
        eligibilityNote: 'Redeemable once per birthday period with staff verification in-store',
        expiryLabel: 'Birthday window terms configurable by SPEXSY studio',
        status: 'Available',
      },
    ],
  };
}

export function createInitialPrescriptions(): PrescriptionSubmission[] {
  return [
    {
      id: 'rx-demo-01',
      referenceCode: 'DEMO-RX-3014',
      customerId: 'demo-cust-01',
      customerName: 'Aarav Demo Guest',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      fileName: 'sample-prescription-preview.pdf',
      fileType: 'application/pdf',
      fileSizeBytes: 248320,
      notes: 'Demo seed prescription awaiting optometrist review in Store Operations Dashboard.',
      status: 'Submitted',
      submittedAt: 'Demo Seed · Today',
      isDemoRecord: true,
    },
  ];
}

export function createInitialTrackedRepairs(): TrackedRepair[] {
  return [
    {
      id: 'rep-track-01',
      referenceCode: 'DEMO-REP-208',
      customerId: 'demo-cust-01',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      frameModel: 'Aero 02 Titanium',
      issueDescription: 'Left nose pad alignment check and hinge screw tightening.',
      status: 'Inspecting',
      lastUpdated: 'Demo Seed · Updated by Workshop',
      staffNote: 'Frame received at Kengeri studio bench. Checking titanium pad arm symmetry.',
      timeline: [
        {
          stage: 'Received',
          timestamp: 'Demo Day 1 · 11:15 AM',
          note: 'Frame logged at SPEXSY Studio — Kengeri reception.',
          updatedBy: 'Kengeri Desk (Demo)',
        },
        {
          stage: 'Inspecting',
          timestamp: 'Demo Day 1 · 02:40 PM',
          note: 'Technician inspecting micro-screw threading and bridge balance.',
          updatedBy: 'Workshop Specialist (Demo)',
        },
      ],
      isDemoRecord: true,
    },
    {
      id: 'rep-track-02',
      referenceCode: 'DEMO-REP-195',
      customerId: 'demo-cust-01',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      storeId: 'spexsy-mallathalli',
      storeName: 'SPEXSY Studio — Mallathalli',
      frameModel: 'Prism 01 Geometric',
      issueDescription: 'Ultrasonic deep clean and temple re-alignment.',
      status: 'Ready for Pickup',
      lastUpdated: 'Demo Seed · Ready at Mallathalli',
      staffNote: 'Completed ultrasonic wash and balanced both acetate temples.',
      collectionInstructions:
        'Bring your repair reference code DEMO-REP-195 to the Mallathalli front desk for a quick fit check upon collection.',
      timeline: [
        {
          stage: 'Received',
          timestamp: 'Demo Day 1 · 10:45 AM',
          note: 'Received for routine alignment and clean.',
          updatedBy: 'Mallathalli Desk (Demo)',
        },
        {
          stage: 'Inspecting',
          timestamp: 'Demo Day 1 · 12:00 PM',
          note: 'Checked acetate hinges—no structural cracks found.',
          updatedBy: 'Workshop Specialist (Demo)',
        },
        {
          stage: 'In Repair',
          timestamp: 'Demo Day 1 · 03:10 PM',
          note: 'Heated temple balancing and ultrasonic bath completed.',
          updatedBy: 'Workshop Specialist (Demo)',
        },
        {
          stage: 'Ready for Pickup',
          timestamp: 'Demo Day 1 · 04:00 PM',
          note: 'Passed final optical bench inspection. Ready for collection.',
          updatedBy: 'Store Manager (Demo)',
        },
      ],
      isDemoRecord: true,
    },
  ];
}

export function createInitialReferrals(): ReferralEntry[] {
  return [
    {
      id: 'ref-demo-01',
      friendName: 'Kavya (Demo Example)',
      friendContactMasked: '96XXX-XX412',
      invitedAt: 'Demo Seed',
      status: 'Visited Studio',
      storeName: 'SPEXSY Studio — Kengeri',
      rewardNote: 'Pending staff purchase verification per referral policy',
    },
  ];
}

export function createInitialCareTasks(): CareTaskItem[] {
  return [
    {
      id: 'ct-1',
      title: 'Lukewarm rinse & microfibre lens clean',
      cadenceLabel: 'Daily habit (self-set)',
      dueDateLabel: 'Today',
      completed: true,
      category: 'cleaning',
    },
    {
      id: 'ct-2',
      title: 'Wash microfibre cleaning cloth',
      cadenceLabel: 'Weekly habit (self-set)',
      dueDateLabel: 'This weekend',
      completed: false,
      category: 'cleaning',
    },
    {
      id: 'ct-3',
      title: 'Inspect hinge screws & nose-pad comfort',
      cadenceLabel: 'Monthly habit (self-set)',
      dueDateLabel: 'Next week',
      completed: false,
      category: 'inspection',
    },
    {
      id: 'ct-4',
      title: 'Studio fit check & ultrasonic refresh',
      cadenceLabel: 'Optional studio visit',
      dueDateLabel: 'When convenient',
      completed: false,
      category: 'adjustment',
    },
  ];
}

export function createInitialCareLogs(): CareActivityLog[] {
  return [
    {
      id: 'cl-1',
      type: 'cleaning',
      title: 'Lukewarm rinse & microfibre lens clean',
      completedAt: 'Today · Morning',
      notes: 'Used optical spray and clean cloth.',
    },
    {
      id: 'cl-2',
      type: 'adjustment',
      title: 'In-studio nose-pad comfort check (Demo)',
      completedAt: 'Last month',
      notes: 'Balanced temple fit at SPEXSY Kengeri.',
    },
  ];
}

export function createInitialReminders(): EyeCareReminder[] {
  return [
    {
      id: 'rem-01',
      title: 'Personal Eyewear Fit & Lens Comfort Check',
      scheduledDateIso: '2027-03-15',
      scheduledDateLabel: '15 Mar 2027 (Customer-selected)',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      channel: 'Both',
      enabled: true,
      consentGiven: true,
      status: 'Upcoming',
    },
    {
      id: 'rem-02',
      title: 'Studio Frame Deep Clean & Hinge Tune-Up',
      scheduledDateIso: '2027-01-20',
      scheduledDateLabel: '20 Jan 2027 (Customer-selected)',
      storeId: 'spexsy-mallathalli',
      storeName: 'SPEXSY Studio — Mallathalli',
      channel: 'SMS',
      enabled: true,
      consentGiven: true,
      status: 'Upcoming',
    },
  ];
}

export function createInitialChallengeTasks(): ChallengeTask[] {
  return [
    {
      id: 'ch-1',
      dayLabel: 'Mon',
      title: 'Three 20-20-20 screen pauses',
      habitDetail: 'Complete three relaxed distant-focus breaks during work or study.',
      completed: true,
    },
    {
      id: 'ch-2',
      dayLabel: 'Tue',
      title: 'No dry shirt-wiping day',
      habitDetail: 'Rinse lenses with water or spray before wiping with microfibre.',
      completed: true,
    },
    {
      id: 'ch-3',
      dayLabel: 'Wed',
      title: 'Two-hand frame removal habit',
      habitDetail: 'Put on and remove eyewear with both hands to keep hinges aligned.',
      completed: true,
    },
    {
      id: 'ch-4',
      dayLabel: 'Thu',
      title: 'Natural daylight window check',
      habitDetail: 'Adjust desk lighting so overhead glare does not bounce off your screen.',
      completed: false,
    },
    {
      id: 'ch-5',
      dayLabel: 'Fri',
      title: 'Hard-case bedtime ritual',
      habitDetail: 'Place your glasses inside their rigid case before sleeping.',
      completed: false,
    },
    {
      id: 'ch-6',
      dayLabel: 'Sat',
      title: 'Wash your microfibre cloth',
      habitDetail: 'Hand-wash your cleaning cloth in mild soap and air dry.',
      completed: false,
    },
    {
      id: 'ch-7',
      dayLabel: 'Sun',
      title: 'Outdoor shade & comfort check',
      habitDetail: 'Enjoy balanced outdoor time with appropriate UV eye protection.',
      completed: false,
    },
  ];
}

export function createInitialFeedback(): VisitFeedback[] {
  return [
    {
      id: 'fb-demo-01',
      customerId: 'demo-cust-01',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      visitRef: 'DEMO-SPX-1042',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      rating: 5,
      comment: 'Demo feedback sample: Calm natural lighting and clear lens explanation.',
      callbackRequested: false,
      callbackResolved: true,
      submittedAt: 'Demo Seed',
      isDemoRecord: true,
    },
  ];
}

export function createInitialAuditLog(): StaffAuditEntry[] {
  return [
    {
      id: 'aud-01',
      timestamp: 'Demo Seed',
      actor: 'Store Manager (Demo)',
      action: 'Initialized Bengaluru Studio Operations preview session',
      targetRef: 'SYSTEM-PREVIEW',
      storeName: 'Kengeri & Mallathalli',
    },
  ];
}

export function createInitialRewardConfig(): RewardConfig {
  return {
    welcomeVoucherAmountInr: 500,
    welcomeVoucherValidityDays: 90,
    welcomeVoucherTerms:
      'Valid for eligible in-store redemption at SPEXSY Studio — Kengeri or Mallathalli. One-time welcome voucher per verified new customer; commercial conditions configurable by SPEXSY.',
    dailyCheckInCoins: 1,
    coinInrValue: 1,
    minCoinsToRedeem: 1,
    maxCoinsPerVisitLabel: 'Configurable per official SPEXSY store policy',
    coinExpiryPolicyLabel: 'Configurable — no fixed expiry active in preview',
    stackingPolicyLabel: 'Voucher & coin stacking governed by in-store verification policy',
    referralPolicyNote:
      'Eligible referral reward credited after referred friend completes a staff-verified purchase per official SPEXSY policy.',
  };
}

export function createInitialWelcomeVoucher(): WelcomeVoucher {
  return {
    id: 'wv-demo-01',
    customerId: 'demo-cust-01',
    voucherCode: 'SPX500-KNG4820',
    qrOpaqueToken: 'SPX-VCH-9K4M2P7X8Q3R',
    amountInr: 500,
    issuedAt: 'Demo Registration · Today',
    expiresAt: '90 Days from Issue (Configurable)',
    status: 'Available',
    termsSummary:
      'Valid for eligible in-store redemption at SPEXSY Studio — Kengeri or Mallathalli. Verified and redeemed solely by authorised store staff.',
    isDemoRecord: true,
  };
}

export function createInitialCoinWallet(): CoinWalletState {
  const yesterday = getOffsetIstDateKey(1);
  const twoDaysAgo = getOffsetIstDateKey(2);
  const threeDaysAgo = getOffsetIstDateKey(3);
  return {
    customerId: 'demo-cust-01',
    balance: 14,
    totalEarned: 14,
    totalRedeemed: 0,
    currentStreak: 3,
    longestStreak: 5,
    lastCheckInDateIst: yesterday, // Allows customer to immediately experience claiming today's coin!
    checkInHistory: [
      { dateIst: yesterday, coinsAwarded: 1, claimedAtLabel: 'Yesterday · IST' },
      { dateIst: twoDaysAgo, coinsAwarded: 1, claimedAtLabel: '2 days ago · IST' },
      { dateIst: threeDaysAgo, coinsAwarded: 1, claimedAtLabel: '3 days ago · IST' },
    ],
    transactions: [
      {
        id: 'ctx-demo-3',
        type: 'Daily Check-In',
        coinsDelta: 1,
        balanceAfter: 14,
        referenceCode: `CHK-${yesterday}`,
        description: 'Daily SPEXSY check-in reward (Demo seed)',
        timestamp: 'Yesterday · IST',
        isDemoRecord: true,
      },
      {
        id: 'ctx-demo-2',
        type: 'Daily Check-In',
        coinsDelta: 1,
        balanceAfter: 13,
        referenceCode: `CHK-${twoDaysAgo}`,
        description: 'Daily SPEXSY check-in reward (Demo seed)',
        timestamp: '2 days ago · IST',
        isDemoRecord: true,
      },
      {
        id: 'ctx-demo-1',
        type: 'Staff Credit Adjustment',
        coinsDelta: 12,
        balanceAfter: 12,
        referenceCode: 'DEMO-INIT-01',
        description: 'Demo preview opening balance (non-withdrawable in-store value)',
        timestamp: 'Demo Seed',
        actedByStaff: 'Preview System',
        isDemoRecord: true,
      },
    ],
    redemptionRequests: [],
  };
}

export function createInitialFrameRequests(): FrameRequest[] {
  return [
    {
      id: 'fr-demo-01',
      referenceCode: 'DEMO-FRM-4102',
      customerId: 'demo-cust-01',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      email: 'guest@example.com',
      productId: 'prism-01-geometric',
      frameName: 'Prism 01 Geometric',
      category: 'Eyeglasses',
      preferredShape: 'Geometric',
      preferredColour: 'Cobalt Crystal',
      preferredMaterial: 'Bio-Acetate',
      previewImageUrl: ASSETS.cobaltGeo,
      preferredStoreId: 'spexsy-kengeri',
      preferredStoreName: 'SPEXSY Studio — Kengeri',
      notes: 'Would love to compare medium bridge fit against Aero 02 in natural light.',
      status: 'Availability Confirmed',
      staffNote: 'Confirmed available for in-store trial at Kengeri desk. Visit when convenient.',
      createdAt: 'Demo Seed · Today',
      timeline: [
        {
          status: 'Submitted',
          timestamp: 'Demo Seed · 10:15 AM',
          note: 'Frame request logged by customer for Kengeri studio.',
          updatedBy: 'Customer Portal (Demo)',
        },
        {
          status: 'Under Review',
          timestamp: 'Demo Seed · 11:05 AM',
          note: 'Studio stylist checking display availability.',
          updatedBy: 'Kengeri Desk (Demo)',
        },
        {
          status: 'Availability Confirmed',
          timestamp: 'Demo Seed · 11:30 AM',
          note: 'Available to try in-store at SPEXSY Studio — Kengeri.',
          updatedBy: 'Store Manager (Demo)',
        },
      ],
      isDemoRecord: true,
    },
  ];
}

export function createInitialContactLensRequests(): ContactLensRequest[] {
  return [
    {
      id: 'cl-demo-01',
      referenceCode: 'DEMO-CL-7821',
      customerId: 'demo-cust-01',
      customerName: 'Aarav Demo Guest',
      mobileNumber: '98XXX-XXXXX (Demo)',
      email: 'guest@example.com',
      categoryId: 'cl-daily',
      categoryName: 'Daily Disposable',
      optionLabel: 'Hydro-Comfort Daily Clear (30-Lens Pack — Studio Verified)',
      quantityBoxes: 2,
      prescriptionDetails: 'OD: -2.25 SPH · OS: -2.00 SPH (Demo sample)',
      prescriptionVerified: false,
      fulfilmentMode: 'local_delivery',
      storeId: 'spexsy-kengeri',
      storeName: 'SPEXSY Studio — Kengeri',
      deliveryAddress: {
        addressLine: '4th Cross, Kengeri Satellite Town (Demo Address)',
        locality: 'Kengeri Satellite Town',
        pincode: '560060',
        instructions: 'Call on arrival near main gate.',
        distanceKm: 0.86,
        coordinates: { lat: 12.9154, lng: 77.4846 },
      },
      status: 'Under Review',
      staffNote: 'Optometrist verifying prescription details before preparing local dispatch.',
      createdAt: 'Demo Seed · Today',
      timeline: [
        {
          status: 'Submitted',
          timestamp: 'Demo Seed · 09:40 AM',
          note: 'Contact lens request received (Local delivery within 3 km of Kengeri).',
          updatedBy: 'Customer Portal (Demo)',
        },
        {
          status: 'Under Review',
          timestamp: 'Demo Seed · 10:20 AM',
          note: 'Assigned to Kengeri optical team for prescription check.',
          updatedBy: 'Optometrist (Demo)',
        },
      ],
      isDemoRecord: true,
    },
  ];
}

