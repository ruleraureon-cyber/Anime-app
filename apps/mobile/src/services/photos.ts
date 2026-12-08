import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Picks a progress photo and copies it into the app's private document storage. Returns the private URI. */
export async function pickProgressPhoto(source: 'camera' | 'library'): Promise<string | null> {
  const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error(source === 'camera' ? 'Camera access was not granted. You can enable it in your device settings.' : 'Photo access was not granted. You can enable it in your device settings.');
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [3, 4], exif: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.[0]) return null;
  const uri = res.assets[0].uri;
  if (Platform.OS === 'web') return uri;
  const dest = new File(Paths.document, `progress-${Date.now()}.jpg`);
  await new File(uri).copy(dest);
  return dest.uri;
}

export function deleteLocalPhoto(uri: string) {
  if (Platform.OS === 'web') return;
  try { const f = new File(uri); if (f.exists) f.delete(); } catch { /* already gone */ }
}
