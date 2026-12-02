import { StyleSheet, Text, View, type LayoutChangeEvent, type TextStyle } from 'react-native';

import type { TextStyleId } from '@/editor/model';
import { fonts } from '@/theme';

/** Wrap width at scale 1, doc units. */
export const TEXT_WRAP = 940;

export const TEXT_STYLES: { id: TextStyleId; label: string }[] = [
  { id: 'meme', label: 'Meme' },
  { id: 'label', label: 'Label' },
  { id: 'shadow', label: 'Pop' },
  { id: 'plain', label: 'Plain' },
];

function luminance(hex: string) {
  const v = hex.replace('#', '');
  const n = parseInt(v.length === 3 ? v.replace(/./g, '$&$&') : v, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function contrastInk(hex: string) {
  return luminance(hex) > 0.6 ? '#17171C' : '#FFFFFF';
}

/** 16 directions gives a smooth outline even at heavy widths. */
const OUTLINE_DIRS = Array.from({ length: 16 }, (_, i) => {
  const a = (i / 16) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)] as const;
});

type Props = {
  text: string;
  styleId: TextStyleId;
  color: string;
  /** Final on-screen font size in px. */
  fontSize: number;
  /** Final on-screen wrap width in px (0 = no wrapping). */
  maxWidth?: number;
  onLayout?: (e: LayoutChangeEvent) => void;
};

/**
 * Bold, readable meme text. The outline is drawn by stacking offset copies
 * behind the fill — works with any font on both platforms, and survives
 * view snapshots for export.
 */
export function MemeText({ text, styleId, color, fontSize, maxWidth, onLayout }: Props) {
  const content = text.length ? text : ' ';
  const base: TextStyle = {
    fontSize,
    lineHeight: fontSize * 1.12,
    textAlign: 'center',
    color,
  };

  if (styleId === 'meme') {
    const outline = contrastInk(color);
    const w = Math.max(1, fontSize * 0.075);
    const meme: TextStyle = {
      ...base,
      fontFamily: fonts.meme,
      textTransform: 'uppercase',
      letterSpacing: fontSize * 0.01,
      lineHeight: fontSize * 1.18,
    };
    return (
      <View onLayout={onLayout} style={{ maxWidth, padding: w }}>
        {OUTLINE_DIRS.map(([dx, dy], i) => (
          <Text
            key={i}
            allowFontScaling={false}
            style={[
              meme,
              StyleSheet.absoluteFill,
              { color: outline, margin: w, transform: [{ translateX: dx * w }, { translateY: dy * w }] },
            ]}>
            {content}
          </Text>
        ))}
        <Text allowFontScaling={false} style={meme}>
          {content}
        </Text>
      </View>
    );
  }

  if (styleId === 'label') {
    const box = contrastInk(color) === '#FFFFFF' ? '#FFFFFF' : '#17171C';
    return (
      <View
        onLayout={onLayout}
        style={{
          maxWidth,
          backgroundColor: box,
          borderRadius: fontSize * 0.28,
          paddingHorizontal: fontSize * 0.32,
          paddingVertical: fontSize * 0.14,
        }}>
        <Text allowFontScaling={false} style={[base, { fontWeight: '800' }]}>
          {content}
        </Text>
      </View>
    );
  }

  if (styleId === 'shadow') {
    const shadow = contrastInk(color);
    return (
      <View onLayout={onLayout} style={{ maxWidth, padding: fontSize * 0.1 }}>
        <Text
          allowFontScaling={false}
          style={[
            base,
            {
              fontWeight: '900',
              textShadowColor: shadow,
              textShadowOffset: { width: fontSize * 0.06, height: fontSize * 0.07 },
              textShadowRadius: 0.01,
            },
          ]}>
          {content}
        </Text>
      </View>
    );
  }

  return (
    <View onLayout={onLayout} style={{ maxWidth, padding: fontSize * 0.06 }}>
      <Text allowFontScaling={false} style={[base, { fontWeight: '700' }]}>
        {content}
      </Text>
    </View>
  );
}
