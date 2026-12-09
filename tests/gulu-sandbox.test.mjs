import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/games/gulu-sand-island/physics.js';
const P = globalThis.QuicksandPhysics;

test('paired walkers depart together and respond to their own lane material', () => {
  const world = P.createWorld();
  for (const [z, material] of [
    [9, 'chocolate'],
    [13, 'ketchup'],
  ])
    P.paint(world, 9, z, 2, material);
  assert.ok(P.spawnPair(world, { x: 9, z: 9 }, { x: 9, z: 13 }));
  for (let i = 0; i < 20; i++) P.step(world, 0.05);
  const [a, b] = world.clones;
  assert.equal(a.z, 9);
  assert.equal(b.z, 13);
  assert.ok(b.x > a.x && a.x > 9 && b.depth > a.depth);
});
test('pair placement is atomic near the limit and outside the board', () => {
  const world = P.createWorld(),
    start = { x: 12, z: 8 };
  assert.equal(P.spawnPair(world, start, { x: 28, z: 9 }), false);
  assert.equal(world.clones.length, 0);
  for (let i = 0; i < P.MAX_CLONES - 1; i++) P.spawnClone(world, 9, 10);
  assert.equal(P.spawnPair(world, start, start), false);
  assert.equal(world.clones.length, P.MAX_CLONES - 1);
});
