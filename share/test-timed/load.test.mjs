// load.mjs: what would show it wrong: everything starting at once; a line that never moves; someone let in before their turn; more started when the person already feels it; a dead program holding a place; a command's words kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makeLoad, memoryTight, noticed, gapOf, whatOf, LEARNED } from '../load.mjs';

const ends = []; test.after(() => { for (const d of ends) fs.rmSync(d, { recursive: true, force: true }); });
const temp = () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'load-')); ends.push(d); return d; }, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), wait = () => sleep(5);
const usual = (dir, l) => { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'calm.json'), JSON.stringify(l.map((x) => [0, x]))); }, calm = Array.from({ length: 40 }, (_, i) => 30 + i / 10);
test('a difference is what is slower than this device is by itself, and not known before it was timed', () => { assert.equal(noticed(99, calm.slice(0, LEARNED - 1)), null); assert.equal(noticed(33, calm), false); assert.equal(noticed(45, calm), true); });
test('it looks seldom when turns are long, often when they are short, and at little cost', () => { assert.ok(gapOf({ cost: 1, usual: 600_000 }) > gapOf({ cost: 1, usual: 10_000 })); assert.equal(gapOf({ cost: 50, usual: 1 }), 5000); });
const slow = (dir) => fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: Array(20).fill(60_000), by: {} }));   // everything is thought to take a minute
test('more start while nobody would notice, none when they would, one always; and of what is alike, the first first', async () => {
  const dir = temp(); usual(dir, calm); slow(dir); let feel = 31, on = 0, most = 0; const began = [];
  const one = async (i) => { const l = makeLoad({ dir, tight: () => false, sense: async () => feel, cores: 8, wait, busy: () => 0 }), done = await l.turn(`job${i}`); began.push(i); on++; most = Math.max(most, on); if (on >= 3) feel = 60; await sleep(120); on--; if (on < 3) feel = 31; done(); };
  const all = []; for (let i = 0; i < 9; i++) { all.push(one(i)); await sleep(3); } await Promise.all(all); assert.equal(most, 3); assert.deepEqual(began, [...Array(9).keys()]);
  feel = 99; const l = makeLoad({ dir, tight: () => false, sense: async () => feel, cores: 8, wait }); (await l.turn('x'))(); assert.deepEqual(l.show(), { running: [], line: [] });
});
test('before the device is known: a quarter of its processors, and one while it is crowded; it learns on a crowded day too, and quieter hours replace that', async () => {
  const fresh = (load) => makeLoad({ dir: temp(), tight: () => false, sense: async () => 30, cores: 8, busy: () => load }); assert.deepEqual([await fresh(0).room(1), await fresh(0).room(2), await fresh(30).room(0), await fresh(30).room(1)], [true, false, true, false]);
  const dir = temp(); let load = 30, ms = 90; const l = makeLoad({ dir, cores: 8, tight: () => false, sense: async () => ms, busy: () => load }); for (let i = 0; i < 30; i++) await l.room(1); assert.equal(await l.room(1), true, 'known by now, though never calm'); load = 1; ms = 30; for (let i = 0; i < 200; i++) await l.room(1); load = 30; ms = 90; assert.equal(await l.room(1), false, 'what a crowded hour was like is no longer usual');
});
test('THE POINT: nothing is stalled and nothing piles up: on a crowded device with a long one running, a short one starts soon, a long one in the end, and each that starts makes the next wait twice as long', async () => {
  const dir = temp(), o = { dir, tight: () => false, sense: async () => 99, cores: 2, wait, busy: () => 30 }; makeLoad(o); fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: Array(20).fill(100), by: { short: [40], long: [60_000] } }));
  const long = await makeLoad(o).turn('long'), t = performance.now(), ms = {}, ask = async (n) => { const d = await makeLoad(o).turn(n); ms[n] = performance.now() - t; return d; }, all = await Promise.all(['long 2', 'long 3', 'short'].map(ask));
  assert.ok(ms.short >= 75 && ms.short < 300, `short: ${ms.short} ms`); const [a, b] = [ms['long 2'], ms['long 3']].sort((x, y) => x - y); assert.ok(a >= 190 && a < 1200, `${a} ms`); assert.ok(b >= 1.7 * a && b < 2400, `${a} and ${b} ms`); for (const d of [long, ...all]) d();
});
test('many that begin in one minute are counted before the device shows it, and a job is told its share', async () => {
  const dir = temp(); usual(dir, calm); slow(dir); const l = makeLoad({ dir, tight: () => false, sense: async () => 31, cores: 8, wait, busy: () => 0 }), ends2 = []; for (let i = 0; i < 4; i++) ends2.push(await l.turn(`j${i}`)); assert.equal(await l.room(4), false, 'four of two processors each fill eight'); ends2.pop()(); assert.equal(await l.room(3), true); for (const d of ends2) d();
  const out = path.join(dir, 'share'), env = { ...process.env, HYPHAE_LOAD_DIR: dir, HYPHAE_TURN: '' }; delete env.HYPHAE_SHARE; await new Promise((r) => spawn(process.execPath, [fileURLToPath(new URL('../load.mjs', import.meta.url)), '--', `echo $HYPHAE_SHARE > ${out}`], { env, stdio: 'ignore' }).on('close', r)); assert.equal(Number(fs.readFileSync(out, 'utf8')), Math.max(1, Math.floor(os.cpus().length / 4)));
});
test('a look that died does not jam the line, and one from an older copy of this file still gets its turn', async () => {
  const dir = temp(), o = { dir, tight: () => false, sense: async () => 30, cores: 4, wait, live: (p) => p !== 7 }; makeLoad(o); fs.writeFileSync(path.join(dir, 'gate'), '7'); (await makeLoad(o).turn('a'))(); fs.writeFileSync(path.join(dir, 'gate'), ''); fs.utimesSync(path.join(dir, 'gate'), 1, 1); (await makeLoad(o).turn('a'))(); fs.writeFileSync(path.join(dir, 'gate'), `${process.pid}`); fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: [100], by: {} })); const t = performance.now(); (await makeLoad(o).turn('a'))(); assert.ok(performance.now() - t < 1500, 'nor one that hangs'); fs.rmSync(path.join(dir, 'gate')); slow(dir);
  const mine = `${String(Date.now() - 1000).padStart(14, '0')}-${process.pid}-older`; fs.writeFileSync(path.join(dir, 'line', mine), JSON.stringify({ what: 'x', since: Date.now() - 1000 })); let got = false; const p = makeLoad(o).turn('b').then((d) => { got = true; d(); }); await sleep(60); assert.equal(got, false); fs.rmSync(path.join(dir, 'line', mine)); await p;
});
test('a program that is gone holds no place, and only the program and its file are kept of a command', async () => {
  const dir = temp(), dead = new Set([7]), l = (pid) => makeLoad({ dir, pid, tight: () => false, sense: async () => 30, cores: 1, wait, live: (p) => !dead.has(p) }); dead.clear(); await l(7).turn('node a.mjs --password hunter2'); const files = fs.readdirSync(path.join(dir, 'running')); assert.equal(fs.readFileSync(path.join(dir, 'running', files[0]), 'utf8').includes('hunter2'), false);
  let got = false; const p = l(8).turn('y').then((d) => { got = true; return d; }); await sleep(60); assert.equal(got, false); dead.add(7); (await p)();
});
test('real programs: four at once on a quarter of this device, each ends as its command did, and one inside another does not wait for itself', async () => {
  const dir = temp(), log = path.join(dir, 'log'), me = fileURLToPath(new URL('../load.mjs', import.meta.url)), run = (cmd) => new Promise((r) => { const c = spawn(process.execPath, [me, '--', cmd], { env: { ...process.env, HYPHAE_LOAD_DIR: dir, HYPHAE_TURN: '' }, stdio: 'ignore' }); c.on('close', r); });
  const codes = await Promise.all([0, 3, 0, 5].map((c) => run(`echo + >> ${log}; sleep 0.5; echo - >> ${log}; exit ${c}`))); assert.deepEqual(codes, [0, 3, 0, 5]); let n = 0, most = 0; for (const x of fs.readFileSync(log, 'utf8').trim().split('\n')) { n += x === '+' ? 1 : -1; most = Math.max(most, n); } assert.ok(most <= Math.max(1, Math.floor(os.cpus().length / 4)), `${most}`);
  assert.equal(await run(`${process.execPath} ${me} -- 'exit 4'`), 4);
});
test('no word of a command that could be a password is kept', () => {
  for (const [c, w] of [['mysql -psecret db', 'mysql'], ['KEY=secret node --test a/b.test.mjs secret', 'node b.test.mjs'], ['cd /secret && npm test', 'npm'], ['nice -n 19 timeout 300 node a.mjs', 'node a.mjs'], ['"/my secret/x" y', 'a command'], ["sh -c 'secret.sh'", 'sh'], ['/usr/bin/python3 -m pytest secret', 'python3']]) assert.equal(whatOf(c), w);
});
test('for work that waits elsewhere: room for one more while nobody would notice, none while somebody waits in the line here or the device is crowded, and what runs holds a place all can see', async () => {
  const dir = temp(); usual(dir, calm); let feel = 31, still = true; const o = { dir, tight: () => false, sense: async () => feel, cores: 8, wait, busy: () => (still ? 0 : 30) }, l = makeLoad(o), look = async () => { l.spare(); await sleep(20); return l.spare(); };
  assert.equal(l.spare(), 0, 'nothing before it has looked'); await sleep(20); assert.equal(l.spare(), 1); let end; const run = l.placed({ name: 'run', v: 1, run: () => new Promise((r) => { end = r; }) }).run({}); assert.equal(l.spare() - 1, 0, 'one began: no more until it has looked again');
  assert.deepEqual(makeLoad(o).show().running.map((x) => x.what), ['run (from a device)']); assert.equal(await look(), 2); feel = 90; end('ok'); assert.equal(await run, 'ok'); assert.equal(makeLoad(o).show().running.length, 0);
  still = false; assert.equal(await look(), 0, 'crowded, though nothing of the line runs'); still = true; const other = l.begin('x'); assert.equal(await look(), 1, 'the person would notice another'); other();
  feel = 31; const held = await makeLoad({ ...o, cores: 1 }).turn('a'), waits = makeLoad({ ...o, cores: 1 }).turn('b'); await sleep(20); assert.equal(await look(), 0, 'the line here goes first'); held(); (await waits)();
});
test('NOT HELD UP: work from a device, with this one crowded all the time, waits no longer than one in the line would; with none for it, no such right is saved up', async () => {
  const dir = temp(); usual(dir, calm); const l = makeLoad({ dir, tight: () => false, sense: async () => 99, cores: 2, wait, busy: () => 30 }); fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: Array(20).fill(300), by: {} }));
  l.spare(false); await sleep(500); assert.equal(l.spare(false), 0); assert.equal(l.spare(true), 0); await sleep(100); assert.equal(l.spare(true), 0); const t = performance.now(); let got = 0; while (!(got = l.spare(true)) && performance.now() - t < 5000) await sleep(20); assert.equal(got, 1, 'one, whatever the load'); const end = l.begin('x'); assert.ok(l.spare(true) <= 1, 'and the next waits again'); end();
});
test('NOT HELD UP: a clock set back an hour while it waits', async () => {
  const dir = temp(); let back = 0; const o = { dir, tight: () => false, sense: async () => 99, cores: 2, wait, busy: () => 30, now: () => Date.now() - back }; makeLoad(o); fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: Array(20).fill(200), by: {} }));
  const held = await makeLoad(o).turn('a'), t = performance.now(), p = makeLoad(o).turn('b'); await sleep(50); back = 3600_000; (await p)(); assert.ok(performance.now() - t < 2500, `${performance.now() - t} ms`); held();
});
test('NOT LOST: where the line cannot be kept, the command runs all the same', async () => {
  const dir = temp(), file = path.join(dir, 'a-file'), out = path.join(dir, 'out'); fs.writeFileSync(file, ''); const me = fileURLToPath(new URL('../load.mjs', import.meta.url));
  const code = await new Promise((r) => spawn(process.execPath, [me, '--', `echo ran > ${out}; exit 3`], { env: { ...process.env, HYPHAE_LOAD_DIR: path.join(file, 'x'), HYPHAE_TURN: '' }, stdio: 'ignore' }).on('close', r)); assert.equal(code, 3); assert.equal(fs.readFileSync(out, 'utf8'), 'ran\n');
  const l = makeLoad({ dir: temp() }); assert.equal(await l.placed({ name: 'k', run: async () => 'ok' }).run(), 'ok');
});

