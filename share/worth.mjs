// worth.mjs: does stepping in make a difference here? Each way of stepping in (load.mjs) is compared, while it runs, with leaving it to the operating system. What does not help is stopped, and tried again later. Node only.
//
// HOW. Time is cut into stretches. In each, every way under trial is either used or left alone. Two stretches of the same kind of moment make a pair: one with it, one without, and a seeded draw says which comes first. So if the way
// did nothing, each would come out better equally often, whatever else the device was doing.
// WHAT IS COMPARED. `served`: how long an ordinary program's small work takes (load.mjs `feel`), the middle of the stretch. `jobs`: from asking to ending, over that job's usual time, the middle of those asked for in the stretch.
// A pair counts only when the two differ by NOTICE, a fifth.
// WHAT COUNTS AS SHOWN, said beforehand: the odds against "either is better equally often" reach PROOF, and the middle pair differs by a fifth. The odds are a running bet (Ville, 1939; the average over every rate above one half), so
// looking after each pair does not make a chance result likelier. Two things are compared, so PROOF is twice ODDS.
//   kept:    things are served sooner with it; or jobs end sooner and things are not served later
//   aside:   things are served later with it; or PAIRS pairs did not show that it helps. THIS IS WHAT PROVES IT USELESS HERE
// After either it rests, kept or aside, REST stretches, twice as long each time the answer is the same, and is then tried afresh.
// THE PERSON FIRST. A stretch left alone ends for that way at once when two looks running are clearly worse (a fifth over all but one in ODDS of those with it), or memory is nearly gone. The same line is drawn in the stretches with it, and
// both are measured only up to there: else ending one side early would flatter it. Before LEARNED looks with it are known there is no such line, so nothing is left alone yet.
//
// KINDS OF MOMENT: more programs want a processor than there are, or not; memory short, or not. Each is judged by itself.
// THE BOOK (`worth/book.json`) and one line for each pair or answer (`worth/log.jsonl`) hold numbers and the names of the ways; never a command.
//
// Typed gaps, hand-set: every number below. Short and long jobs are not told apart. A program once lowered cannot be raised again without being the administrator, and a job keeps what it began with, so a stretch is touched by the one before it
// (SETTLE leaves out its first minutes); that hides a difference, it does not make one. Jobs of programs not seen before have no usual time and are not compared.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';

export const WAYS = ['line', 'priority', 'share', 'lower'];
const MIN = 60_000;
export const STRETCH = 10 * MIN, SETTLE = 2 * MIN, LOOK = 20_000, NOTICE = 1.2, ODDS = 20, PROOF = 2 * ODDS, PAIRS = 20, LEARNED = 20, SEEN = 100, REST = 12, MOST_REST = 1000, FEWEST = 3, LATE = 6;
const middle = (l) => { const s = [...l].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null; };

/** the odds that `won` of `won + lost` is more than chance: the average, over every rate p from one half to one, of (2p)^won (2(1-p))^lost */
export function odds(won, lost) { const N = 400; let sum = 0; for (let i = 0; i < N; i++) { const p = 0.5 + (i + 0.5) / (2 * N); sum += Math.exp(won * Math.log(2 * p) + lost * Math.log(2 * (1 - p))); } return sum / N; }
/** pairs: [without / with]. -> how often it was better with, worse with, about the same, and whether either is shown */
export function weigh(pairs) {
  const better = pairs.filter((x) => x >= NOTICE).length, worse = pairs.filter((x) => x <= 1 / NOTICE).length, mid = middle(pairs);
  return { better, worse, same: pairs.length - better - worse, of: pairs.length, mid, good: mid >= NOTICE && odds(better, worse) >= PROOF, bad: mid !== null && mid <= 1 / NOTICE && odds(worse, better) >= PROOF };
}
/** the answer so far: 'keep', 'aside', or null while it is open. tried: pairs made, whether or not they could be compared */
export function judge({ served, jobs, tried }) {
  const s = weigh(served), j = weigh(jobs);
  if (s.bad) return { say: 'aside', why: 'slower', s, j }; if (s.good) return { say: 'keep', why: 'served', s, j };
  if (j.good && !(s.mid !== null && s.mid <= 1 / NOTICE)) return { say: 'keep', why: 'jobs', s, j };
  if (s.of >= PAIRS || tried >= 2 * PAIRS) return { say: 'aside', why: j.bad ? 'jobs later' : 'no difference', s, j };
  return null;
}

