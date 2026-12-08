import { Redirect, router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Appearance } from '@/components/categories/Appearance';
import { Fashion } from '@/components/categories/Fashion';
import { Lifestyle } from '@/components/categories/Lifestyle';
import { CATEGORY_META } from '@/components/categories/meta';
import { Mindset } from '@/components/categories/Mindset';
import { Nutrition } from '@/components/categories/Nutrition';
import { Physique } from '@/components/categories/Physique';
import { AuraFab } from '@/components/AuraFab';
import { Header, Screen } from '@/components/ui';
import { CATEGORIES, type Category } from '@/core/types';
import { useData } from '@/state/data';

const VIEWS: Record<Category, () => React.ReactElement> = { physique: Physique, appearance: Appearance, fashion: Fashion, nutrition: Nutrition, lifestyle: Lifestyle, mindset: Mindset };

export default function CategoryScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const plan = useData((s) => s.plan);
  if (!CATEGORIES.includes(key as Category)) return <Redirect href="/transformation" />;
  if (!plan) return <Redirect href="/home" />;
  const c = key as Category;
  const View = VIEWS[c];
  return (
    <>
      <Screen header={<Header title={CATEGORY_META[c].label} subtitle={CATEGORY_META[c].blurb} onBack={() => router.back()} />}>
        <View />
      </Screen>
      <AuraFab bottom={24} />
    </>
  );
}
