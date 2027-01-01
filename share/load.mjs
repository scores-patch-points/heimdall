// load.mjs: Heimdall's say over how much this device does at once. Everything heavy that asks here waits in one line; what is next starts when the person at the device would not notice it. Foldbase only shows it. Node only.
//   node share/load.mjs -- 'node --test big.test.mjs'      wait for a turn, run it at the lowest priority, end as it ended
//   node share/load.mjs --show                             what runs, what waits
//   node share/load.mjs --left                             what tests left open with nobody to close it (left.mjs); it is ended once an hour by whoever takes a turn
//   node share/load.mjs --worth                            what each way of stepping in was good for here, against leaving it alone
//
// WOULD IT BE NOTICED. A small piece of work is timed at ordinary priority, as the person's own programs would be served. Every timing is kept with how many programs wanted a processor just then, and the KEPT from the quietest
// moments are this device's own usual: a crowded hour counts only until quieter ones are known. Slower than all but one in ODDS of those is a difference, and then nothing more is started. Not known yet (fewer than LEARNED), or
// the device crowded (more programs want a processor than there are): at most a quarter of the processors, and until it is known, one while it is crowded.
//
// WHO IS NEXT. Not the first to come: the one with the most (waited + expected) / expected, so what is short goes soon and what is long still gets its turn, for waiting counts more and more (Brinch Hansen, "highest response ratio
// next", 1971). Expected is the middle of that command's own earlier times, else of that program's, else of all.
// NOTHING IS STALLED, short or long, AND NOTHING PILES UP. Whatever runs, one that has waited its patience starts: as long as it is expected to take, or as the usual job here takes if that is less. On a crowded device where a
// quarter of the processors' worth of jobs run already, each further one doubles that, so a short one still overtakes soon, a long one in the end, and many that wait never all start at once (they did: load 193 on 8 processors, 2026-12-30).
// EACH ITS SHARE. A job is told how many processors it may use, a quarter: HYPHAE_SHARE, and the names some programs already read. tools/test.mjs keeps to it; a program that reads none of them still takes what it likes.
//
// MEMORY. A device short of memory is slow for the person however free its processors are, and each job started makes it worse. So nothing more starts while the system itself says it is short (memoryTight), but for one that has waited
// its patience, which then doubles as on a crowded device. The line is the system's own, not ours. Where it does not say (Windows), only what is felt counts.
//
// SOMEBODY WAITING FOR A REPLY GOES FIRST (the owner, 2027-01-01: Elinor's replies take precedence). While a reply is being worked out on this device (`first`), nothing new from the line or the queue starts, not even the one that always runs.
// It never waits in the line itself. What has waited its patience starts all the same, so nobody's job is stalled by talk; what runs already goes on; and a mark older than FIRST_MOST, or of a program that is gone, counts for nothing.
//
// One always runs, however crowded the device: else a line behind other people's work would never move. Nothing from the line is paused or ended once it has begun: a test paused by us would fail by the clock. What did not ask here and
// crowds the device gives way (makeEase).
//
// EACH WAY OF STEPPING IN HAS TO EARN IT (worth.mjs): waiting here, the lowest priority, the share, and making others give way are each left out now and then, and stopped where that makes no difference. Left alone, a job starts at
// once, but never as more than one for each processor, nor while memory is short or somebody waits for a reply: those two are not tried, they always hold.
//
// THE LINE is files, so that nothing has to be left running to keep it: `line/<when>-<pid>` waits, `running/<when>-<pid>` runs. Each looks who is next and starts only itself; one looks at a time (`gate`). One whose program is gone is cleared away
// by whoever looks. The folder is this user's only (mode 700). A file holds the program's name and the file it runs, never
// another word of the command, which can be a password, and eight
// figures of the whole command's hash, to know it again: too few to find the command by.
//
// Typed gaps, hand-set: ODDS, LEARNED, KEPT, the quarter, OWN and that a second late costs a second of looking (gapOf), a minute expected when nothing is known, the doubling, that a job begun in the last minute is counted as its share because the count of waiting programs lags, and a minute after which a look is taken to have died. Memory is not weighed. Windows gives no count of waiting programs, so there it never passes for crowded. What does not ask here is only made to give way. A number of a gone program that another
// program was given keeps its place until that one ends.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { makeWorth, inWords } from './worth.mjs';
import { nowAndThen, look as leftHere } from './left.mjs';

