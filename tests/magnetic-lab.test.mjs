import test from 'node:test';
import assert from 'node:assert/strict';
import {validScene, solveCircuit} from '../lib/circuit.ts';
import {experiment, magneticField} from '../lib/magnetic-lab.ts';

test('all four editable experiments are valid', () => {
  for (const name of ['lamp','fan','magnet','coil']) assert.ok(validScene(experiment(name)));
});
test('coil field follows actual signed current and disappears when opened', () => {
  const scene = experiment('coil');
  const coil = scene.parts.find(p => p.kind === 'coil');
  const sw = scene.parts.find(p => p.kind === 'switch');
  const sample = {x:coil.x+150,y:coil.y};
  const measure = () => magneticField(scene.parts,solveCircuit(scene).currents,sample).x;
  assert.equal(measure(),0);
  sw.closed = true;
  const forward = measure();
  assert.ok(Math.abs(forward)>0);
  for (const wire of scene.wires) for (const end of ['a','b']) {
    if(wire[end].startsWith(coil.id+':')) wire[end] = coil.id+':'+(wire[end].endsWith(':0')?'1':'0');
  }
  assert.ok(Math.abs(forward+measure())<1e-8);
});
test('rotating the permanent magnet by 180 degrees reverses its field', () => {
  const scene = experiment('magnet');
  const magnet = scene.parts.find(p=>p.kind==='magnet');
  const sample = {x:magnet.x+180,y:magnet.y};
  const first=magneticField(scene.parts,{},sample).x;
  magnet.rotation=180;
  assert.ok(first>0);
  assert.ok(Math.abs(first+magneticField(scene.parts,{},sample).x)<1e-8);
});
