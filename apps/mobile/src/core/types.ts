export type Category = 'physique' | 'appearance' | 'fashion' | 'nutrition' | 'lifestyle' | 'mindset';
export const CATEGORIES: Category[] = ['physique', 'appearance', 'fashion', 'nutrition', 'lifestyle', 'mindset'];
export type Aspect = 'physique' | 'appearance' | 'fashion' | 'lifestyle' | 'mindset';
export const ASPECTS: Aspect[] = ['physique', 'appearance', 'fashion', 'lifestyle', 'mindset'];
export type PhysiqueFocus = 'strength' | 'lean' | 'athletic' | 'endurance' | 'mobility';
export type Equipment = 'dumbbells' | 'bench' | 'barbell' | 'rack' | 'machine' | 'band' | 'pullup-bar' | 'bar' | 'rope';
export type Experience = 'beginner' | 'intermediate' | 'advanced';
export type Diet = 'omnivore' | 'vegetarian' | 'vegan' | 'pescatarian';
export type MainGoal = 'build-muscle' | 'get-lean' | 'athletic' | 'style-confidence' | 'discipline' | 'all-round';

export interface Character {
  id: string;
  name: string;
  series: string;
  gender: 'male' | 'female' | 'any';
  tags: string[];
  tagline: string;
  accent: [string, string];
  canon: Record<'physique' | 'appearance' | 'fashion' | 'personality' | 'discipline' | 'lifestyle', string>;
  interpretation: Record<'physique' | 'appearance' | 'hairstyle' | 'fashion' | 'mindset' | 'lifestyle', string>;
  realism: { level: 'achievable' | 'aspirational' | 'fictional'; note: string };
  hints: { physiqueFocus: PhysiqueFocus; hairstyles: string[]; styles: string[]; mindset: string[]; habits: string[] };
  similar: string[];
  custom?: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  pattern: 'push' | 'pull' | 'legs' | 'core' | 'cardio' | 'mobility';
  equipment: Equipment[];
  level: 1 | 2 | 3;
  metric: 'reps' | 'seconds';
  muscles: string[];
  steps: string[];
  cues: string[];
  regression: string | null;
  progression: string | null;
  weighted: boolean;
}

export interface Hairstyle { id: string; name: string; maintenance: string; suits: string[]; description: string; ask: string; styling: string[]; trimEveryWeeks: number }
export interface StylePiece { item: string; budget: string; premium: string }
export interface Style { id: string; name: string; palette: string[]; keyPieces: StylePiece[]; outfits: { name: string; pieces: string[] }[]; tips: string[] }
export interface Practice { id: string; name: string; minutes: number; description: string; steps: string[] }
export interface Habit { id: string; name: string; category: Category; icon: string }
export interface Meal { id: string; name: string; slot: 'breakfast' | 'lunch' | 'dinner' | 'snack'; diets: Diet[]; contains: string[]; protein: number; kcal: number; ingredients: string[]; prep: string }
export interface Achievement { id: string; name: string; description: string; condition: { type: string; value: number }; icon: string }
export interface FaqEntry { id: string; category: string; question: string; answer: string; keywords: string[]; route: string | null }
export interface AppRoute { route: string; label: string; description: string }

export interface Inspiration { characterId: string; aspects: Aspect[] }

export interface Assessment {
  age: number;
  mainGoal: MainGoal;
  priorities: Category[];
  experience: Experience;
  location: 'home' | 'gym' | 'both';
  equipment: Equipment[];
  daysPerWeek: number;
  minutesPerSession: 15 | 30 | 45 | 60;
  preferredDays?: number[]; // 0 = Sunday
  wakeTime: string; // HH:MM
  skinType: 'oily' | 'dry' | 'combination' | 'sensitive' | 'normal' | 'unsure';
  hairType: 'straight' | 'wavy' | 'curly' | 'coily' | 'unsure';
  fashionFit: 'menswear' | 'womenswear' | 'both';
  fashionBudget: 'budget' | 'premium';
  diet: Diet;
  exclusions: string[];
  heightCm?: number;
  weightKg?: number;
  energySex?: 'male' | 'female';
  activity?: 'low' | 'moderate' | 'high';
}

