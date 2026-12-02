import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, IconButton } from '@/components/ui/buttons';
import { editor, getEditorState } from '@/editor/store';
import { deleteProject, listProjects, type ProjectSummary } from '@/storage/projects';
import { colors, radius } from '@/theme';

type Item = { type: 'new' } | ({ type: 'project' } & ProjectSummary);

function timeAgo(t: number) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(t).toLocaleDateString();
}

export default function ProjectsScreen() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const currentId = getEditorState().projectId;

  const refresh = useCallback(() => {
    let alive = true;
    (async () => {
      // Make sure the meme on screen is on disk before listing.
      await editor.flushSave();
      const list = await listProjects().catch(() => []);
      if (alive) setProjects(list);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useFocusEffect(refresh);

  async function open(id: string) {
    void Haptics.selectionAsync();
    const ok = await editor.openProject(id);
    if (!ok) {
      Alert.alert('Could not open meme', 'This project could not be read from storage.');
      return;
    }
    router.back();
  }

  async function startNew() {
    void Haptics.selectionAsync();
    await editor.newProject();
    router.back();
  }

  function confirmDelete(p: ProjectSummary) {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert('Delete this meme?', 'It will be removed from this device. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          deleteProject(p.id);
          if (p.id === getEditorState().projectId) await editor.newProject();
          setProjects((list) => list?.filter((x) => x.id !== p.id) ?? null);
        },
      },
    ]);
  }

  const data: Item[] = [{ type: 'new' }, ...(projects ?? []).map((p) => ({ type: 'project' as const, ...p }))];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>My memes</Text>
          <Text style={styles.sub}>Saved on this device only</Text>
        </View>
        <IconButton icon="close" label="Close" onPress={() => router.back()} style={{ backgroundColor: colors.surface }} />
      </View>

      {projects === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.pop} />
      ) : (
        <FlatList
          data={data}
          numColumns={2}
          keyExtractor={(item) => (item.type === 'new' ? 'new' : item.id)}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={styles.grid}
          ListFooterComponent={
            projects.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyEmoji}>🖍️</Text>
                <Text style={styles.emptyTitle}>No memes yet</Text>
                <Text style={styles.emptySub}>
                  Everything you make is autosaved here, so you can come back and finish it later.
                </Text>
              </View>
            ) : (
              <Text style={styles.footer}>Long-press a meme to delete it</Text>
            )
          }
          renderItem={({ item }) =>
            item.type === 'new' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="New meme"
                onPress={() => void startNew()}
                style={({ pressed }) => [styles.tile, styles.newTile, pressed && styles.pressed]}>
                <View style={styles.newIcon}>
                  <Icon name="plus" size={30} color="#fff" />
                </View>
                <Text style={styles.newLabel}>New meme</Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Open meme edited ${timeAgo(item.updatedAt)}`}
                accessibilityHint="Long-press to delete"
                onPress={() => void open(item.id)}
                onLongPress={() => confirmDelete(item)}
                style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
                <View style={styles.thumbWrap}>
                  {item.thumbUri ? (
                    <Image
                      source={{ uri: item.thumbUri }}
                      style={{ width: '100%', aspectRatio: item.aspectRatio, maxHeight: '100%' }}
                      contentFit="contain"
                    />
                  ) : (
                    <Icon name="image-outline" size={32} color={colors.inkFaint} />
                  )}
                </View>
                <View style={styles.meta}>
                  <Text style={styles.metaText}>{timeAgo(item.updatedAt)}</Text>
                  {item.id === currentId ? <Text style={styles.current}>Open</Text> : null}
                </View>
              </Pressable>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.workspace },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: { fontSize: 30, fontWeight: '900', color: colors.ink, letterSpacing: -0.6 },
  sub: { fontSize: 13.5, fontWeight: '600', color: colors.inkSoft, marginTop: 2 },
  grid: { padding: 16, gap: 12 },
  tile: {
    flex: 1,
    maxWidth: '50%',
    aspectRatio: 0.82,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.85 },
  newTile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 2.5,
    borderColor: colors.ink,
    borderStyle: 'dashed',
    backgroundColor: colors.popSoft,
  },
  newIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.pop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newLabel: { fontSize: 16, fontWeight: '900', color: colors.ink },
  thumbWrap: {
    flex: 1,
    margin: 8,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  metaText: { fontSize: 13, fontWeight: '700', color: colors.inkSoft },
  current: {
    fontSize: 11,
    fontWeight: '800',
    color: '#fff',
    backgroundColor: colors.sky,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  empty: { alignItems: 'center', paddingHorizontal: 32, paddingTop: 28, gap: 6 },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: { fontSize: 20, fontWeight: '900', color: colors.ink },
  emptySub: { fontSize: 14.5, fontWeight: '500', color: colors.inkSoft, textAlign: 'center', lineHeight: 20 },
  footer: { textAlign: 'center', color: colors.inkFaint, fontWeight: '600', fontSize: 13, marginTop: 8 },
});
