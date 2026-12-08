import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Stop } from 'react-native-svg';
import { Button, Card, Empty, ProgressBar, Screen, SectionTitle, Txt, tap } from '@/components/ui';
import { CATEGORY_META } from '@/components/categories/meta';
import { nextMilestone } from '@/core/progress';
import { CATEGORIES, type Category } from '@/core/types';
import { useStats } from '@/state/hooks';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';


/** Original holographic figure (not a character likeness). */
function Hologram({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 1.15} accessibilityLabel="Your transformation">
      <Defs><RadialGradient id="holo" cx="50%" cy="45%" r="50%"><Stop offset="0" stopColor="#8B5CF6" stopOpacity="0.45" /><Stop offset="1" stopColor="#8B5CF6" stopOpacity="0" /></RadialGradient></Defs>
      <Circle cx={size / 2} cy={size * 0.5} r={size * 0.5} fill="url(#holo)" />
      <Ellipse cx={size / 2} cy={size * 1.05} rx={size * 0.34} ry={size * 0.06} stroke="#A78BFA" strokeOpacity={0.6} fill="none" />
      <Ellipse cx={size / 2} cy={size * 0.6} rx={size * 0.42} ry={size * 0.07} stroke="#A78BFA" strokeOpacity={0.35} fill="none" />
      <Circle cx={size / 2} cy={size * 0.17} r={size * 0.07} stroke="#C4B5FD" strokeWidth={1.5} fill="rgba(139,92,246,0.25)" />
      <Path d={`M ${size / 2} ${size * 0.25} L ${size * 0.33} ${size * 0.3} L ${size * 0.25} ${size * 0.55} M ${size / 2} ${size * 0.25} L ${size * 0.67} ${size * 0.3} L ${size * 0.75} ${size * 0.55} M ${size * 0.38} ${size * 0.3} L ${size * 0.42} ${size * 0.6} L ${size * 0.38} ${size} M ${size * 0.62} ${size * 0.3} L ${size * 0.58} ${size * 0.6} L ${size * 0.62} ${size} M ${size * 0.42} ${size * 0.6} L ${size * 0.58} ${size * 0.6}`} stroke="#C4B5FD" strokeWidth={2} fill="none" strokeLinecap="round" />
      <Path d={`M ${size * 0.38} ${size * 0.3} Q ${size / 2} ${size * 0.36} ${size * 0.62} ${size * 0.3} L ${size * 0.6} ${size * 0.6} Q ${size / 2} ${size * 0.63} ${size * 0.4} ${size * 0.6} Z`} fill="rgba(139,92,246,0.18)" stroke="#A78BFA" strokeOpacity={0.7} />
    </Svg>
  );
}

export default function Transformation() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const plan = useData((s) => s.plan);
  const { stats, adherence } = useStats();
  if (!plan) return <Screen><Empty icon="body" title="No plan yet" body="Create your plan to unlock your transformation centre." action="Build my plan" onAction={() => router.push('/edit-plan')} /></Screen>;
  const m = nextMilestone(plan, stats);
  const ordered = [...CATEGORIES].sort((a, b) => Number(plan.priorities.includes(b)) - Number(plan.priorities.includes(a)));
  const tileW = (width - space(10) - space(3)) / 2;
  return (
    <Screen>
      <Txt v="title">My Transformation</Txt>
      <Card style={{ marginTop: space(4), flexDirection: 'row', alignItems: 'center', gap: space(3) }} onPress={() => router.push('/edit-plan')} accessibilityLabel="Your plan. Edit goals and schedule.">
        <Ionicons name="checkmark-circle" size={32} color={t.success} />
        <View style={{ flex: 1 }}>
          <Txt v="h3">Your plan · v{plan.version}</Txt>
          <Txt v="small" color="muted" numberOfLines={2}>{plan.headline}</Txt>
        </View>
        <Ionicons name="create-outline" size={20} color={t.textMuted} />
      </Card>

      <View style={{ alignItems: 'center', marginTop: space(4) }}>
        <Hologram size={Math.min(220, width * 0.5)} />
        <Txt v="h2" style={{ marginTop: space(2) }}>{adherence.pct}%</Txt>
        <Txt v="small" color="muted">plan adherence since you started</Txt>
      </View>

      <SectionTitle title="Your six areas" action="Progress" onAction={() => router.push('/progress')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(3) }}>
        {ordered.map((c) => {
          const meta = CATEGORY_META[c];
          const priority = plan.priorities.includes(c);
          return (
            <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${meta.label}${priority ? ', priority' : ''}`} onPress={() => { tap(); router.push(`/category/${c}`); }}
              style={({ pressed }) => ({ width: tileW, padding: space(4), borderRadius: radius.lg, borderWidth: 1, borderColor: priority ? t.primary : t.border, backgroundColor: priority ? t.primarySoft : t.surface, opacity: pressed ? 0.8 : priority ? 1 : 0.75 })}>
              <Ionicons name={meta.icon} size={24} color={priority ? t.primary : t.textMuted} />
              <Txt v="h3" style={{ marginTop: space(3) }}>{meta.label}</Txt>
              <Txt v="small" color="muted" numberOfLines={2}>{meta.blurb}</Txt>
              {priority ? <Txt v="tiny" color="gold" style={{ marginTop: space(2) }}>PRIORITY</Txt> : null}
            </Pressable>
          );
        })}
      </View>

      {m ? (
        <Card style={{ marginTop: space(5) }}>
          <Txt v="small" color="muted">Next milestone</Txt>
          <Txt v="h3" style={{ marginTop: 2 }}>{m.milestone.title}</Txt>
          <View style={{ marginTop: space(3) }}><ProgressBar value={m.current / m.milestone.target} /></View>
        </Card>
      ) : null}
      <Button label="Change goals & priorities" variant="secondary" icon="options" onPress={() => router.push('/edit-plan')} style={{ marginTop: space(5) }} />
    </Screen>
  );
}
