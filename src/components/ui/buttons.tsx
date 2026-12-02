import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, TOUCH } from '@/theme';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export function Icon({ name, size = 24, color = colors.ink }: { name: IconName; size?: number; color?: string }) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}

type IconButtonProps = {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tint?: string;
  style?: StyleProp<ViewStyle>;
};

/** Round, 48pt icon-only button with an accessibility label. */
export function IconButton({ icon, label, onPress, disabled, tint = colors.ink, style }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={4}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      <Icon name={icon} color={tint} />
    </Pressable>
  );
}

type PillProps = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

export function PillButton({ label, icon, onPress, variant = 'primary', disabled, style }: PillProps) {
  const fg = variant === 'primary' || variant === 'danger' ? '#fff' : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        variant === 'primary' && { backgroundColor: colors.pop },
        variant === 'secondary' && { backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.ink },
        variant === 'ghost' && { backgroundColor: colors.surfaceAlt },
        variant === 'danger' && { backgroundColor: colors.danger },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}>
      {icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <Text style={[styles.pillLabel, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Swatch({
  color,
  selected,
  onPress,
  size = 36,
}: {
  color: string;
  selected: boolean;
  onPress: () => void;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Colour ${color}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      hitSlop={6}
      style={[
        styles.swatchRing,
        { width: size + 10, height: size + 10, borderRadius: (size + 10) / 2 },
        selected && { borderColor: colors.ink },
      ]}>
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          borderWidth: color.toUpperCase() === '#FFFFFF' ? 1.5 : 0,
          borderColor: colors.hairline,
        }}
      />
    </Pressable>
  );
}

export function Chip({
  label,
  sublabel,
  selected,
  onPress,
}: {
  label: string;
  sublabel?: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sublabel ? `${label} ${sublabel}` : label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
      <Text style={[styles.chipLabel, selected && { color: '#fff' }]}>{label}</Text>
      {sublabel ? <Text style={[styles.chipSub, selected && { color: 'rgba(255,255,255,0.75)' }]}>{sublabel}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: TOUCH,
    height: TOUCH,
    borderRadius: TOUCH / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  disabled: { opacity: 0.35 },
  pill: {
    minHeight: TOUCH,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pillLabel: { fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  swatchRing: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: 'transparent',
  },
  chip: {
    minHeight: TOUCH,
    minWidth: 62,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: colors.ink },
  chipLabel: { fontSize: 15, fontWeight: '800', color: colors.ink },
  chipSub: { fontSize: 11, fontWeight: '600', color: colors.inkSoft, marginTop: 1 },
});
