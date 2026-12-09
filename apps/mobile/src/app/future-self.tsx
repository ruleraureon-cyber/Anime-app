import { router } from 'expo-router';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { AVATAR_DEFAULT, Avatar } from '@/components/art';
import { confirmAction, notify } from '@/components/confirm';
import { Button, Card, Chip, Field, Header, Screen, SectionTitle, Segmented, Txt } from '@/components/ui';
import { limitsFor } from '@/core/entitlements';
import { askForAccount } from '@/components/AuthForm';
import type { AvatarConfig } from '@/core/types';
import { requestFutureSelfImage, type GeneratedImage } from '@/services/ai';
import { aiEnabled } from '@/services/config';
import { useData } from '@/state/data';
import { usePremium } from '@/state/hooks';
import { useSession } from '@/state/session';
import { space, useTheme } from '@/theme/theme';

const SKINS = ['#F6D7C3', '#E8B996', '#C98F68', '#A06A47', '#7A4B2F', '#4E2F1E'];
const HAIR_COLORS = ['#0D0B12', '#3B2416', '#7A4A23', '#C79A5B', '#E9E4DA', '#9CA3AF', '#7C3AED', '#2563EB', '#B91C1C', '#EC4899'];
const OUTFIT_COLORS = ['#121019', '#1F2937', '#F5F5F5', '#1E3A8A', '#14532D', '#7C2D12', '#4C1D95', '#D6C3A5'];
const ACCENTS = ['#8B5CF6', '#E6C77A', '#22D3EE', '#F43F5E', '#34D399', '#F97316'];
const HAIR: { v: AvatarConfig['hairStyle']; l: string }[] = [
  { v: 'crop', l: 'Textured crop' }, { v: 'undercut', l: 'Undercut' }, { v: 'buzz', l: 'Buzz' }, { v: 'spiky', l: 'Spiky' }, { v: 'mop', l: 'Messy mop' },
  { v: 'bob', l: 'Bob' }, { v: 'long', l: 'Long' }, { v: 'ponytail', l: 'Ponytail' }, { v: 'braids', l: 'Braided bun' },
];
const OUTFITS: { v: AvatarConfig['outfit']; l: string }[] = [{ v: 'tee', l: 'T-shirt' }, { v: 'hoodie', l: 'Hoodie' }, { v: 'coat', l: 'Long coat' }, { v: 'suit', l: 'Suit' }, { v: 'uniform', l: 'Uniform' }, { v: 'dress', l: 'Dress' }];
const ACCESSORIES: { v: AvatarConfig['accessory']; l: string }[] = [{ v: 'none', l: 'None' }, { v: 'glasses', l: 'Glasses' }, { v: 'sunglasses', l: 'Sunglasses' }, { v: 'scarf', l: 'Scarf' }, { v: 'hairband', l: 'Hairband' }];

function Swatches({ colors, value, onChange, label }: { colors: string[]; value: string; onChange: (c: string) => void; label: string }) {
  const t = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(2), paddingVertical: space(2) }}>
      {colors.map((c) => <Pressable key={c} accessibilityRole="radio" accessibilityLabel={`${label} ${c}`} accessibilityState={{ selected: value === c }} onPress={() => onChange(c)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: value === c ? 3 : 1, borderColor: value === c ? t.gold : t.border }} />)}
    </ScrollView>
  );
}

