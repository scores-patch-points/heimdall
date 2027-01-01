// commons-dmd.mjs: set a number from the material by "the difference that makes a difference" (DMD).
//
// dmdWindow is PORTED, rule unchanged, from Zenodotus native/kernel/activation.js (read at 2abe2a9e, 2026-12-08) because that file is Node-side and this runs in a
// browser; app/test/commons-dmd.test.mjs cross-checks the two where the Zenodotus checkout is present (as janus's foldDepth test did against khora's).
//
//   For each candidate depth, derive the conclusion from the last `depth` observations alone and compare it to the conclusion drawn from everything. The
//   SHALLOWEST depth that agrees is the window: beyond it, remembering more changed nothing. None agreeing is a typed gap (`reach_exceeds_candidates`), never a
//   silent fall back to the widest: the material reaches further back than anything tried, which for a route is a CHANGE OF REGIME, and is worth knowing.
//
// THREE THINGS THE PRIOR ART ASKS FOR THAT THE BARE FUNCTION DOES NOT DO (all found by running it on network-shaped series, 2026-12-10, exploratory):
//   1. The first agreeing depth can be luck (a window of 2 agreed on a 128-call series). `stable: true` asks for agreement at every deeper candidate too: a
//      conclusion that "survives exhaustion" (janus 8634259 foldDepth, later dropped in a simplification, not for failing).
//   2. For a CONTINUOUS conclusion (a p95 timeout) exact equality never holds, so a bare call is always a gap. The tolerance must come from the material or a
//      hidden hand-set number slips back in: `derivedEqual` takes it from the bootstrap spread of the whole's own statistic.
//   3. A conclusion owes a null (janus: "links re-paired at random, 499 draws"; trail-rules: "strictly more than the most any of N shuffles gives"): `beatsShuffleNull`.
//
// A window belongs to (material, conclusion, for-whom), never to the thing alone (kernel/retrieval-frame.js records a real mis-report: "the measured reach of Prince
// Andrew is 41 mentions"). Every caller here therefore passes a `frame`, and every result carries it.
//
// HOW MANY DRAWS of chance sets itself (`drawn`; it was 499, borrowed from janus, until the owner's word of 2026-12-31). It starts from as many as there are observations and doubles. One draw that reaches what was seen ends it:
//   no. Otherwise it ends when a doubling that moved the furthest draw as far as the last one did would make no difference: yes. So a clear case is settled soon, and a close one goes on being drawn.
//   Measured against 499 on invented looks, two groups alike or one standard deviation apart, 1500 of each (EXPLORATORY; fooled: says yes where there is no difference):
//     5 and 5      fooled 3.5% (499: 0.0%)   sees it 28% (2%)       up to 80 draws
//     10 and 10    fooled 1.9% (0.1%)        sees it 46% (16%)      up to 160
//     30 and 30    fooled 0.5% (0.1%)        sees it 85% (74%)      up to 480
//     100 and 100  fooled 0.1% (0.1%)        sees it 100% (100%)    up to 800
//   So little evidence is believed sooner than before, and wrongly sooner too.
//
// TYPED GAP (ours, not measured): the candidate ladder starts at 4 and doubles.
export const LADDER = Object.freeze({ from: 4, ratio: 2 });

/** a small seeded generator (mulberry32: the same one the suite uses), so a verdict can be re-derived from the same material */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** the depths worth testing for n observations: from, from*ratio, ... up to HALF of n. A window deeper than half the material drops less than half of it, so "dropping everything
 *  beyond it changed nothing" would say almost nothing, and a change of regime would hide inside it (found 2026-12-10: 96 good calls then 32 dark read as "answers" at depth 64).
 *  Fewer than 2*from observations leave none: no verdict. */
export function depthsFor(n, { from = LADDER.from, ratio = LADDER.ratio } = {}) {
  const out = []; for (let d = from; d <= n / 2; d = Math.ceil(d * ratio)) out.push(d); return out;
}

const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const tail = (obs, depth) => obs.slice(Math.max(0, obs.length - depth));

/**
 * dmdWindow(observations, derive, { candidates, equal, restrict, stable, frame })
 * -> { window, tried, frame, stable } or { window: null, gap: 'reach_exceeds_candidates', tried, frame, stable }
 */
export function dmdWindow(observations = [], derive, { candidates, equal = sameJSON, restrict = tail, stable = false, frame = null } = {}) {
  if (typeof derive !== 'function') throw new TypeError('dmdWindow: derive is the conclusion a difference must make a difference TO: it is required');
  if (!Array.isArray(candidates) || !candidates.length) throw new TypeError('dmdWindow: candidate depths are declared by the caller: which depths are worth testing is not this function\'s to guess');
  const whole = derive(observations), tried = [], depths = [...candidates].sort((a, b) => a - b);
  for (const depth of depths) {
    const agrees = equal(derive(restrict(observations, depth)), whole);
    tried.push({ depth, agrees });
    if (agrees && !stable) return Object.freeze({ window: depth, tried: Object.freeze(tried), frame, stable: false });
  }
  if (stable) {   // the shallowest depth from which every deeper candidate agrees too
    let at = -1; for (let i = tried.length - 1; i >= 0 && tried[i].agrees; i--) at = i;
    if (at >= 0) return Object.freeze({ window: tried[at].depth, tried: Object.freeze(tried), frame, stable: true });
  }
  return Object.freeze({ window: null, gap: 'reach_exceeds_candidates', tried: Object.freeze(tried), frame, stable });
}

