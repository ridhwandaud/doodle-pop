import { Platform } from 'react-native';

/** DoodlePop palette: neutral workspace, ink-dark chrome, loud accents. */
export const colors = {
  ink: '#17171C',
  inkSoft: '#5B5B66',
  inkFaint: '#9A9AA6',
  workspace: '#ECEBF0',
  surface: '#FFFFFF',
  surfaceAlt: '#F5F4F8',
  hairline: '#E1E0E7',
  pop: '#FF4F3A', // primary accent (tomato)
  popSoft: '#FFE6E2',
  sun: '#FFC83D',
  sky: '#3D7BFF',
  mint: '#20C58A',
  grape: '#8B5CF6',
  danger: '#E5383B',
  selection: '#3D7BFF',
} as const;

/** Swatches shared by brush, text, sticker and background pickers. */
export const swatches = [
  '#17171C',
  '#FFFFFF',
  '#FF4F3A',
  '#FF9F1C',
  '#FFD60A',
  '#20C58A',
  '#3D7BFF',
  '#8B5CF6',
  '#FF5DA2',
] as const;

export const backgroundSwatches = [
  '#FFFFFF',
  '#FFF6D6',
  '#FFE3EC',
  '#DFF3FF',
  '#E3F9EC',
  '#17171C',
] as const;

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

/** Minimum comfortable touch target. */
export const TOUCH = 48;

export const fonts = {
  meme: 'Anton_400Regular',
  ui: Platform.select({ ios: 'System', default: undefined }),
} as const;
