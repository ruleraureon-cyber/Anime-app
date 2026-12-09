/** Freemium limits. Premium status itself is only ever granted by server-validated entitlements. */
export const LIMITS = {
  /** Trying AURA without an account: everything core works, a few extras need a free account. */
  guest: { inspirations: 1, aiMessagesPerDay: 5, savedLooks: 1 },
  free: { inspirations: 1, aiMessagesPerDay: 15, savedLooks: 3 },
  premium: { inspirations: 5, aiMessagesPerDay: 150, savedLooks: 50 },
} as const;

export const limitsFor = (premium: boolean, guest = false) => (premium ? LIMITS.premium : guest ? LIMITS.guest : LIMITS.free);

export const PREMIUM_FEATURES = [
  { title: 'Combine inspirations', detail: 'Blend up to five characters, each guiding a different area (Free: one).' },
  { title: 'More AI coaching', detail: 'Up to 150 AI coach messages a day (Free: 15). The help guide is always unlimited.' },
  { title: 'Expanded Future Self Studio', detail: 'Save up to 50 looks (Free: 3), plus a monthly allowance of AI illustrations where available.' },
  { title: 'Support AURA', detail: 'Your core plan, tracking and progress stay free forever.' },
];
