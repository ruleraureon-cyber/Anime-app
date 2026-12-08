/**
 * Original AURA artwork, generated in code. These are abstract emblems and a generic silhouette,
 * deliberately NOT depictions of copyrighted characters. Licensed official art can be added via the admin
 * dashboard's licensed-assets table when rights are secured.
 */
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient as SvgLinear, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { AvatarConfig, Character } from '@/core/types';

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

export function CharacterArt({ character, width, height, style, showMonogram = true }: { character: Pick<Character, 'id' | 'name' | 'accent' | 'gender'>; width: number; height: number; style?: StyleProp<ViewStyle>; showMonogram?: boolean }) {
  const [a, b] = character.accent;
  const h = hash(character.id);
  const rings = 3 + (h % 3);
  const cx = width * (0.35 + ((h >> 3) % 30) / 100);
  const initials = character.name.split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const female = character.gender === 'female';
  const s = Math.min(width, height);
  const headR = s * 0.13;
  const hy = height * 0.48;
  const id = `g${h}`;
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]} accessibilityLabel={`Original AURA artwork for ${character.name}`} accessible>
      <Svg width={width} height={height}>
        <Defs>
          <SvgLinear id={`${id}bg`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={a} /><Stop offset="1" stopColor={b} /></SvgLinear>
          <RadialGradient id={`${id}glow`} cx="50%" cy="40%" r="50%"><Stop offset="0" stopColor="#C4B5FD" stopOpacity="0.55" /><Stop offset="1" stopColor="#8B5CF6" stopOpacity="0" /></RadialGradient>
          <SvgLinear id={`${id}sil`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#05030B" stopOpacity="0.85" /><Stop offset="1" stopColor="#05030B" stopOpacity="1" /></SvgLinear>
        </Defs>
        <Rect width={width} height={height} fill={`url(#${id}bg)`} />
        <Circle cx={cx} cy={height * 0.38} r={s * 0.55} fill={`url(#${id}glow)`} />
        {Array.from({ length: rings }).map((_, i) => (
          <Circle key={i} cx={cx} cy={height * 0.38} r={s * (0.18 + i * 0.11)} stroke="#E9D5FF" strokeOpacity={0.18 - i * 0.025} strokeWidth={1} fill="none" />
        ))}
        {Array.from({ length: 14 }).map((_, i) => {
          const x = ((h >> i) % 100) / 100 * width; const y = ((h >> (i + 5)) % 100) / 100 * height * 0.7;
          return <Circle key={`p${i}`} cx={x} cy={y} r={1 + (i % 2)} fill="#F5F3FF" opacity={0.5} />;
        })}
        <G>
          {/* generic, original silhouette */}
          {female ? <Path d={`M ${width / 2 - headR * 1.25} ${hy - headR * 0.2} Q ${width / 2} ${hy - headR * 2.1} ${width / 2 + headR * 1.25} ${hy - headR * 0.2} L ${width / 2 + headR * 1.4} ${hy + headR * 1.8} L ${width / 2 - headR * 1.4} ${hy + headR * 1.8} Z`} fill={`url(#${id}sil)`} /> : null}
          <Circle cx={width / 2} cy={hy} r={headR} fill={`url(#${id}sil)`} />
          <Path d={`M ${width / 2 - headR * 0.55} ${hy + headR * 0.8} L ${width / 2 + headR * 0.55} ${hy + headR * 0.8} L ${width / 2 + headR * 0.6} ${hy + headR * 1.5} L ${width / 2 - headR * 0.6} ${hy + headR * 1.5} Z`} fill={`url(#${id}sil)`} />
          <Path d={`M ${width / 2 - s * 0.42} ${height} Q ${width / 2 - s * 0.38} ${hy + headR * 1.6} ${width / 2} ${hy + headR * 1.45} Q ${width / 2 + s * 0.38} ${hy + headR * 1.6} ${width / 2 + s * 0.42} ${height} Z`} fill={`url(#${id}sil)`} />
        </G>
        <Rect y={height * 0.62} width={width} height={height * 0.38} fill="#05030B" opacity={0.35} />
        {showMonogram ? <SvgText x={width - 12} y={26} fontSize={16} fontWeight="700" fill="#F5F3FF" opacity={0.55} textAnchor="end">{initials}</SvgText> : null}
      </Svg>
    </View>
  );
}

