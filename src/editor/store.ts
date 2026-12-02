import { useSyncExternalStore } from 'react';

import {
  loadProject,
  pruneAssets,
  saveProject,
  storeThumbnail,
  type StoredProject,
} from '@/storage/projects';

import type { Action } from './actions';
import { commit, createHistory, redo, undo, type History } from './history';
import { createDoc, isDocEmpty, makeId, type Doc } from './model';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type EditorState = {
  projectId: string;
  createdAt: number;
  thumb: string | null;
  history: History;
  /** Bumps whenever a different project is opened, so screens can reset UI. */
  session: number;
  saveStatus: SaveStatus;
};

type Listener = () => void;
type ThumbnailCapturer = () => Promise<string | null>;

function freshState(session: number): EditorState {
  return {
    projectId: makeId('p'),
    createdAt: Date.now(),
    thumb: null,
    history: createHistory(createDoc()),
    session,
    saveStatus: 'idle',
  };
}

let state: EditorState = freshState(0);
const listeners = new Set<Listener>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let captureThumbnail: ThumbnailCapturer | null = null;

function set(next: Partial<EditorState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useEditor<T>(selector: (s: EditorState) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state));
}

export function getEditorState() {
  return state;
}

// ---- Editing ---------------------------------------------------------------

function setHistory(history: History) {
  if (history === state.history) return;
  set({ history });
  scheduleSave();
}

export const editor = {
  dispatch(action: Action) {
    setHistory(commit(state.history, action));
  },
  undo() {
    setHistory(undo(state.history));
  },
  redo() {
    setHistory(redo(state.history));
  },
  get doc(): Doc {
    return state.history.present;
  },

  async newProject() {
    await flushSave();
    set(freshState(state.session + 1));
  },

  async openProject(id: string) {
    if (id === state.projectId) return true;
    await flushSave();
    const project = await loadProject(id);
    if (!project) return false;
    pruneAssets(id, project.doc.image ? [project.doc.image.file] : []);
    set({
      projectId: project.id,
      createdAt: project.createdAt,
      thumb: project.thumb,
      history: createHistory(project.doc),
      session: state.session + 1,
      saveStatus: 'saved',
    });
    return true;
  },

  /** The editor screen registers how to snapshot the canvas for thumbnails. */
  setThumbnailCapturer(fn: ThumbnailCapturer | null) {
    captureThumbnail = fn;
  },

  flushSave,
};

// ---- Autosave --------------------------------------------------------------

const SAVE_DELAY = 900;

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void persist();
  }, SAVE_DELAY);
}

async function flushSave() {
  if (!saveTimer) return;
  clearTimeout(saveTimer);
  saveTimer = null;
  await persist();
}

let saving: Promise<void> | null = null;

async function persist() {
  // Serialise saves so two writes never race on the same files.
  if (saving) await saving;
  const snapshot = state;
  const doc = snapshot.history.present;
  // Untouched blank canvases are not worth a slot in the gallery.
  if (isDocEmpty(doc) && snapshot.thumb === null) return;

  saving = (async () => {
    set({ saveStatus: 'saving' });
    try {
      let thumb = snapshot.thumb;
      if (captureThumbnail) {
        const tmp = await captureThumbnail().catch(() => null);
        if (tmp && state.projectId === snapshot.projectId) {
          thumb = await storeThumbnail(snapshot.projectId, tmp, snapshot.thumb);
        }
      }
      const project: StoredProject = {
        id: snapshot.projectId,
        createdAt: snapshot.createdAt,
        updatedAt: Date.now(),
        thumb,
        doc,
      };
      await saveProject(project);
      if (state.projectId === snapshot.projectId) set({ thumb, saveStatus: 'saved' });
    } catch (e) {
      console.warn('DoodlePop: save failed', e);
      if (state.projectId === snapshot.projectId) set({ saveStatus: 'error' });
    }
  })();
  await saving;
  saving = null;
}
