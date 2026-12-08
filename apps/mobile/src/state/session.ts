import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Session } from '@/services/auth';

interface SessionState {
  session: Session | null;
  deviceId: string;
  hydrated: boolean;
  setSession: (s: Session | null) => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      deviceId: `dev-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`,
      hydrated: false,
      setSession: (session) => set({ session }),
    }),
    {
      name: 'aura.session',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ session: s.session, deviceId: s.deviceId }),
      onRehydrateStorage: () => () => useSession.setState({ hydrated: true }),
    },
  ),
);
