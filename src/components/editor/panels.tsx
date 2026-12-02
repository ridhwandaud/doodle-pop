import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { STICKER_CATEGORIES, STICKERS, StickerArt, getSticker, type StickerCategory } from '@/components/canvas/stickers';
import { Chip, Icon, IconButton, PillButton, Swatch } from '@/components/ui/buttons';
import { ASPECTS, type AspectId, type PlacedElement } from '@/editor/model';
import { backgroundSwatches, colors, radius, swatches } from '@/theme';

export const BRUSH_SIZES = [
  { id: 'S', width: 8 },
  { id: 'M', width: 16 },
  { id: 'L', width: 30 },
  { id: 'XL', width: 56 },
] as const;

export function Panel({ children }: { children: React.ReactNode }) {
  return <View style={styles.panel}>{children}</View>;
}

function SwatchRow({ value, onChange, options = swatches }: { value: string; onChange: (c: string) => void; options?: readonly string[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.swatchRow}>
      {options.map((c) => (
        <Swatch key={c} color={c} selected={c.toUpperCase() === value.toUpperCase()} onPress={() => onChange(c)} />
      ))}
    </ScrollView>
  );
}

export function DrawPanel({
  color,
  width,
  onColor,
  onWidth,
}: {
  color: string;
  width: number;
  onColor: (c: string) => void;
  onWidth: (w: number) => void;
}) {
  return (
    <Panel>
      <SwatchRow value={color} onChange={onColor} />
      <View style={styles.sizeRow}>
        {BRUSH_SIZES.map((s) => {
          const on = s.width === width;
          const dot = 6 + (s.width / 56) * 22;
          return (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`Brush size ${s.id}`}
              accessibilityState={{ selected: on }}
              onPress={() => onWidth(s.width)}
              style={[styles.sizeBtn, on && styles.sizeBtnOn]}>
              <View
                style={{
                  width: dot,
                  height: dot,
                  borderRadius: dot / 2,
                  backgroundColor: color.toUpperCase() === '#FFFFFF' && !on ? colors.inkFaint : on ? '#fff' : colors.ink,
                }}
              />
              <Text style={[styles.sizeLabel, on && { color: '#fff' }]}>{s.id}</Text>
            </Pressable>
          );
        })}
      </View>
    </Panel>
  );
}

export function StickerPanel({
  color,
  onColor,
  onPick,
}: {
  color: string | null;
  onColor: (c: string | null) => void;
  onPick: (id: string) => void;
}) {
  const [category, setCategory] = useState<StickerCategory>('arrows');
  const items = STICKERS.filter((s) => s.category === category);
  return (
    <Panel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {STICKER_CATEGORIES.map((c) => (
          <Chip key={c.id} label={c.label} selected={c.id === category} onPress={() => setCategory(c.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stickerRow}>
        {items.map((s) => {
          const tint = color ?? (s.category === 'faces' ? '' : s.defaultColor);
          return (
            <Pressable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`Add ${s.name} sticker`}
              onPress={() => onPick(s.id)}
              style={({ pressed }) => [styles.stickerCell, pressed && { transform: [{ scale: 0.92 }] }]}>
              <StickerArt id={s.id} color={tint} width={52} height={52} />
            </Pressable>
          );
        })}
      </ScrollView>
      {category !== 'faces' ? (
        <View style={styles.inline}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Use each sticker's default colours"
            accessibilityState={{ selected: color === null }}
            onPress={() => onColor(null)}
            style={[styles.autoChip, color === null && styles.autoChipOn]}>
            <Text style={[styles.autoLabel, color === null && { color: '#fff' }]}>Auto</Text>
          </Pressable>
          <SwatchRow value={color ?? ''} onChange={onColor} />
        </View>
      ) : null}
    </Panel>
  );
}

export function CropPanel({
  aspect,
  background,
  hasImage,
  onAspect,
  onBackground,
  onReplacePhoto,
  onRemovePhoto,
}: {
  aspect: AspectId;
  background: string;
  hasImage: boolean;
  onAspect: (a: AspectId) => void;
  onBackground: (c: string) => void;
  onReplacePhoto: () => void;
  onRemovePhoto: () => void;
}) {
  return (
    <Panel>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {ASPECTS.map((a) => (
          <Chip key={a.id} label={a.label} sublabel={a.hint} selected={a.id === aspect} onPress={() => onAspect(a.id)} />
        ))}
      </ScrollView>
      {hasImage ? (
        <View style={styles.inline}>
          <Text style={styles.hint}>Drag & pinch the photo to frame it</Text>
          <IconButton icon="image-plus" label="Replace photo" onPress={onReplacePhoto} style={styles.softBtn} />
          <IconButton icon="delete-outline" label="Remove photo" onPress={onRemovePhoto} style={styles.softBtn} />
        </View>
      ) : (
        <SwatchRow value={background} onChange={onBackground} options={backgroundSwatches} />
      )}
    </Panel>
  );
}

export function SelectionBar({
  element,
  onEdit,
  onColor,
  onDuplicate,
  onFront,
  onDelete,
}: {
  element: PlacedElement;
  onEdit: () => void;
  onColor: (c: string) => void;
  onDuplicate: () => void;
  onFront: () => void;
  onDelete: () => void;
}) {
  const def = element.kind === 'sticker' ? getSticker(element.stickerId) : undefined;
  const colorable = element.kind === 'text' || (def && def.category !== 'faces');
  return (
    <Panel>
      {colorable ? <SwatchRow value={element.color} onChange={onColor} /> : null}
      <View style={styles.actions}>
        {element.kind === 'text' ? <PillButton label="Edit" icon="pencil-outline" variant="ghost" onPress={onEdit} /> : null}
        <IconButton icon="content-copy" label="Duplicate" onPress={onDuplicate} style={styles.softBtn} />
        <IconButton icon="arrange-bring-to-front" label="Bring to front" onPress={onFront} style={styles.softBtn} />
        <View style={{ flex: 1 }} />
        <IconButton icon="delete-outline" label="Delete" tint={colors.danger} onPress={onDelete} style={styles.softBtn} />
      </View>
    </Panel>
  );
}

export function HintBar({ text, icon = 'gesture-tap' }: { text: string; icon?: 'gesture-tap' | 'gesture-pinch' }) {
  return (
    <View style={styles.hintBar}>
      <Icon name={icon} size={18} color={colors.inkSoft} />
      <Text style={styles.hintText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -4 },
    elevation: 6,
  },
  swatchRow: { paddingHorizontal: 12, gap: 2, alignItems: 'center' },
  chipRow: { paddingHorizontal: 14, gap: 8 },
  sizeRow: { flexDirection: 'row', paddingHorizontal: 14, gap: 8 },
  sizeBtn: {
    flex: 1,
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sizeBtnOn: { backgroundColor: colors.ink },
  sizeLabel: { fontSize: 14, fontWeight: '800', color: colors.ink },
  stickerRow: { paddingHorizontal: 12, gap: 8 },
  stickerCell: {
    width: 68,
    height: 68,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inline: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 10, gap: 8 },
  autoChip: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceAlt,
    justifyContent: 'center',
  },
  autoChipOn: { backgroundColor: colors.ink },
  autoLabel: { fontSize: 13, fontWeight: '800', color: colors.ink },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 },
  softBtn: { backgroundColor: colors.surfaceAlt },
  hint: { flex: 1, fontSize: 13.5, fontWeight: '600', color: colors.inkSoft },
  hintText: { fontSize: 13.5, fontWeight: '600', color: colors.inkSoft },
  hintBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
});
