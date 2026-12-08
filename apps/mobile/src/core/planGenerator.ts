import { CARE, EXERCISES, HABITS, MEALS, PRACTICES, findCharacter, getHabit, getStyle, getHairstyle } from './content';
import { timeAdd } from './dates';
import type {
  Assessment, Category, Character, Diet, Equipment, Exercise, Inspiration, MainGoal, Meal, Milestone, PhysiqueFocus, Plan, WorkoutItem, WorkoutTemplate,
} from './types';

const ALL_EQUIPMENT: Equipment[] = ['dumbbells', 'bench', 'barbell', 'rack', 'machine', 'band', 'pullup-bar', 'bar', 'rope'];

export const GOAL_FOCUS: Record<MainGoal, PhysiqueFocus> = {
  'build-muscle': 'strength',
  'get-lean': 'lean',
  athletic: 'athletic',
  'style-confidence': 'lean',
  discipline: 'endurance',
  'all-round': 'athletic',
};

export const DEFAULT_ASSESSMENT: Assessment = {
  age: 25,
  mainGoal: 'all-round',
  priorities: ['physique', 'appearance', 'mindset'],
  experience: 'beginner',
  location: 'home',
  equipment: [],
  daysPerWeek: 3,
  minutesPerSession: 30,
  wakeTime: '07:00',
  skinType: 'unsure',
  hairType: 'unsure',
  fashionFit: 'both',
  fashionBudget: 'budget',
  diet: 'omnivore',
  exclusions: [],
};

export const DEFAULT_TRAINING_DAYS: Record<number, number[]> = {
  1: [3], 2: [1, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 5, 6], 6: [1, 2, 3, 4, 5, 6],
};

export const isMinor = (a: Pick<Assessment, 'age'>) => a.age < 18;
export const MIN_AGE = 13;

export function validateAssessment(a: Assessment): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(a.age) || a.age < MIN_AGE) errors.push(`AURA is for people aged ${MIN_AGE} and over.`);
  if (a.age > 120) errors.push('Please enter a valid age.');
  if (a.daysPerWeek < 1 || a.daysPerWeek > 6) errors.push('Choose between 1 and 6 training days.');
  if (a.heightCm !== undefined && (a.heightCm < 100 || a.heightCm > 250)) errors.push('Height looks incorrect.');
  if (a.weightKg !== undefined && (a.weightKg < 30 || a.weightKg > 300)) errors.push('Weight looks incorrect.');
  return errors;
}

/** Diet compatibility: a pescatarian can eat vegetarian meals, everyone can eat vegan meals, etc. */
export function mealFitsDiet(meal: Meal, diet: Diet, exclusions: string[]): boolean {
  if (meal.contains.some((c) => exclusions.includes(c))) return false;
  const allowed: Record<Diet, Diet[]> = {
    omnivore: ['omnivore', 'vegetarian', 'vegan', 'pescatarian'],
    pescatarian: ['pescatarian', 'vegetarian', 'vegan'],
    vegetarian: ['vegetarian', 'vegan'],
    vegan: ['vegan'],
  };
  return meal.diets.some((d) => allowed[diet].includes(d));
}

function availableEquipment(a: Assessment): Equipment[] {
  return a.location === 'home' ? a.equipment : ALL_EQUIPMENT;
}

function levelCap(a: Assessment): 1 | 2 | 3 {
  return a.experience === 'beginner' ? 1 : a.experience === 'intermediate' ? 2 : 3;
}

function candidates(pattern: Exercise['pattern'], a: Assessment): Exercise[] {
  const equip = availableEquipment(a);
  const cap = levelCap(a);
  const minor = isMinor(a);
  return EXERCISES.filter(
    (e) =>
      e.pattern === pattern &&
      e.level <= Math.max(cap, 1) &&
      e.equipment.every((q) => equip.includes(q)) &&
      // Age-appropriate: no barbell lifts for under-18s without in-person coaching.
      !(minor && e.equipment.includes('barbell')),
  );
}

