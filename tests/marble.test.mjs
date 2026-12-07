import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const scope = vm.createContext({});
vm.runInContext(
  fs.readFileSync(
    new URL('../public/games/marble-workshop/physics.js', import.meta.url),
    'utf8',
  ),
  scope,
);
const M = scope.Marble;

test('六关参考解法在不同帧率下都能满足真实通关条件', () => {
  for (let index = 0; index < M.LEVELS.length; index++) {
    const l = M.LEVELS[index],
      scene = [...l.scene, ...l.solution];
    M.validate({ version: 1, parts: scene });
    for (const fps of [30, 60, 120]) {
      const b = M.ball(scene);
      for (let i = 0; i < fps * 30 && !b.won && !b.lost; i++)
        M.tick(b, scene, 1 / fps);
      assert.ok(M.completed(index, b), `${l.name} @ ${fps}fps`);
    }
  }
});
test('连接吸附只接受轨道外部接口，支持旋转并返回最近偏移', () => {
  const a = { id: 1, type: 'slope', x: 100, y: 100, angle: 0 };
  const b = { id: 2, type: 'slope', x: 245, y: 140, angle: 0 };
  const c = M.connection(b, [a, b]);
  assert.equal(c.distance, 5);
  assert.equal(c.dx, -5);
  const curve = { id: 3, type: 'curve', x: 500, y: 200, angle: Math.PI / 2 };
  assert.equal(M.endpoints(curve).length, 2);
  assert.ok(Math.abs(M.endpoints(curve)[0].x - 532) < 0.001);
  assert.equal(M.endpoints({ id: 4, type: 'funnel', x: 0, y: 0 }).length, 0);
  assert.equal(M.connection(b, [b]), null);
});
test('斜坡让弹珠向下滚动，所有坐标保持有限', () => {
  const scene = [
    { id: 1, type: 'spawn', x: 500, y: 70, angle: 0 },
    { id: 2, type: 'slope', x: 500, y: 180, angle: 0 },
  ];
  const b = M.ball(scene);
  for (let i = 0; i < 90; i++) M.tick(b, scene, 1 / 120);
  assert.ok(b.x > 500);
  assert.ok(b.vx > 0);
  assert.ok(Number.isFinite(b.y));
});
test('弹簧将落下的弹珠向上弹起', () => {
  const scene = [
    { id: 1, type: 'spawn', x: 500, y: 100, angle: 0 },
    { id: 2, type: 'spring', x: 500, y: 220, angle: 0 },
  ];
  const b = M.ball(scene);
  let bounced = false;
  for (let i = 0; i < 200; i++) {
    M.tick(b, scene, 1 / 120);
    if (b.vy < -200) bounced = true;
  }
  assert.ok(bounced);
});
test('杯子接住小球，铃铛只记录一次', () => {
  const scene = [
    { id: 1, type: 'spawn', x: 500, y: 100, angle: 0 },
    { id: 2, type: 'bell', x: 500, y: 170, angle: 0 },
    { id: 3, type: 'cup', x: 500, y: 300, angle: 0 },
  ];
  const b = M.ball(scene);
  for (let i = 0; i < 400; i++) M.tick(b, scene, 1 / 120);
  assert.equal(b.won, true);
  assert.equal(b.rung.length, 1);
});
test('出界与长时间停留均能结束运行', () => {
  const b = M.ball([]);
  for (let i = 0; i < 500; i++) M.tick(b, [], 1 / 60);
  assert.equal(b.lost, true);
});
test('作品导入验证边界、类型、重复 id 和起终点', () => {
  const data = { version: 1, parts: M.demo() };
  assert.equal(M.validate(data).length, 8);
  assert.throws(() =>
    M.validate({
      version: 1,
      parts: [{ id: 1, type: 'script', x: 0, y: 0, angle: 0 }],
    }),
  );
  assert.throws(() =>
    M.validate({ ...data, parts: [...data.parts, data.parts[0]] }),
  );
  assert.throws(() =>
    M.validate({
      ...data,
      parts: data.parts.map((p, i) => (i ? p : { ...p, x: Infinity })),
    }),
  );
  assert.throws(() => M.validate({ ...data, parts: [] }));
});
test('九种零件与六个挑战完整，每个挑战文件符合场景约束', () => {
  assert.equal(Object.keys(M.TYPES).length, 9);
  assert.equal(M.LEVELS.length, 6);
  for (const l of M.LEVELS) {
    assert.ok(M.validate({ version: 1, parts: l.scene }));
    for (const type of l.stock) assert.ok(M.TYPES[type]);
  }
});
test('普通弹簧不会增加能量，低处落球不会反弹到起点上方', () => {
  for (const fps of [30, 60, 120])
    for (const drop of [30, 100, 250]) {
      const scene = [
        { id: 1, type: 'spawn', x: 500, y: 400 - drop, angle: 0 },
        { id: 2, type: 'spring', x: 500, y: 400, angle: 0 },
      ];
      const b = M.ball(scene);
      let hit = false,
        apex = Infinity;
      for (let i = 0; i < fps * 8; i++) {
        M.tick(b, scene, 1 / fps);
        if (b.springs.length) hit = true;
        if (hit) apex = Math.min(apex, b.y);
      }
      assert.ok(hit);
      assert.ok(
        apex > 400 - drop,
        `普通弹簧 ${fps}fps 落差${drop}，最高点${apex}`,
      );
      assert.equal(b.launchers.length, 0);
    }
});
test('弹射器主动加速，可从低处弹得比起点更高', () => {
  const scene = [
    { id: 1, type: 'spawn', x: 500, y: 370, angle: 0 },
    { id: 2, type: 'launcher', x: 500, y: 400, angle: 0 },
  ];
  const b = M.ball(scene);
  let apex = Infinity;
  for (let i = 0; i < 360; i++) {
    M.tick(b, scene, 1 / 120);
    if (b.launchers.length) apex = Math.min(apex, b.y);
  }
  assert.ok(apex < 300);
  assert.equal(b.springs.length, 0);
  assert.equal(b.launchers.length, 1);
});
test('旧版有动力弹簧迁移为弹射器，新版普通弹簧保留类型', () => {
  const parts = [
    ...M.demo(),
    { id: 20, type: 'spring', x: 500, y: 500, angle: 0 },
  ];
  assert.equal(M.validate({ version: 1, parts }).at(-1).type, 'launcher');
  assert.equal(M.validate({ version: 2, parts }).at(-1).type, 'spring');
  assert.throws(() => M.validate({ version: 3, parts }));
});
test('首次打开的示例轨道可以敲铃并到家', () => {
  const scene = M.demo(),
    b = M.ball(scene);
  for (let i = 0; i < 3600 && !b.won && !b.lost; i++) M.tick(b, scene, 1 / 120);
  assert.equal(b.won, true);
  assert.equal(b.rung.length, 1);
});