/** is memory short (1), or nearly gone (2)? */
export const memoryNow = () => new Promise((ok) => {
  if (process.platform === 'darwin') return execFile('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], { timeout: 5000 }, (e, out) => ok(e ? 0 : Number(out) >= 4 ? 2 : Number(out) >= 2 ? 1 : 0));
  let free = 1; try { const t = fs.readFileSync('/proc/meminfo', 'utf8').split('\n'), n = (k) => Number(t.find((l) => l.startsWith(k)).slice(k.length).trim().split(' ')[0]); free = n('MemAvailable:') / n('MemTotal:'); } catch { free = os.freemem() / os.totalmem(); }
  ok(free < 0.03 ? 2 : free < 0.1 ? 1 : 0);
});
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/** the book on disk. change(f): f alters it, one program at a time; null when another holds it */
export function onDisk(dir) {
  const at = (f) => path.join(dir, f), read = () => { try { return JSON.parse(fs.readFileSync(at('book.json'), 'utf8')); } catch { return null; } };
  return {
    read,
    change(f) {
      fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const g = at('gate');
      try { fs.writeFileSync(g, String(process.pid), { flag: 'wx', mode: 0o600 }); } catch { try { const who = Number(fs.readFileSync(g, 'utf8')); if ((who && !alive(who)) || Date.now() - fs.statSync(g).mtimeMs > MIN) fs.rmSync(g, { force: true }); } catch { /* just let go */ } return null; }
      try { const book = read() || {}, out = f(book); fs.writeFileSync(at('book.json~'), JSON.stringify(book), { mode: 0o600 }); fs.renameSync(at('book.json~'), at('book.json')); return out ?? true; } finally { fs.rmSync(g, { force: true }); }
    },
    log: (x) => fs.appendFileSync(at('log.jsonl'), `${JSON.stringify(x)}\n`, { mode: 0o600 }),
  };
}

/** sense: ms an ordinary program's small work takes now. */
export function makeWorth({ dir, store = onDisk(dir), sense, busy = () => os.loadavg()[0], cores = os.cpus().length, memory = memoryNow, now = Date.now, live = alive, pid = process.pid, seed = null, ways = WAYS }) {
  const cellOf = (b, moment, way) => (b.cells[`${moment} ${way}`] ||= { mode: 'try', trial: 1, n: 0, pairs: {}, served: [], jobs: [], tried: 0, seen: [], rest: 0, span: 0, said: null });
  const begin = (b) => { b.seed ||= seed ?? randomBytes(8).toString('hex'); b.cells ||= {}; b.open ||= []; b.cost ||= { ms: 0, looks: 0 }; };
  const current = (b) => { const s = b && b.open && b.open.at(-1); return s && now() >= s.from && now() < s.from + STRETCH ? s : null; };
  /** a new stretch: who is used in it, and who left alone */
  function start(b, moment) {
    const s = { from: now(), moment, looks: [], jobs: [], ways: {} };
    for (const way of ways) {
      const c = cellOf(b, moment, way); let on = c.mode !== 'aside', pair = null;
      if (c.mode === 'try' && c.seen.length >= LEARNED) {
        pair = c.n >> 1; const first = createHash('sha256').update(`${b.seed}|${moment}|${way}|${c.trial}|${pair}`).digest()[0] & 1; on = Boolean(c.n++ & 1 ? !first : first);
      }
      // the line past which it is clearly worse than with it: drawn before the stretch, the same for both sides
      const line = c.seen.length >= LEARNED ? NOTICE * [...c.seen].sort((x, y) => x - y)[Math.ceil(c.seen.length * (1 - 1 / ODDS)) - 1] : null;
      s.ways[way] = { on, pair, trial: c.trial, line, past: null };
    }
    b.open.push(s);
  }
  /** what one side of a pair came to, up to where the line was passed */
  function sideOf(s, w) {
    const until = w.past ?? Infinity, before = s.looks.filter(([t]) => t <= until), settled = before.filter(([t]) => t >= SETTLE), use = settled.length >= FEWEST ? settled : w.past !== null ? before : [];
    const ms = middle(use.map((x) => x[1])), r = s.jobs.filter((j) => j.r && j.t <= until).map((j) => j.r);
    return { ms: ms === null ? null : w.gone ? Math.max(ms, 10 * (w.line || ms)) : ms, r: middle(r) };
  }
  /** a stretch is over and its jobs have ended: fill its pairs, and answer where there is an answer */
  function settle(b, s) {
    for (const [way, w] of Object.entries(s.ways)) {
      const c = cellOf(b, s.moment, way);
      if (c.mode !== 'try') { if (w.pair === null && w.trial === c.trial && --c.rest <= 0) Object.assign(c, { mode: 'try', trial: c.trial + 1, n: 0, pairs: {}, served: [], jobs: [], tried: 0, seen: [] }); continue; }   // what it was like with it is learned anew: the device may have changed
      if (w.pair === null || w.trial !== c.trial) continue;
      const side = sideOf(s, w), p = c.pairs[w.pair] ||= {}; p[w.on ? 'on' : 'off'] = side; if (!p.on || !p.off) continue;
      delete c.pairs[w.pair]; c.tried++; const round = (x) => Math.round(x * 1000) / 1000, of = (k) => (p.on[k] && p.off[k] ? round(p.off[k] / p.on[k]) : null), served = of('ms'), jobs = of('r');
      if (served !== null) c.served.push(served); if (jobs !== null) c.jobs.push(jobs); store.log?.({ t: now(), moment: s.moment, way, trial: c.trial, pair: w.pair, served, jobs });
      const a = judge(c); if (!a) continue;
      const same = c.said && c.said.say === a.say; c.span = same ? Math.min(MOST_REST, 2 * c.span) : REST; c.rest = c.span; c.mode = a.say;
      c.said = { say: a.say, why: a.why, at: now(), served: a.s, jobs: a.j }; c.pairs = {}; if (a.say === 'aside') c.since = now(); store.log?.({ t: now(), moment: s.moment, way, trial: c.trial, ...c.said });
    }
  }
  const tidy = (b) => { b.open = b.open.filter((s, i) => {
    const late = now() - s.from > LATE * STRETCH; if (now() < s.from + STRETCH && now() >= s.from) return true;
    for (const j of s.jobs) if (!j.r && !j.gone) { if (late) j.r = (now() - s.from - j.t) / j.u; else if (!live(j.pid)) j.gone = true; }   // one that is still going counts as what it took so far
    if (s.jobs.some((j) => !j.r && !j.gone)) return true; settle(b, s); return false; }); };

  /** is this way to be used just now? yes, when nothing is known or the book cannot be read */
  function on(way) { try { const s = current(store.read()), w = s && s.ways[way]; return !w || w.on || w.past !== null; } catch { return true; } }
  /** one look, if one is due: whoever is here does it, one at a time */
  async function look() {
    const due = store.change((b) => { begin(b); if (now() < (b.due || 0) && b.due - now() <= LOOK) return 'no'; b.due = now() + LOOK; return 'yes'; }); if (due !== 'yes') return false;
    const cpu = process.cpuUsage(), mem = await memory(), much = busy(), ms = await sense();
    const put = () => store.change((b) => {
      begin(b); tidy(b); let s = current(b); if (!s) { start(b, `${much >= cores ? 'crowded' : 'quiet'}${mem ? ', memory short' : ''}`); s = b.open.at(-1); }
      const t = now() - s.from, x = Math.round(ms * 100) / 100; s.looks.push([t, x]);
      for (const [way, w] of Object.entries(s.ways)) {
        if (mem === 2 && w.past === null) { w.past = t; w.gone = true; }   // no work is risked, whatever was found before
        if (w.past === null && w.pair !== null) { const over = w.line !== null && x > w.line; if (over && w.over) w.past = t; w.over = over; }
        if (w.on) { const c = cellOf(b, s.moment, way); c.seen = [...c.seen, x].slice(-SEEN); }
      }
      const u = process.cpuUsage(cpu); b.cost.ms += Math.round((u.user + u.system) / 1000); b.cost.looks++; b.cost.from ||= now();
    });
    for (let i = 0; i < 5 && !put(); i++) await new Promise((r) => setTimeout(r, 20 + 50 * Math.random())); return true;
  }
  /** a job asks. usual: its usual ms, or null. -> ended(well), to be called when it is over */
  function asked(usual) {
    const at = now(), id = `${pid}-${randomBytes(3).toString('hex')}`; if (!(usual > 0)) return () => {};
    const note = (f) => { for (let i = 0; i < 20; i++) { const r = store.change(f); if (r) return r; } return null; };
    const from = note((b) => { begin(b); const s = current(b); if (!s) return 'none'; s.jobs.push({ id, pid, t: at - s.from, u: usual }); return s.from; }); if (!from || from === 'none') return () => {};
    return (well = true) => note((b) => { begin(b); for (const s of b.open) for (const j of s.jobs) if (j.id === id) { if (well) j.r = Math.round(1000 * (now() - at) / usual) / 1000; else j.gone = true; } });
  }
  /** look now and then until stopped */
  function watch({ every = LOOK } = {}) { let timer = null, over = false; const again = () => { if (over) return; timer = setTimeout(() => look().catch(() => {}).then(again), every); timer.unref?.(); }; look().catch(() => {}).then(again); return () => { over = true; clearTimeout(timer); }; }
  /** what each way did, for a screen: [{ moment, way, mode, used, trial, served, jobs, said, since }] and what looking cost */
  function report() {
    const b = store.read(); if (!b || !b.cells) return { rows: [], cost: null }; const s = current(b);
    return { cost: b.cost, now: s && { moment: s.moment, ways: Object.fromEntries(Object.entries(s.ways).map(([k, w]) => [k, w.on || w.past !== null])) },
      rows: Object.entries(b.cells).filter(([k]) => ways.includes(k.slice(k.lastIndexOf(' ') + 1))).map(([k, c]) => { const i = k.lastIndexOf(' '); return { moment: k.slice(0, i), way: k.slice(i + 1), mode: c.mode, trial: c.trial, served: weigh(c.served), jobs: weigh(c.jobs), said: c.said, since: c.since || null, rest: c.mode === 'try' ? 0 : c.rest }; }) };
  }
  return { on, look, asked, watch, report };
}
const NAMED = { line: 'waiting in line', priority: 'lowest priority', share: 'a quarter of the processors', lower: 'lowering other scripts' };
const WHY = { served: 'things were served sooner', jobs: 'jobs ended sooner', slower: 'things were served later', 'jobs later': 'jobs ended later and nothing was served sooner', 'no difference': 'no difference shown' };
/** the report in words, one line each */
export function inWords({ rows, cost }, at = Date.now()) {
  const ago = (t) => `${Math.round((at - t) / MIN)} min ago`, tally = (w, what) => (w.of ? `; ${what} better with it ${w.better} of ${w.of}, worse ${w.worse} of ${w.of}` : ''), out = rows.map((r) => {
    const x = r.mode === 'try' ? r : r.said; return `${r.moment}: ${NAMED[r.way] || r.way}: ${r.mode === 'try' ? 'being tried' : `${r.mode === 'keep' ? 'kept' : 'stands aside'}, ${WHY[r.said.why]}, ${ago(r.said.at)}`}${tally(x.served, 'served')}${tally(x.jobs, 'jobs')}${r.since && r.mode !== 'aside' ? `; last stood aside ${ago(r.since)}` : ''}`; });
  if (cost && cost.looks) out.push(`looking took ${(cost.ms / 1000).toFixed(1)} s of processor in ${cost.looks} looks`); return out;
}
