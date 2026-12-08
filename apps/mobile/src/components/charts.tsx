import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { type as T, useTheme } from '@/theme/theme';

export function Ring({ value, size = 120, stroke = 10, label, sub }: { value: number; size?: number; stroke?: number; label: string; sub?: string }) {
  const t = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessible accessibilityLabel={`${label} ${sub ?? ''}`}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs><LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#C4B5FD" /><Stop offset="1" stopColor="#7C3AED" /></LinearGradient></Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.surfaceStrong} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="url(#ring)" strokeWidth={stroke} fill="none" strokeDasharray={`${c * pct} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <Text style={[T.title, { color: t.text, fontSize: size * 0.22 }]}>{label}</Text>
      {sub ? <Text style={[T.tiny, { color: t.textMuted }]}>{sub}</Text> : null}
    </View>
  );
}

export function Bars({ data, height = 90, labels }: { data: { value: number; max: number; highlight?: boolean }[]; height?: number; labels?: string[] }) {
  const t = useTheme();
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 8 }}>
        {data.map((d, i) => {
          const pct = d.max ? d.value / d.max : 0;
          return (
            <View key={i} style={{ flex: 1, height: '100%', justifyContent: 'flex-end' }} accessible accessibilityLabel={`${labels?.[i] ?? ''} ${d.value} of ${d.max}`}>
              <View style={{ height: `${Math.max(4, pct * 100)}%`, borderRadius: 6, backgroundColor: d.max === 0 ? t.surface : d.highlight ? t.gold : pct >= 1 ? t.primary : t.primarySoft, borderWidth: d.max === 0 ? 0 : 1, borderColor: t.primary }} />
            </View>
          );
        })}
      </View>
      {labels ? (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
          {labels.map((l, i) => <Text key={i} style={[T.tiny, { flex: 1, textAlign: 'center', color: t.textFaint }]}>{l}</Text>)}
        </View>
      ) : null}
    </View>
  );
}

export function LineChart({ points, width, height = 140 }: { points: number[]; width: number; height?: number }) {
  const t = useTheme();
  if (points.length < 2) return <View style={{ height, alignItems: 'center', justifyContent: 'center' }}><Text style={[T.small, { color: t.textMuted }]}>Log at least two sessions to see a trend.</Text></View>;
  const pad = 12;
  const min = Math.min(...points); const max = Math.max(...points);
  const span = max - min || 1;
  const xy = points.map((p, i) => [pad + (i / (points.length - 1)) * (width - pad * 2), pad + (1 - (p - min) / span) * (height - pad * 2)]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ');
  const area = `${d} L ${xy[xy.length - 1][0]} ${height} L ${xy[0][0]} ${height} Z`;
  return (
    <Svg width={width} height={height} accessibilityLabel={`Trend from ${points[0]} to ${points[points.length - 1]}`}>
      <Defs><LinearGradient id="area" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={t.primary} stopOpacity="0.35" /><Stop offset="1" stopColor={t.primary} stopOpacity="0" /></LinearGradient></Defs>
      {[0.25, 0.5, 0.75].map((g) => <Rect key={g} x={0} y={height * g} width={width} height={1} fill={t.border} />)}
      <Path d={area} fill="url(#area)" />
      <Path d={d} stroke={t.primary} strokeWidth={2.5} fill="none" />
      {xy.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={3.5} fill={i === xy.length - 1 ? t.gold : t.primary} />)}
    </Svg>
  );
}
