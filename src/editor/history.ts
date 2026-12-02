import { applyAction, type Action } from './actions';
import type { Doc } from './model';

export const HISTORY_LIMIT = 100;

export type History = {
  past: Doc[];
  present: Doc;
  future: Doc[];
};

export function createHistory(doc: Doc): History {
  return { past: [], present: doc, future: [] };
}

export function commit(h: History, action: Action): History {
  const next = applyAction(h.present, action);
  if (next === h.present) return h;
  const past = [...h.past, h.present];
  if (past.length > HISTORY_LIMIT) past.shift();
  return { past, present: next, future: [] };
}

export function undo(h: History): History {
  if (h.past.length === 0) return h;
  const previous = h.past[h.past.length - 1];
  return { past: h.past.slice(0, -1), present: previous, future: [h.present, ...h.future] };
}

export function redo(h: History): History {
  if (h.future.length === 0) return h;
  const [next, ...rest] = h.future;
  return { past: [...h.past, h.present], present: next, future: rest };
}