export const AVATAR_DEFAULT: AvatarConfig = { skin: '#E8B996', hairStyle: 'crop', hairColor: '#1A1423', outfit: 'tee', outfitColor: '#121019', accent: '#8B5CF6', accessory: 'none' };

export function Avatar({ config, size }: { config: AvatarConfig; size: number }) {
  const c = config;
  const w = size; const hgt = size;
  const cx = w / 2; const headY = hgt * 0.38; const r = w * 0.17;
  const hair = c.hairColor;
  const hairPaths: Record<AvatarConfig['hairStyle'], React.ReactNode> = {
    crop: <Path d={`M ${cx - r * 1.05} ${headY - r * 0.1} Q ${cx - r} ${headY - r * 1.35} ${cx} ${headY - r * 1.25} Q ${cx + r} ${headY - r * 1.35} ${cx + r * 1.05} ${headY - r * 0.1} L ${cx + r * 0.7} ${headY - r * 0.55} L ${cx - r * 0.2} ${headY - r * 0.35} L ${cx - r * 0.7} ${headY - r * 0.6} Z`} fill={hair} />,
    undercut: <Path d={`M ${cx - r * 0.95} ${headY - r * 0.4} Q ${cx - r * 0.9} ${headY - r * 1.4} ${cx} ${headY - r * 1.3} Q ${cx + r * 0.9} ${headY - r * 1.4} ${cx + r * 0.95} ${headY - r * 0.4} Q ${cx + r * 0.3} ${headY - r * 0.9} ${cx} ${headY - r * 0.6} Q ${cx - r * 0.3} ${headY - r * 0.9} ${cx - r * 0.95} ${headY - r * 0.4} Z`} fill={hair} />,
    buzz: <Path d={`M ${cx - r} ${headY - r * 0.2} Q ${cx} ${headY - r * 1.35} ${cx + r} ${headY - r * 0.2} Q ${cx} ${headY - r * 0.95} ${cx - r} ${headY - r * 0.2} Z`} fill={hair} opacity={0.75} />,
    spiky: <Path d={`M ${cx - r * 1.1} ${headY - r * 0.1} L ${cx - r * 1.2} ${headY - r * 1.2} L ${cx - r * 0.5} ${headY - r * 0.95} L ${cx - r * 0.3} ${headY - r * 1.8} L ${cx + r * 0.1} ${headY - r * 1.1} L ${cx + r * 0.6} ${headY - r * 1.7} L ${cx + r * 0.7} ${headY - r * 0.9} L ${cx + r * 1.3} ${headY - r * 1.1} L ${cx + r * 1.1} ${headY - r * 0.1} Q ${cx} ${headY - r * 0.7} ${cx - r * 1.1} ${headY - r * 0.1} Z`} fill={hair} />,
    bob: <Path d={`M ${cx - r * 1.25} ${headY + r * 0.9} Q ${cx - r * 1.4} ${headY - r * 1.45} ${cx} ${headY - r * 1.3} Q ${cx + r * 1.4} ${headY - r * 1.45} ${cx + r * 1.25} ${headY + r * 0.9} L ${cx + r * 0.9} ${headY + r * 0.9} L ${cx + r * 0.85} ${headY - r * 0.5} L ${cx - r * 0.85} ${headY - r * 0.5} L ${cx - r * 0.9} ${headY + r * 0.9} Z`} fill={hair} />,
    long: <Path d={`M ${cx - r * 1.3} ${headY + r * 2.6} Q ${cx - r * 1.5} ${headY - r * 1.5} ${cx} ${headY - r * 1.3} Q ${cx + r * 1.5} ${headY - r * 1.5} ${cx + r * 1.3} ${headY + r * 2.6} L ${cx + r * 0.85} ${headY + r * 2.4} L ${cx + r * 0.85} ${headY - r * 0.5} L ${cx - r * 0.85} ${headY - r * 0.5} L ${cx - r * 0.85} ${headY + r * 2.4} Z`} fill={hair} />,
    ponytail: <G><Path d={`M ${cx - r * 1.05} ${headY} Q ${cx - r * 1.1} ${headY - r * 1.4} ${cx} ${headY - r * 1.3} Q ${cx + r * 1.1} ${headY - r * 1.4} ${cx + r * 1.05} ${headY} Q ${cx} ${headY - r * 0.9} ${cx - r * 1.05} ${headY} Z`} fill={hair} /><Path d={`M ${cx + r * 0.6} ${headY - r * 1.2} Q ${cx + r * 2} ${headY - r * 1.2} ${cx + r * 1.5} ${headY + r * 1.6} Q ${cx + r * 1.3} ${headY} ${cx + r * 0.6} ${headY - r * 0.8} Z`} fill={hair} /></G>,
    braids: <G><Path d={`M ${cx - r * 1.1} ${headY - r * 0.1} Q ${cx} ${headY - r * 1.7} ${cx + r * 1.1} ${headY - r * 0.1} Q ${cx} ${headY - r * 0.8} ${cx - r * 1.1} ${headY - r * 0.1} Z`} fill={hair} /><Ellipse cx={cx} cy={headY - r * 1.25} rx={r * 0.9} ry={r * 0.3} fill={hair} /></G>,
    mop: <Path d={`M ${cx - r * 1.3} ${headY + r * 0.2} Q ${cx - r * 1.6} ${headY - r * 1.7} ${cx} ${headY - r * 1.5} Q ${cx + r * 1.6} ${headY - r * 1.7} ${cx + r * 1.3} ${headY + r * 0.2} Q ${cx + r * 0.6} ${headY - r * 0.4} ${cx} ${headY - r * 0.2} Q ${cx - r * 0.6} ${headY - r * 0.4} ${cx - r * 1.3} ${headY + r * 0.2} Z`} fill={hair} />,
  };
  const torsoTop = headY + r * 1.45;
  const torso = `M ${cx - w * 0.36} ${hgt} Q ${cx - w * 0.34} ${torsoTop} ${cx} ${torsoTop - r * 0.1} Q ${cx + w * 0.34} ${torsoTop} ${cx + w * 0.36} ${hgt} Z`;
  return (
    <Svg width={w} height={hgt} accessibilityLabel="Your original AURA avatar">
      <Defs>
        <RadialGradient id="av-bg" cx="50%" cy="40%" r="60%"><Stop offset="0" stopColor={c.accent} stopOpacity="0.55" /><Stop offset="1" stopColor="#07050F" stopOpacity="1" /></RadialGradient>
      </Defs>
      <Rect width={w} height={hgt} rx={w * 0.12} fill="url(#av-bg)" />
      <Circle cx={cx} cy={headY} r={r * 2.3} stroke={c.accent} strokeOpacity={0.35} fill="none" />
      {c.hairStyle === 'long' ? hairPaths.long : null}
      <Path d={torso} fill={c.outfitColor} />
      {c.outfit === 'coat' ? <Path d={`M ${cx - w * 0.36} ${hgt} L ${cx - w * 0.06} ${torsoTop + r * 0.3} L ${cx} ${hgt} Z M ${cx + w * 0.36} ${hgt} L ${cx + w * 0.06} ${torsoTop + r * 0.3} L ${cx} ${hgt} Z`} fill="#000" opacity={0.35} /> : null}
      {c.outfit === 'suit' ? <G><Path d={`M ${cx - w * 0.07} ${torsoTop} L ${cx} ${torsoTop + r * 1.5} L ${cx + w * 0.07} ${torsoTop} Z`} fill="#F5F3FF" /><Path d={`M ${cx - r * 0.12} ${torsoTop + r * 0.2} L ${cx + r * 0.12} ${torsoTop + r * 0.2} L ${cx} ${torsoTop + r * 1.4} Z`} fill={c.accent} /></G> : null}
      {c.outfit === 'hoodie' ? <Path d={`M ${cx - r * 1.2} ${torsoTop + r * 0.1} Q ${cx} ${torsoTop + r * 1.1} ${cx + r * 1.2} ${torsoTop + r * 0.1}`} stroke="#000" strokeOpacity={0.4} strokeWidth={4} fill="none" /> : null}
      {c.outfit === 'dress' ? <Path d={`M ${cx - w * 0.2} ${torsoTop + r * 0.3} Q ${cx} ${torsoTop + r * 0.8} ${cx + w * 0.2} ${torsoTop + r * 0.3}`} stroke={c.accent} strokeWidth={3} fill="none" /> : null}
      {c.outfit === 'uniform' ? <Path d={`M ${cx - w * 0.22} ${torsoTop + r * 0.5} L ${cx - w * 0.22} ${hgt} M ${cx + w * 0.22} ${torsoTop + r * 0.5} L ${cx + w * 0.22} ${hgt}`} stroke={c.accent} strokeWidth={4} /> : null}
      <Rect x={cx - r * 0.32} y={headY + r * 0.7} width={r * 0.64} height={r * 0.8} fill={c.skin} />
      <Circle cx={cx} cy={headY} r={r} fill={c.skin} />
      <Circle cx={cx - r * 0.35} cy={headY + r * 0.05} r={r * 0.09} fill="#1A1423" />
      <Circle cx={cx + r * 0.35} cy={headY + r * 0.05} r={r * 0.09} fill="#1A1423" />
      <Path d={`M ${cx - r * 0.25} ${headY + r * 0.45} Q ${cx} ${headY + r * 0.58} ${cx + r * 0.25} ${headY + r * 0.45}`} stroke="#5B3A2E" strokeWidth={1.5} fill="none" />
      {c.hairStyle !== 'long' ? hairPaths[c.hairStyle] : <Path d={`M ${cx - r * 0.95} ${headY - r * 0.3} Q ${cx} ${headY - r * 1.5} ${cx + r * 0.95} ${headY - r * 0.3} Q ${cx} ${headY - r * 0.8} ${cx - r * 0.95} ${headY - r * 0.3} Z`} fill={hair} />}
      {c.accessory === 'glasses' ? <G stroke="#E5E7EB" strokeWidth={1.5} fill="none"><Circle cx={cx - r * 0.38} cy={headY + r * 0.05} r={r * 0.24} /><Circle cx={cx + r * 0.38} cy={headY + r * 0.05} r={r * 0.24} /><Path d={`M ${cx - r * 0.14} ${headY + r * 0.05} L ${cx + r * 0.14} ${headY + r * 0.05}`} /></G> : null}
      {c.accessory === 'sunglasses' ? <G fill="#0B0B0F"><Circle cx={cx - r * 0.38} cy={headY + r * 0.05} r={r * 0.26} /><Circle cx={cx + r * 0.38} cy={headY + r * 0.05} r={r * 0.26} /><Rect x={cx - r * 0.14} y={headY} width={r * 0.28} height={r * 0.06} /></G> : null}
      {c.accessory === 'scarf' ? <Path d={`M ${cx - r * 0.9} ${torsoTop - r * 0.1} Q ${cx} ${torsoTop + r * 0.6} ${cx + r * 0.9} ${torsoTop - r * 0.1} L ${cx + r * 0.7} ${torsoTop + r * 0.4} Q ${cx} ${torsoTop + r * 0.9} ${cx - r * 0.7} ${torsoTop + r * 0.4} Z`} fill={c.accent} /> : null}
      {c.accessory === 'hairband' ? <Path d={`M ${cx - r * 0.95} ${headY - r * 0.45} Q ${cx} ${headY - r * 1.35} ${cx + r * 0.95} ${headY - r * 0.45}`} stroke={c.accent} strokeWidth={3} fill="none" /> : null}
    </Svg>
  );
}
