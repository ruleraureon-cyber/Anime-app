/**
 * Client-side AURA orchestrator.
 *
 * Order of resolution (cheapest first, so AI is only used when it adds value):
 *   1. Safety screening (on-device)
 *   2. Plan-change intents (missed days, reschedule) -> confirmable actions
 *   3. AURA Guide: navigation intents and FAQ answers (no AI call)
 *   4. AI orchestrator server (specialist routing happens server-side)
 *   5. Offline specialists built from the user's saved plan
 * The user always experiences one assistant; specialist names are never shown.
 */
import { CARE, findCharacter, getHairstyle, getMeal, getPractice, getStyle, isAllowedRoute } from './content';
import { FAQ_CONFIDENT, detectNavigation, navAction, searchFaq } from './guide';
import { screenInput } from './safety';
import type { Category, Character, ChatAction, ChatMessage, Plan, PlanChange } from './types';

export type Specialist = 'guide' | 'fitness' | 'appearance' | 'fashion' | 'nutrition' | 'lifestyle' | 'mindset' | 'progress' | 'character';

const SPECIALIST_WORDS: [Specialist, RegExp][] = [
  ['fitness', /\b(workout|exercise|train|training|gym|push[- ]?ups?|squat|muscle|strength|cardio|run|sets?|reps?|stretch|mobility|abs|plank|lift)/i],
  ['nutrition', /\b(eat|food|meal|diet|protein|calorie|kcal|hydrat|water|snack|breakfast|lunch|dinner|vegan|vegetarian|recovery)/i],
  ['appearance', /\b(skin|skincare|hair|haircut|hairstyle|groom|beard|posture|face|acne|spf)/i],
  ['fashion', /\b(outfit|fashion|clothes|wear|style|wardrobe|shoes|jacket|dress)/i],
  ['lifestyle', /\b(sleep|routine|habit|morning|night|bedtime|time management|productiv|reading|study|learn)/i],
  ['mindset', /(motivat|confiden|disciplin|mindset|focus|stress|anxious|journal|reflect|goal setting|lazy|procrastinat)/i],
  ['progress', /\b(progress|streak|stats|how am i doing|improv|personal best|record|milestone)/i],
  ['character', /\b(character|anime|inspiration|like (levi|toji|gojo|mikasa|saitama)|jin[- ]?woo|realistic)/i],
];

export function classify(message: string): Specialist {
  for (const [s, re] of SPECIALIST_WORDS) if (re.test(message)) return s;
  return 'guide';
}

export interface AssistantContext {
  screen: string;
  name: string;
  minor: boolean;
  plan: Plan | null;
  customCharacters: Character[];
  todayTasks: { title: string; status: string }[];
  nextWorkout: { date: string; name: string; exercises: string[] } | null;
  week: { done: number; planned: number };
  streak: number;
  missedRecently: number;
}

export interface AssistantReply { text: string; actions: ChatAction[]; source: NonNullable<ChatMessage['source']> }

export type ServerCall = (payload: { message: string; history: { role: string; text: string }[]; context: Record<string, unknown> }) => Promise<{ reply: string; actions?: ChatAction[] }>;

const CHANGE_KINDS: PlanChange['kind'][] = ['gentle_restart', 'reschedule_today_workout', 'set_days_per_week'];

/** Only whitelisted routes and change kinds from the server are allowed through. */
export function sanitizeActions(actions: unknown): ChatAction[] {
  if (!Array.isArray(actions)) return [];
  const out: ChatAction[] = [];
  for (const a of actions.slice(0, 3)) {
    if (!a || typeof a !== 'object') continue;
    const x = a as Record<string, any>;
    if (x.type === 'navigate' && typeof x.route === 'string' && isAllowedRoute(x.route)) out.push({ type: 'navigate', route: x.route, label: String(x.label ?? 'Open').slice(0, 40) });
    if (x.type === 'apply' && x.change && CHANGE_KINDS.includes(x.change.kind)) {
      const change = x.change.kind === 'set_days_per_week' ? { kind: 'set_days_per_week' as const, days: Math.min(6, Math.max(1, Number(x.change.days) || 3)) } : { kind: x.change.kind };
      out.push({ type: 'apply', change: change as PlanChange, label: String(x.label ?? 'Apply').slice(0, 40), confirmText: String(x.confirmText ?? 'Apply this change to your plan?').slice(0, 200) });
    }
  }
  return out;
}

