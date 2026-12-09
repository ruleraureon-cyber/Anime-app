import AsyncStorage from '@react-native-async-storage/async-storage';
import { adoptGuestData } from '../../state/data';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const blob = (onboarded: boolean, name: string) => JSON.stringify({ version: 1, state: { onboarded, profile: { displayName: name }, dirty: [] } });

beforeEach(() => AsyncStorage.clear());

test('a new account receives everything the guest did, marked for backup', async () => {
  await AsyncStorage.setItem('aura.data:guest-1', blob(true, 'Alex'));
  expect(await adoptGuestData('guest-1', 'user-1')).toBe(true);
  const moved = JSON.parse((await AsyncStorage.getItem('aura.data:user-1'))!);
  expect(moved.state.profile.displayName).toBe('Alex');
  expect(moved.state.dirty).toContain('plan');
  expect(await AsyncStorage.getItem('aura.data:guest-1')).toBeNull();
});

test('signing in to an account that already has a plan never overwrites it', async () => {
  await AsyncStorage.setItem('aura.data:guest-1', blob(true, 'Guest'));
  await AsyncStorage.setItem('aura.data:user-1', blob(true, 'Existing'));
  expect(await adoptGuestData('guest-1', 'user-1')).toBe(false);
  expect(JSON.parse((await AsyncStorage.getItem('aura.data:user-1'))!).state.profile.displayName).toBe('Existing');
});

test('nothing to carry over when the guest has no data', async () => {
  expect(await adoptGuestData('guest-1', 'user-1')).toBe(false);
});
