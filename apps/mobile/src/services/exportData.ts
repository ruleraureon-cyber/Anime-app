import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import { useData } from '@/state/data';
import { useSession } from '@/state/session';

/** Builds a complete, human-readable export of the user's personal data (UK GDPR right of access / portability). */
export function buildExport() {
  const s = useData.getState();
  const session = useSession.getState().session;
  return {
    exportedAt: new Date().toISOString(),
    format: 'aura-export-v1',
    account: { email: session?.email, storage: session?.mode === 'cloud' ? 'cloud account' : 'this device only' },
    profile: s.profile,
    assessment: s.assessment,
    inspirations: s.inspirations,
    customCharacters: s.customCharacters,
    plan: s.plan,
    taskLogs: Object.values(s.taskLogs),
    workouts: s.workouts,
    nutrition: { meals: s.meals, water: s.water },
    measurements: s.measurements,
    photos: s.photos.map((p) => ({ id: p.id, date: p.date, note: p.note, file: p.uri })),
    reflections: s.reflections,
    wardrobe: { items: s.wardrobe, savedOutfits: s.savedOutfits },
    looks: s.looks,
    aiConversation: s.chat,
    settings: s.settings,
  };
}

export async function shareExport(): Promise<string> {
  const json = JSON.stringify(buildExport(), null, 2);
  if (Platform.OS === 'web') {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'aura-data-export.json'; a.click();
    return 'Your export has been downloaded.';
  }
  const file = new File(Paths.cache, `aura-data-export-${Date.now()}.json`);
  file.write(json);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export your AURA data' });
    return 'Export ready.';
  }
  return `Export saved to ${file.uri}`;
}
