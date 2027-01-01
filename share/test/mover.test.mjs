import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMover, readThrough } from '../mover.mjs';

const place = (m = new Map()) => ({ m, get: async (id) => m.get(id) || null, put: async (id, b) => { m.set(id, Uint8Array.from(b)); }, cut: async (id) => { m.delete(id); } });
const setup = (room = 25) => { const slow = place(new Map(['a', 'b', 'c'].map((k, i) => [k, new Uint8Array(10).fill(i + 1)]))), fast = place(); return { slow, fast, m: makeMover({ slow: { seek: 1, rate: 10 }, fast: { seek: 0, rate: 1000 }, room, h: 100 }) }; };

test('a read is kept on the fast place; the often read outlasts the once read; originals stay', async () => {
  const { slow, fast, m } = setup();
  for (const [t, id] of ['a', 'a', 'a', 'b', 'c'].entries()) assert.equal((await readThrough(m, { slow, fast }, id, 10, t))[0], 'abc'.indexOf(id) + 1);
  assert.ok(fast.m.has('a'));
  assert.equal(fast.m.size, 2);
  assert.ok(m.used <= 25);
  assert.equal(slow.m.size, 3);
});

test('a fast place that garbles or refuses never changes what is read', async () => {
  const { slow, fast, m } = setup();
  await readThrough(m, { slow, fast }, 'a', 10, 0);
  fast.m.set('a', new Uint8Array(3));
  assert.deepEqual(await readThrough(m, { slow, fast }, 'a', 10, 1), slow.m.get('a'));
  fast.put = async (id) => { fast.m.set(id, new Uint8Array(10)); };
  assert.deepEqual(await readThrough(m, { slow, fast }, 'b', 10, 2), slow.m.get('b'));
  assert.equal(m.held.has('b'), false);
  assert.equal(fast.m.has('b'), false);
});
