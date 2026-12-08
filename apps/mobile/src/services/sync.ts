/**
 * Local-first cloud sync. The device store is the source of truth for the UI (so the app works offline);
 * when cloud is enabled and the user has consented to cloud backup, dirty collections are upserted to Supabase.
 * Row-level security on every table guarantees a user can only read/write their own rows.
 */
import { useData, type DataState } from '@/state/data';
import { useSession } from '@/state/session';
import { supabase } from './supabase';

type Row = Record<string, unknown>;

async function replaceRows(table: string, userId: string, rows: Row[], key = 'id') {
  const sb = supabase()!;
  if (rows.length) {
    const { error } = await sb.from(table).upsert(rows);
    if (error) throw error;
  }
  const ids = rows.map((r) => String(r[key]).replace(/[(),"]/g, ''));
  const q = sb.from(table).delete().eq('user_id', userId);
  const { error } = ids.length ? await q.not(key, 'in', `(${ids.map((i) => `"${i}"`).join(',')})`) : await q;
  if (error) throw error;
}

const PUSHERS: Record<string, (s: DataState, userId: string) => Promise<void>> = {
  profile: async (s, userId) => {
    const { error } = await supabase()!.from('profiles').update({ display_name: s.profile.displayName, avatar: s.profile.avatar }).eq('id', userId);
    if (error) throw error;
  },
  assessment: async (s, userId) => {
    if (!s.assessment) return;
    const sb = supabase()!;
    const a = s.assessment;
    let r = await sb.from('assessments').upsert({ user_id: userId, data: a, updated_at: new Date().toISOString() });
    if (r.error) throw r.error;
    r = await sb.from('goals').upsert({ user_id: userId, main_goal: a.mainGoal, priorities: a.priorities, updated_at: new Date().toISOString() });
    if (r.error) throw r.error;
    r = await sb.from('profiles').update({ birth_year: new Date().getFullYear() - a.age }).eq('id', userId);
    if (r.error) throw r.error;
  },
  inspirations: async (s, userId) => {
    const rows = s.inspirations.map((i) => ({
      user_id: userId, character_id: i.characterId, aspects: i.aspects,
      custom: s.customCharacters.find((c) => c.id === i.characterId) ?? null,
    }));
    await replaceRows('user_inspirations', userId, rows, 'character_id');
  },
  plan: async (s, userId) => {
    if (!s.plan) return;
    const sb = supabase()!;
    await sb.from('transformation_plans').update({ is_active: false }).eq('user_id', userId).neq('id', s.plan.id);
    const { error } = await sb.from('transformation_plans').upsert({ id: s.plan.id, user_id: userId, version: s.plan.version, data: s.plan, activated_at: s.plan.activatedAt, is_active: true });
    if (error) throw error;
  },
  taskLogs: async (s, userId) => {
    const rows = Object.values(s.taskLogs).map((l) => ({ user_id: userId, date: l.date, task_id: l.taskId, status: l.status, reason: l.reason ?? null, rescheduled_to: l.rescheduledTo ?? null, updated_at: l.at }));
    if (rows.length) { const { error } = await supabase()!.from('daily_tasks').upsert(rows); if (error) throw error; }
  },
  workouts: async (s, userId) => {
    const sb = supabase()!;
    for (const w of s.workouts) {
      const { error } = await sb.from('workouts').upsert({ id: w.id, user_id: userId, date: w.date, template_id: w.templateId, template_name: w.templateName, started_at: w.startedAt, finished_at: w.finishedAt });
      if (error) throw error;
      await sb.from('workout_sets').delete().eq('workout_id', w.id);
      const sets = w.sets.map((x) => ({ workout_id: w.id, user_id: userId, exercise_id: x.exerciseId, set_index: x.setIndex, reps: x.reps ?? null, seconds: x.seconds ?? null, weight_kg: x.weightKg ?? null }));
      if (sets.length) { const r = await sb.from('workout_sets').insert(sets); if (r.error) throw r.error; }
    }
  },
  meals: (s, userId) => replaceRows('nutrition_logs', userId, s.meals.map((m) => ({ id: m.id, user_id: userId, date: m.date, name: m.name, protein_g: m.proteinG ?? null, kcal: m.kcal ?? null }))),
  water: async (s, userId) => {
    const rows = Object.entries(s.water).map(([date, glasses]) => ({ user_id: userId, date, glasses }));
    if (rows.length) { const { error } = await supabase()!.from('hydration_logs').upsert(rows); if (error) throw error; }
  },
  measurements: (s, userId) => replaceRows('progress_measurements', userId, s.measurements.map((m) => ({ id: m.id, user_id: userId, date: m.date, weight_kg: m.weightKg ?? null, waist_cm: m.waistCm ?? null, chest_cm: m.chestCm ?? null, arm_cm: m.armCm ?? null, note: m.note ?? null }))),
  photos: async (s, userId) => {
    if (!s.settings.consents.photos) return;
    const sb = supabase()!;
    for (const p of s.photos) {
      const path = `${userId}/${p.id}.jpg`;
      const { data: existing } = await sb.from('progress_photos').select('id').eq('id', p.id).maybeSingle();
      if (existing) continue;
      const body = await (await fetch(p.uri)).arrayBuffer();
      const up = await sb.storage.from('progress-photos').upload(path, body, { contentType: 'image/jpeg', upsert: true });
      if (up.error) throw up.error;
      const r = await sb.from('progress_photos').insert({ id: p.id, user_id: userId, date: p.date, storage_path: path, note: p.note ?? null });
      if (r.error) throw r.error;
    }
    const keep = s.photos.map((p) => p.id);
    const { data: rows } = await sb.from('progress_photos').select('id, storage_path').eq('user_id', userId);
    const gone = (rows ?? []).filter((r: Row) => !keep.includes(String(r.id)));
    if (gone.length) {
      await sb.storage.from('progress-photos').remove(gone.map((g: Row) => String(g.storage_path)));
      await sb.from('progress_photos').delete().in('id', gone.map((g: Row) => String(g.id)));
    }
  },
  reflections: (s, userId) => replaceRows('reflections', userId, s.reflections.map((r) => ({ id: r.id, user_id: userId, date: r.date, prompt: r.prompt, text: r.text }))),
  wardrobe: async (s, userId) => {
    await replaceRows('wardrobe_items', userId, s.wardrobe.map((w) => ({ id: w.id, user_id: userId, name: w.name, type: w.type, color: w.color })));
    await replaceRows('saved_outfits', userId, s.savedOutfits.map((k) => ({ user_id: userId, outfit_key: k })), 'outfit_key');
  },
  looks: (s, userId) => replaceRows('avatar_looks', userId, s.looks.map((l) => ({ id: l.id, user_id: userId, name: l.name, config: l.config, created_at: l.createdAt }))),
  settings: async (s, userId) => {
    const sb = supabase()!;
    const n = s.settings.notifications;
    let r = await sb.from('notification_settings').upsert({ user_id: userId, daily: n.daily, daily_time: n.dailyTime, workout: n.workout });
    if (r.error) throw r.error;
    const c = s.settings.consents;
    if (c.recordedAt) {
      r = await sb.from('consent_records').insert(
        (['photos', 'aiPersonalisation', 'cloudBackup'] as const).map((k) => ({ user_id: userId, consent_type: k, granted: c[k], version: '1.0' })),
      );
      if (r.error) throw r.error;
    }
  },
};

let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;
export const syncStatus = { lastSyncAt: null as string | null, lastError: null as string | null };

export async function pushNow(): Promise<void> {
  const session = useSession.getState().session;
  const s = useData.getState();
  if (!session || session.mode !== 'cloud' || !supabase() || running) return;
  if (!s.settings.consents.cloudBackup) return;
  const keys = s.dirty.filter((k) => PUSHERS[k]);
  if (!keys.length) return;
  running = true;
  try {
    const done: string[] = [];
    for (const k of keys) {
      try { await PUSHERS[k](useData.getState(), session.userId); done.push(k); } catch (e) { syncStatus.lastError = (e as Error).message; }
    }
    useData.getState().clearDirty(done);
    if (done.length === keys.length) { syncStatus.lastSyncAt = new Date().toISOString(); syncStatus.lastError = null; }
  } finally {
    running = false;
  }
}

/** Debounced background sync after each change. */
export function startAutoSync(): () => void {
  return useData.subscribe((s, prev) => {
    if (s.dirty === prev.dirty || !s.dirty.length) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { void pushNow(); }, 2500);
  });
}

/** On sign-in to a new device: restore the user's data from the cloud if nothing is stored locally. */
export async function pullIfEmpty(userId: string): Promise<boolean> {
  const sb = supabase();
  if (!sb || useData.getState().plan) return false;
  const [plan, assess, insp, logs, workouts, sets, profile] = await Promise.all([
    sb.from('transformation_plans').select('data').eq('user_id', userId).eq('is_active', true).maybeSingle(),
    sb.from('assessments').select('data').eq('user_id', userId).maybeSingle(),
    sb.from('user_inspirations').select('character_id, aspects, custom').eq('user_id', userId),
    sb.from('daily_tasks').select('*').eq('user_id', userId),
    sb.from('workouts').select('*').eq('user_id', userId),
    sb.from('workout_sets').select('*').eq('user_id', userId),
    sb.from('profiles').select('display_name, avatar').eq('id', userId).maybeSingle(),
  ]);
  if (!plan.data) return false;
  const taskLogs: DataState['taskLogs'] = {};
  for (const l of (logs.data ?? []) as Row[]) taskLogs[`${l.date}|${l.task_id}`] = { date: String(l.date), taskId: String(l.task_id), status: l.status as never, reason: (l.reason as string) ?? undefined, rescheduledTo: (l.rescheduled_to as string) ?? undefined, at: String(l.updated_at) };
  useData.setState({
    plan: plan.data.data,
    assessment: assess.data?.data ?? null,
    onboarded: true,
    inspirations: ((insp.data ?? []) as Row[]).map((i) => ({ characterId: String(i.character_id), aspects: i.aspects as never })),
    customCharacters: ((insp.data ?? []) as Row[]).filter((i) => i.custom).map((i) => i.custom as never),
    taskLogs,
    workouts: ((workouts.data ?? []) as Row[]).map((w) => ({
      id: String(w.id), date: String(w.date), templateId: String(w.template_id), templateName: String(w.template_name), startedAt: String(w.started_at), finishedAt: String(w.finished_at),
      sets: ((sets.data ?? []) as Row[]).filter((x) => x.workout_id === w.id).map((x) => ({ exerciseId: String(x.exercise_id), setIndex: Number(x.set_index), reps: (x.reps as number) ?? undefined, seconds: (x.seconds as number) ?? undefined, weightKg: (x.weight_kg as number) ?? undefined })),
    })),
    profile: { ...useData.getState().profile, displayName: profile.data?.display_name ?? '', avatar: profile.data?.avatar ?? null },
  });
  return true;
}
