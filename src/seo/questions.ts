import type { Store } from '../data/storesData';
export function branchQuestions(s: Store): [string, string][] {
  if (s.faqs?.length) return s.faqs;
  return [
    [
      'Can I book an eye checkup in ' + s.locality + '?',
      'Call ' +
        s.phone +
        ' or use WhatsApp to request a time. Wait for the branch to confirm before travelling.',
    ],
    [
      'Can I try spectacles at ' + s.storeName + '?',
      'Share your shortlist before visiting. Ask about available styles in these collections — ' +
        s.collections.join(', ') +
        '.',
    ],
    [
      'Does this store repair damaged spectacles?',
      'Ask for a repair assessment at ' +
        s.locality +
        '. Bring the frame and loose parts so the team can check what can be repaired.',
    ],
  ];
}
