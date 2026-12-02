import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import type { CanvasHandle } from '@/components/canvas/canvas-view';
import { Stage, type CanvasMode } from '@/components/canvas/stage';
import { getSticker, stickerBaseSize } from '@/components/canvas/stickers';
import { ExportSheet } from '@/components/editor/export-sheet';
import { CropPanel, DrawPanel, HintBar, SelectionBar, StickerPanel } from '@/components/editor/panels';
import { TextEditorSheet, type TextDraft } from '@/components/editor/text-editor';
import { Toolbar, type Tool } from '@/components/editor/toolbar';
import { Icon, IconButton, PillButton } from '@/components/ui/buttons';
import { Toast, type ToastMessage } from '@/components/ui/toast';
import { renderCanvas, renderThumbnail, saveToPhotos, shareImage } from '@/editor/export';
import { closestAspect, isDocEmpty, isPlaced, makeId, type PlacedElement } from '@/editor/model';
import { editor, useEditor, type SaveStatus } from '@/editor/store';
import { importAsset } from '@/storage/projects';
import { colors, radius } from '@/theme';

/** Space kept free under the canvas for tool panels. */
const PANEL_SPACE = 136;

type TextSession = { visible: boolean; isNew: boolean; targetId: string | null; initial: TextDraft };
let toastSeq = 0;
const NEW_TEXT: TextDraft = { text: '', style: 'meme', color: '#FFFFFF' };

