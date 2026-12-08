/** Runtime configuration from EXPO_PUBLIC_* env vars. Everything is optional: without it AURA runs fully on-device. */
export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  aiApiUrl: (process.env.EXPO_PUBLIC_AI_API_URL ?? '').replace(/\/$/, ''),
  revenueCatIos: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
  revenueCatAndroid: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
};
export const cloudEnabled = () => !!(config.supabaseUrl && config.supabaseAnonKey);
export const aiEnabled = () => !!config.aiApiUrl;