const percentile = (p) => (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
export const p95 = percentile(0.95);

/** the bootstrap spread of `stat` over the sample: the tolerance a continuous conclusion is allowed, derived from the material and never typed */
/** without `draws`: as many as there are samples, doubled until a doubling moves it by less than what so many samples leave unsure of their own spread (spread / sqrt(2 x samples)): finer than that is not in the material.
 *  (Held to what the draws leave unsure, which shrinks as they double, it once drew 524288 times.) */
export function bootstrapSpread(sample, stat, { draws = null, seed = 0x9e3779b9 ^ sample.length } = {}) {
  if (sample.length < 2) return 0;
  const R = mulberry32(seed), v = [];
  const to = (n) => { while (v.length < n) v.push(stat(Array.from({ length: sample.length }, () => sample[Math.floor(R() * sample.length)]))); const m = v.reduce((s, x) => s + x, 0) / v.length; return Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length); };
  if (draws) return to(draws);
  for (let n = sample.length, was = to(n); ; was = to(n)) { n *= LADDER.ratio; const now = to(n); if (!(Math.abs(now - was) > now / Math.sqrt(2 * sample.length))) return now; }
}
/** an `equal` for numbers whose tolerance is the bootstrap spread of the whole's own statistic */
export const derivedEqual = (sample, stat, opts) => { const tol = bootstrapSpread(sample, stat, opts); const eq = (a, b) => Math.abs(a - b) <= tol; eq.tolerance = tol; return eq; };

/** the DMD window of a continuous statistic: how many of the latest samples already give the whole's value within its own noise */
export function dmdValue(sample, stat, { frame = null, stable = true, ...opts } = {}) {
  const candidates = depthsFor(sample.length);
  if (candidates.length < 2) return Object.freeze({ gap: 'insufficient_history', n: sample.length, frame });   // one depth is not a window, it is a coin
  const at = (draws) => { const equal = derivedEqual(sample, stat, { ...opts, draws }); return { equal, w: dmdWindow(sample, stat, { candidates, equal, stable, frame }) }; };
  let n = opts.draws || sample.length, { equal, w } = at(n); while (!opts.draws) { n *= LADDER.ratio; const next = at(n), same = next.w.window === w.window; ({ equal, w } = next); if (same) break; }   // as many draws as make no difference to the window
  return Object.freeze({ ...w, n: sample.length, whole: stat(sample), value: w.window ? stat(tail(sample, w.window)) : null, tolerance: equal.tolerance });
}

/** chance, drawn as many times as makes a difference (see above). n: how many observations there are; draw(): one thing chance gives; observed: what was seen. draws: only for a caller that must say how many.
 *  -> { observed, max, beats, draws }: is it strictly more than the most chance gave, and how many were drawn */
export function drawn(n, draw, observed, { draws = null } = {}) {
  let max = -Infinity, k = 0; const end = (beats) => ({ observed, max, beats, draws: k }), to = (m) => { for (; k < m; k++) { const x = draw(); if (x > max) max = x; if (!draws && x >= observed) { k++; return false; } } return true; };
  if (Number.isNaN(observed)) return end(false); if (draws) { to(draws); return end(observed > max); }
  if (!to(Math.max(1, n))) return end(false);
  for (;;) { const was = max; if (!to(LADDER.ratio * k)) return end(false); if (max === -Infinity || observed - max > max - was) return end(observed > max); }
}

/** a conclusion owes a null: is `stat(seq)` strictly more than the most any of `draws` seeded shuffles of seq give? (trail-rules.js's rule; no minimum count is typed, a small sample just cannot clear it) */
export function beatsShuffleNull(seq, stat, { draws = null, seed = 0x85ebca6b ^ seq.length } = {}) {
  const R = mulberry32(seed);
  return drawn(seq.length, () => { const a = [...seq]; for (let j = a.length - 1; j > 0; j--) { const k = Math.floor(R() * (j + 1)); [a[j], a[k]] = [a[k], a[j]]; } return stat(a); }, stat(seq), { draws });
}

/** the same debt for a conclusion about several series at once: is `stat(rows)` strictly more than the most any of `draws` gives when EACH COLUMN is shuffled on its own? Every column keeps how often it is what it is and
 *  loses only whether it is so at the same time as the others, so this is the null for "these happen together" (beatsShuffleNull shuffles whole observations, which cannot say that). rows: [[0 | 1, ...], ...]. */
export function beatsColumnNull(rows, stat, { draws = null, seed = 0xc2b2ae35 ^ rows.length } = {}) {
  const observed = stat(rows), R = mulberry32(seed), width = rows.length ? rows[0].length : 0, a = rows.map((r) => [...r]);
  return drawn(rows.length, () => { for (let c = 0; c < width; c++) for (let j = a.length - 1; j > 0; j--) { const k = Math.floor(R() * (j + 1)), t = a[j][c]; a[j][c] = a[k][c]; a[k][c] = t; } return stat(a); }, observed, { draws });
}
