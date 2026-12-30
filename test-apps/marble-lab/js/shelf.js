/* shelf.js — the tracks she keeps: a list in the browser, newest first. No screen here, so it can be checked without one.
   A saved track is { id, code, pic }: the code is the same text the board itself is stored as, the picture a small jpeg. */
import { decode } from './track.js?v=8d5ee62a1-20261230212355';

export const KEY = 'marblelab.shelf.v1', ROOM = 12;

export function createShelf(store) {
  const read = () => {
    try {
      const l = JSON.parse(store.getItem(KEY) || '[]');
      return Array.isArray(l) ? l.filter((t) => t && typeof t.code === 'string' && decode(t.code).ok) : [];
    } catch { return []; }
  };
  const write = (l) => store.setItem(KEY, JSON.stringify(l));
  return {
    list: read,
    has: (code) => read().some((t) => t.code === code),
    full: () => read().length >= ROOM,
    /* Keeps this track. 'kept', 'already' there, 'full', or 'refused' when the browser would not store it. */
    keep(code, pic) {
      const l = read();
      if (l.some((t) => t.code === code)) return 'already';
      if (l.length >= ROOM) return 'full';
      const id = Math.max(0, ...l.map((t) => t.id | 0)) + 1;
      if (write([{ id, code, pic }, ...l]) === false) { write(l); return 'refused'; }
      return 'kept';
    },
    remove(id) { write(read().filter((t) => t.id !== id)); },
  };
}
