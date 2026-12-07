(function (root) {
  'use strict';
  const W = 1100,
    H = 650,
    R = 9;
  const TYPES = {
    straight: {
      name: '直轨',
      icon: '━',
      color: '#57a6b2',
      points: [
        [-70, 0],
        [70, 0],
      ],
    },
    slope: {
      name: '坡道',
      icon: '╲',
      color: '#559bad',
      points: [
        [-70, -20],
        [70, 20],
      ],
    },
    curve: {
      name: '弯轨',
      icon: '╰',
      color: '#82b5a0',
      points: [
        [-70, -32],
        [-50, -12],
        [-25, 5],
        [0, 17],
        [35, 24],
        [70, 25],
      ],
    },
    funnel: {
      name: '漏斗',
      icon: '▽',
      color: '#ddaa59',
      segments: [
        [
          [-65, -35],
          [-14, 22],
        ],
        [
          [65, -35],
          [14, 22],
        ],
      ],
    },
    spring: {
      name: '普通弹簧',
      description: '被动反弹，越弹越低',
      icon: '↟',
      color: '#ca8091',
      points: [
        [-35, 0],
        [35, 0],
      ],
    },
    launcher: {
      name: '弹射器',
      description: '主动加速，可以弹得更高',
      icon: '⇈',
      color: '#d8874e',
      points: [
        [-35, 0],
        [35, 0],
      ],
    },
    bell: { name: '铃铛', icon: '♧', color: '#e4b442' },
    spawn: { name: '放球器', icon: '●', color: '#de815d' },
    cup: {
      name: '终点杯',
      icon: '∪',
      color: '#79a28a',
      segments: [
        [
          [-36, -25],
          [-30, 30],
        ],
        [
          [30, 30],
          [36, -25],
        ],
        [
          [-30, 30],
          [30, 30],
        ],
      ],
    },
  };
  const rotate = (x, y, a) => ({
    x: x * Math.cos(a) - y * Math.sin(a),
    y: x * Math.sin(a) + y * Math.cos(a),
  });
  function segments(p) {
    const t = TYPES[p.type];
    const lines = t.segments || (t.points ? [t.points] : []);
    return lines.flatMap((line) =>
      line.slice(1).map((b, i) =>
        [line[i], b].map(([x, y]) => {
          const q = rotate(x, y, p.angle || 0);
          return { x: p.x + q.x, y: p.y + q.y };
        }),
      ),
    );
  }
  function ball(scene) {
    const p = scene.find((p) => p.type === 'spawn') || { x: 160, y: 80 };
    return {
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      elapsed: 0,
      won: false,
      lost: false,
      rung: [],
      springs: [],
      launchers: [],
      events: [],
    };
  }
  function tick(b, scene, dt) {
    if (b.won || b.lost) return;
    const steps = Math.ceil(Math.min(dt, 0.05) / 0.004),
      h = Math.min(dt, 0.05) / steps;
    b.events = [];
    for (let n = 0; n < steps; n++) {
      b.elapsed += h;
      b.vy += 520 * h;
      b.x += b.vx * h;
      b.y += b.vy * h;
      for (const p of scene) {
        if (
          p.type === 'bell' &&
          Math.hypot(b.x - p.x, b.y - p.y) < 28 &&
          !b.rung.includes(p.id)
        ) {
          b.rung.push(p.id);
          b.events.push('bell');
        }
        if (p.type === 'cup') {
          const q = rotate(b.x - p.x, b.y - p.y, -(p.angle || 0));
          if (Math.abs(q.x) < 21 && q.y > 0 && q.y < 23) {
            b.won = true;
            b.events.push('win');
            return;
          }
        }
        for (const [a, c] of segments(p)) {
          const dx = c.x - a.x,
            dy = c.y - a.y,
            len2 = dx * dx + dy * dy;
          const t = Math.max(
            0,
            Math.min(1, ((b.x - a.x) * dx + (b.y - a.y) * dy) / len2),
          );
          const x = a.x + t * dx,
            y = a.y + t * dy,
            d = Math.hypot(b.x - x, b.y - y),
            radius = R + 4;
          if (d >= radius) continue;
          const nx = d > 0.0001 ? (b.x - x) / d : 0,
            ny = d > 0.0001 ? (b.y - y) / d : -1;
          b.x = x + nx * radius;
          b.y = y + ny * radius;
          const v = b.vx * nx + b.vy * ny;
          if (v < 0) {
            const bounce =
              p.type === 'launcher' && ny < -0.4
                ? Math.max(430, -v * 0.9)
                : p.type === 'spring' && ny < -0.4
                  ? -v * 0.9
                  : -v * 0.08;
            b.vx += (bounce - v) * nx;
            b.vy += (bounce - v) * ny;
            if (p.type === 'spring' && ny < -0.4) {
              b.events.push('spring');
              if (!b.springs.includes(p.id)) b.springs.push(p.id);
            }
            if (p.type === 'launcher' && ny < -0.4) {
              b.events.push('launcher');
              if (!b.launchers.includes(p.id)) b.launchers.push(p.id);
            }
          }
          b.vx *= 0.9995;
        }
      }
      if (b.y > H + 50 || b.x < -80 || b.x > W + 80 || b.elapsed > 30) {
        b.lost = true;
        b.events.push('lost');
        return;
      }
    }
  }
  const part = (id, type, x, y, angle = 0) => ({ id, type, x, y, angle });
  function demo() {
    return [
      part(1, 'spawn', 210, 75),
      part(2, 'slope', 250, 160),
      part(3, 'slope', 390, 200),
      part(4, 'slope', 530, 240),
      part(5, 'slope', 670, 280),
      part(6, 'bell', 500, 218),
      part(7, 'funnel', 835, 362),
      part(8, 'cup', 835, 460),
    ];
  }
  const LEVELS = [
    {
      name: '滚回家',
      hint: '把坡道接到起点下方，让小球滚进杯子。',
      stock: ['slope'],
      scene: [part(1, 'spawn', 410, 150), part(2, 'cup', 530, 360)],
      fixed: [1, 2],
      solution: [part(10, 'slope', 420, 260)],
      clues: [
        '先看看小球会直直落到哪里。',
        '把一块坡道放在起点下方，让它朝杯子方向倾斜。',
      ],
    },
    {
      name: '跨过小河',
      hint: '用几块坡道连接两岸，跨过蓝色小河。',
      stock: ['straight', 'slope', 'curve'],
      scene: [
        part(1, 'spawn', 220, 100),
        part(2, 'slope', 250, 180),
        part(3, 'cup', 780, 490),
      ],
      fixed: [1, 2, 3],
      solution: [
        part(10, 'slope', 390, 220),
        part(11, 'slope', 530, 260),
        part(12, 'slope', 620, 300, Math.PI / 12),
      ],
      clues: [
        '沿着现有坡道继续向右搭。',
        '最后一块坡道稍微转一下，让小球朝杯口落下。',
      ],
    },
    {
      name: '叮叮当',
      hint: '经过两只铃铛，再落进杯子，就完成啦。',
      stock: ['slope', 'curve', 'funnel'],
      scene: [
        part(1, 'spawn', 210, 75),
        part(2, 'bell', 360, 180),
        part(3, 'bell', 610, 260),
        part(4, 'cup', 840, 450),
      ],
      fixed: [1, 2, 3, 4],
      bells: 2,
      solution: [
        part(10, 'slope', 250, 160),
        part(11, 'slope', 390, 200),
        part(12, 'slope', 530, 240),
        part(13, 'slope', 670, 280),
        part(14, 'funnel', 835, 362),
      ],
      clues: [
        '铃铛不用接住球，经过它身边就会响。',
        '用连续的坡道经过两只铃铛，再用漏斗接住小球。',
      ],
    },
    {
      name: '跳起来',
      hint: '用弹射器给小球增加动力，把它送进高处的杯子。',
      stock: ['spring', 'launcher', 'slope', 'funnel', 'curve'],
      scene: [part(1, 'spawn', 300, 100), part(2, 'cup', 470, 260)],
      fixed: [1, 2],
      launcher: true,
      solution: [part(10, 'launcher', 280, 290, Math.PI / 6)],
      clues: [
        '先在起点下面接住落下的小球。',
        '把弹射器朝右转两次，小球就会向右上方弹起；普通弹簧不会额外加速。',
      ],
    },
    {
      name: '接住啦',
      hint: '漏斗能接住偏一点的小球，试着把它对准杯子。',
      stock: ['funnel', 'slope', 'curve'],
      scene: [
        part(1, 'spawn', 260, 70),
        part(2, 'slope', 300, 170),
        part(3, 'cup', 640, 480),
      ],
      fixed: [1, 2, 3],
      solution: [part(10, 'slope', 400, 210), part(11, 'funnel', 640, 380)],
      clues: [
        '让小球先沿坡道向右滚。',
        '把漏斗放在杯子上面，接住从左边飞来的小球。',
      ],
    },
    {
      name: '我的游乐园',
      hint: '组合坡道、铃铛和漏斗，让小球响铃后回家。',
      stock: [
        'straight',
        'slope',
        'curve',
        'funnel',
        'spring',
        'launcher',
        'bell',
      ],
      scene: [part(1, 'spawn', 210, 75), part(2, 'cup', 850, 490)],
      fixed: [1, 2],
      bells: 1,
      solution: [
        part(10, 'slope', 250, 160),
        part(11, 'slope', 390, 200),
        part(12, 'slope', 530, 240),
        part(13, 'slope', 670, 280),
        part(14, 'funnel', 835, 362),
        part(15, 'bell', 500, 218),
      ],
      clues: [
        '先搭一条朝右下方走的长轨道。',
        '在轨道旁放铃铛，在终点杯上方放漏斗。',
      ],
    },
  ];
  // Only the two outer ends of continuous tracks are connectors.
  // Funnel mouths, spring pads and intermediate curve vertices are not sockets.
  function endpoints(p) {
    if (!['straight', 'slope', 'curve'].includes(p.type)) return [];
    const points = TYPES[p.type].points;
    return [points[0], points[points.length - 1]].map(([x, y]) => {
      const q = rotate(x, y, p.angle || 0);
      return { x: p.x + q.x, y: p.y + q.y };
    });
  }
  function connection(p, scene, threshold = 19) {
    let best = null;
    for (const a of endpoints(p))
      for (const other of scene) {
        if (other.id === p.id) continue;
        for (const b of endpoints(other)) {
          const distance = Math.hypot(a.x - b.x, a.y - b.y);
          if (distance < threshold && (!best || distance < best.distance))
            best = {
              a,
              b,
              distance,
              otherId: other.id,
              dx: b.x - a.x,
              dy: b.y - a.y,
            };
        }
      }
    return best;
  }
  function completed(index, b) {
    const l = LEVELS[index];
    return (
      !!b?.won &&
      (!l ||
        (b.rung.length >= (l.bells || 0) &&
          (!l.launcher || b.launchers.length > 0)))
    );
  }
  function validate(value) {
    if (
      !value ||
      ![1, 2].includes(value.version) ||
      !Array.isArray(value.parts) ||
      value.parts.length > 160
    )
      throw Error('这不是有效的轨道作品（最多 160 个零件）。');
    const ids = new Set();
    for (const p of value.parts) {
      if (
        !p ||
        !TYPES[p.type] ||
        !Number.isInteger(p.id) ||
        ids.has(p.id) ||
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        !Number.isFinite(p.angle) ||
        p.x < 0 ||
        p.x > W ||
        p.y < 0 ||
        p.y > H ||
        Math.abs(p.angle) > Math.PI * 100
      )
        throw Error('作品中的零件数据不完整。');
      ids.add(p.id);
    }
    if (
      value.parts.filter((p) => p.type === 'spawn').length !== 1 ||
      !value.parts.some((p) => p.type === 'cup')
    )
      throw Error('作品需要一个放球器和至少一个终点杯。');
    return value.parts.map((p) => ({
      id: p.id,
      type: value.version === 1 && p.type === 'spring' ? 'launcher' : p.type,
      x: p.x,
      y: p.y,
      angle: p.angle,
    }));
  }
  root.Marble = {
    W,
    H,
    R,
    TYPES,
    rotate,
    segments,
    ball,
    tick,
    demo,
    LEVELS,
    validate,
    endpoints,
    connection,
    completed,
  };
})(globalThis);
