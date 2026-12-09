(function () {
  'use strict';
  const P = window.QuicksandPhysics;
  const $ = (id) => document.getElementById(id);
  const canvas = $('world'),
    ctx = canvas.getContext('2d');
  if (!ctx) {
    $('player-state').textContent = '浏览器不支持 Canvas，请换用现代浏览器';
    return;
  }
  const world = P.createWorld();
  const camera = { angle: -0.22, tilt: 0.77, zoom: 1 };
  let width = 900,
    height = 730,
    scale = 20;
  let selected = 'sand',
    tool = 'walk',
    brush = 3,
    destination = null,
    pairStart = null;
  let pointer = null,
    drag = null,
    lastPaint = null,
    uiTimer = 0,
    toastTimer = 0;
  let lastTime = 0,
    lastRespawns = 0;
  const keys = new Set(),
    particles = [],
    ripples = [];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let terrainCache = document.createElement('canvas'),
    terrainDirty = true;
  const colors = ['#659fc2', '#b08aba', '#b69cbe', '#cf8869', '#779969'];
  function projection(x, z, y = 0) {
    const dx = x - P.SIZE / 2,
      dz = z - P.SIZE / 2,
      c = Math.cos(camera.angle),
      s = Math.sin(camera.angle);
    return {
      x: width / 2 + (dx * c - dz * s) * scale,
      y: height * 0.54 + (dx * s + dz * c) * scale * camera.tilt - y * scale,
    };
  }
  function unproject(x, y) {
    const rx = (x - width / 2) / scale,
      rz = (y - height * 0.54) / (scale * camera.tilt);
    const c = Math.cos(camera.angle),
      s = Math.sin(camera.angle);
    return {
      x: rx * c + rz * s + P.SIZE / 2,
      z: -rx * s + rz * c + P.SIZE / 2,
    };
  }
  function depth(x, z) {
    return x * Math.sin(camera.angle) + z * Math.cos(camera.angle);
  }
  function polygon(points, fill, stroke, target = ctx) {
    target.beginPath();
    points.forEach((p, i) =>
      i ? target.lineTo(p.x, p.y) : target.moveTo(p.x, p.y),
    );
    target.closePath();
    if (fill) {
      target.fillStyle = fill;
      target.fill();
    }
    if (stroke) {
      target.strokeStyle = stroke;
      target.lineWidth = 0.8;
      target.stroke();
    }
  }
  function tile(x, z, w, d, y, color, stroke, target = ctx) {
    polygon(
      [
        projection(x, z, y),
        projection(x + w, z, y),
        projection(x + w, z + d, y),
        projection(x, z + d, y),
      ],
      color,
      stroke,
      target,
    );
  }
  function tint(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${P.clamp((n >> 16) + amount, 0, 255)},${P.clamp(((n >> 8) & 255) + amount, 0, 255)},${P.clamp((n & 255) + amount, 0, 255)})`;
  }
  function box(x, z, y, w, d, h, color, target = ctx, clip = false) {
    if (clip && y + h <= 0.015) return;
    const bottom = clip ? Math.max(0.015, y) : y,
      top = y + h;
    const a = projection(x, z, bottom),
      b = projection(x + w, z, bottom),
      c = projection(x + w, z + d, bottom),
      e = projection(x, z + d, bottom);
    const A = projection(x, z, top),
      B = projection(x + w, z, top),
      C = projection(x + w, z + d, top),
      E = projection(x, z + d, top);
    if (Math.sin(camera.angle) < 0)
      polygon([a, e, E, A], tint(color, -23), null, target);
    else polygon([b, c, C, B], tint(color, -23), null, target);
    if (Math.cos(camera.angle) > 0)
      polygon([e, c, C, E], tint(color, -9), null, target);
    else polygon([a, b, B, A], tint(color, -9), null, target);
    polygon([A, B, C, E], tint(color, 15), null, target);
  }
  function fitScale() {
    const span =
      (P.SIZE + 1.2) *
      (Math.abs(Math.cos(camera.angle)) + Math.abs(Math.sin(camera.angle)));
    scale =
      Math.min((width - 24) / span, (height - 62) / (span * camera.tilt)) *
      camera.zoom;
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    width = r.width;
    height = r.height;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fitScale();
    terrainCache.width = canvas.width;
    terrainCache.height = canvas.height;
    terrainDirty = true;
  }
  function renderTerrain() {
    const target = terrainCache.getContext('2d'),
      dpr = Math.min(devicePixelRatio || 1, 2);
    target.setTransform(dpr, 0, 0, dpr, 0, 0);
    target.clearRect(0, 0, width, height);
    target.save();
    target.shadowColor = '#62754e32';
    target.shadowBlur = 25;
    target.shadowOffsetY = 24;
    tile(
      -0.55,
      -0.55,
      P.SIZE + 1.1,
      P.SIZE + 1.1,
      -0.9,
      '#b4bda0',
      null,
      target,
    );
    target.restore();
    box(
      -0.55,
      -0.55,
      -1.0,
      P.SIZE + 1.1,
      P.SIZE + 1.1,
      0.85,
      '#aab792',
      target,
    );
    tile(-0.3, -0.3, P.SIZE + 0.6, P.SIZE + 0.6, 0.01, '#d3dcbe', null, target);
    for (let z = 0; z < P.SIZE; z++)
      for (let x = 0; x < P.SIZE; x++) {
        const material = world.cells[z * P.SIZE + x],
          m = P.MATERIALS[material];
        const noise = ((x * 73 + z * 37) % 17) - 8;
        const color = P.safe(x, z)
          ? (x + z) % 2
            ? '#9eb690'
            : '#a3ba94'
          : m
            ? tint(m.color, noise * 0.48)
            : (x + z) % 2
              ? '#dfd3b4'
              : '#e2d6b8';
        tile(x, z, 1.01, 1.01, 0, color, null, target);
        if (material === 'cheese' && (x * 7 + z * 11) % 3 === 0) {
          const center = projection(x + 0.5, z + 0.5, 0.025);
          const radius = Math.max(2, scale * (0.18 + ((x + z) % 3) * 0.035));
          target.beginPath();
          target.ellipse(
            center.x,
            center.y,
            radius + 1,
            radius * 0.58 + 1,
            0,
            0,
            Math.PI * 2,
          );
          target.fillStyle = '#ffe38b';
          target.fill();
          target.beginPath();
          target.ellipse(
            center.x + 0.7,
            center.y + 0.7,
            radius,
            radius * 0.58,
            0,
            0,
            Math.PI * 2,
          );
          target.fillStyle = '#b47d1e';
          target.fill();
        }
        if (m && material !== 'cheese' && (x + z * 3) % 3 === 0) {
          const p = projection(x + 0.5, z + 0.5);
          target.save();
          target.translate(p.x, p.y);
          target.scale(scale, scale);
          target.strokeStyle = m.light;
          target.fillStyle = m.light;
          target.lineWidth = 0.1;
          target.beginPath();
          if (material === 'chocolate') {
            target.moveTo(-0.3, -0.13);
            target.lineTo(-0.3, 0.13);
            target.lineTo(0.28, 0.13);
          } else if (material === 'ketchup') {
            target.moveTo(-0.35, 0.08);
            target.quadraticCurveTo(-0.14, -0.16, 0.08, -0.02);
            target.quadraticCurveTo(0.2, 0.08, 0.35, -0.1);
          } else {
            target.fillRect(-0.2, -0.12, 0.12, 0.1);
            target.fillRect(0.12, 0.06, 0.12, 0.1);
          }
          target.stroke();
          target.restore();
        }
      }
    for (let i = 0; i <= P.SIZE; i += 2) {
      const a = projection(i, 0),
        b = projection(i, P.SIZE),
        c = projection(0, i),
        d = projection(P.SIZE, i);
      target.beginPath();
      target.moveTo(a.x, a.y);
      target.lineTo(b.x, b.y);
      target.moveTo(c.x, c.y);
      target.lineTo(d.x, d.y);
      target.strokeStyle = '#655b3710';
      target.lineWidth = 0.6;
      target.stroke();
    }
    // A painted cross identifies the protected spawn island in every camera orientation.
    tile(3.25, 2.6, 0.5, 1.8, 0.02, '#f1f6db', null, target);
    tile(2.6, 3.25, 1.8, 0.5, 0.021, '#f1f6db', null, target);
    terrainDirty = false;
  }
  function ring(x, z, r, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * Math.PI * 2,
        p = projection(x + Math.cos(t) * r, z + Math.sin(t) * r, 0.025);
      i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  function drawActor(a) {
    if (a.hidden > 0) return;
    const foot = projection(a.x, a.z);
    const size = Math.max(scale * 0.1, 0.76 * camera.zoom);
    const stride = a.moving ? Math.sin(a.phase) * 2.3 : 0;
    const coat = a.player ? '#ed863a' : colors[(a.id - 1) % colors.length];
    const worried = a.depth > 0.32;
    ctx.save();
    ctx.translate(foot.x, foot.y);
    ctx.scale(size, size);
    const shade = ctx.createRadialGradient(0, 0, 1, 0, 0, 15);
    shade.addColorStop(0, '#29433869');
    shade.addColorStop(1, '#29433800');
    ctx.save();
    ctx.scale(1, 0.36);
    ctx.fillStyle = shade;
    ctx.fillRect(-15, -15, 30, 30);
    ctx.restore();
    ctx.beginPath();
    ctx.rect(-20, -48, 40, 50);
    ctx.clip();
    ctx.translate(0, (a.depth / P.HEIGHT) * 39 - Math.abs(stride) * 0.35);
    function piece(x, y, w, h, r, fill) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#423e36';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    piece(-7, -7 + stride, 6, 7, 2, '#385451');
    piece(1, -7 - stride, 6, 7, 2, '#385451');
    piece(-11, -17 - stride, 5, 10, 2, '#ffd7a3');
    piece(6, -17 + stride, 5, 10, 2, '#ffd7a3');
    piece(-7.8, -19, 15.6, 14, 3, coat);
    piece(-4.8, -12, 9.6, 6.5, 2, '#48716d');
    const skin = ctx.createLinearGradient(-8, -32, 9, -17);
    skin.addColorStop(0, '#fff0ce');
    skin.addColorStop(1, '#edb788');
    piece(-10, -32, 20, 16, 5, skin);
    piece(-10, -38, 20, 10, 4, coat);
    piece(-11, -31, 23, 4, 2, coat);
    ctx.fillStyle = '#ffffff8a';
    ctx.fillRect(-6, -36, 7, 1.5);
    ctx.fillStyle = '#473e38';
    for (const x of [-4, 4]) {
      ctx.beginPath();
      ctx.ellipse(x, -24, 1.25, worried ? 1.9 : 1.45, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    if (worried) ctx.ellipse(0, -19.8, 1.6, 1.9, 0, 0, Math.PI * 2);
    else {
      ctx.moveTo(-2.6, -20.5);
      ctx.quadraticCurveTo(0, -17.4, 2.6, -20.5);
    }
    ctx.stroke();
    ctx.restore();
  }
  function splash(a, dt) {
    if (!a.material || a.hidden > 0) return;
    if (Math.random() < dt * (a.moving ? 8 : 2) && ripples.length < 90)
      ripples.push({
        x: a.x,
        z: a.z,
        r: 0.22,
        life: 1,
        color: P.MATERIALS[a.material].light,
      });
    if (reducedMotion || !a.moving || particles.length >= 180) return;
    if (Math.random() < dt * 30) {
      const angle = Math.random() * Math.PI * 2;
      particles.push({
        x: a.x + Math.cos(angle) * 0.4,
        z: a.z + Math.sin(angle) * 0.4,
        y: 0.08,
        vx: Math.cos(angle) * 0.8,
        vz: Math.sin(angle) * 0.8,
        vy: 1.0 + Math.random() * 1.6,
        life: 0.7,
        color: P.MATERIALS[a.material].light,
      });
    }
  }
  function render() {
    ctx.clearRect(0, 0, width, height);
    if (terrainDirty) renderTerrain();
    ctx.drawImage(
      terrainCache,
      0,
      0,
      canvas.width,
      canvas.height,
      0,
      0,
      width,
      height,
    );
    for (const r of ripples) ring(r.x, r.z, r.r, r.color, r.life * 0.65);
    if (pairStart) ring(pairStart.x, pairStart.z, 0.8, '#2e7361');
    if (pointer && !drag?.orbit && ['erase', 'paint'].includes(tool)) {
      const p = unproject(pointer.x, pointer.y);
      if (inBounds(p))
        ring(
          p.x,
          p.z,
          tool === 'clone' ? 0.6 : brush / 2,
          tool === 'erase' ? '#fcfff6' : P.MATERIALS[selected].dark,
          0.85,
        );
    }
    [...world.clones, world.player]
      .sort((a, b) => depth(a.x, a.z) - depth(b.x, b.z))
      .forEach(drawActor);
    for (const p of particles) {
      const q = projection(p.x, p.z, p.y);
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.fillStyle = p.color;
      ctx.fillRect(q.x, q.y, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }
  function movement() {
    let x =
      Number(keys.has('d') || keys.has('arrowright')) -
      Number(keys.has('a') || keys.has('arrowleft'));
    let z =
      Number(keys.has('s') || keys.has('arrowdown')) -
      Number(keys.has('w') || keys.has('arrowup'));
    const c = Math.cos(camera.angle),
      s = Math.sin(camera.angle);
    if (x || z) destination = null;
    if (destination) {
      const dx = destination.x - world.player.x,
        dz = destination.z - world.player.z;
      if (Math.hypot(dx, dz) > 0.18) return { x: dx, z: dz };
      destination = null;
    }
    return { x: x * c + z * s, z: -x * s + z * c };
  }
  function ui() {
    const a = world.player;
    const pct = Math.round((a.depth / P.HEIGHT) * 100);
    $('depth-text').textContent = `沉没 ${pct}%`;

    $('player-state').textContent =
      a.hidden > 0
        ? '回到出生点…'
        : a.material
          ? `${P.MATERIALS[a.material].name}中 · ${a.moving ? '正在挣扎' : '慢慢下沉'}`
          : '站在安全地面';
    $('clone-count').textContent = world.clones.length;
    if (a.respawns > lastRespawns) {
      destination = null;
      notify('噗通！回到安全区，再试一次吧。');
      lastRespawns = a.respawns;
    }
  }
  function frame(time) {
    const dt = Math.min(0.05, (time - lastTime) / 1000 || 0);
    lastTime = time;
    {
      P.step(world, dt, movement());
      [world.player, ...world.clones].forEach((a) => splash(a, dt));
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.y += p.vy * dt;
        p.vy -= dt * 6;
        if (p.life <= 0 || p.y < 0) particles.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.life -= dt * 0.9;
        r.r += dt * 0.8;
        if (r.life <= 0) ripples.splice(i, 1);
      }
    }
    uiTimer += dt;
    if (uiTimer > 0.1) {
      ui();
      uiTimer = 0;
    }
    render();
    requestAnimationFrame(frame);
  }
  function notify(message) {
    $('toast').textContent = message;
    $('toast').classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3500);
  }
  function inBounds(p) {
    return p.x >= 0 && p.z >= 0 && p.x < P.SIZE && p.z < P.SIZE;
  }
  function local(event) {
    const r = canvas.getBoundingClientRect();
    return { x: event.clientX - r.left, y: event.clientY - r.top };
  }
  function selectTool(next) {
    tool = next;
    destination = pairStart = null;
    document.querySelectorAll('[data-tool]').forEach((b) => {
      const active = b.dataset.tool === tool;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active);
    });
    document
      .querySelectorAll('[data-material]')
      .forEach((b) =>
        b.setAttribute(
          'aria-pressed',
          next === 'paint' && selected === b.dataset.material,
        ),
      );
    $('tool-hint').textContent = {
      walk: '点地面走过去，也可以按方向键移动。',
      pair: '点两条小路的起点，两个伙伴一起出发。',
      paint: '拖一拖，画出' + P.MATERIALS[selected].name + '小路。',
      erase: '拖一拖，擦掉材料。绿色小岛是安全区。',
      orbit: '拖动沙盘旋转视角；滚轮或滑块缩放画面。',
      clone: '点击沙盘放置伙伴。他们会自动漫游，沉没后重新出发。',
    }[tool];
    canvas.style.cursor = tool === 'orbit' ? 'grab' : 'crosshair';
    lastPaint = null;
  }
  function applyBrush(point, erase) {
    const p = unproject(point.x, point.y);
    if (!inBounds(p)) {
      lastPaint = null;
      return;
    }
    if (lastPaint) {
      const distance = Math.hypot(p.x - lastPaint.x, p.z - lastPaint.z),
        n = Math.ceil(distance / 0.35);
      for (let i = 1; i < n; i++)
        P.paint(
          world,
          lastPaint.x + ((p.x - lastPaint.x) * i) / n,
          lastPaint.z + ((p.z - lastPaint.z) * i) / n,
          brush / 2,
          erase ? null : selected,
        );
    }
    P.paint(world, p.x, p.z, brush / 2, erase ? null : selected);
    lastPaint = p;
    terrainDirty = true;
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || drag) return;
    if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    pointer = local(event);
    lastPaint = null;
    drag = {
      id: event.pointerId,
      x: pointer.x,
      y: pointer.y,
      orbit: event.button === 1 || event.altKey || tool === 'orbit',
      erase: event.button === 2 || tool === 'erase',
    };
    canvas.setPointerCapture(event.pointerId);
    if (drag.orbit) {
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (!drag.erase && (tool === 'walk' || tool === 'pair')) {
      const p = unproject(pointer.x, pointer.y);
      if (!inBounds(p)) return;
      if (tool === 'walk') destination = p;
      else if (!pairStart) {
        pairStart = p;
        $('tool-hint').textContent = '再点第二条小路的起点。';
      } else {
        const placed = P.spawnPair(world, pairStart, p);
        selectTool('pair');
        notify(placed ? '一起出发！' : '位置满啦，放不下两个伙伴。');
        ui();
      }
      return;
    }
    if (tool === 'clone' && !drag.erase) {
      const p = unproject(pointer.x, pointer.y);
      if (inBounds(p)) {
        const clone = P.spawnClone(world, p.x, p.z);
        notify(
          clone
            ? '伙伴已出发，观察他的脚步吧。'
            : '沙盘已有 24 个伙伴，重置后可以重新放置。',
        );
        ui();
      }
      return;
    }
    applyBrush(pointer, drag.erase);
  });
  canvas.addEventListener('pointermove', (event) => {
    pointer = local(event);
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.orbit) {
      camera.angle += (pointer.x - drag.x) * 0.008;
      camera.tilt = P.clamp(
        camera.tilt + (pointer.y - drag.y) * 0.002,
        0.35,
        0.85,
      );
      terrainDirty = true;
      fitScale();
    } else if (tool === 'paint' || drag.erase) applyBrush(pointer, drag.erase);
    drag.x = pointer.x;
    drag.y = pointer.y;
  });
  function release() {
    drag = null;
    lastPaint = null;
    canvas.style.cursor = tool === 'orbit' ? 'grab' : 'crosshair';
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('pointerleave', () => {
    if (!drag) pointer = null;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  function zoom(value) {
    camera.zoom = P.clamp(value, 1, 1.8);
    $('zoom').value = Math.round(camera.zoom * 100);
    $('zoom-value').textContent = `${Math.round(camera.zoom * 100)}%`;
    resize();
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(camera.zoom * Math.exp(-e.deltaY * 0.001));
    },
    { passive: false },
  );
  $('zoom').addEventListener('input', (e) =>
    zoom(Number(e.target.value) / 100),
  );
  $('brush').addEventListener('input', (e) => {
    brush = Number(e.target.value);
    $('brush-value').textContent = brush;
  });
  document.querySelectorAll('[data-material]').forEach((button) =>
    button.addEventListener('click', () => {
      selected = button.dataset.material;
      selectTool('paint');
    }),
  );
  document
    .querySelectorAll('[data-tool]')
    .forEach((b) =>
      b.addEventListener('click', () => selectTool(b.dataset.tool)),
    );
  $('view-reset').addEventListener('click', () => {
    camera.angle = -0.22;
    camera.tilt = 0.77;
    zoom(1);
  });
  $('reset').addEventListener('click', () => {
    P.reset(world);
    particles.length = 0;
    ripples.length = 0;
    lastRespawns = 0;
    terrainDirty = true;
    selectTool('walk');
    seedPools();
    $('view-reset').click();
    ui();
    notify('四种材料准备好了。');
  });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input,textarea,select')) return;
    const key = e.key.toLowerCase();
    if (
      [
        'w',
        'a',
        's',
        'd',
        'arrowup',
        'arrowleft',
        'arrowdown',
        'arrowright',
      ].includes(key)
    ) {
      e.preventDefault();
      keys.add(key);
    }
  });
  document.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => {
    keys.clear();
    release();
  });
  document.addEventListener('visibilitychange', () => {
    keys.clear();
    lastTime = performance.now();
  });
  function seedPools() {
    P.paint(world, 10, 9, 3.5, 'sand');
    P.paint(world, 19, 11, 3.6, 'chocolate');
    P.paint(world, 15, 20, 3.8, 'ketchup');
    P.paint(world, 7, 20, 3.2, 'cheese');
  }
  seedPools();
  selectTool('walk');
  new ResizeObserver(resize).observe(canvas);
  resize();
  ui();

  requestAnimationFrame(frame);
})();
