import test from 'node:test';
import assert from 'node:assert/strict';
import '../public/games/quicksand-simulator/physics.js';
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

test('each successful placement draws one independent role and leaves the player alone', () => {
  const ids = Object.keys(P.ROLES);
  let draws = 0;
  const w = P.createWorld(() => ((draws++ % ids.length) + 0.5) / ids.length);
  assert.equal(P.spawnClone(w,-1,3),null);
  for (let i=0;i<P.MAX_CLONES;i++) P.spawnClone(w,8,8);
  assert.equal(P.spawnClone(w,8,8),null);
  assert.equal(draws,P.MAX_CLONES);
  assert.deepEqual(w.clones.map(a=>a.role),Array.from({length:P.MAX_CLONES},(_,i)=>ids[i%8]));
  assert.equal(w.player.role,'boy');
});

test('companions cover role-specific distances on one path, retaining the same material drag', () => {
  const roles=Object.entries(P.ROLES);
  for (const [i,[id,[,speed]]] of roles.entries()) {
    for (const material of [null,'chocolate']) {
      const w=P.createWorld(()=>(i+0.5)/roles.length);
      const buddy=P.spawnClone(w,12,12);
      if (material) P.paint(w,12,12,4,material);
      Object.assign(buddy,{turn:10,dx:1,dz:0});
      P.step(w,.05,{x:1,z:0});
      const drag = material ? P.MATERIALS[material].viscosity : 1;
      assert.equal(buddy.role,id);
      assert.ok(Math.abs(buddy.x-12-1.7*speed*.05*drag)<1e-9);
      assert.ok(Math.abs(w.player.x-3.5-3.7*.05)<1e-9);
    }
  }
  assert.ok(P.ROLES.dog[1]/P.ROLES.elder[1]>3.8);
});
