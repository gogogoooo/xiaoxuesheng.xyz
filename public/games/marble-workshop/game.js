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
          localStorage.setItem(DRAFT, JSON.stringify({ version: 1, parts }));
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
    $('result').hidden = true;
    $('pause').disabled = true;
    $('pause').textContent = 'Ⅱ 暂停';
    $('run').textContent = '▶ 放球';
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
    parts.forEach((p) => drawPart(p));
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
    if (b?.won && finished) {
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
      button.append(thumbnail(type));
      const label = document.createElement('span');
      label.textContent = M.TYPES[type].name;
      button.append(label);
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
    const own = M.segments(p).flat();
    let best = 19,
      offset = null;
    for (const other of parts) {
      if (other.id === p.id) continue;
      for (const a of own)
        for (const b of M.segments(other).flat()) {
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < best) {
            best = d;
            offset = { x: b.x - a.x, y: b.y - a.y };
          }
        }
    }
    if (offset) {
      p.x += offset.x;
      p.y += offset.y;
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
        localStorage.setItem(DRAFT, JSON.stringify({ version: 1, parts }));
      } catch {}
    stop();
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
    $('scene-name').textContent =
      level < 0
        ? '01 / 自由工坊'
        : `${String(level + 1).padStart(2, '0')} / ${M.LEVELS[level].name}`;
    document
      .querySelectorAll('#levels button')
      .forEach((el, i) => el.classList.toggle('active', i === level));
    palette();
    update();
  }
  $('free').onclick = () => switchMode(-1);
  $('challenge').onclick = () => switchMode(0);
  M.LEVELS.forEach((l, i) => {
    const btn = document.createElement('button');
    btn.textContent = `${i + 1} · ${l.name}`;
    btn.onclick = () => switchMode(i);
    $('levels').append(btn);
  });
  function result() {
    finished = true;
    const bells = level < 0 ? 0 : M.LEVELS[level].bells || 0;
    const win = b.won && b.rung.length >= bells;
    $('result-icon').textContent = win ? '✦' : '↺';
    $('result-title').textContent = win
      ? '小球到家啦！'
      : b.won
        ? '还有铃铛没响哦'
        : '再搭一小步，试试看';
    $('result-text').textContent = win
      ? `叮咚！这趟旅行用了 ${b.elapsed.toFixed(1)} 秒。你可以继续改造这条小路。`
      : b.won
        ? '调整路线，让小球经过两只铃铛再回家。'
        : '轨道保留着。收球后移动一块零件，再放一次球吧。';
    $('keep').hidden = !(win && level >= 0);
    $('result').hidden = false;
    beep(win ? 880 : 330);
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
      M.validate({ version: 1, parts });
      const saved = read(STORAGE, []);
      if (!Array.isArray(saved))
        throw Error('作品库读取失败，请导出当前作品。');
      if (saved.length >= 20) {
        toast('已保存 20 个作品，可以先导出收藏。');
        return;
      }
      saved.push({
        version: 1,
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
      M.validate({ version: 1, parts });
      const url = URL.createObjectURL(
        new Blob([JSON.stringify({ version: 1, parts }, null, 2)], {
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
      if (b.events.includes('bell')) beep(760);
      if (b.events.includes('spring')) beep(480);
      if (b.won || b.lost) result();
    }
    render();
    requestAnimationFrame(frame);
  }
  switchMode(-1);
  requestAnimationFrame(frame);
})();
