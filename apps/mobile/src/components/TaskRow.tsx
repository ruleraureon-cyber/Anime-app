import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import type { DailyTask, TaskLog } from '@/core/types';
import { useData } from '@/state/data';
import { radius, space, useTheme } from '@/theme/theme';
import { Txt, tap } from './ui';

export function TaskRow({ task, onOpen }: { task: DailyTask & { log?: TaskLog }; onOpen: () => void }) {
  const t = useTheme();
  const status = task.log?.status;
  const { setTaskStatus, clearTaskStatus } = useData.getState();
  const done = status === 'done';
  const toggle = () => {
    tap();
    if (task.kind === 'workout' && !status) return onOpen();
    if (status) clearTaskStatus(task.date, task.id); else setTaskStatus(task.date, task.id, 'done');
  };
  const icon = done ? 'checkmark-circle' : status === 'skipped' ? 'remove-circle-outline' : status === 'rescheduled' ? 'calendar-outline' : 'ellipse-outline';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(3), paddingVertical: space(3), paddingHorizontal: space(3.5), borderRadius: radius.md, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, marginBottom: space(2) }}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${task.title}${status ? `, ${status}` : ''}`} hitSlop={10} onPress={toggle}>
        <Ionicons name={icon} size={26} color={done ? t.success : status ? t.textFaint : t.primary} />
      </Pressable>
      <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Options for ${task.title}`} onPress={() => { tap(); onOpen(); }}>
        <Txt v="h3" style={done ? { textDecorationLine: 'line-through', opacity: 0.6 } : undefined}>{task.title}</Txt>
        <Txt v="small" color="muted">{status === 'skipped' ? `Skipped${task.log?.reason ? ` · ${task.log.reason}` : ''}` : status === 'rescheduled' ? 'Moved to tomorrow' : task.subtitle}</Txt>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="More options" hitSlop={10} onPress={() => { tap(); onOpen(); }}>
        <Ionicons name={task.kind === 'workout' && !status ? 'play-circle' : 'ellipsis-horizontal'} size={task.kind === 'workout' && !status ? 28 : 20} color={task.kind === 'workout' && !status ? t.primary : t.textFaint} />
      </Pressable>
    </View>
  );
}
