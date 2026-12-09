import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/games/gulu-sand-island/rescue.js';

test('a bridge gates the trip, the partner returns home, and restart is fresh', () => {
  const game = globalThis.makeRescue();
  game.go(); game.tick(1);
  assert.equal(game.phase, 'gap');
  assert.equal(game.x, 83);
  game.place(); game.place(); game.go(); game.tick(3);
  assert.equal(game.phase, 'home');
  assert.equal(game.x, 304);
  game.go(); game.tick(3); game.place();
  assert.equal(game.phase, 'done');
  assert.equal(game.x, 70);
  assert.equal(globalThis.makeRescue().phase, 'gap');
});
