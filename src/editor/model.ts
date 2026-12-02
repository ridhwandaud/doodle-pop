/**
 * DoodlePop document model.
 *
 * A Doc is plain, JSON-serialisable data. Every edit produces a new Doc
 * (see actions.ts), which is what makes snapshot-based undo/redo trivial.
 *
 * Extension points:
 * - Layers: `elements` is already z-ordered; a future `layers` array can
 *   group elements by `layerId` without changing element shapes.
 * - Animation: a future `frames: Element[][]` can reuse the same element
 *   types and the same action reducer per frame.
 */

export const DOC_VERSION = 1;

/** Logical canvas width in document units. Export renders at this pixel width. */
export const CANVAS_WIDTH = 1080;

export type AspectId = 'square' | 'portrait' | 'story' | 'landscape' | 'classic';

export const ASPECTS: { id: AspectId; label: string; hint: string; ratio: number }[] = [
  { id: 'square', label: '1:1', hint: 'Post', ratio: 1 },
  { id: 'portrait', label: '4:5', hint: 'Feed', ratio: 4 / 5 },
  { id: 'story', label: '9:16', hint: 'Story', ratio: 9 / 16 },
  { id: 'landscape', label: '16:9', hint: 'Wide', ratio: 16 / 9 },
  { id: 'classic', label: '4:3', hint: 'Classic', ratio: 4 / 3 },
];

export function aspectRatio(id: AspectId): number {
  return ASPECTS.find((a) => a.id === id)?.ratio ?? 1;
}

export function canvasSize(aspect: AspectId) {
  const width = CANVAS_WIDTH;
  return { width, height: Math.round(width / aspectRatio(aspect)) };
}

/** Pick the preset closest to a photo's own shape. */
export function closestAspect(width: number, height: number): AspectId {
  const r = width / height;
  let best = ASPECTS[0];
  for (const a of ASPECTS) {
    if (Math.abs(Math.log(a.ratio / r)) < Math.abs(Math.log(best.ratio / r))) best = a;
  }
  return best.id;
}

export type BackgroundImage = {
  /** File name inside the project's assets folder (never an absolute URI). */
  file: string;
  width: number;
  height: number;
  /** Cover-fit, then offset (doc units) and zoom (>= 1). */
  offsetX: number;
  offsetY: number;
  zoom: number;
};

export type Transform = {
  /** Centre position in doc units. */
  x: number;
  y: number;
  scale: number;
  /** Radians. */
  rotation: number;
};

export type StrokeElement = {
  kind: 'stroke';
  id: string;
  color: string;
  width: number;
  /** Flat [x0, y0, x1, y1, ...] in doc units. */
  points: number[];
};

export type TextStyleId = 'meme' | 'label' | 'shadow' | 'plain';

export type TextElement = {
  kind: 'text';
  id: string;
  text: string;
  style: TextStyleId;
  color: string;
  fontSize: number;
} & Transform;

export type StickerElement = {
  kind: 'sticker';
  id: string;
  stickerId: string;
  color: string;
} & Transform;

export type Element = StrokeElement | TextElement | StickerElement;
export type PlacedElement = TextElement | StickerElement;

export type Doc = {
  version: number;
  aspect: AspectId;
  width: number;
  height: number;
  background: string;
  image: BackgroundImage | null;
  elements: Element[];
};

export function createDoc(aspect: AspectId = 'square'): Doc {
  return {
    version: DOC_VERSION,
    aspect,
    ...canvasSize(aspect),
    background: '#FFFFFF',
    image: null,
    elements: [],
  };
}

export function isDocEmpty(doc: Doc) {
  return doc.elements.length === 0 && doc.image === null;
}

export function isPlaced(el: Element): el is PlacedElement {
  return el.kind === 'text' || el.kind === 'sticker';
}

let counter = 0;
export function makeId(prefix = 'el') {
  counter = (counter + 1) % 1e6;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

/** Where a cover-fitted background image lands, in doc units. */
export function imageRect(doc: Doc) {
  const img = doc.image;
  if (!img) return null;
  const cover = Math.max(doc.width / img.width, doc.height / img.height) * img.zoom;
  const w = img.width * cover;
  const h = img.height * cover;
  return { left: (doc.width - w) / 2 + img.offsetX, top: (doc.height - h) / 2 + img.offsetY, width: w, height: h };
}

/** Keep the photo covering the canvas (no empty edges) after pan/zoom. */
export function clampImage(doc: Doc, img: BackgroundImage): BackgroundImage {
  const zoom = Math.min(Math.max(img.zoom, 1), 6);
  const cover = Math.max(doc.width / img.width, doc.height / img.height) * zoom;
  const maxX = (img.width * cover - doc.width) / 2;
  const maxY = (img.height * cover - doc.height) / 2;
  return {
    ...img,
    zoom,
    offsetX: Math.min(Math.max(img.offsetX, -maxX), maxX),
    offsetY: Math.min(Math.max(img.offsetY, -maxY), maxY),
  };
}

/** Smooth path through points using midpoint quadratic curves. */
export function strokePath(points: number[]): string {
  'worklet';
  const n = points.length;
  if (n < 2) return '';
  const x0 = points[0];
  const y0 = points[1];
  if (n < 4) return `M${x0} ${y0} L${x0 + 0.01} ${y0}`;
  let d = `M${x0} ${y0}`;
  for (let i = 2; i < n - 2; i += 2) {
    const px = points[i];
    const py = points[i + 1];
    const nx = points[i + 2];
    const ny = points[i + 3];
    d += ` Q${px} ${py} ${(px + nx) / 2} ${(py + ny) / 2}`;
  }
  d += ` L${points[n - 2]} ${points[n - 1]}`;
  return d;
}
