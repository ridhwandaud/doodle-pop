import type { ReactNode } from 'react';
import { Text } from 'react-native';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

const INK = '#17171C';

export type StickerCategory = 'arrows' | 'bubbles' | 'shapes' | 'faces';

export const STICKER_CATEGORIES: { id: StickerCategory; label: string }[] = [
  { id: 'arrows', label: 'Arrows' },
  { id: 'bubbles', label: 'Bubbles' },
  { id: 'shapes', label: 'Shapes' },
  { id: 'faces', label: 'Reactions' },
];

type VectorSticker = {
  id: string;
  category: Exclude<StickerCategory, 'faces'>;
  name: string;
  viewBox: [number, number];
  /** Whether the chosen colour is applied. */
  tintable: boolean;
  defaultColor: string;
  draw: (color: string) => ReactNode;
};

type EmojiSticker = { id: string; category: 'faces'; name: string; emoji: string };

export type StickerDef = VectorSticker | EmojiSticker;

/** Longest side of a sticker at scale 1, in doc units. */
export const STICKER_BASE = 280;

function starburst(cx: number, cy: number, spikes: number, rOuter: number, rInner: number, squash = 1) {
  let d = '';
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = (Math.PI * i) / spikes - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r * squash).toFixed(1)} `;
  }
  return `${d}Z`;
}

const VECTOR: VectorSticker[] = [
  {
    id: 'arrow-bold',
    category: 'arrows',
    name: 'Bold arrow',
    viewBox: [120, 60],
    tintable: true,
    defaultColor: '#FF4F3A',
    draw: (c) => (
      <Path
        d="M6 21 H72 V6 L114 30 L72 54 V39 H6 Z"
        fill={c}
        stroke={INK}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'arrow-curve',
    category: 'arrows',
    name: 'Curved arrow',
    viewBox: [100, 100],
    tintable: true,
    defaultColor: '#FF4F3A',
    draw: (c) => (
      <>
        <Path d="M14 88 Q16 30 70 26" fill="none" stroke={c} strokeWidth={11} strokeLinecap="round" />
        <Path d="M62 8 L92 26 L62 44 Z" fill={c} stroke={c} strokeWidth={4} strokeLinejoin="round" />
      </>
    ),
  },
  {
    id: 'arrow-scribble',
    category: 'arrows',
    name: 'Scribble arrow',
    viewBox: [100, 80],
    tintable: true,
    defaultColor: '#FF4F3A',
    draw: (c) => (
      <>
        <Path
          d="M8 64 C24 20 44 76 52 46 C58 24 72 22 88 16"
          fill="none"
          stroke={c}
          strokeWidth={8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path d="M70 8 L90 15 L80 34" fill="none" stroke={c} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  {
    id: 'arrow-down',
    category: 'arrows',
    name: 'Down arrow',
    viewBox: [60, 110],
    tintable: true,
    defaultColor: '#FFD60A',
    draw: (c) => (
      <Path
        d="M20 6 H40 V66 H56 L30 104 L4 66 H20 Z"
        fill={c}
        stroke={INK}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'bubble-speech',
    category: 'bubbles',
    name: 'Speech bubble',
    viewBox: [120, 100],
    tintable: true,
    defaultColor: '#FFFFFF',
    draw: (c) => (
      <Path
        d="M60 6 C93 6 114 23 114 44 C114 66 93 82 60 82 C52 82 45 81 38 79 L12 95 L22 72 C12 65 6 55 6 44 C6 23 27 6 60 6 Z"
        fill={c}
        stroke={INK}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'bubble-thought',
    category: 'bubbles',
    name: 'Thought bubble',
    viewBox: [120, 104],
    tintable: true,
    defaultColor: '#FFFFFF',
    draw: (c) => (
      <>
        <Path
          d="M32 70 A18 18 0 0 1 22 38 A22 22 0 0 1 58 20 A23 23 0 0 1 98 30 A19 19 0 0 1 104 64 A21 21 0 0 1 72 76 A22 22 0 0 1 32 70 Z"
          fill={c}
          stroke={INK}
          strokeWidth={4}
          strokeLinejoin="round"
        />
        <Circle cx={24} cy={86} r={7} fill={c} stroke={INK} strokeWidth={3.5} />
        <Circle cx={11} cy={98} r={4} fill={c} stroke={INK} strokeWidth={3} />
      </>
    ),
  },
  {
    id: 'bubble-shout',
    category: 'bubbles',
    name: 'Shout bubble',
    viewBox: [120, 100],
    tintable: true,
    defaultColor: '#FFD60A',
    draw: (c) => (
      <Path d={starburst(60, 50, 14, 56, 40, 0.86)} fill={c} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    ),
  },
  {
    id: 'bubble-caption',
    category: 'bubbles',
    name: 'Caption box',
    viewBox: [120, 90],
    tintable: true,
    defaultColor: '#FFFFFF',
    draw: (c) => (
      <Path
        d="M14 6 H106 Q114 6 114 14 V60 Q114 68 106 68 H50 L30 86 L34 68 H14 Q6 68 6 60 V14 Q6 6 14 6 Z"
        fill={c}
        stroke={INK}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'shape-ring',
    category: 'shapes',
    name: 'Circle it',
    viewBox: [120, 90],
    tintable: true,
    defaultColor: '#FF4F3A',
    draw: (c) => (
      <>
        <Ellipse cx={60} cy={45} rx={52} ry={36} fill="none" stroke={c} strokeWidth={7} />
        <Path d="M14 30 Q40 6 86 10" fill="none" stroke={c} strokeWidth={5} strokeLinecap="round" />
      </>
    ),
  },
  {
    id: 'shape-star',
    category: 'shapes',
    name: 'Star',
    viewBox: [100, 100],
    tintable: true,
    defaultColor: '#FFD60A',
    draw: (c) => (
      <Path d={starburst(50, 53, 5, 46, 20)} fill={c} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
    ),
  },
  {
    id: 'shape-heart',
    category: 'shapes',
    name: 'Heart',
    viewBox: [100, 92],
    tintable: true,
    defaultColor: '#FF5DA2',
    draw: (c) => (
      <Path
        d="M50 86 C20 64 6 48 6 30 C6 16 17 6 30 6 C39 6 46 11 50 18 C54 11 61 6 70 6 C83 6 94 16 94 30 C94 48 80 64 50 86 Z"
        fill={c}
        stroke={INK}
        strokeWidth={4}
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'shape-burst',
    category: 'shapes',
    name: 'Burst',
    viewBox: [100, 100],
    tintable: true,
    defaultColor: '#FF9F1C',
    draw: (c) => (
      <Path d={starburst(50, 50, 16, 47, 34)} fill={c} stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
    ),
  },
  {
    id: 'shape-sparkle',
    category: 'shapes',
    name: 'Sparkle',
    viewBox: [100, 100],
    tintable: true,
    defaultColor: '#FFD60A',
    draw: (c) => (
      <Path
        d="M50 4 Q56 44 96 50 Q56 56 50 96 Q44 56 4 50 Q44 44 50 4 Z"
        fill={c}
        stroke={INK}
        strokeWidth={3.5}
        strokeLinejoin="round"
      />
    ),
  },
  {
    id: 'shape-bar',
    category: 'shapes',
    name: 'Censor bar',
    viewBox: [140, 36],
    tintable: true,
    defaultColor: '#17171C',
    draw: (c) => <Rect x={2} y={2} width={136} height={32} rx={3} fill={c} />,
  },
];

const EMOJI: EmojiSticker[] = [
  ['😂', 'Crying laughing'],
  ['😭', 'Sobbing'],
  ['💀', 'Skull'],
  ['🔥', 'Fire'],
  ['👀', 'Eyes'],
  ['🤡', 'Clown'],
  ['💯', 'Hundred'],
  ['😎', 'Cool'],
  ['🙃', 'Upside down'],
  ['🤯', 'Mind blown'],
  ['😤', 'Huff'],
  ['🥲', 'Smiling tear'],
  ['🤌', 'Pinched fingers'],
  ['👏', 'Clap'],
  ['🗿', 'Moai'],
  ['✨', 'Sparkles'],
].map(([emoji, name]) => ({ id: `emoji-${emoji}`, category: 'faces' as const, name, emoji }));

export const STICKERS: StickerDef[] = [...VECTOR, ...EMOJI];
const BY_ID = new Map(STICKERS.map((s) => [s.id, s]));

export function getSticker(id: string) {
  return BY_ID.get(id);
}

export function isTintable(def: StickerDef | undefined) {
  return !!def && def.category !== 'faces' && def.tintable;
}

/** Size at scale 1, doc units. */
export function stickerBaseSize(id: string) {
  const def = BY_ID.get(id);
  if (!def || def.category === 'faces') return { w: STICKER_BASE * 0.8, h: STICKER_BASE * 0.8 };
  const [vw, vh] = def.viewBox;
  const s = STICKER_BASE / Math.max(vw, vh);
  return { w: vw * s, h: vh * s };
}

/** Renders a sticker at an absolute pixel size. */
export function StickerArt({ id, color, width, height }: { id: string; color: string; width: number; height: number }) {
  const def = BY_ID.get(id);
  if (!def) return null;
  if (def.category === 'faces') {
    const size = Math.min(width, height);
    return (
      <Text
        allowFontScaling={false}
        style={{ fontSize: size * 0.82, lineHeight: size, width, height, textAlign: 'center' }}>
        {def.emoji}
      </Text>
    );
  }
  const [vw, vh] = def.viewBox;
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${vw} ${vh}`}>
      {def.draw(color)}
    </Svg>
  );
}