const HOUR = 3600_000, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const ODDS = 20, LEARNED = 20, KEPT = 200, OWN = 0.01, FIRST_MOST = 10 * 60_000;
export const RUNS_OTHERS = new Set(['node', 'python', 'python3', 'Python', 'ruby', 'perl', 'sh', 'bash', 'zsh', 'deno', 'bun', 'java']);
/** ms until the next look: where what looking costs equals what being late costs, sqrt(2 x cost of a look x usual time between finds) (J. W. Young, 1974), and never more than OWN of a processor */
export const gapOf = ({ cost, usual }) => Math.min(HOUR, Math.max(cost / OWN, Math.sqrt(2 * cost * Math.max(cost, usual))));

/** how this device serves an ordinary program just now: ms for ten small pieces of work, each after a short wait, as a program that answers a person does */
export async function feel() {
  const b = Buffer.alloc(200_000, 7); let sum = 0;
  for (let i = 0; i < 10; i++) { const t = performance.now(); await sleep(2); createHash('sha256').update(b).digest(); sum += performance.now() - t; } return sum;
}
/** is it slower than usual here? usual: timings with nothing of ours running. null: not known yet */
export function noticed(now, usual) { if (usual.length < LEARNED) return null; const s = [...usual].sort((a, b) => a - b); return now > s[Math.min(s.length - 1, Math.ceil(s.length * (1 - 1 / ODDS)) - 1)]; }

/** a program's name without anything it was told: the app it is part of, or its file; for one that runs others (node, python) also the file it runs */
export function programOf(command) {
  const c = String(command), app = c.indexOf('.app/');
  if (app > 0 && c.startsWith('/')) return c.slice(c.lastIndexOf('/', app) + 1, app);
  const [first, ...rest] = c.split(' '), name = path.basename(first) || first, runs = RUNS_OTHERS.has(name) && rest.find((a) => !a.startsWith('-'));
  // only a file's own name, and only of what looks like a program: text handed over with -c or -e is not one
  const file = runs && !rest.slice(0, rest.indexOf(runs)).some((a) => ['-c', '-e', '-p', '--eval', '--print'].includes(a)) && ['.js', '.mjs', '.cjs', '.ts', '.py', '.rb', '.pl', '.sh', '.jar'].includes(path.extname(runs)) ? path.basename(runs) : '';
  return (file ? `${name} ${file}` : name).slice(0, 80);
}
const WRAPS = new Set(['nice', 'time', 'timeout', 'env', 'nohup', 'caffeinate', 'exec']);
/** without what only says how to run it (`nice -n 19`, `timeout 300`) */
const unwrapped = (w) => { let i = 0; while (WRAPS.has(w[i])) { i++; while (i < w.length && (w[i].startsWith('-') || Number.isFinite(Number(w[i])))) i++; } return w.slice(i); };
/** what a command is called in the line: the first program in it and the file that runs, never another word, which could be a password */
export function whatOf(command) {
  for (const part of String(command).split(/&&|\|\||[;|\n]/)) {   // regex-ok: a command's form, not language
    const words = unwrapped(part.trim().split(/\s+/)), i = words.findIndex((w) => !w.includes('=')), first = path.basename(words[i] || '');   // regex-ok: the same
    if (['', 'cd', 'export', 'set'].includes(first) || !/^[\w.+~/-]+$/.test(words[i])) continue; return programOf(words.slice(i).join(' '));   // regex-ok: a program's file name
  } return 'a command';
}