test('SHORT OF MEMORY: nothing more starts beside what runs, one still runs when nothing does, and nobody waits for ever', async () => {
  const dir = temp(); let tight = true; const o = { dir, sense: async () => 30, cores: 8, wait, busy: () => 0, tight: () => tight }, l = makeLoad(o); usual(dir, calm); assert.equal(await l.room(0), true); assert.equal(await l.room(1), false); tight = false; assert.equal(await l.room(1), true);
  tight = true; fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: Array(20).fill(200), by: {} })); const held = await makeLoad(o).turn('a'), t = performance.now(), done = await makeLoad(o).turn('b'); assert.ok(performance.now() - t >= 150, 'it waited its patience'); const h = await l.how(); assert.deepEqual([h.tight, h.running.length, h.line.length], [true, 2, 0]); done(); held();
});
test('whether memory is short is the system\'s own word, and not known where it says nothing', () => {
  const mac = (v) => memoryTight({ platform: 'darwin', ask: () => v }), linux = (v) => memoryTight({ platform: 'linux', file: () => `some avg10=9.00 avg60=0\nfull avg10=${v} avg60=0\n` });
  assert.deepEqual([mac('1\n'), mac('2\n'), mac('4\n'), linux('0.00'), linux('1.20'), memoryTight({ platform: 'win32' }), memoryTight({ platform: 'darwin', ask: () => { throw new Error('no'); } })], [false, true, true, false, true, null, null]);
});
test('a reply somebody waits for goes first: nothing new starts beside it, one that has waited its patience still does, and a program that is gone holds nobody', async () => {
  const dir = temp(); usual(dir, calm); const o = { dir, sense: async () => 30, cores: 8, wait, busy: () => 0 }, l = makeLoad(o);
  assert.equal(await l.room(0), true); const done = l.first(); assert.equal(await l.room(0), false);
  slow(dir); let began = false; const t = makeLoad(o).turn('job').then((d) => { began = true; return d; }); await sleep(150); assert.equal(began, false); done(); (await t)(); assert.equal(began, true);
  fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ all: Array(20).fill(100), by: {} })); const again = l.first(), at = performance.now(); (await makeLoad(o).turn('patient'))(); assert.ok(performance.now() - at >= 90 && performance.now() - at < 3000); again();
  makeLoad({ ...o, pid: 999_999_999 }).first(); assert.equal(l.replying(), false);
});
