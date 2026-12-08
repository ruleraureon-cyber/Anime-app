import type { Category } from '@/core/types';
import type { IconName } from '../ui';

export const CATEGORY_META: Record<Category, { label: string; icon: IconName; blurb: string }> = {
  physique: { label: 'Physique', icon: 'barbell', blurb: 'Workouts, exercise guides, history' },
  appearance: { label: 'Appearance', icon: 'happy', blurb: 'Skin, hair, grooming, posture' },
  fashion: { label: 'Fashion', icon: 'shirt', blurb: 'Outfits, styles, wardrobe' },
  nutrition: { label: 'Nutrition', icon: 'nutrition', blurb: 'Meals, protein, hydration' },
  lifestyle: { label: 'Lifestyle', icon: 'sunny', blurb: 'Routine, sleep, habits' },
  mindset: { label: 'Mindset', icon: 'bulb', blurb: 'Practices and reflection' },
};