function planIntent(message: string, ctx: AssistantContext): AssistantReply | null {
  const m = message.toLowerCase();
  if (/\b(missed|skipped|fell off|been away|haven't trained|didn't train|off track|lost my streak)\b/.test(m)) {
    return {
      text: "That's okay. Missing days happens to everyone, and it doesn't undo your progress. I can set up a gentle restart: for the next 7 days your workouts will have one fewer set per exercise so you can ease back in. Nothing changes until you confirm.",
      actions: [
        { type: 'apply', change: { kind: 'gentle_restart' }, label: 'Set up gentle restart', confirmText: 'For the next 7 days, reduce each workout by one set per exercise?' },
        { type: 'navigate', route: '/home', label: "See today's plan" },
      ],
      source: 'offline',
    };
  }
  if (/\b(move|reschedule|postpone|push back|can't (train|work ?out) today|do it tomorrow)\b/.test(m) && /\b(workout|training|session|today|tomorrow)\b/.test(m)) {
    return {
      text: "No problem. I can move today's workout to tomorrow. You can also do this yourself any time by tapping the workout on Home and choosing Reschedule.",
      actions: [{ type: 'apply', change: { kind: 'reschedule_today_workout' }, label: 'Move to tomorrow', confirmText: "Move today's workout to tomorrow?" }],
      source: 'offline',
    };
  }
  const days = m.match(/\b(?:only|train|training|work ?out)\b.*?\b([1-6])\s*(?:days?|times?)\s*(?:a|per)\s*week/);
  if (days) {
    const n = Number(days[1]);
    return {
      text: `I can rebuild your training schedule for ${n} day${n > 1 ? 's' : ''} a week. Your exercises will be redistributed and you'll keep all your history.`,
      actions: [{ type: 'apply', change: { kind: 'set_days_per_week', days: n }, label: `Switch to ${n} days`, confirmText: `Change your plan to ${n} training day${n > 1 ? 's' : ''} per week?` }],
      source: 'offline',
    };
  }
  void ctx;
  return null;
}

function names(ids: string[], get: (id: string) => { name: string } | undefined) {
  return ids.map((i) => get(i)?.name).filter(Boolean).join(', ');
}

/** Plan-grounded answers used when the AI service is unavailable (or not configured). */
export function offlineSpecialist(s: Specialist, ctx: AssistantContext): AssistantReply {
  const p = ctx.plan;
  const note = "\n\n(AURA AI is offline right now, so this answer comes from your saved plan.)";
  if (!p) return { text: 'Finish setting up your plan first and I can give you personalised answers.' + note, actions: [], source: 'offline' };
  const act = (r: string, l?: string) => [navAction(r, l)].filter(Boolean) as ChatAction[];
  switch (s) {
    case 'fitness': {
      const nw = ctx.nextWorkout;
      return {
        text: nw
          ? `Your next workout is ${nw.name} on ${nw.date}: ${nw.exercises.slice(0, 5).join(', ')}. ${p.physique.progression}${note}`
          : `You train ${p.physique.trainingDays.length} days a week. ${p.physique.progression}${note}`,
        actions: act('/category/physique', 'Open Physique'),
        source: 'offline',
      };
    }
    case 'nutrition': {
      const n = p.nutrition;
      const range = n.proteinG ? `Aim for roughly ${n.proteinG.min}–${n.proteinG.max} g of protein a day, spread across meals. ` : '';
      return { text: `${range}Meal ideas from your plan: ${names(n.mealIds.slice(0, 4), getMeal)}. Aim for about ${n.hydrationGlasses} glasses of water a day.${note}`, actions: act('/category/nutrition', 'Open Nutrition'), source: 'offline' };
    }
    case 'appearance':
      return { text: `Your plan's hairstyles: ${names(p.appearance.hairstyleIds, getHairstyle)}. Your daily skin basics are: ${CARE.am.map((x) => x.step.toLowerCase()).join(', ')} in the morning. ${CARE.disclaimer}${note}`, actions: act('/category/appearance', 'Open Appearance'), source: 'offline' };
    case 'fashion':
      return { text: `Your styles are ${names(p.fashion.styleIds, getStyle)}. Open Fashion to see outfits with ${p.fashion.budget} alternatives for each key piece.${note}`, actions: act('/category/fashion', 'Open Fashion'), source: 'offline' };
    case 'lifestyle':
      return { text: `Your routine: wake at ${p.lifestyle.wakeTime}, lights out around ${p.lifestyle.bedtime} for ${p.lifestyle.sleepHours} hours of sleep. Consistent sleep is the foundation for training and appearance goals.${note}`, actions: act('/category/lifestyle', 'Open Lifestyle'), source: 'offline' };
    case 'mindset':
      return { text: `Try your plan's practices: ${names(p.mindset.practiceIds, getPractice)}. Small promises kept every day build discipline faster than big bursts of motivation.${note}`, actions: act('/category/mindset', 'Open Mindset'), source: 'offline' };
    case 'progress':
      return { text: `This week you've completed ${ctx.week.done} of ${ctx.week.planned} planned activities, and your streak is ${ctx.streak} day${ctx.streak === 1 ? '' : 's'}.${note}`, actions: act('/progress', 'View progress'), source: 'offline' };
    case 'character': {
      const chars = p.inspirations.map((i) => findCharacter(i.characterId, ctx.customCharacters)).filter(Boolean) as Character[];
      return { text: chars.length ? chars.map((c) => `${c.name} (${c.realism.level}): ${c.realism.note}`).join('\n\n') + note : 'Choose a character in Discover to get started.' + note, actions: act('/discover', 'Open Discover'), source: 'offline' };
    }
    default:
      return { text: "I'm not sure I understood. Try one of the suggested questions, or ask about your workouts, style, food, routine or mindset." + note, actions: act('/home', 'Go to Home'), source: 'offline' };
  }
}

export function buildServerContext(ctx: AssistantContext): Record<string, unknown> {
  const p = ctx.plan;
  return {
    screen: ctx.screen,
    name: ctx.name,
    minor: ctx.minor,
    today: ctx.todayTasks,
    nextWorkout: ctx.nextWorkout,
    week: ctx.week,
    streak: ctx.streak,
    plan: p
      ? {
          focus: p.focus,
          priorities: p.priorities,
          inspirations: p.inspirations.map((i) => ({ name: findCharacter(i.characterId, ctx.customCharacters)?.name, aspects: i.aspects })),
          trainingDays: p.physique.trainingDays.length,
          hairstyles: names(p.appearance.hairstyleIds, getHairstyle),
          styles: names(p.fashion.styleIds, getStyle),
          proteinG: p.nutrition.proteinG,
          energyKcal: p.nutrition.energyKcal,
          sleepHours: p.lifestyle.sleepHours,
          practices: names(p.mindset.practiceIds, getPractice),
        }
      : null,
  };
}

export async function respond(message: string, ctx: AssistantContext, history: ChatMessage[], callServer?: ServerCall | null): Promise<AssistantReply> {
  const text = message.trim().slice(0, 1000);
  const safety = screenInput(text);
  if (safety.flagged) return { text: safety.reply, actions: [], source: 'safety' };

  const intent = planIntent(text, ctx);
  if (intent) return intent;

  const nav = detectNavigation(text);
  const hits = searchFaq(text, 3);
  const top = hits[0];
  const specialist = classify(text);
  const faqConfident = top && top.score >= FAQ_CONFIDENT && (specialist === 'guide' || /^(how|can|where|what|is|do|does)\b/i.test(text));

  if (nav && !faqConfident) return { text: `Sure, here's where to find that.`, actions: [nav], source: 'faq' };
  if (faqConfident) {
    const actions = [navAction(top.entry.route), nav].filter(Boolean) as ChatAction[];
    return { text: top.entry.answer, actions: actions.filter((a, i, arr) => arr.findIndex((b) => b.type === 'navigate' && a.type === 'navigate' && b.route === a.route) === i).slice(0, 2), source: 'faq' };
  }

  if (callServer) {
    try {
      const res = await callServer({
        message: text,
        history: history.slice(-8).map((h) => ({ role: h.role, text: h.text })),
        context: buildServerContext(ctx),
      });
      if (res?.reply) return { text: res.reply, actions: sanitizeActions(res.actions), source: 'ai' };
    } catch {
      // fall through to offline answer
    }
  }
  return offlineSpecialist(specialist, ctx);
}

export const CATEGORY_FOR_SPECIALIST: Partial<Record<Specialist, Category>> = {
  fitness: 'physique', appearance: 'appearance', fashion: 'fashion', nutrition: 'nutrition', lifestyle: 'lifestyle', mindset: 'mindset',
};
