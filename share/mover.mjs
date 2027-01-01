// mover.mjs: keeps copies of what is likely to be read next on a faster place. It knows ids and sizes, never files.
// Originals never move: the fast place holds copies only, so a wrong guess costs time and nothing else.
//
// A copy is made from the bytes a read has already brought over, so it costs one write to the fast place and no second read.
// When the fast place is full, what goes is what is least likely to be read again for the room it takes:
// each read adds 1 to a score that halves every `h`, and the lowest score x (time saved) per byte leaves first.
// Numbers, and the version that lost: MOVER.md.
// Typed gaps: h is given, not derived; a read is one whole object; nothing moves ahead of a read; nothing here has run on real use.

/** time to move `size` bytes from or to a place: { seek, rate } as measured */
export const cost = (p, size) => p.seek + size / p.rate;

export function makeMover({ slow, fast, room, h }) {
  const seen = new Map(), held = new Map();
  let used = 0;
  const value = (id, t) => { const x = seen.get(id); return x.score * 2 ** (-(t - x.last) / h) * (cost(slow, x.size) - cost(fast, x.size)) / (x.size || 1); };
  return {
    held,
    get used() { return used; },
    /** a read happened at time t -> { from: 'fast' | 'slow', keep, drop: [id] }: keep these bytes on the fast place or not, after dropping those */
    read(id, size, t) {
      const x = seen.get(id);
      if (x) { x.score = x.score * 2 ** (-(t - x.last) / h) + 1; x.last = t; x.size = size; } else seen.set(id, { score: 1, last: t, size });
      if (held.has(id)) return { from: 'fast', keep: false, drop: [] };
      const no = { from: 'slow', keep: false, drop: [] };
      if (size > room) return no;
      const mine = value(id, t), drop = [];
      let free = room - used;
      if (size > free) for (const [other, v] of [...held.keys()].map((k) => [k, value(k, t)]).sort((a, b) => a[1] - b[1])) {
        if (size <= free) break;
        if (v >= mine) return no;   // what is there is worth more than what is offered
        drop.push(other); free += held.get(other);
      }
      for (const d of drop) { used -= held.get(d); held.delete(d); }
      held.set(id, size); used += size;
      return { from: 'slow', keep: true, drop };
    },
    /** the fast place did not take it */
    forget(id) { if (held.has(id)) { used -= held.get(id); held.delete(id); } },
  };
}

/** one read through the mover, over two places { get(id), put(id, bytes), cut(id) }. A copy counts only once it reads back the same; anything wrong on the fast place falls back to the original. */
export async function readThrough(mover, { slow, fast }, id, size, t) {
  const plan = mover.read(id, size, t);
  if (plan.from === 'fast') {
    const bytes = await fast.get(id).catch(() => null);
    if (bytes && bytes.length === size) return bytes;
    mover.forget(id);
  }
  const bytes = await slow.get(id);
  if (plan.keep && bytes) {
    try {
      for (const d of plan.drop) await fast.cut(d);
      await fast.put(id, bytes);
      const back = await fast.get(id);
      if (!back || back.length !== bytes.length || !back.every((v, i) => v === bytes[i])) throw new Error('not the same');
    } catch { mover.forget(id); await fast.cut(id).catch(() => {}); }
  }
  return bytes;
}
