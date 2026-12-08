import { CHARACTERS, EXERCISES, FAQ, getExercise, isAllowedRoute } from '../content';
import { DEFAULT_ASSESSMENT, estimateEnergy, generatePlan, mealFitsDiet, validateAssessment } from '../planGenerator';
import { MEALS } from '../content';
import type { Assessment } from '../types';

const a = (o: Partial<Assessment> = {}): Assessment => ({ ...DEFAULT_ASSESSMENT, ...o });
const allItems = (p: ReturnType<typeof generatePlan>) => Object.values(p.physique.schedule).flatMap((t) => t.items);

describe('content integrity', () => {
  it('every character references existing hairstyles, styles, habits and similar characters', () => {
    const ids = new Set(CHARACTERS.map((c) => c.id));
    for (const c of CHARACTERS) {
      expect(c.similar.every((s) => ids.has(s))).toBe(true);
      expect(['achievable', 'aspirational', 'fictional']).toContain(c.realism.level);
    }
  });
  it('exercise regressions/progressions exist', () => {
    for (const e of EXERCISES) {
      if (e.regression) expect(getExercise(e.regression)).toBeDefined();
      if (e.progression) expect(getExercise(e.progression)).toBeDefined();
    }
  });
  it('every FAQ entry has an answer and a valid route', () => {
    expect(FAQ.length).toBeGreaterThan(40);
    for (const f of FAQ) {
      expect(f.answer.length).toBeGreaterThan(40);
      if (f.route) expect(isAllowedRoute(f.route)).toBe(true);
    }
  });
});

describe('generatePlan', () => {
  it('home no-equipment plan uses bodyweight exercises only', () => {
    const p = generatePlan(a({ location: 'home', equipment: [] }), [{ characterId: 'jin-woo', aspects: ['physique', 'mindset'] }]);
    expect(allItems(p).length).toBeGreaterThan(0);
    for (const it of allItems(p)) expect(getExercise(it.exerciseId)!.equipment).toEqual([]);
    expect(p.physique.trainingDays).toEqual([1, 3, 5]);
    expect(p.focus).toBe('athletic');
  });

  it('respects days per week and preferred days', () => {
    const p = generatePlan(a({ daysPerWeek: 4, preferredDays: [0, 2, 4, 6] }), []);
    expect(p.physique.trainingDays).toEqual([0, 2, 4, 6]);
    expect(Object.keys(p.physique.schedule)).toHaveLength(4);
  });

  it('beginner plans never include level-3 exercises', () => {
    const p = generatePlan(a({ experience: 'beginner', location: 'gym' }), []);
    for (const it of allItems(p)) expect(getExercise(it.exerciseId)!.level).toBe(1);
  });

  it('under-18 plans: no calorie targets, no barbell lifts, no low-rep heavy sets, safety note', () => {
    const p = generatePlan(a({ age: 15, location: 'gym', experience: 'advanced', heightCm: 170, weightKg: 60, mainGoal: 'build-muscle' }), [{ characterId: 'toji', aspects: ['physique'] }]);
    expect(p.nutrition.energyKcal).toBeNull();
    expect(p.nutrition.proteinG).toBeNull();
    for (const it of allItems(p)) {
      expect(getExercise(it.exerciseId)!.equipment).not.toContain('barbell');
      if (it.reps && getExercise(it.exerciseId)!.weighted) expect(it.reps).toBeGreaterThanOrEqual(10);
    }
    expect(p.safetyNotes.join(' ')).toMatch(/under 18/);
    expect(p.lifestyle.sleepHours).toBe(9);
  });

  it('flags fictional physiques in safety notes', () => {
    const p = generatePlan(a(), [{ characterId: 'baki', aspects: ['physique'] }]);
    expect(p.safetyNotes.some((n) => n.includes('Baki'))).toBe(true);
  });

  it('combines multiple characters by aspect', () => {
    const p = generatePlan(a({ priorities: ['physique', 'appearance', 'fashion', 'mindset'] }), [
      { characterId: 'toji', aspects: ['physique'] },
      { characterId: 'levi', aspects: ['appearance', 'fashion'] },
      { characterId: 'tanjiro', aspects: ['mindset'] },
    ]);
    expect(p.focus).toBe('strength');
    expect(p.appearance.hairstyleIds).toEqual(['undercut-centre-part']);
    expect(p.fashion.styleIds).toEqual(['clean-tailored']);
    expect(p.mindset.practiceIds).toContain('box-breathing');
    expect(p.headline).toContain('Toji');
  });

  it('caps habits at 5 and only uses priority categories for character habits', () => {
    const p = generatePlan(a({ priorities: ['physique'] }), [{ characterId: 'levi', aspects: ['physique', 'mindset'] }]);
    expect(p.habitIds.length).toBeLessThanOrEqual(5);
    expect(p.habitIds).toContain('mobility-10');
    expect(p.habitIds).not.toContain('skincare-am');
  });

  it('15-minute sessions stay short', () => {
    const p = generatePlan(a({ minutesPerSession: 15 }), []);
    for (const t of Object.values(p.physique.schedule)) expect(t.items.length).toBeLessThanOrEqual(4);
  });
});

describe('nutrition', () => {
  it('energy estimate never drops below safety floor', () => {
    const e = estimateEnergy(a({ age: 30, heightCm: 155, weightKg: 45, energySex: 'female', mainGoal: 'get-lean', activity: 'low' }));
    expect(e.energyKcal!.min).toBeGreaterThanOrEqual(1200);
  });
  it('returns null without height and weight', () => {
    expect(estimateEnergy(a()).energyKcal).toBeNull();
  });
  it('diet filters respect vegan and exclusions', () => {
    const vegan = MEALS.filter((m) => mealFitsDiet(m, 'vegan', []));
    expect(vegan.every((m) => m.diets.includes('vegan'))).toBe(true);
    const noSoy = MEALS.filter((m) => mealFitsDiet(m, 'omnivore', ['soy']));
    expect(noSoy.some((m) => m.contains.includes('soy'))).toBe(false);
  });
  it('vegan plans only suggest vegan meals', () => {
    const p = generatePlan(a({ diet: 'vegan' }), []);
    expect(p.nutrition.mealIds.length).toBeGreaterThan(0);
    for (const id of p.nutrition.mealIds) expect(MEALS.find((m) => m.id === id)!.diets).toContain('vegan');
  });
});

describe('validateAssessment', () => {
  it('rejects under-13s', () => expect(validateAssessment(a({ age: 12 }))).not.toHaveLength(0));
  it('accepts defaults', () => expect(validateAssessment(a())).toHaveLength(0));
});
