import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { HABITS } from '@/core/content';
import { addDays, today } from '@/core/dates';
import { logKey } from '@/core/dailyTasks';
import { useData } from '@/state/data';
import { space, useTheme } from '@/theme/theme';
import { Button, Card, Segmented, Txt, type IconName } from '../ui';

const MAX_HABITS = 5;

export function Lifestyle() {
  const t = useTheme();
  const plan = useData((s) => s.plan)!;
  const logs = useData((s) => s.taskLogs);
  const [tab, setTab] = useState<'routine' | 'habits'>('routine');
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today(), -i));
  const doneCount = (id: string) => last7.filter((d) => logs[logKey(d, `habit:${id}`)]?.status === 'done').length;
  const full = plan.habitIds.length >= MAX_HABITS;
  return (
    <>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'routine', label: 'Daily routine' }, { value: 'habits', label: 'Habits' }]} />
      {tab === 'routine' && (
        <View style={{ marginTop: space(5) }}>
          <Card highlight>
            <Txt v="small" color="muted">Sleep target</Txt>
            <Txt v="h2">{plan.lifestyle.sleepHours} h · {plan.lifestyle.bedtime} → {plan.lifestyle.wakeTime}</Txt>
          </Card>
          {plan.lifestyle.routine.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: space(4), marginTop: space(4) }}>
              <Txt v="h3" color="gold" style={{ width: 56 }}>{r.time}</Txt>
              <Txt style={{ flex: 1 }}>{r.label}</Txt>
            </View>
          ))}
          <Button label="Change wake time or schedule" variant="secondary" icon="options" onPress={() => router.push('/edit-plan')} style={{ marginTop: space(6) }} />
          <Button label="Reminder settings" variant="ghost" icon="notifications" onPress={() => router.push('/notifications')} style={{ marginTop: space(2) }} />
        </View>
      )}
      {tab === 'habits' && (
        <View style={{ marginTop: space(5) }}>
          <Txt color="muted">Up to {MAX_HABITS} habits rotate into your daily tasks (three per day). Fewer habits, done consistently, beat many done rarely.</Txt>
          {HABITS.map((h) => {
            const on = plan.habitIds.includes(h.id);
            const disabled = !on && full;
            return (
              <Card key={h.id} style={{ marginTop: space(3), flexDirection: 'row', alignItems: 'center', gap: space(3), opacity: disabled ? 0.5 : 1 }}>
                <Ionicons name={h.icon as IconName} size={22} color={on ? t.gold : t.textMuted} />
                <View style={{ flex: 1 }}>
                  <Txt v="h3">{h.name}</Txt>
                  <Txt v="small" color="muted">{h.category} · {on ? `done ${doneCount(h.id)} of last 7 days` : disabled ? `limit of ${MAX_HABITS} reached` : 'not in plan'}</Txt>
                </View>
                <Pressable accessibilityRole="switch" accessibilityState={{ checked: on, disabled }} accessibilityLabel={`${on ? 'Remove' : 'Add'} ${h.name}`} disabled={disabled} hitSlop={8} onPress={() => useData.getState().toggleHabit(h.id)}>
                  <Ionicons name={on ? 'checkmark-circle' : 'add-circle-outline'} size={28} color={on ? t.success : t.primary} />
                </Pressable>
              </Card>
            );
          })}
        </View>
      )}
    </>
  );
}
