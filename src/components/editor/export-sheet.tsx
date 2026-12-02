import { Image } from 'expo-image';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton, PillButton } from '@/components/ui/buttons';
import { colors, radius } from '@/theme';

type Props = {
  visible: boolean;
  uri: string | null;
  aspect: number;
  busy: 'save' | 'share' | null;
  onClose: () => void;
  onSave: () => void;
  onShare: () => void;
};

export function ExportSheet({ visible, uri, aspect, busy, onClose, onSave, onShare }: Props) {
  // Native safe-area views report zero insets inside a Modal, so pad manually.
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close export" />
      <View style={styles.sheet}>
        <View style={{ paddingBottom: insets.bottom }}>
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Ready to post</Text>
              <Text style={styles.sub}>Exports a full-resolution PNG</Text>
            </View>
            <IconButton icon="close" label="Close" onPress={onClose} style={{ backgroundColor: colors.surfaceAlt }} />
          </View>

          <View style={styles.previewWrap}>
            {uri ? (
              <Image
                source={{ uri }}
                style={[styles.preview, { aspectRatio: aspect }]}
                contentFit="contain"
                accessibilityLabel="Preview of your meme"
              />
            ) : (
              <View style={[styles.preview, styles.loading, { aspectRatio: aspect }]}>
                <ActivityIndicator color={colors.pop} />
                <Text style={styles.sub}>Rendering…</Text>
              </View>
            )}
          </View>

          <View style={styles.actions}>
            <PillButton
              label={busy === 'save' ? 'Saving…' : 'Save to Photos'}
              icon="download"
              variant="secondary"
              disabled={!uri || busy !== null}
              onPress={onSave}
              style={{ flex: 1 }}
            />
            <PillButton
              label={busy === 'share' ? 'Opening…' : 'Share'}
              icon="share-variant"
              disabled={!uri || busy !== null}
              onPress={onShare}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(23,23,28,0.5)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  title: { fontSize: 24, fontWeight: '900', color: colors.ink, letterSpacing: -0.4 },
  sub: { fontSize: 14, fontWeight: '600', color: colors.inkSoft, marginTop: 2 },
  previewWrap: {
    marginTop: 16,
    marginHorizontal: 20,
    height: 300,
    borderRadius: radius.lg,
    backgroundColor: colors.workspace,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
  },
  preview: { maxHeight: '100%', maxWidth: '100%', height: '100%', borderRadius: 6 },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.surface },
  actions: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
});
