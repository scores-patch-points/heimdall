// left.mjs: what would show it wrong: it ends something a person, a running script or another program still uses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { left, rowsOf, netOf, clear, look, nowAndThen, OLD } from '../left.mjs';
const T = '/var/folders/x/T', row = (pid, ppid, command, more = {}) => ({ pid, ppid, uid: 5, memory: 100, age: 2 * OLD, started: 'then', command, ...more });
const browser = `/x/Google Chrome --headless=new --user-data-dir=${T}/mesh-1/phone --no-first-run`, say = (rows, o = {}) => left(rows, { net: [], cwd: new Map(), temp: [T], uid: 5, servers: true, ...o }).map((x) => [x.kind, ...x.pids]);
test('an abandoned hidden browser goes, with all its parts counted; nothing else that only looks like it', () => {
  assert.deepEqual(say([row(10, 1, browser), row(11, 10, 'helper')]), [['browser', 10, 11]]);
  for (const [why, r] of [['its script still runs', row(10, 7, browser)], ['young', row(10, 1, browser, { age: OLD - 1 })], ['another person\'s', row(10, 1, browser, { uid: 6 })], ['a window', row(10, 1, browser.replace(' --headless=new', ''))], ['a real profile', row(10, 1, browser.replace(T, '/somewhere/Library'))]]) assert.deepEqual(say([r]), [], why);
});
test('not while somebody is connected to it, or names its folder', () => {
  const net = netOf('p10\nn127.0.0.1:9222\np77\nn127.0.0.1:5000->127.0.0.1:9222\n'); assert.deepEqual(say([row(10, 1, browser)], { net }), []); assert.deepEqual(say([row(10, 1, browser)], { net: net.slice(0, 1) }), [['browser', 10]]);
  assert.deepEqual(say([row(10, 1, browser), row(20, 3, `node drive.mjs ${T}/mesh-1/phone`)]), []);
});
test('a server at work in the throwaway folder goes; one elsewhere, or a job that serves nobody and may be wanted, stays', () => {
  const net = netOf('p10\nn127.0.0.1:8000\n'), s = [row(10, 1, '/opt/bin/node serve.mjs 8000')]; assert.deepEqual(say(s, { net, cwd: new Map([[10, `${T}/home/app`]]) }), [['server', 10]]);
  assert.deepEqual(say(s, { net, cwd: new Map([[10, '/private/tmp/claude-501/work']]) }), []); assert.deepEqual(say(s, { cwd: new Map([[10, `${T}/home/app`]]) }), []);
});
test('it looks twice: one that was taken up again between, or whose number another program got, is not ended', async () => {
  const a = { kind: 'browser', root: row(10, 1, browser), pids: [10], memory: 1, age: 1 }, b = { ...a, root: { ...a.root, started: 'later' } }, ended = [], end = (p) => ended.push(p), seq = (...l) => async () => l.shift();
  assert.equal((await clear({ see: seq([a], []), end })).length, 0); assert.equal((await clear({ see: seq([a], [b]), end })).length, 0); assert.equal((await clear({ see: seq([a], [a]), end })).length, 1); assert.deepEqual(ended, [10]);
});
test('once an hour, by one of them; ps is read as it prints', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'left-')); test.after(() => fs.rmSync(dir, { recursive: true, force: true })); let n = 0; const how = async () => { n++; return [{ kind: 'browser', programs: 2, memory: 3, age: 4 }]; };
  await nowAndThen(dir, { how }); assert.equal(await nowAndThen(dir, { how }), null); assert.equal(n, 1); await nowAndThen(dir, { how, now: () => Date.now() + 2 * 3600_000 }); assert.equal(n, 2);
  const [r] = rowsOf('  10     1   501  2048 01-02:03:04 Fri Jan  1 01:02:03 2027     /x/Google Chrome --a b\n'); assert.deepEqual([r.pid, r.ppid, r.memory, r.age, r.command], [10, 1, 2048 * 1024, 93784, '/x/Google Chrome --a b']);
});
test('on this computer: a program with a living parent is never among them', { skip: process.platform === 'win32' }, async () => { const c = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 20000)'], { stdio: 'ignore' }); try { assert.ok(!(await look()).some((x) => x.pids.includes(c.pid) || x.pids.includes(process.pid))); } finally { c.kill(); } });
