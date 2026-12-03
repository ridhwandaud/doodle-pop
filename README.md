# DoodlePop 🎨

A playful, fast meme-making canvas for phones. Think classic Paint, redesigned for one-thumb use.

Start from a blank canvas or a photo, scribble on it, slap on bold outlined text and stickers, then export and share. The app opens straight into a canvas you can draw on.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-blank-canvas.png" width="180" alt="Blank canvas with the empty state and drawing tools" /></td>
    <td align="center"><img src="docs/screenshots/02-draw.png" width="180" alt="A finished meme with outlined captions, an emoji sticker and red doodles" /></td>
    <td align="center"><img src="docs/screenshots/03-text-editor.png" width="180" alt="Text editor with live meme-style preview, style chips and colours" /></td>
    <td align="center"><img src="docs/screenshots/04-stickers.png" width="180" alt="Sticker panel showing speech, thought, shout and caption bubbles" /></td>
    <td align="center"><img src="docs/screenshots/05-export.png" width="180" alt="Export sheet with a preview, Save to Photos and Share" /></td>
  </tr>
  <tr>
    <td align="center"><sub>Open straight to a canvas</sub></td>
    <td align="center"><sub>Draw, caption, stick</sub></td>
    <td align="center"><sub>Bold meme text</sub></td>
    <td align="center"><sub>Built-in stickers</sub></td>
    <td align="center"><sub>Save or share</sub></td>
  </tr>
</table>

## Features

- **Canvas presets:** 1:1 post, 4:5 feed, 9:16 story, 16:9 wide and 4:3 classic.
- **Photo import:** pick an image from your library. On a blank canvas, DoodlePop picks the closest aspect ratio for you. Drag and pinch in **Crop** to frame the photo.
- **Draw:** freehand brush with 9 colours and 4 sizes. Strokes are drawn on the UI thread, so the line keeps up with your finger.
- **Text:** add, edit, move, resize, rotate and delete text. Four styles:
  - **Meme:** Anton font, uppercase, outlined.
  - **Label:** text on a solid box.
  - **Pop:** text with a hard drop shadow.
  - **Plain:** no effects.

  Your first caption goes at the top of the canvas and the second at the bottom, the classic meme layout.
- **Stickers:** vector arrows, speech/thought/shout bubbles, shapes (circle-it ring, star, heart, burst, sparkle, censor bar) and emoji reactions. You can recolour the vector stickers.
- **Editing items:** tap an item to select it. Drag it to move it, and drag the corner handle to resize and rotate it, or pinch and twist with two fingers. Rotation snaps to 90° angles. You can also duplicate an item, bring it to the front, or delete it.
- **Undo / redo:** every edit can be undone, up to 100 steps back.
- **Export:** full-resolution PNG, 1080 px wide. Save it to Photos or open the native share sheet.
- **Autosave:** projects save on the device as you work. **My memes** lists your saved projects with thumbnails. Long-press a project there to delete it.
- **Privacy:** imported photos and projects never leave the device. Images only go out when you tap Save or Share. Saving asks for add-only photo access.

## Getting started

This project uses **Yarn** and **Expo SDK 58**.

```bash
yarn install
```

```bash
npx expo start
```

Then press `i` for the iOS Simulator or `a` for an Android emulator, or scan the QR code with [Expo Go](https://expo.dev/go). Every native module DoodlePop uses ships with Expo Go, so you don't need a development build to try it.

### Checks

```bash
npx tsc --noEmit
```

```bash
npx expo lint
```

```bash
npx expo-doctor
```

### Adding dependencies

Always use `npx expo install <package>` so you get versions that work with SDK 58. See [AGENTS.md](AGENTS.md) for project conventions.

## Project structure

```
src/
  app/                      Expo Router screens
    _layout.tsx             Root stack, fonts, gesture root
    index.tsx               Editor (the home screen)
    projects.tsx            "My memes" gallery (modal)
  editor/
    model.ts                Document types, canvas presets, geometry helpers
    actions.ts              Every edit as a pure Action -> Doc reducer
    history.ts              Snapshot undo/redo
    store.ts                Editor session store + debounced autosave
    export.ts               PNG/thumbnail capture, Save to Photos, Share
  storage/projects.ts       On-device project files (expo-file-system)
  components/
    canvas/                 Canvas renderer, gesture stage, meme text, stickers
    editor/                 Toolbar, tool panels, text editor, export sheet
    ui/                     Buttons, swatches, chips, toast
  theme/                    Colours, spacing, fonts
```

## How it works

- **Document model.** A meme is one plain, JSON-serialisable `Doc`. It holds the canvas size, background colour, an optional photo, and a z-ordered list of `stroke`, `text` and `sticker` elements. Positions are in document units: the canvas is always 1080 wide. Export resolution therefore doesn't depend on the screen.
- **Edits are actions.** Every change goes through `applyAction(doc, action)`. Undo/redo just keeps earlier `Doc` snapshots. Gestures update a draft while your finger moves and commit a single action when it lifts. One drag is therefore one undo step.
- **Built to extend.** Layers or frame-by-frame animation would add new action types and fields to `Doc`. History, rendering and storage would not need to change.
- **Rendering.** The renderer is a plain view tree. Strokes are drawn with `react-native-svg`. Text and stickers are positioned views sized at their final pixel size, so they stay sharp. Export uses `react-native-view-shot` to capture just the canvas view, so selection outlines and other editor UI never end up in the image.
- **Storage.** Each project lives in `documents/projects/<id>/`:
  - `project.json`, the document plus metadata.
  - A thumbnail.
  - An `assets/` folder with copies of imported photos. The doc refers to them by file name, never by absolute path.

  Saves write to a temp file and then move it into place, so a crash can't leave a half-written project.

## Tech

Expo SDK 58 · React Native 0.88 · React 19 (React Compiler on) · Expo Router · Reanimated 4 + Worklets · Gesture Handler 3 · react-native-svg · react-native-view-shot · expo-image-picker · expo-media-library · expo-sharing · expo-file-system · expo-haptics · Anton via `@expo-google-fonts/anton`

## Status

This is the MVP. It has been tested on the iOS Simulator (iPhone 17, Expo Go): drawing, text, move/resize/rotate, undo/redo, export, Save to Photos and autosave.

Not yet tested:
- Android.
- The share sheet.
- The Crop panel.
- Two-finger gestures.
- The "photo access denied" flow.

The app uses light mode only.
