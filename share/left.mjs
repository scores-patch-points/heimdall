// left.mjs: ends what a test left open when nobody is left to close it: a hidden browser, or a server run from a throwaway folder. Node only; a Mac or Linux.
//
// tools/box-guard.mjs ends abandoned loops that burn the processor. These burn nothing and hold memory: on 2027-01-01 62 such programs held 1.6 GB here, the oldest for 37 hours.
// ALL OF THIS must be so, looked at again just before: it is this user's; what started it is gone; it is older than OLD; it is a browser with no window whose profile lies in the system's folder for temporary files, or (on a Mac) a
// node server at work in that folder; nobody is connected to it; and no other program names its folder. Anything else is left, however much it holds: a job somebody wants can look abandoned. Claude's own scratch folders (/private/tmp)
// are not that folder, for work is left running there on purpose.
// It is asked to end (SIGTERM), never forced. `left.jsonl` says when, what kind and how much; never a command or a folder.
// Typed gaps, hand-set: OLD, EVERY. What a program holds is its resident memory, so what several share is counted more than once.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';

export const OLD = 3600, EVERY = 3600_000;
const run = (cmd, args) => new Promise((ok) => execFile(cmd, args, { encoding: 'utf8', maxBuffer: 32 << 20, timeout: 20_000, env: { ...process.env, LC_ALL: 'C' } }, (e, out) => ok(e && !out ? null : String(out))));
const secs = (t) => { const [d, r] = t.includes('-') ? t.split('-') : [0, t]; return Number(d) * 86400 + r.split(':').reduce((a, x) => a * 60 + Number(x), 0); };
/** rows from `ps -axo pid=,ppid=,uid=,rss=,etime=,lstart=,command=` */
export const rowsOf = (text) => String(text).split('\n').flatMap((l) => { const f = l.trim().split(/\s+/); return f.length < 11 ? [] : [{ pid: +f[0], ppid: +f[1], uid: +f[2], memory: +f[3] * 1024, age: secs(f[4]), started: f.slice(5, 10).join(' '), command: f.slice(10).join(' ') }]; });   // regex-ok: columns of ps
/** rows from `lsof -nP -iTCP -Fpn`-like output: [{ pid, name, listens }] */
export function netOf(text) { const out = []; let pid = 0; for (const l of String(text).split('\n')) { if (l[0] === 'p') pid = Number(l.slice(1)); else if (l[0] === 'n') out.push({ pid, name: l.slice(1), listens: !l.includes('->') }); } return out; }
const portOf = (a) => a.slice(a.lastIndexOf(':') + 1);

/** -> [{ kind, pids, memory, age, root }]. net: who listens and who is connected; cwd: pid -> folder; temp: the system's temporary folder(s) */
export function left(rows, { net, cwd, temp, uid, servers = process.platform === 'darwin' }) {
  const kids = new Map(); for (const r of rows) kids.set(r.ppid, [...(kids.get(r.ppid) || []), r]); const tree = (r) => [r, ...(kids.get(r.pid) || []).flatMap(tree)];
  const inTemp = (d) => Boolean(d) && temp.some((t) => d.startsWith(`${t}/`)), out = [];
  for (const r of rows) {
    if (r.uid !== uid || r.ppid !== 1 || r.pid <= 1 || r.age < OLD) continue;
    const words = r.command.split(' --'), profile = words.find((w) => w.startsWith('user-data-dir='))?.slice(14), hidden = words.some((w) => w === 'headless' || w.startsWith('headless=') || w.startsWith('headless ')), isNode = path.basename(r.command.split(' ')[0]) === 'node';
    const all = tree(r), pids = new Set(all.map((x) => x.pid)), ports = new Set(net.filter((x) => x.listens && pids.has(x.pid)).map((x) => portOf(x.name)));
    const kind = profile && hidden && inTemp(profile) ? 'browser' : servers && isNode && ports.size && inTemp(cwd.get(r.pid)) ? 'server' : null; if (!kind) continue;
    if (all.some((x) => x.uid !== uid)) continue;
    if (net.some((x) => !x.listens && !pids.has(x.pid) && ports.has(portOf(x.name.split('->')[1])))) continue;   // somebody uses it
    const folder = kind === 'browser' ? profile : cwd.get(r.pid); if (rows.some((x) => !pids.has(x.pid) && x.command.includes(folder))) continue;
    out.push({ kind, root: r, pids: all.map((x) => x.pid), memory: all.reduce((a, x) => a + x.memory, 0), age: r.age });
  }
  return out;
}
export async function look() {
  const [ps, tcp] = await Promise.all([run('ps', ['-axo', 'pid=,ppid=,uid=,rss=,etime=,lstart=,command=']), run('lsof', ['-nP', '-iTCP', '-Fpn'])]); if (!ps || tcp === null) return [];   // who is connected is not known: nothing is called abandoned
  const rows = rowsOf(ps), uid = process.getuid(), mine = rows.filter((r) => r.uid === uid && r.ppid === 1 && r.age >= OLD).map((r) => r.pid), cwd = new Map(); if (!mine.length) return [];
  let pid = 0; for (const l of String(await run('lsof', ['-a', '-d', 'cwd', '-Fpn', '-p', mine.join(',')]) || '').split('\n')) { if (l[0] === 'p') pid = Number(l.slice(1)); else if (l[0] === 'n') cwd.set(pid, l.slice(1)); }
  const t = os.tmpdir().replace(/\/+$/, ''); return left(rows, { net: netOf(tcp), cwd, uid, temp: [...new Set([t, fs.realpathSync(t)])] });   // regex-ok: a path's end
}
/** look twice, and end what was abandoned both times. -> [{ kind, programs, memory }] */
export async function clear({ see = look, end = (pid) => process.kill(pid, 'SIGTERM') } = {}) {
  const first = new Map((await see()).map((x) => [`${x.root.pid} ${x.root.started}`, x])); if (!first.size) return []; const out = [];
  for (const x of await see()) if (first.has(`${x.root.pid} ${x.root.started}`)) try { end(x.root.pid); out.push({ kind: x.kind, programs: x.pids.length, memory: x.memory, age: x.age }); } catch { /* it ended */ }
  return out;
}
/** once in EVERY, by whoever comes by */
export async function nowAndThen(dir, { now = Date.now, how = clear } = {}) {
  const f = path.join(dir, 'left.jsonl'); try { if (now() - fs.statSync(f).mtimeMs < EVERY) return null; } catch { /* the first time */ }
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); fs.appendFileSync(f, '', { mode: 0o600 }); fs.utimesSync(f, now() / 1000, now() / 1000); const done = await how();
  for (const x of done) fs.appendFileSync(f, `${JSON.stringify({ t: now(), ...x })}\n`); return done;
}
