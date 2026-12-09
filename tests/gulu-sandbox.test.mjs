import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/games/gulu-sand-island/physics.js';
const P = globalThis.QuicksandPhysics;
const run = (w,n) => { for(let i=0;i<n;i++) P.step(w,0.05); };
test('walking clamps edge targets, accepts redirection, and stops exactly', () => {
  const w=P.createWorld();
  assert.equal(w.cells.length,1296);
  P.setDestination(w,35.99,0.01); run(w,1);
  assert.ok(w.player.x>3.5 && w.player.x<4);
  P.setDestination(w,0.02,35.99); run(w,400);
  assert.equal(w.player.destination,null);
  assert.equal(w.player.x,0.35); assert.equal(w.player.z,35.65);
});
test('manual control and respawn cancel the flag, even on viscous ground', () => {
  const w=P.createWorld(); P.setDestination(w,20,8);
  P.step(w,.05,{x:1,z:0}); assert.equal(w.player.destination,null);
  P.paint(w,12,3.5,6,'chocolate'); P.setDestination(w,22,3.5);
  run(w,210);
  assert.ok(w.player.respawns>0); assert.equal(w.player.destination,null);
  assert.equal(w.player.x,3.5);
});
