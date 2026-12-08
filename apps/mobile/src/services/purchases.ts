/**
 * RevenueCat wrapper. Purchases happen only through the store's own payment sheet after the user taps Subscribe.
 * Premium access is NEVER granted from the client: the app re-reads the server-validated entitlement afterwards.
 */
import { Platform } from 'react-native';
import { config } from './config';

type RC = typeof import('react-native-purchases').default;
let rc: RC | null = null;
let configured = false;

function apiKey() { return Platform.OS === 'ios' ? config.revenueCatIos : Platform.OS === 'android' ? config.revenueCatAndroid : ''; }
export const purchasesAvailable = () => !!apiKey();

async function client(userId: string): Promise<RC | null> {
  if (!purchasesAvailable()) return null;
  if (!rc) rc = (await import('react-native-purchases')).default;
  if (!configured) { rc.configure({ apiKey: apiKey(), appUserID: userId }); configured = true; }
  return rc;
}

export interface Offer { id: string; title: string; price: string; period: 'monthly' | 'annual'; pkg: unknown }

export async function getOffers(userId: string): Promise<Offer[]> {
  const p = await client(userId);
  if (!p) return [];
  const offerings = await p.getOfferings();
  const pkgs = offerings.current?.availablePackages ?? [];
  return pkgs
    .filter((x) => x.packageType === 'MONTHLY' || x.packageType === 'ANNUAL')
    .map((x) => ({ id: x.identifier, title: x.product.title, price: x.product.priceString, period: x.packageType === 'ANNUAL' ? 'annual' : 'monthly', pkg: x }));
}

export async function purchase(userId: string, offer: Offer): Promise<void> {
  const p = await client(userId);
  if (!p) throw new Error('Subscriptions are not available in this build.');
  await p.purchasePackage(offer.pkg as Parameters<RC['purchasePackage']>[0]);
}

export async function restore(userId: string): Promise<void> {
  const p = await client(userId);
  if (!p) throw new Error('Subscriptions are not available in this build.');
  await p.restorePurchases();
}
