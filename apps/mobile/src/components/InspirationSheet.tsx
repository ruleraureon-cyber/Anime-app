import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { findCharacter } from '@/core/content';
import { limitsFor } from '@/core/entitlements';
import { ASPECTS, type Aspect } from '@/core/types';
import { usePremium } from '@/state/hooks';
import { useData } from '@/state/data';
import { space } from '@/theme/theme';
import { Sheet } from './Sheet';
import { Button, Chip, Txt } from './ui';

const LABEL: Record<Aspect, string> = { physique: 'Physique', appearance: 'Appearance & hair', fashion: 'Fashion', lifestyle: 'Lifestyle', mindset: 'Mindset & discipline' };

/** Choose which aspects of a character inspire you. Enforces the free/premium inspiration limit. */
export function InspirationSheet({ characterId, onClose }: { characterId: string | null; onClose: () => void }) {
  const custom = useData((s) => s.customCharacters);
  const inspirations = useData((s) => s.inspirations);
  const setInspiration = useData((s) => s.setInspiration);
  const removeInspiration = useData((s) => s.removeInspiration);
  const premium = usePremium();
  const existing = inspirations.find((i) => i.characterId === characterId);
  const [aspects, setAspects] = useState<Aspect[]>(existing?.aspects ?? ['physique', 'mindset']);
  useEffect(() => { setAspects(existing?.aspects ?? ['physique', 'mindset']); }, [characterId]); // eslint-disable-line react-hooks/exhaustive-deps
  const c = characterId ? findCharacter(characterId, custom) : null;
  if (!c) return null;
  const limit = limitsFor(premium).inspirations;

  const save = () => {
    if (!aspects.length) return Alert.alert('Choose at least one area', 'Pick what this character inspires for you.');
    if (!existing && inspirations.length >= limit) {
      onClose();
      if (premium) return Alert.alert('Limit reached', `You can combine up to ${limit} inspirations. Remove one first.`);
      return Alert.alert('One inspiration on Free', 'Free accounts have one active inspiration. Replace your current one, or go Premium to combine up to five.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Replace', onPress: () => { inspirations.forEach((i) => removeInspiration(i.characterId)); setInspiration(c.id, aspects); } },
        { text: 'See Premium', onPress: () => router.push('/premium') },
      ]);
    }
    setInspiration(c.id, aspects);
    onClose();
  };

  return (
    <Sheet visible={!!characterId} onClose={onClose} title={`${c.name} inspires my…`}>
      <Txt color="muted" style={{ marginBottom: space(4) }}>Pick one or more areas. AURA combines all your inspirations into one plan.</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {ASPECTS.map((a) => (
          <Chip key={a} label={LABEL[a]} selected={aspects.includes(a)} onPress={() => setAspects((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]))} />
        ))}
      </View>
      <Button label={existing ? 'Update inspiration' : 'Choose as inspiration'} onPress={save} style={{ marginTop: space(6) }} />
      {existing ? <Button label="Remove inspiration" variant="ghost" onPress={() => { removeInspiration(c.id); onClose(); }} style={{ marginTop: space(2) }} /> : null}
      <Txt v="small" color="faint" center style={{ marginTop: space(3) }}>{premium ? `Premium: up to ${limit} inspirations` : 'Free: 1 inspiration · Premium: up to 5'}</Txt>
    </Sheet>
  );
}
