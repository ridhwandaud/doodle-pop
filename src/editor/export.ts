import { Asset, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { PixelRatio, Platform } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import type { CanvasHandle } from '@/components/canvas/canvas-view';

import type { Doc } from './model';

/** Render the canvas view to a PNG at the document's full resolution. */
export async function renderCanvas(view: CanvasHandle, doc: Doc) {
  const ratio = PixelRatio.get();
  return captureRef(view, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
    // view-shot sizes are in points; divide so the file is doc.width pixels wide.
    width: doc.width / ratio,
    height: doc.height / ratio,
  });
}

/** Small JPEG for the projects gallery. */
export async function renderThumbnail(view: CanvasHandle, doc: Doc) {
  const ratio = PixelRatio.get();
  const w = 360;
  return captureRef(view, {
    format: 'jpg',
    quality: 0.75,
    result: 'tmpfile',
    width: w / ratio,
    height: (w * doc.height) / doc.width / ratio,
  });
}

export type SaveResult =
  | { ok: true }
  | { ok: false; reason: 'denied'; canAskAgain: boolean }
  | { ok: false; reason: 'error'; message: string };

export async function saveToPhotos(uri: string): Promise<SaveResult> {
  try {
    // Write-only access is all we need: we never read the user's library.
    const perm = await requestPermissionsAsync(true, ['photo']);
    if (!perm.granted) return { ok: false, reason: 'denied', canAskAgain: perm.canAskAgain };
    await Asset.create(uri);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

export async function shareImage(uri: string) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error(Platform.OS === 'web' ? 'Sharing needs HTTPS in the browser.' : 'Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: 'image/png',
    UTI: 'public.png',
    dialogTitle: 'Share your meme',
  });
}
