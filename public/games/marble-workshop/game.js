(function () {
  'use strict';
  const M = Marble,
    $ = (id) => document.getElementById(id),
    canvas = $('world'),
    ctx = canvas.getContext('2d');
  let parts = M.demo(),
    selected = null,
    pending = null,
    drag = null,
    history = [],
    running = false,
    paused = false,
    b = null,
    level = -1,
    locked = [],
    uid = 20,
    last = 0,
    sound = false,
    audio = null,
    toastTimer,
    saveTimer,
    finished = false;
  let trail = [],
    replayIndex = 0,
    replaying = false,
    showTrail = true,
    traceClock = 0,
    hintStep = 0,
    snapFeedback = null,
    snapKey = null;
  const clone = (v) => JSON.parse(JSON.stringify(v));
  const STORAGE = 'marble-workshop-v1',
    DRAFT = 'marble-workshop-draft-v1';
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3000);
  }
  function read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key)) || fallback;
    } catch {
      return fallback;
    }
  }
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (level < 0)
        try {
          localStorage.setItem(DRAFT, JSON.stringify({ version: 2, parts }));
        } catch {
          toast('自动保存不可用，可以导出作品文件。');
        }
    }, 400);
  }
  function checkpoint() {
    history.push(clone(parts));
    if (history.length > 60) history.shift();
  }
  function stop() {
    running = false;
    paused = false;
    b = null;
    finished = false;
    replaying = false;
    $('result').hidden = true;
    $('pause').disabled = true;
    $('pause').textContent = 'Ⅱ 暂停';
    $('run').textContent = '▶ 放球';
    syncReplay();
  }
  function update() {
    const p = parts.find((p) => p.id === selected);
    $('selection').hidden = !p || locked.includes(selected) || running;
    $('count').textContent = `${parts.length} / 160 块零件`;
    $('undo').disabled = !history.length || running;
    $('status').textContent = running
      ? '看，小球出发了！'
      : level < 0
        ? '拖动零件，或者先放一颗球试试。'
        : M.LEVELS[level].hint;
  }
  function changed() {
    snapFeedback = null;
    const p = parts.find((p) => p.id === selected);
    const c = p && M.connection(p, parts, 1);
    const key = c ? `${p.id}:${c.otherId}` : null;
    if (key && key !== snapKey) beep(980);
    snapKey = key;
    $('connection-status').textContent = c
      ? '✓ 接口接好啦！'
      : p && M.endpoints(p).length
        ? '空心圆是接口，靠近另一条轨道试试。'
        : '格子吸附 · 接口自动对齐';
    $('connection-status').classList.toggle('connected', !!c);
    persist();
    update();
  }
  function beep(freq = 660) {
    if (!sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const o = audio.createOscillator(),
        g = audio.createGain();
      o.connect(g);
      g.connect(audio.destination);
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.09, audio.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25);
      o.start();
      o.stop(audio.currentTime + 0.26);
    } catch {}
  }
  function path(points, width, color) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  function drawPart(p, target = ctx, mini = false) {
    const t = M.TYPES[p.type];
    target.save();
    target.translate(p.x, p.y);
    target.rotate(p.angle || 0);
    if (!mini && p.id === selected) {
      target.strokeStyle = '#7ea08c';
      target.setLineDash([5, 5]);
      target.lineWidth = 1.5;
      target.strokeRect(-82, -49, 164, 98);
      target.setLineDash([]);
    }
    if (t.points || t.segments) {
      for (const line of t.segments || [t.points]) {
        target.beginPath();
        line.forEach(([x, y], i) =>
          i ? target.lineTo(x, y + 5) : target.moveTo(x, y + 5),
        );
        target.lineWidth = 12;
        target.strokeStyle = '#6a796523';
        target.lineCap = 'round';
        target.lineJoin = 'round';
        target.stroke();
        target.beginPath();
        line.forEach(([x, y], i) =>
          i ? target.lineTo(x, y) : target.moveTo(x, y),
        );
        target.lineWidth = 9;
        target.strokeStyle = t.color;
        target.stroke();
        target.lineWidth = 2;
        target.strokeStyle = '#ffffff75';
        target.stroke();
      }
    }
    if (p.type === 'spring') {
      target.strokeStyle = '#b37688';
      target.lineWidth = 3;
      target.beginPath();
      target.moveTo(-22, 6);
      for (let i = 0; i < 7; i++) target.lineTo(i % 2 ? 22 : -22, 10 + i * 4);
      target.stroke();
      target.fillStyle = '#eac7ce';
      target.fillRect(-32, 34, 64, 7);
    }
    if (p.type === 'launcher') {
      target.fillStyle = '#edb779';
      target.fillRect(-30, 14, 60, 24);
      target.fillStyle = '#ac6540';
      target.fillRect(-36, 34, 72, 7);
      target.strokeStyle = '#bc6c34';
      target.lineWidth = 4;
      target.beginPath();
      target.moveTo(0, 22);
      target.lineTo(0, -24);
      target.moveTo(-11, -12);
      target.lineTo(0, -24);
      target.lineTo(11, -12);
      target.stroke();
      target.fillStyle = '#fff3d4';
      target.beginPath();
      target.arc(18, 25, 4, 0, Math.PI * 2);
      target.fill();
    }
    if (p.type === 'bell') {
      target.fillStyle = t.color;
      target.beginPath();
      target.arc(0, -6, 17, Math.PI, 0);
      target.lineTo(22, 13);
      target.lineTo(-22, 13);
      target.closePath();
      target.fill();
      target.strokeStyle = '#af8a3a';
      target.lineWidth = 3;
      target.stroke();
      target.beginPath();
      target.arc(0, 18, 4, 0, Math.PI * 2);
      target.fill();
    }
    if (p.type === 'spawn') {
      target.fillStyle = '#d3dfd1';
      target.fillRect(-23, -19, 46, 40);
      target.fillStyle = '#e48b64';
      target.beginPath();
      target.arc(0, -4, 12, 0, Math.PI * 2);
      target.fill();
      target.fillStyle = '#fff1cc';
      target.beginPath();
      target.arc(-4, -8, 4, 0, Math.PI * 2);
      target.fill();
      target.fillStyle = '#718b77';
      target.font = '14px sans-serif';
      target.textAlign = 'center';
      target.fillText('↓', 0, 39);
    }
    if (p.type === 'cup') {
      target.fillStyle = '#75a18a';
      target.beginPath();
      target.moveTo(-30, 29);
      target.lineTo(30, 29);
      target.lineTo(32, -1);
      target.lineTo(-32, -1);
      target.closePath();
      target.fill();
      target.strokeStyle = '#375f4e';
      target.lineWidth = 2;
      target.beginPath();
      target.arc(-9, 10, 2, 0, Math.PI * 2);
      target.arc(9, 10, 2, 0, Math.PI * 2);
      target.stroke();
      target.beginPath();
      target.arc(0, 14, 6, 0, Math.PI);
      target.stroke();
    }
    if (!mini && locked.includes(p.id)) {
      target.fillStyle = '#76907a';
      target.font = '10px sans-serif';
      target.fillText('固定', -12, -41);
    }
    target.restore();
  }
  function render() {
    ctx.clearRect(0, 0, M.W, M.H);
    ctx.fillStyle = '#d4dfd2';
    for (let x = 20; x < M.W; x += 20)
      for (let y = 10; y < M.H; y += 20) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    if (level === 1) {
      ctx.fillStyle = '#cee6e6';
      ctx.fillRect(450, 530, 140, 120);
      ctx.fillStyle = '#88b5bb';
      ctx.font = '18px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('小河', 520, 605);
    }
    ctx.fillStyle = '#dbe5d5';
    ctx.fillRect(0, M.H - 13, M.W, 13);
    if (showTrail && trail.length > 1) {
      ctx.save();
      ctx.setLineDash([4, 7]);
      path(trail, 3, '#799fa980');
      ctx.setLineDash([]);
      if (!running || finished) {
        const end = trail[trail.length - 1];
        ctx.strokeStyle = '#c77f67';
        ctx.lineWidth = 2;
        if (end.lost) {
          ctx.beginPath();
          ctx.arc(end.x, end.y, 15, 0, Math.PI * 2);
          ctx.stroke();
          ctx.font = '13px sans-serif';
          ctx.fillStyle = '#ad6d54';
          ctx.fillText(
            '从这里继续找一找',
            Math.min(M.W - 140, end.x + 20),
            Math.max(25, end.y - 15),
          );
        }
      }
      ctx.restore();
    }
    if (level >= 0 && hintStep >= 2 && !running) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      const refs = M.LEVELS[level].solution;
      (hintStep === 2 ? refs.slice(0, 1) : refs).forEach((p) =>
        drawPart({ ...p, id: -1 }),
      );
      ctx.restore();
      const p = refs[0];
      ctx.strokeStyle = '#ca9c4e';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(p.x - 80, p.y - 48, 160, 96);
      ctx.setLineDash([]);
    }
    parts.forEach((p) => drawPart(p));
    const active = parts.find((p) => p.id === selected);
    if (active && !running) {
      for (const endpoint of M.endpoints(active)) {
        let nearest = null;
        for (const other of parts)
          if (other.id !== active.id)
            for (const q of M.endpoints(other)) {
              const d = Math.hypot(endpoint.x - q.x, endpoint.y - q.y);
              if (d < 30 && (!nearest || d < nearest.d)) nearest = { q, d };
            }
        const joined = nearest?.d < 1;
        ctx.save();
        ctx.strokeStyle = joined ? '#389568' : '#c99e4f';
        ctx.fillStyle = joined ? '#75c697' : '#fff9e7';
        ctx.lineWidth = 2;
        if (nearest && !joined) {
          ctx.setLineDash([3, 3]);
          path([endpoint, nearest.q], 2, '#c99e4f');
          ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.arc(endpoint.x, endpoint.y, joined ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    if (snapFeedback) {
      ctx.strokeStyle = '#66b993';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(snapFeedback.x, snapFeedback.y, 13, 0, Math.PI * 2);
      ctx.stroke();
    }
    if ((!running || finished) && trail.length && showTrail) {
      const point = trail[replayIndex] || trail[trail.length - 1];
      ctx.fillStyle = '#78a9b7';
      ctx.strokeStyle = '#f8ffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(point.x, point.y, M.R, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (b) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.x / 9);
      ctx.shadowColor = '#31594e30';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 11);
      g.addColorStop(0, '#fff9da');
      g.addColorStop(0.3, '#f4bf56');
      g.addColorStop(1, '#d78632');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, M.R, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff2b3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 5, -1, 0.7);
      ctx.stroke();
      ctx.restore();
    }
    if (M.completed(level, b) && finished) {
      ctx.fillStyle = '#dca94d';
      for (let i = 0; i < 24; i++) {
        const x = (i * 157) % M.W,
          y = 60 + ((i * 97) % 460);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i);
        ctx.fillRect(-3, -6, 6, 12);
        ctx.restore();
      }
    }
  }
  function thumbnail(type) {
    const c = document.createElement('canvas');
    c.width = 160;
    c.height = 105;
    const g = c.getContext('2d');
    drawPart({ id: -1, type, x: 80, y: 50, angle: 0 }, g, true);
    const img = document.createElement('img');
    img.src = c.toDataURL();
    img.alt = '';
    img.style.cssText = 'width:58px;height:38px;object-fit:contain';
    return img;
  }
  function palette() {
    const box = $('palette');
    box.replaceChildren();
    const types = level < 0 ? Object.keys(M.TYPES) : M.LEVELS[level].stock;
    types.forEach((type) => {
      const button = document.createElement('button');
      button.className = 'part';
      button.dataset.type = type;
      button.setAttribute('aria-label', `添加${M.TYPES[type].name}`);
      if (M.TYPES[type].description) button.title = M.TYPES[type].description;
      button.append(thumbnail(type));
      const label = document.createElement('span');
      label.textContent = M.TYPES[type].name;
      button.append(label);
      if (M.TYPES[type].description) {
        const note = document.createElement('small');
        note.textContent = type === 'spring' ? '越弹越低' : '主动加速';
        button.append(note);
      }
      button.addEventListener('pointerdown', (e) => {
        if (running) {
          toast('先收球，再调整轨道吧。');
          return;
        }
        e.preventDefault();
        pending = type;
        document
          .querySelectorAll('.part')
          .forEach((el) => el.classList.toggle('selected', el === button));
        drag = {
          fromPalette: true,
          type,
          startX: e.clientX,
          startY: e.clientY,
          pointerId: e.pointerId,
        };
        button.setPointerCapture(e.pointerId);
      });
      box.append(button);
    });
  }
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) * M.W) / r.width,
      y: ((e.clientY - r.top) * M.H) / r.height,
    };
  }
  const clamp = (v, max) => Math.max(35, Math.min(max - 35, v));
  function snapped(p, point) {
    p.x = Math.round(clamp(point.x, M.W) / 10) * 10;
    p.y = Math.round(clamp(point.y, M.H) / 10) * 10;
    const c = M.connection(p, parts);
    snapFeedback = null;
    if (
      c &&
      p.x + c.dx >= 35 &&
      p.x + c.dx <= M.W - 35 &&
      p.y + c.dy >= 35 &&
      p.y + c.dy <= M.H - 35
    ) {
      p.x += c.dx;
      p.y += c.dy;
      snapFeedback = c.b;
    }
  }
  function place(type, point) {
    if (parts.length >= 160) {
      toast('零件盒满啦，先删掉几块吧。');
      return;
    }
    checkpoint();
    if (type === 'spawn') {
      const old = parts.find((p) => p.type === 'spawn');
      if (old) {
        snapped(old, point);
        selected = old.id;
        changed();
        return;
      }
    }
    const p = { id: uid++, type, x: point.x, y: point.y, angle: 0 };
    snapped(p, point);
    parts.push(p);
    selected = p.id;
    changed();
  }
  function hit(point) {
    return [...parts].reverse().find((p) => {
      const q = M.rotate(point.x - p.x, point.y - p.y, -p.angle);
      return (
        Math.abs(q.x) < (M.TYPES[p.type].points ? 80 : 45) && Math.abs(q.y) < 48
      );
    });
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (running) return;
    e.preventDefault();
    canvas.focus({ preventScroll: true });
    const point = pos(e);
    if (pending) {
      place(pending, point);
      pending = null;
      document
        .querySelectorAll('.part')
        .forEach((el) => el.classList.remove('selected'));
      return;
    }
    const p = hit(point);
    selected = p?.id || null;
    update();
    if (!p) return;
    if (locked.includes(p.id)) {
      toast('这块是挑战的固定零件，试试其他零件。');
      return;
    }
    checkpoint();
    drag = {
      id: p.id,
      offsetX: p.x - point.x,
      offsetY: p.y - point.y,
      pointerId: e.pointerId,
    };
    canvas.setPointerCapture(e.pointerId);
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag || drag.fromPalette) return;
    const p = parts.find((p) => p.id === drag.id);
    if (p) {
      const q = pos(e);
      snapped(p, { x: q.x + drag.offsetX, y: q.y + drag.offsetY });
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (!drag) return;
    if (drag.fromPalette) {
      const r = canvas.getBoundingClientRect();
      if (
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      ) {
        place(drag.type, pos(e));
        pending = null;
      } else if (
        Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 10
      )
        pending = null;
    } else changed();
    drag = null;
  });
  window.addEventListener('pointercancel', () => {
    drag = null;
    changed();
  });
  function edit(action) {
    if (running || locked.includes(selected)) return;
    const p = parts.find((p) => p.id === selected);
    if (!p) return;
    checkpoint();
    if (action === 'rotate') {
      if (p.type === 'spawn') {
        toast('放球器始终朝下。');
        history.pop();
        return;
      }
      p.angle += Math.PI / 12;
    }
    if (action === 'copy') {
      if (p.type === 'spawn') {
        toast('每条轨道只有一个放球器。');
        history.pop();
        return;
      }
      if (parts.length >= 160) {
        history.pop();
        return;
      }
      const q = {
        ...p,
        id: uid++,
        x: clamp(p.x + 30, M.W),
        y: clamp(p.y + 30, M.H),
      };
      parts.push(q);
      selected = q.id;
    }
    if (action === 'delete') {
      parts = parts.filter((q) => q.id !== p.id);
      selected = null;
    }
    changed();
  }
  ['rotate', 'copy', 'delete'].forEach(
    (action) => ($(action).onclick = () => edit(action)),
  );
  $('undo').onclick = () => {
    if (running || !history.length) return;
    parts = history.pop();
    selected = null;
    changed();
  };
  $('run').onclick = () => {
    if (
      !parts.some((p) => p.type === 'spawn') ||
      !parts.some((p) => p.type === 'cup')
    ) {
      toast('先放一个放球器和终点杯。');
      return;
    }
    stop();
    trail = [];
    replaying = false;
    replayIndex = 0;
    traceClock = 0;
    syncReplay();
    running = true;
    b = M.ball(parts);
    selected = null;
    pending = null;
    $('pause').disabled = false;
    $('run').textContent = '▶ 重新放球';
    beep(440);
    update();
  };
  $('stop').onclick = () => {
    stop();
    update();
  };
  $('pause').onclick = () => {
    paused = !paused;
    $('pause').textContent = paused ? '▶ 继续' : 'Ⅱ 暂停';
  };
  $('clear').onclick = () => {
    stop();
    checkpoint();
    parts =
      level < 0
        ? parts.filter((p) => ['spawn', 'cup'].includes(p.type))
        : clone(M.LEVELS[level].scene);
    selected = null;
    changed();
  };
  function switchMode(next, keep = false) {
    if (level < 0 && next >= 0)
      try {
        localStorage.setItem(DRAFT, JSON.stringify({ version: 2, parts }));
      } catch {}
    stop();
    trail = [];
    replaying = false;
    replayIndex = 0;
    hintStep = 0;
    snapFeedback = null;
    snapKey = null;
    syncReplay();
    level = next;
    selected = null;
    pending = null;
    drag = null;
    history = [];
    if (!keep) {
      if (level < 0) {
        try {
          parts = M.validate(read(DRAFT, null));
        } catch {
          parts = M.demo();
        }
      } else parts = clone(M.LEVELS[level].scene);
    }
    locked = level < 0 ? [] : M.LEVELS[level].fixed;
    uid = Math.max(0, ...parts.map((p) => p.id)) + 1;
    $('free').classList.toggle('active', level < 0);
    $('challenge').classList.toggle('active', level >= 0);
    $('levels').hidden = level < 0;
    $('hint-panel').hidden = level < 0;
    $('scene-name').textContent =
      level < 0
        ? '01 / 自由工坊'
        : `${String(level + 1).padStart(2, '0')} / ${M.LEVELS[level].name}`;
    document
      .querySelectorAll('#levels button')
      .forEach((el, i) => el.classList.toggle('active', i === level));
    palette();
    update();
    updateHint();
  }
  $('free').onclick = () => switchMode(-1);
  $('challenge').onclick = () => switchMode(0);
  M.LEVELS.forEach((l, i) => {
    const btn = document.createElement('button');
    btn.textContent = `${i + 1} · ${l.name}`;
    btn.onclick = () => switchMode(i);
    $('levels').append(btn);
  });
  function markProgress() {
    const progress = read('marble-progress-v1', []);
    document.querySelectorAll('#levels button').forEach((button, i) => {
      const done = Array.isArray(progress) && progress.includes(i);
      button.textContent = `${done ? '✓ ' : ''}${i + 1} · ${M.LEVELS[i].name}`;
      button.setAttribute(
        'aria-label',
        `${M.LEVELS[i].name}${done ? '，已完成' : ''}`,
      );
    });
  }
  function updateHint() {
    if (level < 0) return;
    const l = M.LEVELS[level];
    $('hint-title').textContent = [
      '先自己试试',
      '提示 1 · 找方向',
      '提示 2 · 找位置',
      '提示 3 · 看参考',
    ][hintStep];
    $('hint-text').textContent =
      hintStep === 0
        ? l.hint
        : hintStep === 1
          ? l.clues[0]
          : hintStep === 2
            ? l.clues[1]
            : '半透明零件是一种参考搭法。你可以照着搭，也可以用自己的办法。';
    $('hint-next').textContent = [
      '☀ 给我一点提示',
      '⌖ 看看摆放位置',
      '✦ 看完整参考',
      '✦ 已显示完整参考',
    ][hintStep];
    $('hint-next').disabled = hintStep === 3;
    $('apply-reference').hidden = hintStep < 3;
  }
  $('hint-next').onclick = () => {
    hintStep = Math.min(3, hintStep + 1);
    updateHint();
  };
  $('apply-reference').onclick = () => {
    if (running && !finished) {
      toast('先收球，再试试参考搭法。');
      return;
    }
    stop();
    checkpoint();
    const l = M.LEVELS[level];
    parts = [...clone(l.scene), ...clone(l.solution)];
    uid = Math.max(...parts.map((p) => p.id)) + 1;
    selected = null;
    changed();
    toast('参考轨道搭好了，点放球观察；也可以撤销。');
  };
  function syncReplay() {
    const ready = trail.length > 1 && (!running || finished);
    $('replay').disabled = !ready;
    $('replay-position').disabled = !ready;
    $('replay-position').max = Math.max(0, trail.length - 1);
    $('replay-position').value = replayIndex;
    $('replay').textContent = replaying ? 'Ⅱ 暂停回放' : '▷ 回放上一次';
    $('replay-label').textContent = trail.length
      ? `上次轨迹 · ${(trail[replayIndex]?.t || 0).toFixed(1)} / ${trail[trail.length - 1].t.toFixed(1)} 秒${replaying ? ' · 回放中' : ''}`
      : '放一颗球，留下它的旅行路线。';
  }
  $('trail-toggle').onclick = () => {
    showTrail = !showTrail;
    if (!showTrail) replaying = false;
    $('trail-toggle').textContent = showTrail ? '⌁ 轨迹开' : '⌁ 轨迹关';
    $('trail-toggle').setAttribute('aria-pressed', String(showTrail));
    syncReplay();
  };
  $('replay').onclick = () => {
    if (!trail.length) return;
    if (finished) {
      stop();
      update();
    }
    if (!showTrail) $('trail-toggle').click();
    if (!replaying && replayIndex === trail.length - 1) replayIndex = 0;
    traceClock = 0;
    replaying = !replaying;
    syncReplay();
  };
  $('replay-position').oninput = (e) => {
    if (finished) {
      stop();
      update();
    }
    replaying = false;
    replayIndex = Number(e.target.value);
    traceClock = 0;
    if (!showTrail) $('trail-toggle').click();
    syncReplay();
  };
  function recordTrace(dt) {
    traceClock += dt;
    if (
      (traceClock >= 1 / 30 || !trail.length || b.won || b.lost) &&
      b.x >= 0 &&
      b.x <= M.W &&
      b.y >= 0 &&
      b.y <= M.H
    ) {
      trail.push({ x: b.x, y: b.y, t: b.elapsed });
      traceClock = 0;
      if (trail.length > 1000) trail.shift();
      replayIndex = trail.length - 1;
    }
  }
  function result() {
    finished = true;
    const win = M.completed(level, b);
    $('result-icon').textContent = win ? '✦' : '↺';
    $('result-title').textContent = win
      ? '小球到家啦！'
      : b.won
        ? level >= 0 && M.LEVELS[level].launcher
          ? '试试弹射器的力量吧'
          : '还有铃铛没响哦'
        : '再搭一小步，试试看';
    $('result-text').textContent = win
      ? `叮咚！这趟旅行用了 ${b.elapsed.toFixed(1)} 秒。你可以继续改造这条小路。`
      : b.won
        ? level >= 0 && M.LEVELS[level].launcher
          ? '这一关需要让小球先被弹射器加速，再回家。'
          : '调整路线，让小球经过关卡要求的铃铛再回家。'
        : '轨道保留着。收球后移动一块零件，再放一次球吧。';
    $('keep').hidden = !(win && level >= 0);
    $('result').hidden = false;
    beep(win ? 880 : 330);
    if (win && level >= 0) {
      const progress = read('marble-progress-v1', []);
      if (Array.isArray(progress) && !progress.includes(level)) {
        progress.push(level);
        try {
          localStorage.setItem('marble-progress-v1', JSON.stringify(progress));
        } catch {}
      }
      markProgress();
    }
    if (trail.length) {
      trail[trail.length - 1].lost = b.lost;
      replayIndex = trail.length - 1;
      syncReplay();
    }
  }
  $('retry').onclick = () => {
    stop();
    update();
  };
  $('keep').onclick = () => {
    switchMode(-1, true);
    persist();
    toast('已经带到自由工坊，继续改造吧！');
  };
  $('sound').onclick = () => {
    sound = !sound;
    $('sound').textContent = sound ? '♫ 声音开' : '♫ 声音关';
    $('sound').setAttribute('aria-pressed', String(sound));
    beep();
  };
  function library() {
    const box = $('saved-list');
    box.replaceChildren();
    const saved = read(STORAGE, []);
    if (!Array.isArray(saved) || !saved.length) {
      box.textContent = '还没有收藏。搭一条轨道，点“保存作品”吧。';
      return;
    }
    saved.forEach((item, i) => {
      const row = document.createElement('div');
      row.className = 'saved-row';
      const name = document.createElement('span');
      name.textContent = item.name;
      const open = document.createElement('button');
      open.textContent = '打开';
      open.onclick = () => {
        try {
          const data = M.validate(item);
          switchMode(-1, true);
          parts = data;
          uid = Math.max(...parts.map((p) => p.id)) + 1;
          persist();
          update();
          $('library').close();
        } catch (e) {
          toast(e.message);
        }
      };
      const del = document.createElement('button');
      del.textContent = '删除';
      del.onclick = () => {
        saved.splice(i, 1);
        try {
          localStorage.setItem(STORAGE, JSON.stringify(saved));
          library();
        } catch {
          toast('保存失败，请导出文件。');
        }
      };
      row.append(name, open, del);
      box.append(row);
    });
  }
  $('save').onclick = () => {
    try {
      M.validate({ version: 2, parts });
      const saved = read(STORAGE, []);
      if (!Array.isArray(saved))
        throw Error('作品库读取失败，请导出当前作品。');
      if (saved.length >= 20) {
        toast('已保存 20 个作品，可以先导出收藏。');
        return;
      }
      saved.push({
        version: 2,
        name: `我的轨道 · ${new Date().toLocaleString('zh-CN')}`,
        parts: clone(parts),
      });
      localStorage.setItem(STORAGE, JSON.stringify(saved));
      toast('作品已保存，在“我的作品”里能找到。');
    } catch (e) {
      toast(e.message || '保存失败，请导出文件。');
    }
  };
  $('works').onclick = () => {
    library();
    $('library').showModal();
  };
  $('close-library').onclick = () => $('library').close();
  $('export').onclick = () => {
    try {
      M.validate({ version: 2, parts });
      const url = URL.createObjectURL(
        new Blob([JSON.stringify({ version: 2, parts }, null, 2)], {
          type: 'application/json',
        }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = '我的弹珠轨道.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      toast(e.message);
    }
  };
  $('import').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 100000) throw Error('文件太大了，请选择轨道作品 JSON。');
      const data = M.validate(JSON.parse(await file.text()));
      switchMode(-1, true);
      parts = data;
      uid = Math.max(...parts.map((p) => p.id)) + 1;
      persist();
      update();
      $('library').close();
      toast('作品导入成功。');
    } catch (e) {
      toast(e.message);
    }
    e.target.value = '';
  };
  canvas.addEventListener('keydown', (e) => {
    if (running) return;
    const p = parts.find((p) => p.id === selected);
    if (!p || locked.includes(p.id)) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      edit('delete');
    } else if (e.key.toLowerCase() === 'r') edit('rotate');
    else if (
      ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
    ) {
      e.preventDefault();
      checkpoint();
      p.x = clamp(
        p.x + (e.key === 'ArrowLeft' ? -10 : e.key === 'ArrowRight' ? 10 : 0),
        M.W,
      );
      p.y = clamp(
        p.y + (e.key === 'ArrowUp' ? -10 : e.key === 'ArrowDown' ? 10 : 0),
        M.H,
      );
      changed();
    }
  });
  document.addEventListener('visibilitychange', () => {
    last = 0;
    if (document.hidden && running && !paused) $('pause').click();
  });
  function frame(time) {
    const dt = last ? Math.min(0.05, (time - last) / 1000) : 0;
    last = time;
    if (running && !paused && !finished) {
      M.tick(b, parts, dt);
      recordTrace(dt);
      if (b.events.includes('bell')) beep(760);
      if (b.events.includes('spring')) beep(480);
      if (b.events.includes('launcher')) beep(620);
      if (b.won || b.lost) result();
    }
    if (replaying && trail.length) {
      traceClock += dt;
      while (
        replayIndex < trail.length - 1 &&
        traceClock >= trail[replayIndex + 1].t - trail[replayIndex].t
      ) {
        traceClock -= trail[replayIndex + 1].t - trail[replayIndex].t;
        replayIndex++;
      }
      if (replayIndex >= trail.length - 1) {
        replaying = false;
        traceClock = 0;
      }
      syncReplay();
    }
    render();
    requestAnimationFrame(frame);
  }
  switchMode(-1);
  markProgress();
  requestAnimationFrame(frame);
})();
