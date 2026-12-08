import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export interface ReminderSettings { daily: boolean; dailyTime: string; workout: boolean; trainingDays: number[] }

/** Re-schedules all local reminders from settings. Only helpful reminders; never promotional. */
export async function scheduleReminders(s: ReminderSettings): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === 'web') return { ok: false, reason: 'Reminders are available in the iOS and Android apps.' };
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!s.daily && !s.workout) return { ok: true };
  const perm = await Notifications.requestPermissionsAsync();
  if (!perm.granted) return { ok: false, reason: 'Notifications are turned off for AURA in your phone settings.' };
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  }
  const [hour, minute] = s.dailyTime.split(':').map(Number);
  if (s.daily) {
    await Notifications.scheduleNotificationAsync({
      content: { title: "Today's plan is ready", body: 'Open AURA to see your activities for today.' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: 'reminders' },
    });
  }
  if (s.workout) {
    for (const wd of s.trainingDays) {
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Training day', body: "Your workout is scheduled for today. You've got this." },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: wd + 1, hour: Math.min(23, hour + 1), minute, channelId: 'reminders' },
      });
    }
  }
  return { ok: true };
}
