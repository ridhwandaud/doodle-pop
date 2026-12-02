import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MemeText, TEXT_STYLES } from '@/components/canvas/meme-text';
import { Chip, Swatch } from '@/components/ui/buttons';
import type { TextStyleId } from '@/editor/model';
import { colors, radius, swatches } from '@/theme';

export type TextDraft = { text: string; style: TextStyleId; color: string };

type Props = {
  visible: boolean;
  initial: TextDraft;
  isNew: boolean;
  onCancel: () => void;
  onDone: (draft: TextDraft) => void;
};

export function TextEditorSheet({ visible, initial, isNew, onCancel, onDone }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      {visible ? <Editor initial={initial} isNew={isNew} onCancel={onCancel} onDone={onDone} /> : null}
    </Modal>
  );
}

function Editor({ initial, isNew, onCancel, onDone }: Omit<Props, 'visible'>) {
  const [draft, setDraft] = useState<TextDraft>(initial);
  const empty = draft.text.trim().length === 0;
  // Native safe-area views report zero insets inside a Modal, so pad manually.
  const insets = useSafeAreaInsets();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    // autoFocus is unreliable while the modal animates in.
    const t = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={styles.backdrop}>
      <View style={{ flex: 1, paddingTop: insets.top }}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={10} style={styles.headerBtn}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
            <Text style={styles.title}>{isNew ? 'Add text' : 'Edit text'}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: empty }}
              disabled={empty}
              onPress={() => onDone({ ...draft, text: draft.text.trim() })}
              hitSlop={10}
              style={[styles.headerBtn, styles.done, empty && { opacity: 0.4 }]}>
              <Text style={styles.doneLabel}>Done</Text>
            </Pressable>
          </View>

          <Pressable style={styles.previewArea} onPress={onCancel} accessible={false}>
            <View style={styles.previewBox} pointerEvents="none">
              <MemeText
                text={draft.text || 'Your text here'}
                styleId={draft.style}
                color={draft.color}
                fontSize={draft.text.length > 40 ? 30 : 42}
                maxWidth={320}
              />
            </View>
          </Pressable>

          <View style={styles.card}>
            <TextInput
              ref={input}
              multiline
              value={draft.text}
              onChangeText={(text) => setDraft((d) => ({ ...d, text }))}
              placeholder="When the code works on the first try…"
              placeholderTextColor={colors.inkFaint}
              style={styles.input}
              maxLength={240}
              accessibilityLabel="Meme text"
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {TEXT_STYLES.map((s) => (
                <Chip
                  key={s.id}
                  label={s.label}
                  selected={draft.style === s.id}
                  onPress={() => setDraft((d) => ({ ...d, style: s.id }))}
                />
              ))}
            </ScrollView>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
              {swatches.map((c) => (
                <Swatch
                  key={c}
                  color={c}
                  size={32}
                  selected={draft.color.toUpperCase() === c.toUpperCase()}
                  onPress={() => setDraft((d) => ({ ...d, color: c }))}
                />
              ))}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23,23,28,0.72)' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  headerBtn: { minHeight: 44, minWidth: 72, justifyContent: 'center' },
  cancel: { color: '#fff', fontSize: 17, fontWeight: '600' },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  done: {
    backgroundColor: colors.pop,
    borderRadius: radius.pill,
    alignItems: 'center',
    paddingHorizontal: 18,
  },
  doneLabel: { color: '#fff', fontSize: 17, fontWeight: '800' },
  previewArea: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  previewBox: {
    minWidth: 220,
    minHeight: 120,
    padding: 16,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  card: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 10,
  },
  input: {
    marginHorizontal: 14,
    minHeight: 56,
    maxHeight: 120,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 14,
    fontSize: 18,
    fontWeight: '600',
    color: colors.ink,
  },
  row: { paddingHorizontal: 14, gap: 8, alignItems: 'center' },
});
