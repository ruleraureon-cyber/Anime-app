import { APP_ROUTES, FAQ, isAllowedRoute, routeLabel } from './content';
import type { ChatAction, FaqEntry } from './types';

const STOP = new Set(['a', 'an', 'the', 'i', 'my', 'me', 'do', 'does', 'how', 'can', 'is', 'are', 'to', 'of', 'in', 'on', 'for', 'and', 'or', 'it', 'what', 'where', 'when', 'why', 'with', 'you', 'your', 'be', 'should', 'want', 'aura', 'app', 'please', 'there', 'this', 'that', 'get', 'use', 'from', 'at', 'if', 'am', 'have', 'need', 'any', 'some', 'about']);

export function tokenize(s: string): string[] {
  return s.toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').split(/\s+/).map((t) => t.replace(/'s$/, '')).filter((t) => t.length > 1 && !STOP.has(t));
}

const stem = (t: string) => t.replace(/(ing|ed|es|s)$/, '');

export interface FaqHit { entry: FaqEntry; score: number }

/** Keyword search over the FAQ knowledge base. Works fully offline. */
export function searchFaq(query: string, limit = 5, faq: FaqEntry[] = FAQ): FaqHit[] {
  const q = query.toLowerCase();
  const qTokens = tokenize(query).map(stem);
  if (!qTokens.length) return [];
  const hits = faq.map((entry) => {
    let score = 0;
    const kwTokens = new Set(entry.keywords.flatMap(tokenize).map(stem));
    const questionTokens = new Set(tokenize(entry.question).map(stem));
    for (const t of qTokens) {
      if (kwTokens.has(t)) score += 2;
      if (questionTokens.has(t)) score += 1.5;
    }
    for (const kw of entry.keywords) if (kw.includes(' ') && q.includes(kw)) score += 3;
    if (q.trim().replace(/[?.!]/g, '') === entry.question.toLowerCase().replace(/[?.!]/g, '')) score += 20;
    return { entry, score: score / Math.sqrt(qTokens.length) };
  });
  return hits.filter((h) => h.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}

export const FAQ_CONFIDENT = 2.4;

export function navAction(route: string | null | undefined, label?: string): ChatAction | null {
  if (!route || !isAllowedRoute(route)) return null;
  return { type: 'navigate', route, label: label ?? `Open ${routeLabel(route)}` };
}

const SCREEN_WORDS: [RegExp, string][] = [
  [/\b(progress|chart|stats|history|measurement|photo)/, '/progress'],
  [/\bachievement|badge|milestone/, '/achievements'],
  [/\bwardrobe|closet/, '/wardrobe'],
  [/\bfuture self|avatar|studio/, '/future-self'],
  [/\b(reminder|notification)/, '/notifications'],
  [/\b(privacy|export|delete (my )?account)/, '/privacy'],
  [/\b(premium|subscription|subscribe|restore)/, '/premium'],
  [/\b(discover|character|inspiration)/, '/discover'],
  [/\b(hair|skin|grooming|posture|appearance)/, '/category/appearance'],
  [/\b(outfit|fashion|clothes|style)/, '/category/fashion'],
  [/\b(meal|food|nutrition|water|hydration|protein)/, '/category/nutrition'],
  [/\b(sleep|routine|habit|lifestyle)/, '/category/lifestyle'],
  [/\b(mindset|journal|reflect|confidence|discipline)/, '/category/mindset'],
  [/\b(workout|exercise|training|physique)/, '/category/physique'],
  [/\b(goal|schedule|settings)/, '/edit-plan'],
  [/\bhome|today/, '/home'],
  [/\bprofile|account/, '/profile'],
];

/** Detects "take me to / open / where is" requests and maps them to a whitelisted screen. */
export function detectNavigation(message: string): ChatAction | null {
  const m = message.toLowerCase();
  if (!/\b(open|go to|take me|show me|where (is|are|can|do)|navigate|find)\b/.test(m)) return null;
  if (/\b(change|edit|update)\b.*\b(goal|schedule|days|diet|equipment|workout)/.test(m)) return navAction('/edit-plan');
  for (const [re, route] of SCREEN_WORDS) if (re.test(m)) return navAction(route);
  return null;
}

export const SUGGESTED_QUESTIONS = [
  'How do I get started?',
  'How do I select characters?',
  'How does my transformation plan work?',
  'How do I track workouts?',
  'How do I change my goals?',
  'How do I explore hairstyles?',
  'How do I view my progress?',
  'How do subscriptions work?',
];

export const ROUTES = APP_ROUTES;
