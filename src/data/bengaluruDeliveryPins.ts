export interface BengaluruPinLocality {
  pincode: string;
  locality: string;
  areaNote: string;
  latitude: number;
  longitude: number;
}

/**
 * Representative Bengaluru PIN code centroids for preliminary customer lookup.
 * Authoritative local-delivery eligibility, active radius, fees, and branch
 * assignments are always reconciled against the backend StoreDeliveryConfig API
 * (/api/v1/delivery/stores and /api/v1/customers/me/delivery/eligibility).
 */
export const BENGALURU_PIN_LOCALITIES: readonly BengaluruPinLocality[] = [
  {
    pincode: '560060',
    locality: 'Kengeri & Kengeri Satellite Town',
    areaNote: 'Around Hoysala Circle, Kengeri Metro & Shirke Apartments',
    latitude: 12.9081,
    longitude: 77.482,
  },
  {
    pincode: '560056',
    locality: 'Mallathalli, Jnana Bharathi & Muddinapalya',
    areaNote: 'Near Outer Ring Road, Mallathalli & Bangalore University',
    latitude: 12.9592,
    longitude: 77.5015,
  },
  {
    pincode: '560059',
    locality: 'Pattanagere & Mylasandra',
    areaNote: 'Around RV College of Engineering & Global Village Tech Park',
    latitude: 12.922,
    longitude: 77.498,
  },
  {
    pincode: '560098',
    locality: 'Rajarajeshwari Nagar (RR Nagar)',
    areaNote: 'Near RR Nagar Metro & BEML Layout',
    latitude: 12.9279,
    longitude: 77.5206,
  },
  {
    pincode: '560072',
    locality: 'Nagarbhavi & Papareddy Palya',
    areaNote: 'Near BDA Complex Nagarbhavi & Papareddy Palya',
    latitude: 12.9616,
    longitude: 77.513,
  },
  {
    pincode: '560091',
    locality: 'Sunkadakatte & Vishwaneedam',
    areaNote: 'Magadi Road / Sunkadakatte corridor',
    latitude: 12.9877,
    longitude: 77.5033,
  },
  {
    pincode: '560039',
    locality: 'Nayandahalli & Pantharapalya',
    areaNote: 'Mysore Road / Nayandahalli Junction',
    latitude: 12.9468,
    longitude: 77.5313,
  },
  {
    pincode: '560040',
    locality: 'Vijayanagar & Chandra Layout',
    areaNote: 'Around Vijayanagar Metro & Chandra Layout',
    latitude: 12.965,
    longitude: 77.534,
  },
  {
    pincode: '560085',
    locality: 'Banashankari 3rd Stage & Hosakerehalli',
    areaNote: 'Outer Ring Road South West Bengaluru',
    latitude: 12.9295,
    longitude: 77.5418,
  },
  {
    pincode: '560079',
    locality: 'Kamakshipalya & Basaveshwaranagar',
    areaNote: 'West Bengaluru inner ring',
    latitude: 12.9854,
    longitude: 77.5314,
  },
  {
    pincode: '560074',
    locality: 'Kumbalgodu & Bidadi Road',
    areaNote: 'South-West Mysore Road beyond Kengeri',
    latitude: 12.885,
    longitude: 77.448,
  },
  {
    pincode: '560001',
    locality: 'MG Road & Central Business District',
    areaNote: 'Central Bengaluru',
    latitude: 12.9756,
    longitude: 77.6066,
  },
  {
    pincode: '560038',
    locality: 'Indiranagar',
    areaNote: 'East Bengaluru',
    latitude: 12.9784,
    longitude: 77.6408,
  },
  {
    pincode: '560034',
    locality: 'Koramangala',
    areaNote: 'South-East Bengaluru',
    latitude: 12.9352,
    longitude: 77.6245,
  },
  {
    pincode: '560102',
    locality: 'HSR Layout',
    areaNote: 'South-East Bengaluru',
    latitude: 12.9121,
    longitude: 77.6446,
  },
  {
    pincode: '560066',
    locality: 'Whitefield',
    areaNote: 'East Bengaluru',
    latitude: 12.9698,
    longitude: 77.75,
  },
];

export function findBengaluruPinLocality(pin: string): BengaluruPinLocality | undefined {
  const clean = pin.replace(/\D/g, '').slice(0, 6);
  if (clean.length !== 6) return undefined;
  return BENGALURU_PIN_LOCALITIES.find((entry) => entry.pincode === clean);
}