export default function FutureSelfScreen() {
  const saved = useData((s) => s.profile.avatar);
  const looks = useData((s) => s.looks);
  const premium = usePremium();
  const deviceId = useSession((s) => s.deviceId);
  const [cfg, setCfg] = useState<AvatarConfig>(saved ?? AVATAR_DEFAULT);
  const [tab, setTab] = useState<'hair' | 'outfit' | 'details'>('hair');
  const [name, setName] = useState('');
  const [img, setImg] = useState<GeneratedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const guest = useSession((s) => s.session?.mode === 'guest');
  const limit = limitsFor(premium, guest).savedLooks;
  const set = (p: Partial<AvatarConfig>) => setCfg((c) => ({ ...c, ...p }));

  const saveLook = () => {
    if (looks.length >= limit && guest) return askForAccount('looks');
    if (looks.length >= limit) return notify('Saved looks limit', premium ? `You can keep up to ${limit} looks. Delete one to save another.` : `Free accounts can keep ${limit} looks. Delete one, or go Premium for up to 50.`);
    useData.getState().saveLook(name.trim() || `Look ${looks.length + 1}`, cfg);
    setName('');
  };
  const generate = async () => {
    setBusy(true);
    try { setImg(await requestFutureSelfImage(cfg as unknown as Record<string, string>, deviceId)); } catch (e) { notify('AI illustration', (e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Screen header={<Header title="Future Self Studio" subtitle="An original avatar to try looks on" onBack={() => router.back()} />}>
      <View style={{ alignItems: 'center' }}><Avatar config={cfg} size={220} /></View>
      <View style={{ flexDirection: 'row', gap: space(2), marginTop: space(4) }}>
        <Button label="Use as my avatar" icon="person-circle" onPress={() => { useData.getState().setAvatar(cfg); notify('Avatar updated', 'Your profile now uses this look.'); }} style={{ flex: 1 }} />
        <Button label="Reset" variant="ghost" onPress={() => setCfg(saved ?? AVATAR_DEFAULT)} />
      </View>
      <View style={{ marginTop: space(5) }}>
        <Segmented value={tab} onChange={setTab} options={[{ value: 'hair', label: 'Hair' }, { value: 'outfit', label: 'Outfit' }, { value: 'details', label: 'Details' }]} />
      </View>
      {tab === 'hair' && (
        <View style={{ marginTop: space(4) }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{HAIR.map((h) => <Chip key={h.v} small label={h.l} selected={cfg.hairStyle === h.v} onPress={() => set({ hairStyle: h.v })} />)}</View>
          <Txt v="small" color="muted" style={{ marginTop: space(3) }}>Hair colour</Txt>
          <Swatches label="Hair colour" colors={HAIR_COLORS} value={cfg.hairColor} onChange={(c) => set({ hairColor: c })} />
          <Button label="Hairstyle guides" variant="ghost" icon="book" onPress={() => router.push('/category/appearance')} />
        </View>
      )}
      {tab === 'outfit' && (
        <View style={{ marginTop: space(4) }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>{OUTFITS.map((o) => <Chip key={o.v} small label={o.l} selected={cfg.outfit === o.v} onPress={() => set({ outfit: o.v })} />)}</View>
          <Txt v="small" color="muted" style={{ marginTop: space(3) }}>Outfit colour</Txt>
          <Swatches label="Outfit colour" colors={OUTFIT_COLORS} value={cfg.outfitColor} onChange={(c) => set({ outfitColor: c })} />
          <Button label="Outfit ideas" variant="ghost" icon="shirt" onPress={() => router.push('/category/fashion')} />
        </View>
      )}
      {tab === 'details' && (
        <View style={{ marginTop: space(4) }}>
          <Txt v="small" color="muted">Skin tone</Txt>
          <Swatches label="Skin tone" colors={SKINS} value={cfg.skin} onChange={(c) => set({ skin: c })} />
          <Txt v="small" color="muted" style={{ marginTop: space(2) }}>Aura colour</Txt>
          <Swatches label="Aura colour" colors={ACCENTS} value={cfg.accent} onChange={(c) => set({ accent: c })} />
          <Txt v="small" color="muted" style={{ marginTop: space(2) }}>Accessory</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginTop: space(2) }}>{ACCESSORIES.map((a) => <Chip key={a.v} small label={a.l} selected={cfg.accessory === a.v} onPress={() => set({ accessory: a.v })} />)}</View>
        </View>
      )}

      <SectionTitle title="Saved looks" action={`${looks.length}/${limit}`} />
      <Field label="Name this look (optional)" value={name} onChangeText={setName} placeholder="e.g. Winter coat era" maxLength={30} />
      <Button label="Save look" variant="secondary" icon="bookmark" onPress={saveLook} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space(3), paddingVertical: space(3) }}>
        {looks.map((l) => (
          <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={`Load look ${l.name}`} onPress={() => setCfg(l.config)}
            onLongPress={() => confirmAction('Delete look?', `Delete "${l.name}"?`, 'Delete', () => useData.getState().removeLook(l.id))}>
            <Avatar config={l.config} size={96} />
            <Txt v="tiny" color="muted" center numberOfLines={1} style={{ width: 96, marginTop: 4 }}>{l.name}</Txt>
          </Pressable>
        ))}
      </ScrollView>
      {looks.length ? <Txt v="tiny" color="faint">Tap a look to load it. Long-press to delete.</Txt> : null}

      <SectionTitle title="AI illustration" />
      <Card>
        <Txt>Optionally turn this avatar look into a stylised illustration. It's generated only when you tap the button, is based on the avatar settings above (never your photos), and is clearly labelled as AI-generated.</Txt>
        <Txt v="small" color="muted" style={{ marginTop: space(2) }}>{premium ? 'Premium includes a monthly allowance of illustrations.' : 'AI illustrations are part of Premium.'}{aiEnabled() ? '' : ' Not available in this build yet.'}</Txt>
        <Button label={premium ? 'Generate illustration' : 'See Premium'} variant={premium ? 'gold' : 'secondary'} icon="sparkles" loading={busy} onPress={premium ? generate : () => router.push('/premium')} style={{ marginTop: space(3) }} />
        {img ? (
          <View style={{ marginTop: space(4) }}>
            <Image source={{ uri: img.url }} style={{ width: '100%', aspectRatio: 1, borderRadius: 16 }} accessibilityLabel="AI-generated illustration of your avatar look" />
            <Txt v="tiny" color="gold" style={{ marginTop: space(2) }}>{img.label} · {img.remainingThisMonth} left this month</Txt>
          </View>
        ) : null}
      </Card>
    </Screen>
  );
}
