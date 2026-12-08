import React, { useState } from 'react';
import { View } from 'react-native';
import { PRACTICES, getPractice } from '@/core/content';
import { today } from '@/core/dates';
import { useData } from '@/state/data';
import { space } from '@/theme/theme';
import { Button, Card, Chip, Field, Segmented, SectionTitle, Txt } from '../ui';

const PROMPTS = ['What went well today?', 'What did I avoid, and why?', 'What would my future self thank me for tomorrow?', 'What am I proud of this week?', 'What drained my energy, and what restored it?'];

export function Mindset() {
  const plan = useData((s) => s.plan)!;
  const reflections = useData((s) => s.reflections);
  const [tab, setTab] = useState<'practices' | 'reflect'>('practices');
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [text, setText] = useState('');
  const [showAll, setShowAll] = useState(false);
  const ids = showAll ? PRACTICES.map((p) => p.id) : plan.mindset.practiceIds;
  return (
    <>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'practices', label: 'Practices' }, { value: 'reflect', label: 'Reflect' }]} />
      {tab === 'practices' && (
        <View style={{ marginTop: space(5) }}>
          {ids.map((id) => { const p = getPractice(id)!; return (
            <Card key={id} style={{ marginBottom: space(3) }}>
              <Txt v="h3">{p.name} <Txt v="small" color="muted">· {p.minutes} min</Txt></Txt>
              <Txt color="muted" style={{ marginTop: 2 }}>{p.description}</Txt>
              {p.steps.map((s, i) => <Txt key={i} v="small" style={{ marginTop: space(1.5) }}>{i + 1}. {s}</Txt>)}
            </Card>
          ); })}
          <Button label={showAll ? 'Show my practices' : 'Browse all practices'} variant="secondary" onPress={() => setShowAll(!showAll)} />
          <Txt v="small" color="faint" style={{ marginTop: space(4) }}>These are self-development exercises, not therapy. If you're struggling, please reach out to someone you trust or a mental health professional.</Txt>
        </View>
      )}
      {tab === 'reflect' && (
        <View style={{ marginTop: space(5) }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginBottom: space(4) }}>
            {PROMPTS.map((p) => <Chip key={p} small label={p} selected={prompt === p} onPress={() => setPrompt(p)} />)}
          </View>
          <Field label={prompt} value={text} onChangeText={setText} multiline style={{ minHeight: 110, textAlignVertical: 'top' }} placeholder="Write freely — this stays private to you." />
          <Button label="Save reflection" icon="checkmark" disabled={!text.trim()} onPress={() => { useData.getState().addReflection({ date: today(), prompt, text: text.trim() }); setText(''); }} />
          <SectionTitle title="Past reflections" />
          {reflections.length === 0 ? <Txt color="muted">Your reflections will appear here.</Txt> : [...reflections].reverse().slice(0, 30).map((r) => (
            <Card key={r.id} style={{ marginBottom: space(2) }}>
              <Txt v="tiny" color="muted">{r.date} · {r.prompt}</Txt>
              <Txt style={{ marginTop: space(1) }}>{r.text}</Txt>
            </Card>
          ))}
        </View>
      )}
    </>
  );
}