function pickExercises(pattern: Exercise['pattern'], count: number, a: Assessment, focus: PhysiqueFocus, offset = 0): Exercise[] {
  const cap = levelCap(a);
  const list = candidates(pattern, a)
    .map((e) => {
      let score = 10 - Math.abs(cap - e.level) * 3;
      if (focus === 'strength' && e.weighted) score += 2;
      if (focus === 'endurance' && pattern === 'cardio' && e.id.includes('run')) score += 2;
      return { e, score };
    })
    .sort((x, y) => y.score - x.score || x.e.id.localeCompare(y.e.id))
    .map((x) => x.e);
  if (list.length === 0) return [];
  const out: Exercise[] = [];
  for (let i = 0; i < Math.min(count, list.length); i++) out.push(list[(i + offset) % list.length]);
  return out;
}

function prescription(e: Exercise, a: Assessment, focus: PhysiqueFocus, sets: number): WorkoutItem {
  const minor = isMinor(a);
  const exp = a.experience;
  const restSec = focus === 'strength' ? 90 : focus === 'endurance' ? 45 : 60;
  if (e.pattern === 'cardio') {
    if (e.metric === 'reps') return { exerciseId: e.id, sets, reps: exp === 'beginner' ? 6 : 10, restSec: 60 };
    const base = a.minutesPerSession <= 15 ? 180 : a.minutesPerSession <= 30 ? 300 : 600;
    const seconds = e.id === 'easy-run' || e.id === 'brisk-walk' ? base * (focus === 'endurance' ? 2 : 1) : 45;
    return { exerciseId: e.id, sets: seconds > 120 ? 1 : sets, seconds, restSec: 45 };
  }
  if (e.metric === 'seconds') {
    const seconds = e.pattern === 'mobility' ? 30 : exp === 'beginner' ? 20 : exp === 'intermediate' ? 30 : 45;
    return { exerciseId: e.id, sets, seconds, restSec: 30 };
  }
  if (e.pattern === 'mobility') return { exerciseId: e.id, sets: 1, reps: 8, restSec: 15 };
  let reps: number;
  if (e.weighted) {
    reps = focus === 'strength' ? 8 : focus === 'endurance' ? 15 : focus === 'lean' ? 12 : 10;
    if (minor) reps = Math.max(reps, 10); // no heavy low-rep work for under-18s
  } else {
    const base = exp === 'beginner' ? 8 : exp === 'intermediate' ? 12 : 15;
    reps = focus === 'endurance' ? base + 5 : base;
  }
  return { exerciseId: e.id, sets, reps, restSec };
}

function estimateMinutes(items: WorkoutItem[]): number {
  const sec = items.reduce((s, it) => s + it.sets * ((it.seconds ?? (it.reps ?? 10) * 3) + it.restSec), 0);
  return Math.round(sec / 60) + 5; // + warm-up
}

type DayType = 'fullA' | 'fullB' | 'upper' | 'lower' | 'conditioning' | 'mobility';

function splitFor(days: number, focus: PhysiqueFocus): DayType[] {
  if (days <= 1) return ['fullA'];
  if (days === 2) return ['fullA', 'fullB'];
  if (days === 3) return focus === 'endurance' ? ['fullA', 'conditioning', 'fullB'] : focus === 'mobility' ? ['fullA', 'mobility', 'fullB'] : ['fullA', 'fullB', 'fullA'];
  if (days === 4) return focus === 'endurance' || focus === 'lean' ? ['upper', 'lower', 'conditioning', 'fullB'] : ['upper', 'lower', 'upper', 'lower'];
  if (days === 5) return ['upper', 'lower', focus === 'mobility' ? 'mobility' : 'conditioning', 'upper', 'lower'];
  return ['upper', 'lower', 'conditioning', 'upper', 'lower', focus === 'strength' ? 'conditioning' : 'mobility'];
}

const DAY_NAMES: Record<DayType, string> = {
  fullA: 'Full body A', fullB: 'Full body B', upper: 'Upper body', lower: 'Lower body', conditioning: 'Conditioning', mobility: 'Mobility & core',
};

