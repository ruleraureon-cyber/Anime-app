/** Freemium limits. Premium status itself is only ever granted by server-validated entitlements. */
export const LIMITS = {
  free: { inspirations: 1, aiMessagesPerDay: 15, savedLooks: 3 },
  premium: { inspirations: 5, aiMessagesPerDay: 150, savedLooks: 50 },
} as const;

export const limitsFor = (premium: boolean) => (premium ? LIMITS.premium : LIMITS.free);

export const PREMIUM_FEATURES = [
  { title: 'Advanced personalised plans', detail: 'Deeper plan tuning and regeneration with AI refinements.' },
  { title: 'Multiple inspirations', detail: 'Combine up to five characters, each for a different area.' },
  { title: 'Premium AI coach', detail: 'Ten times more AI coaching messages every day.' },
  { title: 'Advanced analytics', detail: 'Strength trends for every exercise and all-time history.' },
  { title: 'Expanded Future Self Studio', detail: 'Save up to 50 looks.' },
];
