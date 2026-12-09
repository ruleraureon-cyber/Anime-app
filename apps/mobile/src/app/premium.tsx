import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { notify } from '@/components/confirm';
import { Button, Card, Header, Screen, Txt } from '@/components/ui';
import { PREMIUM_FEATURES } from '@/core/entitlements';
import { fetchEntitlement } from '@/services/ai';
import { getOffers, purchase, purchasesAvailable, restore, type Offer } from '@/services/purchases';
import { useData } from '@/state/data';
import { usePremium } from '@/state/hooks';
import { useSession } from '@/state/session';
import { askForAccount } from '@/components/AuthForm';
import { space, useTheme } from '@/theme/theme';

/** Re-reads the server-validated entitlement. The client never grants Premium on its own. */
async function refreshEntitlement(): Promise<boolean> {
  for (let i = 0; i < 4; i++) {
    const ent = await fetchEntitlement().catch(() => null);
    if (ent) {
      useData.getState().setEntitlement({ premium: ent.premium, source: 'server', expiresAt: ent.expiresAt, checkedAt: new Date().toISOString() });
      if (ent.premium) return true;
    }
    await new Promise((r) => setTimeout(r, 1500)); // webhook may take a moment
  }
  return false;
}

export default function PremiumScreen() {
  const t = useTheme();
  const premium = usePremium();
  const session = useSession((s) => s.session);
  const ent = useData((s) => s.entitlement);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const cloud = session?.mode === 'cloud';
  const available = purchasesAvailable() && cloud;

  useEffect(() => {
    if (!available || !session) { setLoading(false); return; }
    getOffers(session.userId).then(setOffers).catch(() => setOffers([])).finally(() => setLoading(false));
  }, [available, session]);

  const buy = async (o: Offer) => {
    if (!session) return;
    setBusy(o.id);
    try {
      await purchase(session.userId, o);
      notify('Thank you', (await refreshEntitlement()) ? 'Premium is active.' : 'Your purchase is processing. Premium will activate as soon as the store confirms it.');
    } catch (e) {
      const msg = (e as { userCancelled?: boolean; message?: string });
      if (!msg.userCancelled) notify('Purchase', msg.message ?? 'The purchase did not complete. You have not been charged.');
    } finally { setBusy(null); }
  };
  const doRestore = async () => {
    if (!session) return;
    setBusy('restore');
    try { await restore(session.userId); notify('Restore purchases', (await refreshEntitlement()) ? 'Premium restored.' : 'No active subscription was found for this store account.'); }
    catch (e) { notify('Restore purchases', (e as Error).message); } finally { setBusy(null); }
  };

  return (
    <Screen header={<Header title="AURA Premium" onBack={() => router.back()} />}>
      {premium ? (
        <Card highlight>
          <Txt v="h3" color="gold">Premium is active</Txt>
          <Txt color="muted">{ent.source === 'server' ? `Verified by our server${ent.expiresAt ? ` · renews or ends ${new Date(ent.expiresAt).toLocaleDateString()}` : ''}.` : 'Developer preview (development builds only).'}</Txt>
          <Txt v="small" color="muted" style={{ marginTop: space(2) }}>Manage or cancel in {Platform.OS === 'ios' ? 'iPhone Settings → your name → Subscriptions' : 'Google Play → Payments & subscriptions → Subscriptions'}.</Txt>
        </Card>
      ) : null}
      <Txt v="h2" style={{ marginTop: space(4) }}>Go further, at your pace.</Txt>
      <Txt color="muted" style={{ marginTop: space(1) }}>Your plan, daily tasks, tracking, progress and help guide are free. Premium adds:</Txt>
      {PREMIUM_FEATURES.map((f) => (
        <View key={f.title} style={{ flexDirection: 'row', gap: space(3), marginTop: space(4) }}>
          <Ionicons name="sparkles" size={18} color={t.gold} style={{ marginTop: 2 }} />
          <View style={{ flex: 1 }}><Txt v="h3">{f.title}</Txt><Txt v="small" color="muted">{f.detail}</Txt></View>
        </View>
      ))}
      <View style={{ marginTop: space(6) }}>
        {session?.mode === 'guest' ? (
          <Card>
            <Txt v="h3">Start with a free account</Txt>
            <Txt color="muted" style={{ marginTop: space(1) }}>Premium is linked to your account so it can be verified and restored on a new phone. Creating an account is free, and keeps everything you've done so far.</Txt>
            <Button label="Create free account" onPress={() => askForAccount('premium')} style={{ marginTop: space(3) }} />
          </Card>
        ) : !cloud ? (
          <Card><Txt>Subscriptions need a cloud account so Premium can be verified and restored securely.{'\n'}This build is using device-only accounts.</Txt></Card>
        ) : !purchasesAvailable() ? (
          <Card><Txt>Subscriptions are not set up in this build yet. Nothing can be charged.</Txt></Card>
        ) : loading ? <Txt color="muted" center>Loading prices…</Txt> : offers.length === 0 ? (
          <Card><Txt>Subscription options are unavailable right now. Please try again later.</Txt></Card>
        ) : offers.map((o) => (
          <Button key={o.id} label={`${o.period === 'annual' ? 'Annual' : 'Monthly'} · ${o.price}`} variant={o.period === 'annual' ? 'gold' : 'secondary'} loading={busy === o.id} disabled={!!busy || premium} onPress={() => buy(o)} style={{ marginBottom: space(2) }} />
        ))}
        {available ? <Button label="Restore purchases" variant="ghost" loading={busy === 'restore'} onPress={doRestore} /> : null}
      </View>
      <Txt v="tiny" color="faint" style={{ marginTop: space(4) }}>Payment is taken by {Platform.OS === 'ios' ? 'Apple' : 'Google'} only after you confirm in the store's payment sheet. Subscriptions renew automatically unless cancelled at least 24 hours before the end of the period. Deleting the app does not cancel a subscription.</Txt>
    </Screen>
  );
}