/** does the system itself say it is short of memory? macOS: its own warning level. Linux: every program at once stood still for memory in the last ten seconds (/proc/pressure). null: it does not say */
export function memoryTight({ platform = process.platform, ask = (c, a) => execFileSync(c, a, { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] }), file = (f) => fs.readFileSync(f, 'utf8') } = {}) {
  try {
    if (platform === 'darwin') { const n = Number(ask('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'])); return n ? n > 1 : null; }
    if (platform === 'linux') { const l = file('/proc/pressure/memory').split('\n').find((x) => x.startsWith('full ')), v = l && l.split(' ').find((x) => x.startsWith('avg10=')); return v ? Number(v.slice(6)) > 0 : null; }
  } catch { /* it does not say */ } return null;
}
export const lowest = (pid) => { try { os.setPriority(pid, os.constants.priority.PRIORITY_LOW); } catch { /* it ended */ } };
/** WHAT GIVES WAY. While there is more to do than processors: scripts that serve nobody go to the lowest priority, the largest first and no more of them than make up what is waiting. NOTHING IS EVER STOPPED, however long it is crowded.
 * One left behind (what started it is gone) was paused here, up to nine seconds in ten, on the belief that it loses nothing. Others lose: such a one held the turn on a log that a chat's helper waited for, so the chat could not start for
 * as long as the device was crowded (2027-01-01). What waits for a program cannot be seen from here. -> ease(scripts: [{ pid, now }]): did anything change? Which scripts those are, the caller says (running.mjs). */
export function makeEase({ load, lower = lowest, cores = os.cpus().length, uses = () => true }) {
  const eased = new Set(); let crowded = null;
  return (scripts) => {
    const much = load(), is = much > 1; let acted = crowded !== null && is !== crowded; crowded = is;   // it became crowded, or stopped being
    if (!is) return acted;
    const all = [...scripts].sort((a, b) => b.now - a.now), here = new Set(all.map((x) => x.pid)); let over = (much - 1) * cores;   // how many processors' worth of work is waiting
    for (const x of all) { if (over <= 0 || !(x.now > 0)) break; over -= x.now; if (!eased.has(x.pid) && uses('lower')) { eased.add(x.pid); lower(x.pid); acted = true; } }
    for (const pid of eased) if (!here.has(pid)) eased.delete(pid);   // it ended, and its number may be another's
    return acted;
  };
}

