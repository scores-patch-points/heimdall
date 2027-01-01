// worth.mjs: what would show it wrong: a way that helps is dropped; one that does nothing, or harms, goes on; a device that changed is not noticed; a stretch left alone goes on though it is clearly worse; the verdict leans on who ended early.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { makeWorth, odds, weigh, judge, inWords, onDisk, STRETCH, LOOK, PROOF, PAIRS } from '../worth.mjs';

const ends = []; test.after(() => { for (const d of ends) fs.rmSync(d, { recursive: true, force: true }); });
const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const inMind = () => { const b = {}; let any = false; return { read: () => (any ? b : null), change: (f) => { any = true; return f(b) ?? true; }, log: () => {} }; };
/** a device played for some stretches. times: how much slower things are served when a way is left alone; the device also has good and bad hours of its own */
export async function play({ seed, hours, times, jobs = {}, drift = 0.35, mem = () => 0, store = inMind() }) {
  const r = random(seed), bell = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); let t = 1e12, own = 0, left = 0, looks = 0, longest = 0, run = 0; const ways = Object.keys(times(0));
  const w = makeWorth({ store, seed: String(seed), ways, cores: 8, busy: () => 30, memory: async () => mem(t), now: () => t, live: () => true, sense: async () => { let ms = 30 * Math.exp(own + 0.15 * bell()); for (const [k, x] of Object.entries(times((t - 1e12) / 3600_000))) if (!w.on(k)) ms *= x; return ms; } });
  const open = [], end = 1e12 + hours * 3600_000;
  while (t < end) {
    own = 0.97 * own + drift * Math.sqrt(1 - 0.97 ** 2) * bell(); await w.look(); looks++; if (!w.on(ways[0])) { left++; longest = Math.max(longest, ++run); } else run = 0;
    if (r() < 0.1) { let took = 60_000 * Math.exp(0.3 * bell()); for (const k of ways) if (!w.on(k)) took *= jobs[k] || 1; open.push([t + took, w.asked(60_000)]); }
    t += LOOK; for (let i = open.length - 1; i >= 0; i--) if (open[i][0] <= t) open.splice(i, 1)[0][1](true);
  }
  return { w, rows: w.report().rows, left: left / looks, longest };
}
const row = (x, way) => x.rows.find((r) => r.way === way), all = async (n, o) => { const out = []; for (let i = 0; i < n; i++) out.push(await play({ seed: 1000 + i, ...o })); return out; };

test('the odds: eight better and none worse are enough, seven are not; as many worse as better are nothing', () => { assert.ok(odds(8, 0) >= PROOF); assert.ok(odds(7, 0) < PROOF); assert.ok(odds(10, 10) < 1); assert.ok(Math.abs(odds(0, 0) - 1) < 1e-9); });
test('much proof of too small a difference is not enough; and no proof within the pairs is standing aside', () => {
  assert.equal(weigh(Array(30).fill(1.1)).good, false); assert.equal(judge({ served: Array(PAIRS).fill(1), jobs: [], tried: PAIRS }).why, 'no difference'); assert.equal(judge({ served: Array(PAIRS - 1).fill(1), jobs: [], tried: PAIRS - 1 }), null);
  assert.equal(judge({ served: Array(8).fill(1.5), jobs: [], tried: 8 }).say, 'keep'); assert.equal(judge({ served: Array(8).fill(0.6), jobs: Array(8).fill(2), tried: 8 }).why, 'slower'); assert.equal(judge({ served: Array(8).fill(1), jobs: Array(8).fill(2), tried: 8 }).why, 'jobs');
});
test('THE POINT: of two ways tried at once, it keeps the one that helps and stops the one that does nothing', async () => {
  const n = 20, runs = await all(n, { hours: 16, times: () => ({ line: 1.8, share: 1 }) }), kept = runs.filter((x) => row(x, 'line').said?.say === 'keep').length, stopped = runs.filter((x) => row(x, 'share').said?.say === 'aside').length;
  assert.ok(kept >= 18, `kept what helps in ${kept} of ${n}`); assert.ok(stopped >= 18, `stopped what does nothing in ${stopped} of ${n}`);
});
test('what makes things worse is stopped, and sooner', async () => { const runs = await all(10, { hours: 9, times: () => ({ line: 0.55 }) }), why = runs.filter((x) => row(x, 'line').said?.why === 'slower').length; assert.ok(why >= 9, `${why} of 10`); });
test('what only makes jobs end sooner is kept too', async () => { const runs = await all(10, { hours: 16, times: () => ({ line: 1 }), jobs: { line: 2 } }), why = runs.filter((x) => row(x, 'line').said?.why === 'jobs').length; assert.ok(why >= 8, `${why} of 10`); });
test('a device that changed: what did nothing and then helps is taken up again', async () => { const runs = await all(10, { hours: 40, times: (h) => ({ line: h < 10 ? 1 : 1.9 }) }), now = runs.filter((x) => row(x, 'line').said?.say === 'keep' && row(x, 'line').since).length; assert.ok(now >= 9, `${now} of 10`); });
test('a stretch left alone ends at once when it is clearly worse, or memory is nearly gone', async () => {
  const runs = await all(5, { hours: 8, times: () => ({ line: 6 }) }); for (const x of runs) assert.ok(x.longest <= 2, `${x.longest} looks left alone in a row`);
  const gone = await play({ seed: 3, hours: 8, times: () => ({ line: 1 }), mem: () => 2 }); assert.ok(gone.longest <= 1);
});
test('before anything is known every way is used; the same seed plays the same', async () => {
  const w = makeWorth({ store: inMind(), sense: async () => 30, memory: async () => 0, now: () => 5 }); assert.equal(w.on('line'), true); await w.look(); assert.equal(w.on('line'), true);
  const o = { seed: 7, hours: 6, times: () => ({ line: 1.5 }) }; assert.deepEqual((await play(o)).rows, (await play(o)).rows);
});
test('on disk: two that look at once make one look, a job that died does not hold its stretch, and it says in words what it found', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worth-')); ends.push(dir); let t = 1e12, n = 0; const o = { dir, sense: async () => { n++; return 30; }, memory: async () => 0, now: () => t, ways: ['line'], cores: 8, busy: () => 1 }, a = makeWorth(o), b = makeWorth({ ...o, pid: 99, live: (p) => p !== 99 });
  await Promise.all([a.look(), b.look()]); assert.equal(n, 1); b.asked(1000); t += STRETCH; const c = makeWorth({ ...o, live: (p) => p !== 99 }); await c.look(); assert.equal(onDisk(dir).read().open.length, 1);
  assert.match(inWords(a.report()).join('\n'), /^quiet: waiting in line: being tried/); assert.equal(fs.statSync(path.join(dir, 'book.json')).mode & 0o77, 0);
});
