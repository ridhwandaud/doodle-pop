import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/buttons';
import { colors, radius } from '@/theme';

export type Tool = 'move' | 'draw' | 'text' | 'stickers' | 'photo' | 'crop';

const TOOLS: { id: Tool; label: string; icon: IconName; accent: string }[] = [
  { id: 'move', label: 'Move', icon: 'cursor-move', accent: colors.sky },
  { id: 'draw', label: 'Draw', icon: 'brush', accent: colors.pop },
  { id: 'text', label: 'Text', icon: 'format-text', accent: colors.grape },
  { id: 'stickers', label: 'Stickers', icon: 'sticker-emoji', accent: colors.sun },
  { id: 'photo', label: 'Photo', icon: 'image-plus', accent: colors.mint },
  { id: 'crop', label: 'Crop', icon: 'crop', accent: colors.ink },
];

export function Toolbar({ active, onPick }: { active: Tool; onPick: (tool: Tool) => void }) {
  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TOOLS.map((t) => {
        const on = t.id === active;
        return (
          <Pressable
            key={t.id}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: on }}
            onPress={() => onPick(t.id)}
            style={({ pressed }) => [styles.item, pressed && { transform: [{ scale: 0.94 }] }]}>
            <View style={[styles.iconWrap, on && { backgroundColor: t.accent }]}>
              <Icon name={t.icon} size={24} color={on ? (t.accent === colors.sun ? colors.ink : '#fff') : colors.ink} />
            </View>
            <Text style={[styles.label, on && { color: colors.ink }]}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingTop: 8,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingBottom: 6,
  },
  iconWrap: {
    width: 52,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.inkSoft,
  },
});