export const homeOf = () => process.env.HYPHAE_LOAD_DIR || path.join(os.homedir(), '.hyphae', 'load');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export function makeLoad({ dir = homeOf(), sense = feel, cores = os.cpus().length, pid = process.pid, now = Date.now, live = alive, wait = sleep, busy = () => os.loadavg()[0], tight = memoryTight, make = true, worth = null } = {}) {
  const quarter = Math.max(1, Math.floor(cores / 4));
  const at = (...p) => path.join(dir, ...p); if (make) for (const d of ['line', 'running']) fs.mkdirSync(at(d), { recursive: true, mode: 0o700 });
  const read = (f, or) => { try { return JSON.parse(fs.readFileSync(at(f), 'utf8')); } catch { return or; } }, write = (f, v) => { const t = at(`${f}.${pid}~`); fs.writeFileSync(t, JSON.stringify(v), { mode: 0o600 }); fs.renameSync(t, at(f)); };
  const names = (d) => fs.readdirSync(at(d)).sort().filter((n) => { if (live(Number(n.split('-')[1]))) return true; fs.rmSync(at(d, n), { force: true }); return false; });
  /** the jobs of the queue (queue.mjs `shows`) this process has to do with, for the screen: [] takes them away */
  const jobs = (list) => { const n = path.join('jobs', `0-${pid}-jobs`); if (!list.length) return fs.rmSync(at(n), { force: true }); fs.mkdirSync(at('jobs'), { recursive: true, mode: 0o700 }); write(n, list); };
  const jobsNow = () => (fs.existsSync(at('jobs')) ? names('jobs').flatMap((n) => read(path.join('jobs', n), [])) : []);
  /** a reply somebody waits for is being worked out here -> done() */
  function first() {
    const n = path.join('first', `${String(now()).padStart(14, '0')}-${pid}-${Math.random().toString(36).slice(2, 8)}`); fs.mkdirSync(at('first'), { recursive: true, mode: 0o700 }); fs.writeFileSync(at(n), '', { mode: 0o600 });
    return () => fs.rmSync(at(n), { force: true });
  }
  const replying = () => fs.existsSync(at('first')) && names('first').some((n) => now() - Number(n.split('-')[0]) < FIRST_MOST);
  const show = () => Object.fromEntries(['running', 'line'].map((d) => [d, names(d).map((n) => ({ pid: Number(n.split('-')[1]), name: n, ...read(path.join(d, n), {}) }))]));
  const middle = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], times = () => read('times.json', null) || { all: read('took.json', []), by: {} };
  const expected = (x, t) => { for (const l of [x.sig && t.by[x.sig], x.what && t.by[x.what], t.all]) if (l && l.length) return Math.max(1, middle(l)); return 60_000; };
  /** more to do than processors? */
  const crowded = () => busy() + quarter * show().running.filter((x) => now() - x.began < 60_000).length >= cores;
  /** may one more start beside the `running` there are, unnoticed? */
  async function room(running) {
    if (replying()) return false;
    const load = busy(), ms = await sense(), known = read('calm.json', []), usual = known.map((x) => x[1]), slower = noticed(ms, usual);
    if (!running || !slower) write('calm.json', [[Math.round(load * 100) / 100, Math.round(ms * 100) / 100], ...known].sort((a, b) => a[0] - b[0]).slice(0, KEPT));   // a slow moment while our own work runs is not learned as usual
    if (!running) return true; if (running >= cores - 1 || tight()) return false; const full = crowded();
    if (usual.length < LEARNED) return !full && running < quarter; return !(full && running >= quarter) && !slower;
  }
  /** one looks at a time, or two would start in the same moment */
  async function gate(f) {
    const g = at('gate'); try { fs.writeFileSync(g, String(pid), { flag: 'wx', mode: 0o600 }); } catch { let who = 0; try { who = Number(fs.readFileSync(g, 'utf8')); } catch { /* just let go */ } let since = 0; try { since = fs.statSync(g).mtimeMs; } catch { return null; } if ((who && !live(who)) || Date.now() - since > 60_000) fs.rmSync(g, { force: true }); return null; }
    try { return await f(); } finally { fs.rmSync(g, { force: true }); }
  }
  /** the longest one may be kept: its own time or the usual one, whichever is less, and twice that for each that runs beyond a quarter of a crowded device */
  const longest = (x, t) => { const n = names('running').length; return Math.min(expected(x, t), expected({}, t)) * (n >= quarter && (crowded() || tight()) ? 2 ** (n - quarter + 1) : 1); };
  const waited = (x) => Math.max(now() - x.since, came.has(x.name) ? performance.now() - came.get(x.name) : 0), came = new Map();   // by a clock that is never set back, for one's own
  /** may `name` start now? */
  async function may(name) {
    const { running, line } = show(), t = times(), me = line.find((x) => x.name === name); if (!me) return false; if (waited(me) >= longest(me, t)) return true; if (worth && !worth.on('line')) return running.length < cores && !replying() && !tight();
    const first = line[0].name, ask = line.filter((x) => x.sig || x.name === first).map((x) => { const e = expected(x, t); return { ...x, r: (waited(x) + e) / e }; }).sort((a, b) => b.r - a.r || (a.name < b.name ? -1 : 1));   // one with no `sig` was started by an older copy of this file, which lets only the first go
    return ask[0].name === name && await room(running.length);
  }
  /** wait for a turn. -> done(): give the place back */
  async function turn(what = '') {
    const name = `${String(now()).padStart(14, '0')}-${pid}-${Math.random().toString(36).slice(2, 8)}`, said = { what: whatOf(what), sig: createHash('sha256').update(what).digest('hex').slice(0, 8), since: now() }; came.set(name, performance.now()); try { fs.writeFileSync(at('line', name), JSON.stringify(said), { mode: 0o600 });
    const go = () => { fs.writeFileSync(at('line', name), JSON.stringify({ ...said, began: now() }), { mode: 0o600 }); fs.renameSync(at('line', name), at('running', name)); return true; };
    for (let ms = 1; ;) {
      const t = performance.now(), how = await gate(async () => (await may(name)) && go()); if (how) break; if (how === false) ms = performance.now() - t;   // null: another was looking
      const all = times(), left = longest(said, all) - waited({ ...said, name }); if (how === null && left <= 0) { go(); break; }   // not even a look that hangs keeps it
      await wait(Math.max(1, Math.min(left, how === null ? 20 + Math.random() * 80 : gapOf({ cost: ms, usual: expected({}, all) / Math.max(1, names('running').length) }))));
    }
    } catch (e) { came.delete(name); try { fs.rmSync(at('line', name), { force: true }); } catch { /* the same fault */ } throw e; }
    const began = now(); came.delete(name); return () => {
      fs.rmSync(at('running', name), { force: true }); const t = times(), ms = now() - began, add = (l) => [...(l || []), ms].slice(-ODDS), { [said.sig]: a, [said.what]: b, ...rest } = t.by;
      write('times.json', { all: add(t.all), by: Object.fromEntries([...Object.entries(rest), [said.what, add(b)], [said.sig, add(a)]].slice(-2 * KEPT)) });
    };
  }
  /** FOR WORK THAT WAITS ELSEWHERE (queue.mjs): how many of this process's own may run now. What waits in the line here goes first, so then no more than already do. It answers at once, from the last time it was looked at, and looks
   * again when that has become old or something began or ended: never for more than OWN of a processor. Another device may do it sooner; but where there has been work for this one (`wanting`) for as long as one in the line would wait, there is room for one more, whatever the load: else with every device busy it would wait for ever */
  let own = 0, spareIs = 0, until = 0, looking = false, turned = 0;
  const lookAgain = async () => { looking = true; try { patience = longest({}, times()); } catch { patience = 60_000; } const was = turned; let ms = 0; try { const t = performance.now(), n = names('running').length; const free = !names('line').length && (n ? await room(n) : busy() < cores && await room(0)); ms = performance.now() - t; if (was === turned) spareIs = own + (free ? 1 : 0); } catch { spareIs = 0; } until = was === turned ? performance.now() + ms / OWN : 0; looking = false; };
  let asks = null, patience = Infinity;   // since when there is work for this device that it had no room for, and how long that may last: as long as one in the line would wait
  const spare = (wanting) => {
    if (wanting === false) asks = null; else if (wanting && asks === null) asks = performance.now();
    if (!looking && performance.now() >= until) lookAgain(); return asks !== null && performance.now() - asks >= patience ? Math.max(spareIs, own + 1) : spareIs;
  };
  function begin(what) {
    const name = `${String(now()).padStart(14, '0')}-${pid}-${Math.random().toString(36).slice(2, 8)}`; fs.writeFileSync(at('running', name), JSON.stringify({ what, since: now(), began: now() }), { mode: 0o600 }); own++; turned++; asks = null; spareIs = Math.min(spareIs, own); until = 0;
    return () => { own--; turned++; spareIs = Math.min(spareIs, own); until = 0; fs.rmSync(at('running', name), { force: true }); };
  }
  /** a kind of work (queue.mjs) that holds a place here while it runs */
  const placed = (kind) => ({ ...kind, run: async (...a) => { let done = () => {}; try { done = begin(`${kind.name} (from a device)`); } catch { /* no place can be written down: it is done all the same */ } try { return await kind.run(...a); } finally { done(); } } });
  const usual = (command) => { const t = times(), l = t.by[createHash('sha256').update(command).digest('hex').slice(0, 8)] || t.by[whatOf(command)]; return l && l.length ? middle(l) : null; };   // null: never seen here
  /** how it is here just now, for a screen: is it slower than usual, is memory short, what runs and what waits. Nothing is learned from it or written */
  const how = async () => { const ms = await sense(), usual = read('calm.json', []).map((x) => x[1]), s = fs.existsSync(at('line')) ? show() : { running: [], line: [] }, t = now(); return { slower: noticed(ms, usual), tight: tight(), running: s.running.map((x) => ({ what: String(x.what || 'a command'), for: Math.max(0, t - (x.began || t)) })), line: s.line.map((x) => ({ what: String(x.what || 'a command'), for: Math.max(0, t - (x.since || t)) })) }; };
  return { usual, worth, turn, first, replying, show, how, jobs, jobsNow, room, spare, begin, placed };
}
const SHARED = ['HYPHAE_SHARE', 'OMP_NUM_THREADS', 'RAYON_NUM_THREADS', 'GOMAXPROCS', 'CARGO_BUILD_JOBS'];
/** the line of this device, with each way of stepping in held to what it is good for */
export const lineHere = (dir = homeOf()) => makeLoad({ dir, worth: makeWorth({ dir: path.join(dir, 'worth'), sense: feel }) });
/** run a command in its turn, at the lowest priority: its exit code. Inside one that has its turn, at once */
export async function runInTurn(command, { load = null } = {}) {
  const inside = process.env.HYPHAE_TURN === '1', nothing = () => {}; let done = nothing, ended = nothing, rest = nothing, uses = () => true;
  const quietly = (f) => (...a) => { try { f(...a); } catch { /* the command is over, and that is what counts */ } };
  if (!inside && !load && !process.env.HYPHAE_LOAD_DIR) nowAndThen(homeOf()).catch(() => {});   // only the one line of this computer does it
  if (!inside) try {
    const l = load || lineHere(), w = l.worth; if (w) try { await w.look(); ended = quietly(w.asked(l.usual(command))); rest = w.watch(); uses = w.on; } catch { /* nothing can be compared: all is done as it was before */ }
    done = quietly(await l.turn(command));
  } catch { /* the line cannot be kept (a full disk, a folder of another's): the command runs all the same */ }
  const share = inside || uses('share') ? Object.fromEntries(SHARED.map((k) => [k, String(Math.max(1, Math.floor(os.cpus().length / 4)))])) : {}, low = !inside && uses('priority'); let code = null;
  try {
    return code = await new Promise((ok, no) => {
      const c = spawn('/bin/sh', ['-c', command], { stdio: 'inherit', env: { ...share, ...process.env, HYPHAE_TURN: '1' } }), pass = (s) => c.kill(s); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, pass);
      c.on('spawn', () => { if (low) lowest(c.pid); }); c.on('error', no); c.on('close', (n, s) => ok(n ?? 128 + (os.constants.signals[s] || 0)));
    });
  } finally { rest(); done(); ended(code === 0); }
}
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), cut = a.indexOf('--');
  if (a[0] === '--show') { const s = makeLoad().show(), ago = (t) => `${Math.round((Date.now() - t) / 1000)} s`; for (const x of s.running) console.log(`runs   ${x.what} (${x.pid}), ${ago(x.began)}`); for (const x of s.line) console.log(`waits  ${x.what} (${x.pid}), ${ago(x.since)}`); if (!s.running.length && !s.line.length) console.log('nothing runs or waits here'); }
  else if (a[0] === '--left') { const l = await leftHere(); for (const x of l) console.log(`${x.kind}, ${x.pids.length} programs, ${Math.round(x.memory / 1048576)} MB, ${Math.round(x.age / 3600)} h old`); if (!l.length) console.log('nothing is left open'); }
  else if (a[0] === '--worth') { const l = inWords(lineHere().worth.report()); console.log(l.length ? l.join('\n') : 'nothing compared yet'); }
  else if (cut === 0 && a.length > 1) process.exitCode = await runInTurn(a.slice(1).join(' '));
  else { console.error("node share/load.mjs -- 'command'    or    --show    or    --worth    or    --left"); process.exitCode = 2; }
}
