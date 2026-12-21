import type { Store } from '../data/storesData';
import { calculateHaversineKm } from '../services/spexsyPlatformAdapter';

// Representative points for route planning only. Sources in KEYWORD_MAPPING.md.
export const points: [string, number, number][] = [
  ['Kengeri Bus Terminal metro', 12.914898, 77.487593],
  ['Pattanagere metro · RV College of Engineering', 12.924415, 77.498256],
  ['Global Village Tech Park', 12.91969, 77.5005],
  ['Kengeri metro', 12.908, 77.4765],
  ['Jnanabharathi metro', 12.935556, 77.512019],
  ['RR Nagar metro', 12.936727, 77.519582],
  ['Bangalore University', 12.938775, 77.503181],
  ['Mysore Road metro', 12.946507, 77.52978],
  ['Nayandahalli metro', 12.946818, 77.53132],
  ['Nagarbhavi', 12.95814, 77.51876],
  ['Vijayanagar metro', 12.970801, 77.537285],
  ['Sunkadakatte', 12.98773, 77.503304],
  ['Papareddy Palya bus stop', 12.97231, 77.50792],
  ['Chandra Layout · Ganesha Temple Backside Park', 12.958086, 77.528089],
];
export function nearby(s: Store) {
  return points
    .map(([name, lat, lng]) => ({
      name,
      distance: calculateHaversineKm(lat, lng, s.latitude, s.longitude),
      url:
        'https://www.google.com/maps/dir/?api=1&origin=' +
        lat +
        ',' +
        lng +
        '&destination=' +
        s.latitude +
        ',' +
        s.longitude,
    }))
    .filter((a) => a.distance <= 6)
    .sort((a, b) => a.distance - b.distance);
}