function buildTemplate(type: DayType, idx: number, a: Assessment, focus: PhysiqueFocus): WorkoutTemplate {
  const m = a.minutesPerSession;
  const sets = m <= 15 ? 2 : a.experience === 'beginner' ? 2 : 3;
  const per = m <= 15 ? 1 : m <= 30 ? 1 : 2; // exercises per pattern
  const o = type === 'fullB' ? 1 : 0;
  let exs: Exercise[] = [];
  switch (type) {
    case 'fullA':
    case 'fullB':
      exs = [...pickExercises('legs', per, a, focus, o), ...pickExercises('push', per, a, focus, o), ...pickExercises('pull', per, a, focus, o), ...pickExercises('core', 1, a, focus, o)];
      if (m >= 45 && (focus === 'lean' || focus === 'athletic' || focus === 'endurance')) exs.push(...pickExercises('cardio', 1, a, focus, o));
      break;
    case 'upper':
      exs = [...pickExercises('push', per + 1, a, focus), ...pickExercises('pull', per + 1, a, focus), ...pickExercises('core', 1, a, focus, 1)];
      break;
    case 'lower':
      exs = [...pickExercises('legs', per + 2, a, focus), ...pickExercises('core', 1, a, focus)];
      break;
    case 'conditioning':
      exs = [...pickExercises('cardio', m <= 15 ? 1 : 2, a, focus), ...pickExercises('core', 1, a, focus, 2), ...pickExercises('mobility', 1, a, focus)];
      break;
    case 'mobility':
      exs = [...pickExercises('mobility', m <= 15 ? 3 : 5, a, focus), ...pickExercises('core', 1, a, focus)];
      break;
  }
  // Mobility-focused plans always open with a mobility drill.
  if (focus === 'mobility' && type !== 'mobility') exs.unshift(...pickExercises('mobility', 1, a, focus, idx));
  const maxItems = m <= 15 ? 4 : m <= 30 ? 5 : m <= 45 ? 7 : 8;
  const unique = exs.filter((e, i, arr) => arr.findIndex((x) => x.id === e.id) === i).slice(0, maxItems);
  const items = unique.map((e) => prescription(e, a, focus, sets));
  return { id: `${type}-${idx}`, name: DAY_NAMES[type], focus: type, items, estMinutes: estimateMinutes(items) };
}

export function estimateEnergy(a: Assessment): { energyKcal: { min: number; max: number } | null; proteinG: { min: number; max: number } | null } {
  if (isMinor(a) || !a.heightCm || !a.weightKg) return { energyKcal: null, proteinG: null };
  const sexAdj = a.energySex === 'male' ? 5 : a.energySex === 'female' ? -161 : -78;
  const bmr = 10 * a.weightKg + 6.25 * a.heightCm - 5 * a.age + sexAdj;
  const mult = a.activity === 'high' ? 1.725 : a.activity === 'low' ? 1.4 : 1.55;
  const tdee = bmr * mult;
  let lo = tdee * 0.95;
  let hi = tdee * 1.05;
  if (a.mainGoal === 'get-lean') { lo = tdee * 0.85; hi = tdee * 0.9; }
  if (a.mainGoal === 'build-muscle') { lo = tdee * 1.05; hi = tdee * 1.1; }
  // Safety floor: never recommend eating below estimated resting needs or an absolute minimum.
  const floor = Math.max(bmr, a.energySex === 'male' ? 1500 : 1200);
  lo = Math.max(lo, floor);
  hi = Math.max(hi, lo + 100);
  const r50 = (x: number) => Math.round(x / 50) * 50;
  const strengthy = a.mainGoal === 'build-muscle' || a.mainGoal === 'athletic';
  const pMin = Math.round(a.weightKg * (strengthy ? 1.6 : 1.2));
  const pMax = Math.round(a.weightKg * (strengthy ? 2.2 : 1.6));
  return { energyKcal: { min: r50(lo), max: r50(hi) }, proteinG: { min: pMin, max: pMax } };
}

function uniq<T>(xs: T[]): T[] { return [...new Set(xs)]; }

function charactersFor(inspirations: Inspiration[], aspect: Inspiration['aspects'][number], custom: Character[]): Character[] {
  const withAspect = inspirations.filter((i) => i.aspects.includes(aspect));
  const source = withAspect.length ? withAspect : inspirations;
  return source.map((i) => findCharacter(i.characterId, custom)).filter((c): c is Character => !!c);
}

