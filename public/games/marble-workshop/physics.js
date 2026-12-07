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
      name: '弹簧',
      icon: '↟',
      color: '#ca8091',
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
              p.type === 'spring' && ny < -0.4
                ? Math.max(430, -v * 0.9)
                : -v * 0.08;
            b.vx += (bounce - v) * nx;
            b.vy += (bounce - v) * ny;
            if (p.type === 'spring' && ny < -0.4) b.events.push('spring');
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
    },
    {
      name: '跳起来',
      hint: '用弹簧把球弹起来，接住后送进高处的杯子。',
      stock: ['spring', 'slope', 'funnel', 'curve'],
      scene: [part(1, 'spawn', 300, 100), part(2, 'cup', 470, 260)],
      fixed: [1, 2],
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
    },
    {
      name: '我的游乐园',
      hint: '组合零件，让小球响铃、弹跳，最后回家。',
      stock: ['straight', 'slope', 'curve', 'funnel', 'spring', 'bell'],
      scene: [part(1, 'spawn', 180, 80), part(2, 'cup', 850, 490)],
      fixed: [1, 2],
    },
  ];
  function validate(value) {
    if (
      !value ||
      value.version !== 1 ||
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
      type: p.type,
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
  };
})(globalThis);