export interface WorkoutItem { exerciseId: string; sets: number; reps?: number; seconds?: number; restSec: number }
export interface WorkoutTemplate { id: string; name: string; focus: string; items: WorkoutItem[]; estMinutes: number }

export interface Plan {
  id: string;
  version: number;
  createdAt: string;
  activatedAt: string | null;
  headline: string;
  summary: string[];
  focus: PhysiqueFocus;
  priorities: Category[];
  inspirations: Inspiration[];
  physique: { schedule: Record<string, WorkoutTemplate>; trainingDays: number[]; notes: string[]; progression: string };
  appearance: { hairstyleIds: string[]; skinType: Assessment['skinType']; grooming: string[]; posture: string[] };
  fashion: { styleIds: string[]; budget: 'budget' | 'premium'; fit: Assessment['fashionFit'] };
  nutrition: { energyKcal: { min: number; max: number } | null; proteinG: { min: number; max: number } | null; guidance: string[]; mealIds: string[]; hydrationGlasses: number };
  lifestyle: { sleepHours: number; wakeTime: string; bedtime: string; routine: { time: string; label: string }[] };
  mindset: { practiceIds: string[] };
  habitIds: string[];
  milestones: Milestone[];
  safetyNotes: string[];
  deloadUntil?: string | null;
}

export interface Milestone { id: string; title: string; metric: 'workouts' | 'tasks_completed' | 'streak' | 'habit_logs'; target: number }

export type TaskKind = 'workout' | 'habit';
export interface DailyTask {
  id: string; // 'workout' | 'habit:<id>'
  date: string;
  kind: TaskKind;
  category: Category;
  title: string;
  subtitle: string;
  route: string;
  movedFrom?: string;
}
export type TaskStatus = 'done' | 'skipped' | 'rescheduled';
export interface TaskLog { date: string; taskId: string; status: TaskStatus; reason?: string; rescheduledTo?: string; at: string }

export interface SetLog { exerciseId: string; setIndex: number; reps?: number; seconds?: number; weightKg?: number }
export interface WorkoutLog { id: string; date: string; templateId: string; templateName: string; startedAt: string; finishedAt: string; sets: SetLog[] }
export interface MealLog { id: string; date: string; name: string; proteinG?: number; kcal?: number }
export interface Measurement { id: string; date: string; weightKg?: number; waistCm?: number; chestCm?: number; armCm?: number; note?: string }
export interface ProgressPhoto { id: string; date: string; uri: string; note?: string }
export interface Reflection { id: string; date: string; prompt: string; text: string }
export interface WardrobeItem { id: string; name: string; type: 'top' | 'bottom' | 'outerwear' | 'shoes' | 'accessory' | 'dress'; color: string }
export interface AvatarConfig { skin: string; hairStyle: 'crop' | 'undercut' | 'buzz' | 'spiky' | 'bob' | 'long' | 'ponytail' | 'braids' | 'mop'; hairColor: string; outfit: 'tee' | 'coat' | 'suit' | 'hoodie' | 'dress' | 'uniform'; outfitColor: string; accent: string; accessory: 'none' | 'glasses' | 'sunglasses' | 'scarf' | 'hairband' }
export interface SavedLook { id: string; name: string; config: AvatarConfig; createdAt: string }

export type ChatAction =
  | { type: 'navigate'; route: string; label: string }
  | { type: 'apply'; change: PlanChange; label: string; confirmText: string };
export type PlanChange =
  | { kind: 'gentle_restart' }
  | { kind: 'reschedule_today_workout' }
  | { kind: 'set_days_per_week'; days: number };
export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; actions?: ChatAction[]; at: string; source?: 'faq' | 'ai' | 'offline' | 'safety' }
