import { useEffect, useRef, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useRotationGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { editor } from '@/editor/store';
import {
  clampImage,
  isPlaced,
  makeId,
  strokePath,
  type BackgroundImage,
  type Doc,
  type PlacedElement,
} from '@/editor/model';
import { colors } from '@/theme';

import { CanvasView, Placed, type CanvasHandle } from './canvas-view';
import { stickerBaseSize } from './stickers';

const AnimatedPath = Animated.createAnimatedComponent(Path);

export type CanvasMode = 'draw' | 'move' | 'crop';

type Props = {
  doc: Doc;
  projectId: string;
  k: number;
  mode: CanvasMode;
  brush: { color: string; width: number };
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onTapSelectedText: (id: string) => void;
  canvasRef: Ref<CanvasHandle>;
};

type Interaction = {
  mode: 'none' | 'move' | 'handle' | 'image';
  id: string | null;
  start: PlacedElement | null;
  imageStart: BackgroundImage | null;
  wasSelected: boolean;
  /** Touch started on empty canvas while something was selected. */
  emptyTap: boolean;
  active: number;
  moved: boolean;
  dx: number;
  dy: number;
  pinch: number;
  rot: number;
  handleScale: number;
  handleRot: number;
  handleAngle: number;
  handleDist: number;
  patch: Partial<PlacedElement> | null;
  image: BackgroundImage | null;
};

const IDLE: Interaction = {
  mode: 'none',
  id: null,
  start: null,
  imageStart: null,
  wasSelected: false,
  emptyTap: false,
  active: 0,
  moved: false,
  dx: 0,
  dy: 0,
  pinch: 1,
  rot: 0,
  handleScale: 1,
  handleRot: 0,
  handleAngle: 0,
  handleDist: 1,
  patch: null,
  image: null,
};

/** Padding around the selection box, in screen px. */
const SEL_PAD = 10;
const HANDLE = 34;
const SNAP = (4 * Math.PI) / 180;

function snapRotation(r: number) {
  const quarter = Math.PI / 2;
  const nearest = Math.round(r / quarter) * quarter;
  return Math.abs(r - nearest) < SNAP ? nearest : r;
}

export function Stage({ doc, projectId, k, mode, brush, selectedId, onSelect, onTapSelectedText, canvasRef }: Props) {
  const [sizes, setSizes] = useState<Record<string, { w: number; h: number }>>({});
  const [draft, setDraft] = useState<{ id: string; patch: Partial<PlacedElement> } | null>(null);
  const [imageDraft, setImageDraft] = useState<BackgroundImage | null>(null);

  // Latest props for gesture callbacks (which run on the JS thread).
  const latest = useRef({ doc, k, mode, selectedId, brush, sizes });
  useEffect(() => {
    latest.current = { doc, k, mode, selectedId, brush, sizes };
  });
  const g = useRef<Interaction>({ ...IDLE });

  // ---- Freehand drawing: built on the UI thread for a lag-free line ----------
  const scale = useSharedValue(k);
  const points = useSharedValue<number[]>([]);
  const livePath = useSharedValue('');
  useEffect(() => {
    scale.set(k);
  }, [k, scale]);
  const liveProps = useAnimatedProps(() => ({ d: livePath.get() }));

  const commitStroke = (pts: number[]) => {
    if (pts.length >= 2) {
      const { color, width } = latest.current.brush;
      editor.dispatch({
        type: 'add',
        element: { kind: 'stroke', id: makeId('s'), color, width, points: pts.map((v) => Math.round(v * 10) / 10) },
      });
    }
    requestAnimationFrame(() => livePath.set(''));
  };

  const drawPan = usePanGesture({
    enabled: mode === 'draw',
    minDistance: 0,
    maxPointers: 1,
    // Start at touch-down (not activation) so the first bit of the line is kept.
    onBegin: (e) => {
      'worklet';
      const s = scale.get();
      const start = [e.x / s, e.y / s];
      points.set(start);
      livePath.set(strokePath(start));
    },
    onUpdate: (e) => {
      'worklet';
      const s = scale.get();
      const x = e.x / s;
      const y = e.y / s;
      const prev = points.get();
      const n = prev.length;
      // Skip sub-pixel jitter to keep paths light.
      if (n >= 2 && Math.abs(prev[n - 2] - x) + Math.abs(prev[n - 1] - y) < 1.5 / s) return;
      const next = prev.concat([x, y]);
      points.set(next);
      livePath.set(strokePath(next));
    },
    onDeactivate: (e) => {
      'worklet';
      if (e.canceled) {
        livePath.set('');
        return;
      }
      scheduleOnRN(commitStroke, points.get());
    },
    onFinalize: (e) => {
      'worklet';
      // Touches that never became a stroke (e.g. a second finger) leave nothing behind.
      if (e.canceled) livePath.set('');
    },
  });

  // ---- Select / move / resize / rotate (and photo framing in crop mode) ----

  function sizeOf(el: PlacedElement) {
    if (el.kind === 'sticker') {
      const b = stickerBaseSize(el.stickerId);
      return { w: b.w * el.scale, h: b.h * el.scale };
    }
    return latest.current.sizes[el.id] ?? { w: 400 * el.scale, h: 140 * el.scale };
  }

  function toLocal(el: PlacedElement, px: number, py: number) {
    const dx = px - el.x;
    const dy = py - el.y;
    const c = Math.cos(-el.rotation);
    const s = Math.sin(-el.rotation);
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  function hitTest(px: number, py: number) {
    const { doc: d, k: kk } = latest.current;
    const pad = 14 / kk;
    for (let i = d.elements.length - 1; i >= 0; i--) {
      const el = d.elements[i];
      if (!isPlaced(el)) continue;
      const { w, h } = sizeOf(el);
      const p = toLocal(el, px, py);
      if (Math.abs(p.x) <= w / 2 + pad && Math.abs(p.y) <= h / 2 + pad) return el;
    }
    return null;
  }

  function selectedEl() {
    const { doc: d, selectedId: sel } = latest.current;
    const el = sel ? d.elements.find((e) => e.id === sel) : undefined;
    return el && isPlaced(el) ? el : null;
  }

  function startOn(el: PlacedElement, kind: 'move' | 'handle') {
    g.current.mode = kind;
    g.current.id = el.id;
    g.current.start = el;
  }

  function begin(px?: number, py?: number) {
    const i = g.current;
    i.active += 1;
    if (i.mode !== 'none') return;
    const { mode: m, doc: d, k: kk } = latest.current;

    if (m === 'crop') {
      if (d.image) {
        i.mode = 'image';
        i.imageStart = d.image;
      }
      return;
    }
    if (m !== 'move') return;

    const sel = selectedEl();
    if (px === undefined || py === undefined) {
      // Pinch/rotate started first: act on whatever is selected.
      if (sel) startOn(sel, 'move');
      return;
    }
    if (sel) {
      const { w, h } = sizeOf(sel);
      const pad = SEL_PAD / kk;
      const hx = w / 2 + pad;
      const hy = h / 2 + pad;
      const p = toLocal(sel, px, py);
      if (Math.hypot(p.x - hx, p.y - hy) < (HANDLE * 0.9) / kk) {
        startOn(sel, 'handle');
        i.handleAngle = Math.atan2(py - sel.y, px - sel.x);
        i.handleDist = Math.max(1, Math.hypot(px - sel.x, py - sel.y));
        return;
      }
    }
    const hit = hitTest(px, py);
    if (hit) {
      i.wasSelected = hit.id === latest.current.selectedId;
      startOn(hit, 'move');
      onSelect(hit.id);
    } else if (sel) {
      // Two fingers anywhere still resize the selection; a single tap on
      // empty canvas deselects (decided at the end of the interaction).
      startOn(sel, 'move');
      i.emptyTap = true;
    }
  }

  function update() {
    const i = g.current;
    const { doc: d } = latest.current;
    if ((i.mode === 'move' || i.mode === 'handle') && i.start) {
      const emptyTap = i.emptyTap;
      // A one-finger drag on empty canvas should not drag the selection.
      const allowMove = !emptyTap || i.pinch !== 1 || i.rot !== 0;
      const s = i.start;
      const patch: Partial<PlacedElement> = {
        x: s.x + (allowMove ? i.dx : 0),
        y: s.y + (allowMove ? i.dy : 0),
        scale: Math.min(8, Math.max(0.15, s.scale * i.pinch * i.handleScale)),
        rotation: snapRotation(s.rotation + i.rot + i.handleRot),
      };
      i.patch = patch;
      setDraft({ id: s.id, patch });
    } else if (i.mode === 'image' && i.imageStart) {
      const s = i.imageStart;
      const img = clampImage(d, {
        ...s,
        zoom: s.zoom * i.pinch,
        offsetX: s.offsetX + i.dx,
        offsetY: s.offsetY + i.dy,
      });
      i.image = img;
      setImageDraft(img);
    }
  }

  function end() {
    const i = g.current;
    i.active -= 1;
    if (i.active > 0) return;
    const emptyTap = i.emptyTap;

    if ((i.mode === 'move' || i.mode === 'handle') && i.id) {
      if (i.moved && i.patch && !(emptyTap && i.pinch === 1 && i.rot === 0)) {
        editor.dispatch({ type: 'update', id: i.id, patch: i.patch });
      } else if (emptyTap && !i.moved) {
        onSelect(null);
      } else if (!i.moved && i.wasSelected && i.start?.kind === 'text') {
        onTapSelectedText(i.id);
      }
    } else if (i.mode === 'image' && i.moved && i.image) {
      const { zoom, offsetX, offsetY } = i.image;
      editor.dispatch({ type: 'updateImage', patch: { zoom, offsetX, offsetY } });
    } else if (i.mode === 'none' && latest.current.mode === 'move') {
      onSelect(null);
    }
    g.current = { ...IDLE };
    setDraft(null);
    setImageDraft(null);
  }

  const editEnabled = mode === 'move' || mode === 'crop';

  const editPan = usePanGesture({
    enabled: editEnabled,
    runOnJS: true,
    maxPointers: 2,
    onBegin: (e) => {
      const kk = latest.current.k;
      begin(e.x / kk, e.y / kk);
    },
    onUpdate: (e) => {
      const i = g.current;
      const kk = latest.current.k;
      if (Math.abs(e.translationX) + Math.abs(e.translationY) > 4) i.moved = true;
      if (i.mode === 'handle' && i.start) {
        const px = e.x / kk;
        const py = e.y / kk;
        i.handleScale = Math.hypot(px - i.start.x, py - i.start.y) / i.handleDist;
        i.handleRot = Math.atan2(py - i.start.y, px - i.start.x) - i.handleAngle;
      } else {
        i.dx = e.translationX / kk;
        i.dy = e.translationY / kk;
      }
      update();
    },
    onFinalize: () => end(),
  });

  const pinch = usePinchGesture({
    enabled: editEnabled,
    runOnJS: true,
    onBegin: () => begin(),
    onUpdate: (e) => {
      g.current.pinch = e.scale;
      g.current.moved = true;
      update();
    },
    onFinalize: () => end(),
  });

  const rotate = useRotationGesture({
    enabled: mode === 'move',
    runOnJS: true,
    onBegin: () => begin(),
    onUpdate: (e) => {
      g.current.rot = e.rotation;
      g.current.moved = true;
      update();
    },
    onFinalize: () => end(),
  });

  const gestures = useSimultaneousGestures(drawPan, editPan, pinch, rotate);

  const onMeasure = (id: string, w: number, h: number) => {
    setSizes((prev) => {
      const old = prev[id];
      if (old && Math.abs(old.w - w) < 0.5 && Math.abs(old.h - h) < 0.5) return prev;
      return { ...prev, [id]: { w, h } };
    });
  };

  // ---- Render ----------------------------------------------------------------
  const shownDoc = imageDraft ? { ...doc, image: imageDraft } : doc;
  const selected = mode === 'move' && selectedId ? doc.elements.find((e) => e.id === selectedId) : undefined;
  const selLive =
    selected && isPlaced(selected)
      ? ({ ...selected, ...(draft?.id === selected.id ? draft.patch : null) } as PlacedElement)
      : null;
  const selSize = selLive ? sizeOfRender(selLive, sizes) : null;

  return (
    <GestureDetector gesture={gestures}>
      <View style={[styles.stage, { width: doc.width * k, height: doc.height * k }]}>
        <View style={styles.paper}>
          <CanvasView
            ref={canvasRef}
            doc={shownDoc}
            projectId={projectId}
            k={k}
            draft={draft}
            onMeasure={onMeasure}
          />
        </View>

        <Svg
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          width={doc.width * k}
          height={doc.height * k}
          viewBox={`0 0 ${doc.width} ${doc.height}`}>
          <AnimatedPath
            animatedProps={liveProps}
            stroke={brush.color}
            strokeWidth={brush.width}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>

        {mode === 'crop' ? <CropGuides /> : null}

        {selLive && selSize ? (
          <Placed x={selLive.x} y={selLive.y} rotation={selLive.rotation} k={k}>
            <View
              style={[
                styles.selection,
                { width: selSize.w * k + SEL_PAD * 2, height: selSize.h * k + SEL_PAD * 2 },
              ]}>
              <View style={styles.handle}>
                <MaterialCommunityIcons name="arrow-top-left-bottom-right" size={16} color="#fff" />
              </View>
            </View>
          </Placed>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function sizeOfRender(el: PlacedElement, sizes: Record<string, { w: number; h: number }>) {
  if (el.kind === 'sticker') {
    const b = stickerBaseSize(el.stickerId);
    return { w: b.w * el.scale, h: b.h * el.scale };
  }
  return sizes[el.id] ?? null;
}

function CropGuides() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cropFrame]}>
      <View style={[styles.gridV, { left: '33.33%' }]} />
      <View style={[styles.gridV, { left: '66.66%' }]} />
      <View style={[styles.gridH, { top: '33.33%' }]} />
      <View style={[styles.gridH, { top: '66.66%' }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    overflow: 'visible',
  },
  paper: {
    borderRadius: 4,
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  selection: {
    borderWidth: 2,
    borderColor: colors.selection,
    borderStyle: 'dashed',
    borderRadius: 8,
  },
  handle: {
    position: 'absolute',
    right: -HANDLE / 2,
    bottom: -HANDLE / 2,
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    backgroundColor: colors.selection,
    borderWidth: 3,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  cropFrame: {
    borderWidth: 2,
    borderColor: colors.sun,
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth * 2,
    backgroundColor: 'rgba(255,255,255,0.8)',
  },
});
