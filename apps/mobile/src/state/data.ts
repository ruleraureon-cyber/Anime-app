/**
 * Per-user data store, persisted on-device (keyed by user id) so the app works offline.
 * When cloud sync is enabled, changes are also pushed to Supabase (see services/sync.ts).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { addDays, today } from '@/core/dates';
import { logKey, todaysWorkout } from '@/core/dailyTasks';
import { DEFAULT_ASSESSMENT, generatePlan } from '@/core/planGenerator';
import type {
  Assessment, Aspect, AvatarConfig, Character, ChatMessage, Inspiration, MealLog, Measurement, Plan, PlanChange, ProgressPhoto, Reflection, SavedLook, SetLog,
  TaskLog, TaskStatus, WardrobeItem, WorkoutLog, WorkoutTemplate,
} from '@/core/types';

let currentUser: string | null = null;
export const setDataUser = (id: string | null) => { currentUser = id; };

const userScopedStorage: StateStorage = {
  getItem: (name) => (currentUser ? AsyncStorage.getItem(`${name}:${currentUser}`) : null),
  setItem: (name, value) => { if (currentUser) return AsyncStorage.setItem(`${name}:${currentUser}`, value); },
  removeItem: (name) => { if (currentUser) return AsyncStorage.removeItem(`${name}:${currentUser}`); },
};

export const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export interface ActiveWorkout { template: WorkoutTemplate; date: string; startedAt: string; sets: SetLog[] }

export interface Settings {
  notifications: { daily: boolean; dailyTime: string; workout: boolean };
  consents: { photos: boolean; aiPersonalisation: boolean; cloudBackup: boolean; recordedAt: string | null };
  devPremiumPreview: boolean;
}

export interface Entitlement { premium: boolean; source: 'server' | 'none'; expiresAt: string | null; checkedAt: string | null }

export interface DataState {
  profile: { displayName: string; avatar: AvatarConfig | null; createdAt: string };
  onboarded: boolean;
  assessment: Assessment | null;
  inspirations: Inspiration[];
  customCharacters: Character[];
  plan: Plan | null;
  draftPlan: Plan | null;
  taskLogs: Record<string, TaskLog>;
  workouts: WorkoutLog[];
  activeWorkout: ActiveWorkout | null;
  meals: MealLog[];
  water: Record<string, number>;
  measurements: Measurement[];
  photos: ProgressPhoto[];
  reflections: Reflection[];
  wardrobe: WardrobeItem[];
  savedOutfits: string[];
  looks: SavedLook[];
  chat: ChatMessage[];
  settings: Settings;
  entitlement: Entitlement;
  aiUsage: { date: string; count: number };
  /** When each soft prompt was last dismissed ("Later"). */
  nudges: { account: string | null; premium: string | null };
  dirty: string[];
}

export interface DataActions {
  reset: () => void;
  setDisplayName: (n: string) => void;
  setAvatar: (a: AvatarConfig) => void;
  setAssessment: (a: Assessment) => void;
  setInspiration: (characterId: string, aspects: Aspect[]) => void;
  removeInspiration: (characterId: string) => void;
  addCustomCharacter: (c: Character) => void;
  buildDraftPlan: () => Plan;
  activateDraft: () => void;
  discardDraft: () => void;
  setTaskStatus: (date: string, taskId: string, status: TaskStatus, extra?: { reason?: string; rescheduledTo?: string }) => void;
  clearTaskStatus: (date: string, taskId: string) => void;
  startWorkout: (date: string) => boolean;
  logSet: (s: SetLog) => void;
  removeSet: (exerciseId: string, setIndex: number) => void;
  finishWorkout: () => WorkoutLog | null;
  cancelWorkout: () => void;
  applyChange: (c: PlanChange) => string;
  toggleHabit: (id: string) => void;
  addMeal: (m: Omit<MealLog, 'id'>) => void;
  removeMeal: (id: string) => void;
  setWater: (date: string, n: number) => void;
  addMeasurement: (m: Omit<Measurement, 'id'>) => void;
  addPhoto: (p: Omit<ProgressPhoto, 'id'>) => void;
  removePhoto: (id: string) => void;
  addReflection: (r: Omit<Reflection, 'id'>) => void;
  addWardrobeItem: (w: Omit<WardrobeItem, 'id'>) => void;
  removeWardrobeItem: (id: string) => void;
  toggleSavedOutfit: (key: string) => void;
  saveLook: (name: string, config: AvatarConfig) => void;
  removeLook: (id: string) => void;
  addChat: (m: Omit<ChatMessage, 'id' | 'at'>) => void;
  clearChat: () => void;
  updateSettings: (s: Partial<Settings>) => void;
  setEntitlement: (e: Entitlement) => void;
  countAiMessage: () => void;
  dismissNudge: (kind: 'account' | 'premium') => void;
  clearDirty: (keys: string[]) => void;
}

