import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const ok = Platform.OS !== 'web';
export const tap = () => { if (ok) Haptics.selectionAsync().catch(() => {}); };
export const thud = () => { if (ok) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
export const success = () => { if (ok) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
