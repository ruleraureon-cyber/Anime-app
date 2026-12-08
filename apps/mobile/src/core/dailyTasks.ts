import { getExercise, getHabit } from './content';
import { addDays, dateRange, parseISODate, weekStart, weekday } from './dates';
import type { DailyTask, Plan, TaskLog, WorkoutTemplate } from './types';

export const logKey = (date: string, taskId: string) => `${date}|${taskId}`;

/** Scheduled workout template for a date, with any gentle-restart (deload) applied. */
export function workoutForDate(plan: Plan, date: string): WorkoutTemplate | null {
  const t = plan.physique.schedule[String(weekday(date))];
  if (!t) return null;
  return applyDeload(plan, date, t);
}

export function applyDeload(plan: Plan, date: string, t: WorkoutTemplate): WorkoutTemplate {
  if (!plan.deloadUntil || date > plan.deloadUntil) return t;
  return { ...t, name: `${t.name} (gentle restart)`, items: t.items.map((i) => ({ ...i, sets: Math.max(1, i.sets - 1) })), estMinutes: Math.max(10, Math.round(t.estMinutes * 0.7)) };
}

function habitRotation(plan: Plan, date: string): string[] {
  const ids = plan.habitIds;
  if (ids.length <= 3) return ids;
  // First habit is the anchor every day; the remaining habits rotate two at a time.
  const rest = ids.slice(1);
  const dayIndex = Math.floor(parseISODate(date).getTime() / 86400000);
  const a = rest[dayIndex % rest.length];
  const b = rest[(dayIndex + 1) % rest.length];
  return [ids[0], a, b];
}

/**
 * Tasks planned for a date, generated from the user's own plan.
 * Workouts can be rescheduled: a 'rescheduled' log removes it from its original date and adds it to the new one.
 */
export function tasksForDate(plan: Plan | null, date: string, logs: Record<string, TaskLog>): DailyTask[] {
  if (!plan || !plan.activatedAt) return [];
  const start = plan.activatedAt.slice(0, 10);
  if (date < start) return [];
  const tasks: DailyTask[] = [];

  const w = workoutForDate(plan, date);
  const own = logs[logKey(date, 'workout')];
  if (w && own?.status !== 'rescheduled') {
    tasks.push({ id: 'workout', date, kind: 'workout', category: 'physique', title: w.name, subtitle: `${w.items.length} exercises · ~${w.estMinutes} min`, route: '/workout' });
  }
  // Workouts moved into this date from an earlier day.
  for (const l of Object.values(logs)) {
    if (l.taskId === 'workout' && l.status === 'rescheduled' && l.rescheduledTo === date) {
      const mw = workoutForDate(plan, l.date);
      if (mw && !tasks.some((t) => t.id === 'workout')) {
        tasks.push({ id: 'workout', date, kind: 'workout', category: 'physique', title: mw.name, subtitle: `Moved from ${l.date} · ~${mw.estMinutes} min`, route: '/workout', movedFrom: l.date });
      }
    }
  }
  for (const hid of habitRotation(plan, date)) {
    const h = getHabit(hid);
    if (!h) continue;
    tasks.push({ id: `habit:${hid}`, date, kind: 'habit', category: h.category, title: h.name, subtitle: categoryLabel(h.category), route: `/category/${h.category}` });
  }
  return tasks;
}

export function categoryLabel(c: string) { return c.charAt(0).toUpperCase() + c.slice(1); }

/** The workout to perform today: the scheduled one, or one moved into today. */
export function todaysWorkout(plan: Plan | null, date: string, logs: Record<string, TaskLog>): WorkoutTemplate | null {
  if (!plan) return null;
  const task = tasksForDate(plan, date, logs).find((t) => t.id === 'workout');
  if (!task) return null;
  return workoutForDate(plan, task.movedFrom ?? date);
}

/** Next planned workout from a date onwards (for Home and the assistant). */
export function nextWorkout(plan: Plan | null, from: string, logs: Record<string, TaskLog>): { date: string; template: WorkoutTemplate } | null {
  if (!plan) return null;
  for (let i = 0; i < 14; i++) {
    const d = addDays(from, i);
    const t = tasksForDate(plan, d, logs).find((x) => x.id === 'workout');
    if (t && logs[logKey(d, 'workout')]?.status !== 'done') {
      const template = workoutForDate(plan, t.movedFrom ?? d);
      if (template) return { date: d, template };
    }
  }
  return null;
}

export function weekDates(date: string): string[] {
  const s = weekStart(date);
  return dateRange(s, addDays(s, 6));
}

export function exerciseName(id: string) { return getExercise(id)?.name ?? id; }