const initial = (): DataState => ({
  profile: { displayName: '', avatar: null, createdAt: new Date().toISOString() },
  onboarded: false,
  assessment: null,
  inspirations: [],
  customCharacters: [],
  plan: null,
  draftPlan: null,
  taskLogs: {},
  workouts: [],
  activeWorkout: null,
  meals: [],
  water: {},
  measurements: [],
  photos: [],
  reflections: [],
  wardrobe: [],
  savedOutfits: [],
  looks: [],
  chat: [],
  settings: {
    notifications: { daily: false, dailyTime: '08:00', workout: false },
    consents: { photos: false, aiPersonalisation: true, cloudBackup: true, recordedAt: null },
    devPremiumPreview: false,
  },
  entitlement: { premium: false, source: 'none', expiresAt: null, checkedAt: null },
  aiUsage: { date: '', count: 0 },
  nudges: { account: null, premium: null },
  dirty: [],
});

const mark = (s: DataState, ...keys: string[]) => Array.from(new Set([...s.dirty, ...keys]));

export const useData = create<DataState & DataActions>()(
  persist(
    (set, get) => ({
      ...initial(),
      reset: () => set(initial()),
      setDisplayName: (displayName) => set((s) => ({ profile: { ...s.profile, displayName: displayName.slice(0, 40) }, dirty: mark(s, 'profile') })),
      setAvatar: (avatar) => set((s) => ({ profile: { ...s.profile, avatar }, dirty: mark(s, 'profile') })),
      setAssessment: (assessment) => set((s) => ({ assessment, dirty: mark(s, 'assessment') })),
      setInspiration: (characterId, aspects) =>
        set((s) => {
          const others = s.inspirations.filter((i) => i.characterId !== characterId);
          return { inspirations: [...others, { characterId, aspects }], dirty: mark(s, 'inspirations') };
        }),
      removeInspiration: (characterId) => set((s) => ({ inspirations: s.inspirations.filter((i) => i.characterId !== characterId), dirty: mark(s, 'inspirations') })),
      addCustomCharacter: (c) => set((s) => ({ customCharacters: [...s.customCharacters.filter((x) => x.id !== c.id), c], dirty: mark(s, 'inspirations') })),
      buildDraftPlan: () => {
        const s = get();
        const plan = generatePlan(s.assessment ?? DEFAULT_ASSESSMENT, s.inspirations, s.customCharacters);
        set({ draftPlan: plan });
        return plan;
      },
      activateDraft: () =>
        set((s) => {
          if (!s.draftPlan) return {};
          const version = (s.plan?.version ?? 0) + 1;
          return { plan: { ...s.draftPlan, version, activatedAt: new Date().toISOString() }, draftPlan: null, onboarded: true, dirty: mark(s, 'plan') };
        }),
      discardDraft: () => set({ draftPlan: null }),
      setTaskStatus: (date, taskId, status, extra) =>
        set((s) => ({ taskLogs: { ...s.taskLogs, [logKey(date, taskId)]: { date, taskId, status, ...extra, at: new Date().toISOString() } }, dirty: mark(s, 'taskLogs') })),
      clearTaskStatus: (date, taskId) =>
        set((s) => {
          const next = { ...s.taskLogs };
          delete next[logKey(date, taskId)];
          return { taskLogs: next, dirty: mark(s, 'taskLogs') };
        }),
      startWorkout: (date) => {
        const s = get();
        if (s.activeWorkout) return true;
        const template = todaysWorkout(s.plan, date, s.taskLogs);
        if (!template) return false;
        set({ activeWorkout: { template, date, startedAt: new Date().toISOString(), sets: [] } });
        return true;
      },
      logSet: (entry) =>
        set((s) => {
          if (!s.activeWorkout) return {};
          const sets = s.activeWorkout.sets.filter((x) => !(x.exerciseId === entry.exerciseId && x.setIndex === entry.setIndex));
          return { activeWorkout: { ...s.activeWorkout, sets: [...sets, entry] } };
        }),
      removeSet: (exerciseId, setIndex) =>
        set((s) => (s.activeWorkout ? { activeWorkout: { ...s.activeWorkout, sets: s.activeWorkout.sets.filter((x) => !(x.exerciseId === exerciseId && x.setIndex === setIndex)) } } : {})),
      finishWorkout: () => {
        const s = get();
        const a = s.activeWorkout;
        if (!a || a.sets.length === 0) return null;
        const log: WorkoutLog = { id: uid(), date: a.date, templateId: a.template.id, templateName: a.template.name, startedAt: a.startedAt, finishedAt: new Date().toISOString(), sets: a.sets };
        set((st) => ({
          workouts: [...st.workouts, log],
          activeWorkout: null,
          taskLogs: { ...st.taskLogs, [logKey(a.date, 'workout')]: { date: a.date, taskId: 'workout', status: 'done', at: log.finishedAt } },
          dirty: mark(st, 'workouts', 'taskLogs'),
        }));
        return log;
      },
      cancelWorkout: () => set({ activeWorkout: null }),
      applyChange: (c) => {
        const s = get();
        const t = today();
        if (c.kind === 'gentle_restart') {
          if (!s.plan) return 'You need an active plan first.';
          set((st) => ({ plan: st.plan && { ...st.plan, deloadUntil: addDays(t, 6) }, dirty: mark(st, 'plan') }));
          return 'Done. Your workouts for the next 7 days are lighter so you can ease back in.';
        }
        if (c.kind === 'reschedule_today_workout') {
          if (!todaysWorkout(s.plan, t, s.taskLogs)) return "You don't have a workout scheduled today.";
          get().setTaskStatus(t, 'workout', 'rescheduled', { rescheduledTo: addDays(t, 1) });
          return "Done. Today's workout has moved to tomorrow.";
        }
        if (c.kind === 'set_days_per_week') {
          const a = { ...(s.assessment ?? DEFAULT_ASSESSMENT), daysPerWeek: c.days, preferredDays: undefined };
          const plan = generatePlan(a, s.inspirations, s.customCharacters);
          set((st) => ({ assessment: a, plan: { ...plan, version: (st.plan?.version ?? 0) + 1, activatedAt: new Date().toISOString() }, dirty: mark(st, 'assessment', 'plan') }));
          return `Done. Your plan now has ${c.days} training day${c.days > 1 ? 's' : ''} a week.`;
        }
        return 'That change is not supported.';
      },
      toggleHabit: (id) =>
        set((s) => {
          if (!s.plan) return {};
          const on = s.plan.habitIds.includes(id);
          const habitIds = on ? s.plan.habitIds.filter((h) => h !== id) : [...s.plan.habitIds, id].slice(0, 6);
          return { plan: { ...s.plan, habitIds }, dirty: mark(s, 'plan') };
        }),
      addMeal: (m) => set((s) => ({ meals: [...s.meals, { ...m, id: uid() }], dirty: mark(s, 'meals') })),
      removeMeal: (id) => set((s) => ({ meals: s.meals.filter((m) => m.id !== id), dirty: mark(s, 'meals') })),
      setWater: (date, n) => set((s) => ({ water: { ...s.water, [date]: Math.max(0, Math.min(20, n)) }, dirty: mark(s, 'water') })),
      addMeasurement: (m) => set((s) => ({ measurements: [...s.measurements, { ...m, id: uid() }], dirty: mark(s, 'measurements') })),
      addPhoto: (p) => set((s) => ({ photos: [...s.photos, { ...p, id: uid() }], dirty: mark(s, 'photos') })),
      removePhoto: (id) => set((s) => ({ photos: s.photos.filter((p) => p.id !== id), dirty: mark(s, 'photos') })),
      addReflection: (r) => set((s) => ({ reflections: [...s.reflections, { ...r, id: uid() }], dirty: mark(s, 'reflections') })),
      addWardrobeItem: (w) => set((s) => ({ wardrobe: [...s.wardrobe, { ...w, id: uid() }], dirty: mark(s, 'wardrobe') })),
      removeWardrobeItem: (id) => set((s) => ({ wardrobe: s.wardrobe.filter((w) => w.id !== id), dirty: mark(s, 'wardrobe') })),
      toggleSavedOutfit: (key) => set((s) => ({ savedOutfits: s.savedOutfits.includes(key) ? s.savedOutfits.filter((k) => k !== key) : [...s.savedOutfits, key], dirty: mark(s, 'wardrobe') })),
      saveLook: (name, config) => set((s) => ({ looks: [...s.looks, { id: uid(), name: name.slice(0, 30), config, createdAt: new Date().toISOString() }], dirty: mark(s, 'looks') })),
      removeLook: (id) => set((s) => ({ looks: s.looks.filter((l) => l.id !== id), dirty: mark(s, 'looks') })),
      addChat: (m) => set((s) => ({ chat: [...s.chat, { ...m, id: uid(), at: new Date().toISOString() }].slice(-100) })),
      clearChat: () => set({ chat: [] }),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch }, dirty: mark(s, 'settings') })),
      setEntitlement: (entitlement) => set({ entitlement }),
      dismissNudge: (kind) => set((s) => ({ nudges: { ...s.nudges, [kind]: new Date().toISOString() } })),
      countAiMessage: () => set((s) => { const d = today(); return { aiUsage: { date: d, count: s.aiUsage.date === d ? s.aiUsage.count + 1 : 1 } }; }),
      clearDirty: (keys) => set((s) => ({ dirty: s.dirty.filter((k) => !keys.includes(k)) })),
    }),
    {
      name: 'aura.data',
      version: 1,
      storage: createJSONStorage(() => userScopedStorage),
      skipHydration: true,
    },
  ),
);

