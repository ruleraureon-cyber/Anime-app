import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { addDays } from '@/core/dates';
import type { DailyTask, TaskLog } from '@/core/types';
import { useData } from '@/state/data';
import { space } from '@/theme/theme';
import { Sheet } from './Sheet';
import { Button, Chip, Field, Txt } from './ui';

const REASONS = ['No time today', 'Feeling unwell', 'Too tired', 'Injury or pain', 'Rest day', 'Other'];

/** Complete, skip, reschedule or explain a task. Never guilt-trips. */
export function TaskSheet({ task, log, onClose }: { task: (DailyTask & { log?: TaskLog }) | null; log?: TaskLog; onClose: () => void }) {
  const { setTaskStatus, clearTaskStatus } = useData.getState();
  const [mode, setMode] = useState<'menu' | 'skip'>('menu');
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  if (!task) return null;
  const close = () => { setMode('menu'); setReason(null); setNote(''); onClose(); };
  const status = log?.status ?? task.log?.status;

  return (
    <Sheet visible={!!task} onClose={close} title={task.title}>
      {mode === 'menu' ? (
        <View style={{ gap: space(2.5) }}>
          <Txt color="muted" style={{ marginBottom: space(2) }}>{task.subtitle}</Txt>
          {status ? (
            <>
              <Txt>Marked as <Txt v="h3">{status}</Txt>{log?.reason || task.log?.reason ? ` (${log?.reason ?? task.log?.reason})` : ''}.</Txt>
              <Button label="Undo" variant="secondary" icon="arrow-undo" onPress={() => { clearTaskStatus(task.date, task.id); close(); }} />
            </>
          ) : (
            <>
              {task.kind === 'workout'
                ? <Button label="Start workout" icon="play" onPress={() => { close(); router.push('/workout'); }} />
                : <Button label="Mark as done" icon="checkmark" onPress={() => { setTaskStatus(task.date, task.id, 'done'); close(); }} />}
              {task.kind === 'workout' ? <Button label="Reschedule to tomorrow" variant="secondary" icon="calendar" onPress={() => { setTaskStatus(task.date, task.id, 'rescheduled', { rescheduledTo: addDays(task.date, 1) }); close(); }} /> : null}
              <Button label="Skip today" variant="secondary" icon="play-skip-forward" onPress={() => setMode('skip')} />
              <Button label={`Open ${task.category}`} variant="ghost" onPress={() => { close(); router.push(task.route as never); }} />
            </>
          )}
        </View>
      ) : (
        <View>
          <Txt color="muted" style={{ marginBottom: space(3) }}>That's okay. Want to tell AURA why? This helps adapt your plan (optional).</Txt>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2), marginBottom: space(4) }}>
            {REASONS.map((r) => <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />)}
          </View>
          {reason === 'Other' ? <Field label="Anything else?" value={note} onChangeText={setNote} placeholder="Optional note" /> : null}
          {reason === 'Injury or pain' ? <Txt v="small" color="gold" style={{ marginBottom: space(3) }}>Rest it, and see a health professional if pain persists. AURA won't push you to train through pain.</Txt> : null}
          <Button label="Skip" onPress={() => { setTaskStatus(task.date, task.id, 'skipped', { reason: reason === 'Other' ? note || 'Other' : reason ?? undefined }); close(); }} />
        </View>
      )}
    </Sheet>
  );
}
