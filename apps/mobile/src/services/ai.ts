import type { ServerCall } from '@/core/orchestrator';
import { aiEnabled, config } from './config';
import { accessToken } from './supabase';

/** Calls the FastAPI orchestrator. Returns null when AI is not configured so the app uses offline answers. */
export function aiServerCall(deviceId: string): ServerCall | null {
  if (!aiEnabled()) return null;
  return async (payload) => {
    const token = await accessToken();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 25000);
    try {
      const res = await fetch(`${config.aiApiUrl}/v1/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : { 'X-Device-Id': deviceId }) },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      if (res.status === 429) return { reply: "You've reached today's AI message limit. Your plan, tracking and the help guide keep working, and your AI messages reset tomorrow.", actions: [{ type: 'navigate', route: '/premium', label: 'See Premium' }] };
      if (!res.ok) throw new Error(`AI ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  };
}

/** Server-validated premium entitlement (RevenueCat webhook -> Supabase -> this endpoint). */
export async function fetchEntitlement(): Promise<{ premium: boolean; expiresAt: string | null } | null> {
  if (!aiEnabled()) return null;
  const token = await accessToken();
  if (!token) return null;
  const res = await fetch(`${config.aiApiUrl}/v1/entitlements`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return null;
  return res.json();
}

export async function requestAccountDeletion(): Promise<void> {
  const token = await accessToken();
  if (!token || !aiEnabled()) throw new Error('Cloud account deletion is unavailable right now. Please try again later.');
  const res = await fetch(`${config.aiApiUrl}/v1/account`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Account deletion failed. Please try again.');
}

export interface GeneratedImage { url: string; label: string; remainingThisMonth: number }

/**
 * Optional AI illustration of the user's avatar look (never uses their photos). Only runs when the user taps Generate.
 * The server enforces monthly quotas and returns 501 when no image provider is configured.
 */
export async function requestFutureSelfImage(look: Record<string, string>, deviceId: string): Promise<GeneratedImage> {
  if (!aiEnabled()) throw new Error('AI illustrations are not available in this build. Your avatar and saved looks work fully without them.');
  const token = await accessToken();
  const res = await fetch(`${config.aiApiUrl}/v1/future-self/image`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : { 'X-Device-Id': deviceId }) },
    body: JSON.stringify({ look }),
  });
  if (res.status === 501) throw new Error('AI illustrations are not switched on yet. Your avatar and saved looks work fully without them.');
  if (res.status === 402) throw new Error('AI illustrations are a Premium feature.');
  if (res.status === 429) throw new Error("You've used this month's AI illustrations. They reset at the start of next month.");
  if (!res.ok) throw new Error('Could not create an illustration right now. Please try again later.');
  return res.json();
}
