import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';

import { Icon } from '@/components/ui/buttons';
import { colors, radius } from '@/theme';

export type ToastMessage = { id: number; message: string; kind: 'success' | 'error' | 'info' };

export function Toast({ toast, top }: { toast: ToastMessage | null; top: number }) {
  if (!toast) return null;
  const icon = toast.kind === 'success' ? 'check-circle' : toast.kind === 'error' ? 'alert-circle-outline' : 'information-outline';
  const tint = toast.kind === 'success' ? colors.mint : toast.kind === 'error' ? colors.sun : '#fff';
  return (
    <Animated.View
      key={toast.id}
      entering={FadeInUp.springify().damping(18)}
      exiting={FadeOutUp.duration(180)}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.toast, { top }]}>
      <Icon name={icon} size={22} color={tint} />
      <Text style={styles.text}>{toast.message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: '90%',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.ink,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
    zIndex: 100,
  },
  text: { color: '#fff', fontSize: 15, fontWeight: '700', flexShrink: 1 },
});
