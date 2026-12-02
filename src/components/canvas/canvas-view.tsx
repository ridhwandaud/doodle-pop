import { Image } from 'expo-image';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  imageRect,
  strokePath,
  type Doc,
  type PlacedElement,
  type StrokeElement,
} from '@/editor/model';
import { assetUri } from '@/storage/projects';

import { MemeText, TEXT_WRAP } from './meme-text';
import { StickerArt, stickerBaseSize } from './stickers';

/** Handle to the capturable canvas view. */
export type CanvasHandle = ComponentRef<typeof View>;

type Props = {
  doc: Doc;
  projectId: string;
  /** Display pixels per doc unit. */
  k: number;
  ref?: Ref<CanvasHandle>;
  /** Live, uncommitted edits to one element (during a gesture). */
  draft?: { id: string; patch: Partial<PlacedElement> } | null;
  onMeasure?: (id: string, w: number, h: number) => void;
};

/** Anchor box size (doc units). Large so text always has room to lay out. */
const ANCHOR = 4000;

/** Wraps a placed element so its centre sits at (x, y) and it rotates around it. */
export function Placed({ x, y, rotation, k, children }: { x: number; y: number; rotation: number; k: number; children: ReactNode }) {
  const size = ANCHOR * k;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x * k - size / 2,
        top: y * k - size / 2,
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'visible',
        transform: [{ rotate: `${rotation}rad` }],
      }}>
      {children}
    </View>
  );
}

function StrokeGroup({ strokes, doc, k }: { strokes: StrokeElement[]; doc: Doc; k: number }) {
  return (
    <Svg
      pointerEvents="none"
      style={{ position: 'absolute', left: 0, top: 0 }}
      width={doc.width * k}
      height={doc.height * k}
      viewBox={`0 0 ${doc.width} ${doc.height}`}>
      {strokes.map((s) => (
        <Path
          key={s.id}
          d={strokePath(s.points)}
          stroke={s.color}
          strokeWidth={s.width}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      ))}
    </Svg>
  );
}

export function PlacedView({
  el,
  k,
  onMeasure,
}: {
  el: PlacedElement;
  k: number;
  onMeasure?: (id: string, w: number, h: number) => void;
}) {
  if (el.kind === 'text') {
    const onLayout = (e: LayoutChangeEvent) => {
      const { width, height } = e.nativeEvent.layout;
      onMeasure?.(el.id, width / k, height / k);
    };
    return (
      <Placed x={el.x} y={el.y} rotation={el.rotation} k={k}>
        {/* Fixed-width box gives the text room to wrap (the anchor itself is 0×0);
            the text then shrinks to fit inside it and reports its real size. */}
        <View style={{ width: TEXT_WRAP * el.scale * k, alignItems: 'center' }}>
          <MemeText
            text={el.text}
            styleId={el.style}
            color={el.color}
            fontSize={el.fontSize * el.scale * k}
            maxWidth={TEXT_WRAP * el.scale * k}
            onLayout={onLayout}
          />
        </View>
      </Placed>
    );
  }
  const base = stickerBaseSize(el.stickerId);
  return (
    <Placed x={el.x} y={el.y} rotation={el.rotation} k={k}>
      <StickerArt id={el.stickerId} color={el.color} width={base.w * el.scale * k} height={base.h * el.scale * k} />
    </Placed>
  );
}

/**
 * Pure renderer for a Doc. This view (and only this view) is what gets
 * captured for export and thumbnails, so it contains no editor chrome.
 */
export function CanvasView({ doc, projectId, k, ref, draft, onMeasure }: Props) {
  const rect = imageRect(doc);

  // Batch consecutive strokes into one Svg to keep the view tree small
  // while preserving z-order with text and stickers.
  const layers: ReactNode[] = [];
  let run: StrokeElement[] = [];
  const flush = () => {
    if (run.length) layers.push(<StrokeGroup key={`s_${run[0].id}`} strokes={run} doc={doc} k={k} />);
    run = [];
  };
  for (const el of doc.elements) {
    if (el.kind === 'stroke') {
      run.push(el);
      continue;
    }
    flush();
    const live = draft && draft.id === el.id ? ({ ...el, ...draft.patch } as PlacedElement) : el;
    layers.push(<PlacedView key={el.id} el={live} k={k} onMeasure={onMeasure} />);
  }
  flush();

  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width: doc.width * k,
        height: doc.height * k,
        backgroundColor: doc.background,
        overflow: 'hidden',
      }}>
      {doc.image && rect ? (
        <Image
          source={{ uri: assetUri(projectId, doc.image.file) }}
          style={{
            position: 'absolute',
            left: rect.left * k,
            top: rect.top * k,
            width: rect.width * k,
            height: rect.height * k,
          }}
          contentFit="fill"
          transition={0}
        />
      ) : null}
      {layers}
    </View>
  );
}
