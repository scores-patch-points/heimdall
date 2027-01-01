import test from 'node:test'; import assert from 'node:assert/strict'; import { makeLineShare } from '../line-share.mjs'; import { beatsShuffleNull as beats, mulberry32 } from './commons-dmd.mjs';
/** a line: a look takes `clear` ms, and `extra` more when it meets a piece of ours; pieces of 1 s, looks every 100 ms, with some noise */
function line({ clear = 20, extra = 0, here = true, frame = 0, seed = 1 } = {}) {
  const R = mulberry32(seed), o = { clear, extra, here }, l = makeLineShare({ beats, someone: () => o.here, frame: () => frame }), look = (ours) => l.heard('a', o.clear * (1 + 0.3 * R()) + (ours ? o.extra * (0.5 + R()) : 0), ours);
  for (let i = 0; i < 30; i++) look(false);
  const pieces = (n) => { const S = []; for (let i = 0; i < n; i++) { l.began(); for (let j = 0; j < 10; j++) look(true); const rest = l.ended(1000, 0.8); for (let j = 0; j < Math.floor(rest / 100); j++) look(false); S.push(l.how().share); } return S; };
  return { l, o, pieces };
}
test('nothing heard: the share it was given stands', () => { const l = makeLineShare({ beats, someone: () => true }); l.began(); assert.equal(l.ended(1000, 0.8), 250); });
test('our pieces make no difference to the person: nothing is given up', () => { for (let seed = 1; seed < 9; seed++) { const S = line({ seed }).pieces(30); assert.ok(S.filter((s) => s === 0.8).length >= 27, S.join()); } });
test('they do: it gives way, as far as that helps and no further, and never stands still', () => { const S = line({ extra: 500 }).pieces(60); assert.ok(S.at(-1) <= 0.4 && S.at(-1) >= 0.05, S.join()); assert.equal(S.at(-1), S.at(-10), 'and comes to rest'); });
test('nobody there: it does not give way to itself, and rests not at all', () => { const a = line({ extra: 500, here: false }); assert.deepEqual([...new Set(a.pieces(20))], [1]); a.l.began(); assert.equal(a.l.ended(1000, 0.8), 0); });
test('it was felt and is no more: the share comes back', () => { const a = line({ extra: 500 }); assert.ok(a.pieces(20).at(-1) < 0.8); a.o.extra = 0; assert.equal(a.pieces(60).at(-1), 0.8); });
test('a difference within one frame of the screen is none', () => { const S = line({ clear: 5, extra: 5, frame: 1000 / 60 }).pieces(30); assert.equal(S.at(-1), 0.8); assert.ok(line({ clear: 5, extra: 5 }).pieces(30).at(-1) < 0.8, 'without a screen it is one'); });
test('others on the line, and nobody here: the looks get worse with nothing of ours moving, and it gives way; they go, and it stops', () => {
  const a = line({ extra: 300, here: false }); a.pieces(3); a.o.clear = 400; for (let i = 0; i < 40; i++) a.l.heard('a', 400 + i % 9, false); a.pieces(1); assert.ok(a.l.how().share < 1); for (let i = 0; i < 80; i++) a.l.heard('a', 20 + i % 5, false); a.o.clear = 20; a.pieces(1); assert.equal(a.l.how().share, 1);
});
