import { Alert, Platform } from 'react-native';

/** Confirmation dialog for consequential actions. Uses window.confirm on web where Alert buttons are unsupported. */
export function confirmAction(title: string, message: string, okLabel: string, onOk: () => void, destructive = true) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) onOk();
    return;
  }
  Alert.alert(title, message, [{ text: 'Cancel', style: 'cancel' }, { text: okLabel, style: destructive ? 'destructive' : 'default', onPress: onOk }]);
}

export function notify(title: string, message: string) {
  if (Platform.OS === 'web') { if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`); return; }
  Alert.alert(title, message);
}