const CATEGORY_DEFAULT_HABIT: Record<Category, string> = {
  physique: 'mobility-10', appearance: 'skincare-am', fashion: 'posture-check', nutrition: 'hydration', lifestyle: 'sleep-8h', mindset: 'daily-quest',
};

export function generatePlan(a: Assessment, inspirations: Inspiration[], custom: Character[] = [], now = new Date()): Plan {
  const minor = isMinor(a);
  const physiqueChars = charactersFor(inspirations, 'physique', custom);
  const focus: PhysiqueFocus = inspirations.some((i) => i.aspects.includes('physique')) && physiqueChars[0]
    ? physiqueChars[0].hints.physiqueFocus
    : GOAL_FOCUS[a.mainGoal];

  // Training schedule
  const days = Math.min(6, Math.max(1, Math.round(a.daysPerWeek)));
  const trainingDays = a.preferredDays && a.preferredDays.length === days ? [...a.preferredDays].sort() : DEFAULT_TRAINING_DAYS[days];
  const split = splitFor(days, focus);
  const schedule: Record<string, WorkoutTemplate> = {};
  trainingDays.forEach((wd, i) => { schedule[String(wd)] = buildTemplate(split[i % split.length], i, a, focus); });

  // Appearance
  const appearanceChars = charactersFor(inspirations, 'appearance', custom);
  let hairstyleIds = uniq(appearanceChars.flatMap((c) => c.hints.hairstyles)).filter((h) => !!getHairstyle(h));
  if (a.hairType !== 'unsure') {
    const suited = hairstyleIds.filter((h) => getHairstyle(h)!.suits.includes(a.hairType));
    if (suited.length) hairstyleIds = suited;
  }
  if (!hairstyleIds.length) hairstyleIds = [a.fashionFit === 'womenswear' ? 'sleek-bob' : 'textured-crop'];

  // Fashion
  const fashionChars = charactersFor(inspirations, 'fashion', custom);
  let styleIds = uniq(fashionChars.flatMap((c) => c.hints.styles)).filter((s) => !!getStyle(s));
  if (!styleIds.length) styleIds = ['dark-minimal'];

  // Nutrition
  const { energyKcal, proteinG } = estimateEnergy(a);
  const fitting = MEALS.filter((m) => mealFitsDiet(m, a.diet, a.exclusions));
  const bySlot = (slot: Meal['slot']) => fitting.filter((m) => m.slot === slot).slice(0, 2).map((m) => m.id);
  const mealIds = [...bySlot('breakfast'), ...bySlot('lunch'), ...bySlot('dinner'), ...bySlot('snack')];
  const guidance = [
    'Build meals around a protein source, vegetables or fruit, and a carbohydrate you enjoy.',
    'Eat regular meals; there is no need to skip meals or cut out food groups.',
    minor
      ? 'You are still growing, so AURA does not set calorie targets. Focus on regular, balanced meals and enough sleep.'
      : energyKcal
        ? `Estimated daily energy: about ${energyKcal.min}–${energyKcal.max} kcal. This is an estimate, not a prescription; adjust based on how you feel and perform.`
        : 'Add your height and weight in Edit goals if you would like an estimated energy range.',
  ];

  // Lifestyle
  const sleepHours = minor ? 9 : 8;
  const bedtime = timeAdd(a.wakeTime, -(sleepHours * 60));
  const routine = [
    { time: a.wakeTime, label: 'Wake up, glass of water' },
    ...(a.priorities.includes('appearance') ? [{ time: timeAdd(a.wakeTime, 15), label: 'Morning skincare' }] : []),
    { time: timeAdd(a.wakeTime, 30), label: 'Plan your day: choose 3 priorities' },
    { time: timeAdd(a.wakeTime, 10 * 60), label: `Training window (${a.minutesPerSession} min on training days)` },
    { time: timeAdd(bedtime, -60), label: 'Wind down: screens away, reflection' },
    { time: bedtime, label: `Lights out (aim for ${sleepHours} hours)` },
  ];

  // Mindset
  const mindsetChars = charactersFor(inspirations, 'mindset', custom);
  let practiceIds = uniq(mindsetChars.flatMap((c) => c.hints.mindset)).filter((p) => PRACTICES.some((x) => x.id === p));
  if (!practiceIds.length) practiceIds = ['daily-quest', 'evening-review'];

  // Habits: character habits first, then one default per priority; only habits whose category is a priority (or mindset/lifestyle core).
  const charHabits = uniq(inspirations.flatMap((i) => findCharacter(i.characterId, custom)?.hints.habits ?? []));
  let habitIds = uniq([
    ...charHabits.filter((h) => { const hb = getHabit(h); return hb && a.priorities.includes(hb.category); }),
    ...a.priorities.map((p) => CATEGORY_DEFAULT_HABIT[p]),
  ]).filter((h) => HABITS.some((x) => x.id === h));
  if (!habitIds.length) habitIds = ['daily-quest'];
  habitIds = habitIds.slice(0, 5);

  const milestones: Milestone[] = [
    { id: 'm-first-week', title: 'Finish your first week', metric: 'tasks_completed', target: 10 },
    { id: 'm-4-workouts', title: 'Complete 4 workouts', metric: 'workouts', target: 4 },
    { id: 'm-streak-7', title: 'Reach a 7-day streak', metric: 'streak', target: 7 },
    { id: 'm-12-workouts', title: 'Complete 12 workouts', metric: 'workouts', target: 12 },
    { id: 'm-habits-50', title: 'Log 50 habit check-ins', metric: 'habit_logs', target: 50 },
    { id: 'm-24-workouts', title: 'Complete 24 workouts', metric: 'workouts', target: 24 },
  ];

  const names = uniq(inspirations.map((i) => findCharacter(i.characterId, custom)?.name).filter(Boolean) as string[]);
  const safetyNotes: string[] = [
    'AURA provides general guidance, not medical advice. Stop if you feel pain, dizziness or chest discomfort, and consult a professional if you have a health condition.',
  ];
  if (minor) safetyNotes.push('Because you are under 18, your plan uses age-appropriate settings: no calorie targets, no maximal or barbell lifting, and gradual progression. Train with a trusted adult or coach where possible.');
  for (const c of physiqueChars) {
    if (c.realism.level !== 'achievable') safetyNotes.push(`${c.name}: ${c.realism.note}`);
  }

  const focusWord: Record<PhysiqueFocus, string> = { strength: 'strength', lean: 'lean & defined', athletic: 'athletic', endurance: 'endurance & discipline', mobility: 'mobility & grace' };
  return {
    id: `plan-${now.getTime()}`,
    version: 1,
    createdAt: now.toISOString(),
    activatedAt: null,
    headline: names.length ? `Your ${focusWord[focus]} path, inspired by ${names.slice(0, 3).join(', ')}` : `Your ${focusWord[focus]} path`,
    summary: [
      `${days} training ${days === 1 ? 'day' : 'days'} a week, about ${a.minutesPerSession} minutes, ${a.location === 'home' ? (a.equipment.length ? 'at home with your equipment' : 'at home with no equipment') : 'at the gym'}.`,
      `${habitIds.length} daily habits, with no more than three shown each day.`,
      `Focus areas: ${a.priorities.join(', ')}.`,
    ],
    focus,
    priorities: a.priorities,
    inspirations,
    physique: {
      schedule,
      trainingDays,
      notes: [
        'Warm up for 5 minutes before each session (brisk walk or light cardio plus mobility).',
        'Choose a difficulty where the last 2 reps are challenging but your form stays clean.',
      ],
      progression: a.experience === 'beginner'
        ? 'When you complete every set at the target reps for two sessions in a row, add 1–2 reps per set or move to the harder variation.'
        : 'When you hit the top of the rep target for every set, increase the load by the smallest increment available or progress the variation.',
    },
    appearance: { hairstyleIds, skinType: a.skinType, grooming: CARE.grooming, posture: CARE.posture },
    fashion: { styleIds, budget: a.fashionBudget, fit: a.fashionFit },
    nutrition: { energyKcal, proteinG, guidance, mealIds, hydrationGlasses: 8 },
    lifestyle: { sleepHours, wakeTime: a.wakeTime, bedtime, routine },
    mindset: { practiceIds },
    habitIds,
    milestones,
    safetyNotes,
    deloadUntil: null,
  };
}
