/**
 * "Try first, sign up later." People use AURA straight away as a guest; we only ask for an
 * account (and later mention Premium) once they've seen real value. Pure functions so they're testable.
 */
import type { Stats } from './progress';

export type SessionMode = 'guest' | 'device' | 'cloud';
export interface NudgeInput {
  mode: SessionMode;
  premium: boolean;
  stats: Pick<Stats, 'tasksCompleted' | 'workouts' | 'streak'>;
  /** ISO timestamp the plan was activated. */
  activatedAt: string | null | undefined;
  dismissed: { account: string | null; premium: string | null };
  now?: Date;
}

const DAY = 86_400_000;
const daysSince = (iso: string | null | undefined, now: Date) => (iso ? Math.floor((now.getTime() - new Date(iso).getTime()) / DAY) : 0);

/** How long a "Later" keeps each prompt away. */
export const SNOOZE_DAYS = { account: 2, premium: 7 } as const;

/** Guests: ask after the first workout, three completed activities, or once they come back on a later day. */
export function shouldAskForAccount(i: NudgeInput): boolean {
  const now = i.now ?? new Date();
  if (i.mode !== 'guest') return false;
  if (i.dismissed.account && daysSince(i.dismissed.account, now) < SNOOZE_DAYS.account) return false;
  return i.stats.workouts >= 1 || i.stats.tasksCompleted >= 3 || daysSince(i.activatedAt, now) >= 1;
}

/** Account holders: mention Premium only once they're clearly engaged, and never to guests. */
export function shouldShowPremium(i: NudgeInput): boolean {
  const now = i.now ?? new Date();
  if (i.mode === 'guest' || i.premium) return false;
  if (i.dismissed.premium && daysSince(i.dismissed.premium, now) < SNOOZE_DAYS.premium) return false;
  return i.stats.workouts >= 3 || i.stats.tasksCompleted >= 12 || i.stats.streak >= 4 || daysSince(i.activatedAt, now) >= 5;
}

/** What a free account unlocks for a guest; shown wherever we ask. */
export const ACCOUNT_BENEFITS = [
  { icon: 'shield-checkmark', title: 'Keep your progress', detail: 'Your plan, workouts and streak are saved to your account.' },
  { icon: 'camera', title: 'Private progress photos', detail: 'See your transformation side by side.' },
  { icon: 'chatbubbles', title: 'More AURA coaching', detail: 'More AI coach messages each day.' },
  { icon: 'color-palette', title: 'Save more looks', detail: 'Keep up to 3 Future Self looks.' },
] as const;

export type GateReason = 'photos' | 'looks' | 'coach' | 'premium' | 'backup' | 'progress';
export const GATE_COPY: Record<GateReason, { title: string; body: string }> = {
  progress: { title: 'Save your progress', body: "You've already started. Create a free account so none of it is lost." },
  photos: { title: 'Progress photos need a free account', body: 'Photos are private to you. An account keeps them tied to you, not just this session.' },
  looks: { title: 'Save more looks with a free account', body: 'Guests can keep one look. A free account keeps three.' },
  coach: { title: "You've used today's guest coaching", body: 'Create a free account for more AI coach messages. The help guide stays unlimited.' },
  premium: { title: 'Create a free account first', body: 'Premium is linked to your account so it follows you to a new phone.' },
  backup: { title: 'Back up your data', body: 'Cloud backup needs an account.' },
};