/** Premium is only true when the server has validated an entitlement (or a dev-only preview in development builds). */
export const isPremium = (s: Pick<DataState, 'entitlement' | 'settings'>) => s.entitlement.premium || (__DEV__ && s.settings.devPremiumPreview);

/** Switches the data store to a user: clears memory, then loads that user's on-device data. */
export async function loadUserData(userId: string | null) {
  // Reset in memory while no user is selected, so the reset is never written over the user's saved data.
  setDataUser(null);
  useData.setState(initial());
  setDataUser(userId);
  if (userId) await useData.persist.rehydrate();
}

/** Storage key for a user's on-device data. */
const dataKey = (userId: string) => `aura.data:${userId}`;

/**
 * Carries a guest's on-device data over to the account they just created or signed in to.
 * Only copies when the account has no data yet on this device, so an existing account is never overwritten.
 * Returns true when data was carried over.
 */
export async function adoptGuestData(guestId: string, userId: string): Promise<boolean> {
  const guest = await AsyncStorage.getItem(dataKey(guestId));
  if (!guest) return false;
  const existing = await AsyncStorage.getItem(dataKey(userId));
  if (existing) {
    try { if (JSON.parse(existing)?.state?.onboarded) return false; } catch { /* unreadable: replace */ }
  }
  const parsed = JSON.parse(guest);
  // Everything is new to the account: mark all of it for cloud sync.
  if (parsed?.state) parsed.state.dirty = ['profile', 'assessment', 'inspirations', 'customCharacters', 'plan', 'taskLogs', 'workouts', 'meals', 'water', 'measurements', 'photos', 'reflections', 'wardrobe', 'savedOutfits', 'looks', 'settings'];
  await AsyncStorage.setItem(dataKey(userId), JSON.stringify(parsed));
  await AsyncStorage.removeItem(dataKey(guestId));
  return true;
}

/** Permanently removes the current user's on-device data (account deletion). */
export async function wipeUserData() {
  await useData.persist.clearStorage();
  setDataUser(null);
  useData.setState(initial());
}