export default function EditorScreen() {
  const insets = useSafeAreaInsets();
  const doc = useEditor((s) => s.history.present);
  const canUndo = useEditor((s) => s.history.past.length > 0);
  const canRedo = useEditor((s) => s.history.future.length > 0);
  const projectId = useEditor((s) => s.projectId);
  const session = useEditor((s) => s.session);
  const saveStatus = useEditor((s) => s.saveStatus);

  const [tool, setTool] = useState<Tool>('draw');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [brush, setBrush] = useState({ color: '#17171C', width: 16 });
  const [stickerColor, setStickerColor] = useState<string | null>(null);
  const [space, setSpace] = useState({ w: 0, h: 0 });
  const [text, setText] = useState<TextSession>({ visible: false, isNew: true, targetId: null, initial: NEW_TEXT });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [exporting, setExporting] = useState<{ visible: boolean; uri: string | null; busy: 'save' | 'share' | null }>({
    visible: false,
    uri: null,
    busy: null,
  });

  const canvasRef = useRef<CanvasHandle>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A different project was opened: reset transient UI (during render, per React docs).
  const [seenSession, setSeenSession] = useState(session);
  if (seenSession !== session) {
    setSeenSession(session);
    setSelectedId(null);
    setTool('draw');
  }

  // Selected element may disappear through undo/redo.
  const selected = selectedId ? doc.elements.find((e) => e.id === selectedId) : undefined;
  const selectedEl = selected && isPlaced(selected) ? selected : null;

  useEffect(() => {
    editor.setThumbnailCapturer(async () =>
      canvasRef.current ? renderThumbnail(canvasRef.current, editor.doc) : null,
    );
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') void editor.flushSave();
    });
    return () => {
      editor.setThumbnailCapturer(null);
      sub.remove();
    };
  }, []);

  function notify(message: string, kind: ToastMessage['kind'] = 'success') {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ id: ++toastSeq, message, kind });
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }

  const k = space.w && space.h ? Math.min((space.w - 32) / doc.width, (space.h - 32) / doc.height) : 0;
  const mode: CanvasMode = tool === 'draw' ? 'draw' : tool === 'crop' ? 'crop' : 'move';

  // ---- Tools -----------------------------------------------------------------

  function pickTool(next: Tool) {
    void Haptics.selectionAsync();
    if (next === 'photo') return void pickPhoto();
    if (next === 'text') return openNewText();
    if (next !== 'move') setSelectedId(null);
    setTool(next);
  }

  async function pickPhoto() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const file = await importAsset(projectId, asset.uri);
      const fresh = isDocEmpty(doc);
      editor.dispatch({
        type: 'setImage',
        image: { file, width: asset.width || 1080, height: asset.height || 1080, offsetX: 0, offsetY: 0, zoom: 1 },
        // On a blank canvas, match the photo's shape automatically.
        aspect: fresh && asset.width && asset.height ? closestAspect(asset.width, asset.height) : undefined,
      });
      setSelectedId(null);
      setTool('move');
      notify(fresh ? 'Photo added — now make it funny' : 'Photo replaced');
    } catch (e) {
      console.warn(e);
      Alert.alert(
        "Couldn't open your photos",
        'DoodlePop needs photo access to import an image. You can allow it in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          { text: 'Open Settings', onPress: () => void Linking.openSettings() },
        ],
      );
    }
  }

  function openNewText() {
    setText({ visible: true, isNew: true, targetId: null, initial: NEW_TEXT });
  }

  function openEditText(id: string) {
    const el = editor.doc.elements.find((e) => e.id === id);
    if (!el || el.kind !== 'text') return;
    setText({ visible: true, isNew: false, targetId: id, initial: { text: el.text, style: el.style, color: el.color } });
  }

  function finishText(draft: TextDraft) {
    if (text.isNew) {
      const texts = doc.elements.filter((e) => e.kind === 'text').length;
      // Classic meme layout: first caption on top, second at the bottom.
      const y = texts === 0 ? doc.height * 0.14 : texts === 1 ? doc.height * 0.86 : doc.height / 2;
      const id = makeId('t');
      editor.dispatch({
        type: 'add',
        element: { kind: 'text', id, ...draft, fontSize: 104, x: doc.width / 2, y, scale: 1, rotation: 0 },
      });
      setSelectedId(id);
      setTool('move');
    } else if (text.targetId) {
      editor.dispatch({ type: 'update', id: text.targetId, patch: draft });
    }
    setText((t) => ({ ...t, visible: false }));
  }

  function addSticker(stickerId: string) {
    const def = getSticker(stickerId);
    if (!def) return;
    const id = makeId('k');
    const color = def.category === 'faces' ? '' : (stickerColor ?? def.defaultColor);
    const base = stickerBaseSize(stickerId);
    const scale = Math.min(1, (doc.height * 0.4) / base.h);
    editor.dispatch({
      type: 'add',
      element: {
        kind: 'sticker',
        id,
        stickerId,
        color,
        x: doc.width / 2,
        y: doc.height / 2,
        scale,
        rotation: (Math.random() - 0.5) * 0.2,
      },
    });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedId(id);
    setTool('move');
  }

  function updateSelected(patch: Partial<PlacedElement>) {
    if (selectedEl) editor.dispatch({ type: 'update', id: selectedEl.id, patch });
  }

  function duplicateSelected() {
    if (!selectedEl) return;
    const id = makeId(selectedEl.kind === 'text' ? 't' : 'k');
    editor.dispatch({ type: 'add', element: { ...selectedEl, id, x: selectedEl.x + 48, y: selectedEl.y + 48 } });
    setSelectedId(id);
  }

  function deleteSelected() {
    if (!selectedEl) return;
    editor.dispatch({ type: 'remove', id: selectedEl.id });
    setSelectedId(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    notify('Deleted — undo brings it back', 'info');
  }

  function doUndo() {
    editor.undo();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  function doRedo() {
    editor.redo();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }

  // ---- Export ----------------------------------------------------------------

  async function openExport() {
    if (isDocEmpty(doc)) {
      notify('Add a doodle, text or photo first', 'info');
      return;
    }
    setExporting({ visible: true, uri: null, busy: null });
    try {
      // Let the sheet animate in before the (synchronous-ish) snapshot.
      await new Promise((r) => setTimeout(r, 50));
      if (!canvasRef.current) throw new Error('Canvas not ready');
      const uri = await renderCanvas(canvasRef.current, editor.doc);
      setExporting((s) => ({ ...s, uri }));
    } catch (e) {
      console.warn(e);
      setExporting({ visible: false, uri: null, busy: null });
      notify("Couldn't render the image. Try again.", 'error');
    }
  }

  async function handleSave() {
    if (!exporting.uri) return;
    setExporting((s) => ({ ...s, busy: 'save' }));
    const result = await saveToPhotos(exporting.uri);
    setExporting((s) => ({ ...s, busy: null }));
    if (result.ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setExporting({ visible: false, uri: null, busy: null });
      notify('Saved to Photos');
      return;
    }
    if (result.reason === 'denied') {
      Alert.alert(
        'Allow saving to Photos',
        result.canAskAgain
          ? 'DoodlePop only needs permission to add images to your library.'
          : 'Photo access is turned off for DoodlePop. Turn on “Add Photos Only” in Settings to save memes.',
        result.canAskAgain
          ? [{ text: 'OK' }]
          : [
              { text: 'Not now', style: 'cancel' },
              { text: 'Open Settings', onPress: () => void Linking.openSettings() },
            ],
      );
      return;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    notify("Couldn't save the image", 'error');
  }

  async function handleShare() {
    if (!exporting.uri) return;
    setExporting((s) => ({ ...s, busy: 'share' }));
    try {
      await shareImage(exporting.uri);
      setExporting({ visible: false, uri: null, busy: null });
      notify('Share sheet closed — meme is still saved here', 'info');
    } catch (e) {
      setExporting((s) => ({ ...s, busy: null }));
      notify(e instanceof Error ? e.message : "Couldn't open sharing", 'error');
    }
  }

  // ---- Render ----------------------------------------------------------------

  const empty = isDocEmpty(doc);

  function renderPanel() {
    if (tool === 'draw') {
      return (
        <DrawPanel
          color={brush.color}
          width={brush.width}
          onColor={(color) => setBrush((b) => ({ ...b, color }))}
          onWidth={(width) => setBrush((b) => ({ ...b, width }))}
        />
      );
    }
    if (tool === 'stickers') {
      return <StickerPanel color={stickerColor} onColor={setStickerColor} onPick={addSticker} />;
    }
    if (tool === 'crop') {
      return (
        <CropPanel
          aspect={doc.aspect}
          background={doc.background}
          hasImage={!!doc.image}
          onAspect={(aspect) => editor.dispatch({ type: 'setAspect', aspect })}
          onBackground={(color) => editor.dispatch({ type: 'setBackground', color })}
          onReplacePhoto={() => void pickPhoto()}
          onRemovePhoto={() => editor.dispatch({ type: 'setImage', image: null })}
        />
      );
    }
    if (selectedEl) {
      return (
        <SelectionBar
          element={selectedEl}
          onEdit={() => openEditText(selectedEl.id)}
          onColor={(color) => updateSelected({ color })}
          onDuplicate={duplicateSelected}
          onFront={() => editor.dispatch({ type: 'bringToFront', id: selectedEl.id })}
          onDelete={deleteSelected}
        />
      );
    }
    const hasPlaced = doc.elements.some(isPlaced);
    return (
      <HintBar
        icon={hasPlaced ? 'gesture-pinch' : 'gesture-tap'}
        text={hasPlaced ? 'Tap to select · drag the handle to resize & rotate' : 'Add text or stickers, then move them here'}
      />
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <View style={styles.topBar}>
        <IconButton icon="view-grid-outline" label="My memes" onPress={() => router.push('/projects')} />
        <SaveBadge status={saveStatus} empty={empty} />
        <View style={styles.history}>
          <IconButton icon="undo-variant" label="Undo" onPress={doUndo} disabled={!canUndo} />
          <IconButton icon="redo-variant" label="Redo" onPress={doRedo} disabled={!canRedo} />
        </View>
        <PillButton label="Export" icon="share-variant" onPress={() => void openExport()} style={styles.exportBtn} />
      </View>

      <View style={styles.workspace} onLayout={(e) => setSpace({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height - PANEL_SPACE })}>
        <View style={[styles.stageArea, { height: space.h || undefined }]}>
          {k > 0 ? (
            <Stage
              doc={doc}
              projectId={projectId}
              k={k}
              mode={mode}
              brush={brush}
              selectedId={selectedEl?.id ?? null}
              onSelect={setSelectedId}
              onTapSelectedText={openEditText}
              canvasRef={canvasRef}
            />
          ) : null}
          {empty && tool === 'draw' ? <EmptyState onPhoto={() => void pickPhoto()} onText={openNewText} /> : null}
        </View>
        <View style={styles.panelSlot}>{renderPanel()}</View>
      </View>

      <View style={{ backgroundColor: colors.surface, paddingBottom: Math.max(insets.bottom, 8) }}>
        <Toolbar active={tool} onPick={pickTool} />
      </View>

      <Toast toast={toast} top={insets.top + 64} />

      <TextEditorSheet
        visible={text.visible}
        initial={text.initial}
        isNew={text.isNew}
        onCancel={() => setText((t) => ({ ...t, visible: false }))}
        onDone={finishText}
      />
      <ExportSheet
        visible={exporting.visible}
        uri={exporting.uri}
        aspect={doc.width / doc.height}
        busy={exporting.busy}
        onClose={() => setExporting({ visible: false, uri: null, busy: null })}
        onSave={() => void handleSave()}
        onShare={() => void handleShare()}
      />
    </SafeAreaView>
  );
}

function SaveBadge({ status, empty }: { status: SaveStatus; empty: boolean }) {
  if (empty && status === 'idle') return <View style={{ flex: 1 }} />;
  const label = status === 'saving' ? 'Saving…' : status === 'error' ? 'Not saved' : status === 'saved' ? 'Saved' : 'Draft';
  return (
    <View style={styles.saveBadge} accessibilityLabel={`Project ${label}`}>
      <Icon
        name={status === 'error' ? 'alert-circle-outline' : status === 'saved' ? 'check-circle' : 'circle-outline'}
        size={14}
        color={status === 'error' ? colors.danger : status === 'saved' ? colors.mint : colors.inkFaint}
      />
      <Text style={styles.saveText}>{label}</Text>
    </View>
  );
}

function EmptyState({ onPhoto, onText }: { onPhoto: () => void; onText: () => void }) {
  return (
    <View pointerEvents="box-none" style={styles.emptyWrap}>
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>Blank canvas, big plans.</Text>
        <Text style={styles.emptySub}>Doodle right here, or start from a photo.</Text>
        <View style={styles.emptyActions}>
          <PillButton label="Import photo" icon="image-plus" onPress={onPhoto} />
          <PillButton label="Add text" icon="format-text" variant="ghost" onPress={onText} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.workspace },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  history: {
    flexDirection: 'row',
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    padding: 0,
  },
  exportBtn: { paddingHorizontal: 16 },
  saveBadge: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 4 },
  saveText: { fontSize: 12.5, fontWeight: '700', color: colors.inkSoft },
  workspace: { flex: 1 },
  stageArea: { alignItems: 'center', justifyContent: 'center' },
  panelSlot: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  emptyWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 20,
    marginHorizontal: 40,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderWidth: 2,
    borderColor: colors.ink,
    borderStyle: 'dashed',
    gap: 6,
  },
  emptyTitle: { fontSize: 20, fontWeight: '900', color: colors.ink, letterSpacing: -0.3, textAlign: 'center' },
  emptySub: { fontSize: 14, fontWeight: '600', color: colors.inkSoft, textAlign: 'center' },
  emptyActions: { flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center' },
});
