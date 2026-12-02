import {
  canvasSize,
  clampImage,
  type AspectId,
  type BackgroundImage,
  type Doc,
  type Element,
  type PlacedElement,
} from './model';

/**
 * Every user edit is one Action. `applyAction` is a pure reducer, so the
 * history layer only needs to keep Doc snapshots. New features (layers,
 * frames) add new action types here without touching undo/redo.
 */
export type Action =
  | { type: 'add'; element: Element }
  | { type: 'update'; id: string; patch: Partial<PlacedElement> }
  | { type: 'remove'; id: string }
  | { type: 'bringToFront'; id: string }
  | { type: 'setAspect'; aspect: AspectId }
  | { type: 'setBackground'; color: string }
  | { type: 'setImage'; image: BackgroundImage | null; aspect?: AspectId }
  | { type: 'updateImage'; patch: Partial<BackgroundImage> }
  | { type: 'clear' };

export function applyAction(doc: Doc, action: Action): Doc {
  switch (action.type) {
    case 'add':
      return { ...doc, elements: [...doc.elements, action.element] };

    case 'update':
      return {
        ...doc,
        elements: doc.elements.map((el) =>
          el.id === action.id && el.kind !== 'stroke' ? ({ ...el, ...action.patch } as Element) : el,
        ),
      };

    case 'remove':
      return { ...doc, elements: doc.elements.filter((el) => el.id !== action.id) };

    case 'bringToFront': {
      const el = doc.elements.find((e) => e.id === action.id);
      if (!el) return doc;
      return { ...doc, elements: [...doc.elements.filter((e) => e.id !== action.id), el] };
    }

    case 'setAspect': {
      const size = canvasSize(action.aspect);
      const next: Doc = { ...doc, aspect: action.aspect, ...size };
      // Re-centre the photo and pull placed items back inside the new frame.
      next.elements = doc.elements.map((el) =>
        el.kind === 'stroke' ? el : { ...el, y: Math.min(el.y, size.height - 40) },
      );
      if (doc.image) next.image = clampImage(next, { ...doc.image, offsetX: 0, offsetY: 0 });
      return next;
    }

    case 'setBackground':
      return { ...doc, background: action.color };

    case 'setImage': {
      const next: Doc = action.aspect ? { ...doc, aspect: action.aspect, ...canvasSize(action.aspect) } : doc;
      return { ...next, image: action.image };
    }

    case 'updateImage':
      if (!doc.image) return doc;
      return { ...doc, image: clampImage(doc, { ...doc.image, ...action.patch }) };

    case 'clear':
      return { ...doc, elements: [], image: null };
  }
}
