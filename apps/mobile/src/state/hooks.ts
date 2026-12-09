import { useSession } from './session';
import { shouldAskForAccount, shouldShowPremium } from '@/core/nudges';
import { useMemo } from 'react';
import { findCharacter } from '@/core/content';
import { logKey, nextWorkout, tasksForDate } from '@/core/dailyTasks';
import { today } from '@/core/dates';
import { exerciseName } from '@/core/dailyTasks';
import type { AssistantContext } from '@/core/orchestrator';
import { adherence, computeStats, currentStreak, weekSummary } from '@/core/progress';
import { isPremium, useData } from './data';

export function useTodayTasks(date = today()) {
  const plan = useData((s) => s.plan);
  const logs = useData((s) => s.taskLogs);
  return useMemo(() => tasksForDate(plan, date, logs).map((t) => ({ ...t, log: logs[logKey(date, t.id)] })), [plan, logs, date]);
}

export function useStats() {
  const plan = useData((s) => s.plan);
  const logs = useData((s) => s.taskLogs);
  const workouts = useData((s) => s.workouts);
  const reflections = useData((s) => s.reflections);
  return useMemo(() => {
    const d = today();
    return { stats: computeStats(plan, d, logs, workouts, reflections), week: weekSummary(plan, d, logs), adherence: adherence(plan, d, logs) };
  }, [plan, logs, workouts, reflections]);
}

/** True while the person is trying AURA without an account. */
export function useIsGuest() {
  return useSession((s) => s.session?.mode === 'guest');
}

/** Which soft prompt (if any) to show: account for guests, Premium later for engaged account holders. */
export function useNudge(): 'account' | 'premium' | null {
  const { stats } = useStats();
  const mode = useSession((s) => s.session?.mode);
  const premium = usePremium();
  const activatedAt = useData((s) => s.plan?.activatedAt);
  const dismissed = useData((s) => s.nudges);
  if (!mode) return null;
  const input = { mode, premium, stats, activatedAt, dismissed };
  return shouldAskForAccount(input) ? 'account' : shouldShowPremium(input) ? 'premium' : null;
}

export function usePremium() {
  return useData((s) => isPremium(s));
}

export function usePrimaryCharacter() {
  const plan = useData((s) => s.plan);
  const insp = useData((s) => s.inspirations);
  const custom = useData((s) => s.customCharacters);
  const list = plan?.inspirations?.length ? plan.inspirations : insp;
  return list.map((i) => findCharacter(i.characterId, custom)).find(Boolean) ?? null;
}

export function buildAssistantContext(screen: string): AssistantContext {
  const s = useData.getState();
  const d = today();
  const tasks = tasksForDate(s.plan, d, s.taskLogs);
  const nw = nextWorkout(s.plan, d, s.taskLogs);
  const week = weekSummary(s.plan, d, s.taskLogs);
  let missed = 0;
  for (let i = 1; i <= 3; i++) {
    const dd = new Date(); dd.setDate(dd.getDate() - i);
    const iso = dd.toISOString().slice(0, 10);
    const ts = tasksForDate(s.plan, iso, s.taskLogs);
    if (ts.length && ts.every((t) => s.taskLogs[logKey(iso, t.id)]?.status !== 'done')) missed++;
  }
  return {
    screen,
    name: s.profile.displayName || 'there',
    minor: (s.assessment?.age ?? 18) < 18,
    plan: s.plan,
    customCharacters: s.customCharacters,
    todayTasks: tasks.map((t) => ({ title: t.title, status: s.taskLogs[logKey(d, t.id)]?.status ?? 'pending' })),
    nextWorkout: nw ? { date: nw.date, name: nw.template.name, exercises: nw.template.items.map((i) => exerciseName(i.exerciseId)) } : null,
    week: { done: week.done, planned: week.planned },
    streak: currentStreak(s.plan, d, s.taskLogs),
    missedRecently: missed,
  };
}
