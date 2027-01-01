// line-share.mjs: Heimdall's say over how much of the CONNECTION its own large, patient transfers may use, so that the person does not feel them. The twin of load.mjs, which does it for the processors. Pure: a page and a node use it.
//
// A full connection is felt as every small request taking longer: what is small waits behind what is large. Foldbase makes small requests all the time (a look at each place, for changes). How long each took is told here; no request
// is made just to measure.
//
// BY THE DIFFERENCE THAT MAKES A DIFFERENCE (Bateson; commons-dmd.mjs), and no time or share is typed in that says what is slow. A difference counts when it is strictly more than the most any of many shuffles of the same looks gives
// (`beats`, handed in). It is asked three times:
//   does it make one      looks while a piece of ours moves, against looks while none does. Not worse: nothing is given up, for nobody would have anything of it.
//   does giving way       looks at this share, against looks at twice it. Only if the halving made them better is there another: where it stops helping, it stops.
//   has the line changed  the newer half of the looks with nothing of ours moving, against the older. Another connection, or others on it: the older half is forgotten, and if it is worse, others are taken to be there until it is better.
// The looks are counted in FRAMES of the person's screen where there is one (`frame`, measured by the caller): an answer that comes within the same frame changes nothing that can be seen.
//
// FOR WHOM. With nobody there, our own pieces slow the looks and harm nobody: there is no rest at all. Somebody is there when the caller says so (`someone`), or when the line got worse with nothing of ours moving.
//
// Too few looks can never beat the shuffles, so nothing is concluded from little: the caller's own share stands.
// WHAT IT CANNOT DO: a piece already on its way is not slowed, only the time between pieces is longer. A line that got worse for good looks like others for good; it gives way then, and only as far as that helps.
// Typed gap: HELD, how many looks are kept in memory (older ones are forgotten).
export const HELD = 256;
const mean = (l) => l.reduce((s, x) => s + x, 0) / l.length, middle = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];

/** beats(sequence, statistic) -> { beats }: commons-dmd.mjs beatsShuffleNull */
export function makeLineShare({ beats, someone = () => false, frame = () => 0 } = {}) {
  let looks = [], moving = 0, rung = 0, share = null, others = false, seen = 0;   // a look: { place, v, ours, rung }. rung: how many times the caller's share was halved
  /** did `a` take longer than `b`, by more than chance gives? */
  const worse = (a, b) => a.length > 0 && b.length > 0 && beats([...a, ...b], (s) => mean(s.slice(0, a.length)) - mean(s.slice(a.length))).beats;
  /** the looks, each as what it took beyond what its own place usually takes when nothing of ours moves */
  const beyond = () => { const usual = new Map(); for (const x of looks) if (!x.ours) usual.set(x.place, [...(usual.get(x.place) || []), x.v]); for (const [p, l] of usual) usual.set(p, middle(l)); return looks.filter((x) => usual.has(x.place)).map((x) => ({ ...x, v: x.v - usual.get(x.place) })); };
  const of = (l, is) => l.filter(is).map((x) => x.v);
  function changed() {
    const clear = of(beyond(), (x) => !x.ours), half = clear.length >> 1, old = clear.slice(0, half), now = clear.slice(half), up = worse(now, old); if (!up && !worse(old, now)) return;
    others = up; let n = half; looks = looks.filter((x) => x.ours ? n <= 0 : n-- <= 0);
  }
  function decide() {
    changed(); const l = beyond(); if (!worse(of(l, (x) => x.ours), of(l, (x) => !x.ours))) { rung = Math.max(0, rung - 1); return; }
    if (!rung || worse(of(l, (x) => x.during && x.rung === rung - 1), of(l, (x) => x.during && x.rung === rung))) rung++;
  }
  let going = false;   // from the first piece to the end of the rest after the last: what a look then took is what this share costs
  return {
    /** a small request to `place` took `ms`. large: was a piece of ours moving when it began? */
    heard(place, ms, large = moving > 0) { if (!(ms >= 0)) return; const f = frame(); looks.push({ place, v: f > 0 ? Math.ceil(ms / f) : ms, ours: !!large || moving > 0, during: going, rung }); if (looks.length > HELD) looks.shift(); seen++; },
    get moving() { return moving > 0; },
    began() { moving++; going = true; },
    /** a piece is over, and took `took` ms (0: it was stopped). `otherwise`: the caller's own share. -> how long to rest (ms) */
    ended(took, otherwise) {
      moving = Math.max(0, moving - 1); if (!(took > 0)) return 0;
      if (seen) { seen = 0; decide(); } if (!someone() && !others) { rung = 0; share = 1; return 0; }
      share = otherwise / 2 ** rung; return Math.round(took * (1 - share) / share);
    },
    /** nothing large is left to send */
    idle() { going = false; },
    /** for a screen: { share, gaveWay }: null while nothing was sent */
    how: () => ({ share, gaveWay: share === null ? null : rung > 0 }),
  };
}
