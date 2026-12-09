(() => {
  const get = id => document.getElementById(id);
  const physics = globalThis.QuicksandPhysics;
  const world = physics.createWorld();
  physics.spawnClone(world, 17, 14);
  const sand = get('sand'), ctx = sand.getContext('2d');
  const tiles = physics.SIZE, tileW = sand.width / tiles, tileH = sand.height / tiles;
  const materials = Object.entries(physics.MATERIALS);
  let rescue = makeRescue(), free = false, selected = false, drawing = false;
  let material = 'sand', target = null, paintPointer = null, drag = null;
  const pressed = (id, active) => get(id).setAttribute('aria-pressed', String(active));
  const messages = {
    gap: '把木板拖到这里，也可以先点木板', ready: '点小旗，去接它！',
    out: '过桥啦！去找蓝帽伙伴', home: '接到啦！一起回基地',
    done: '到家啦！送你一张星星贴纸'
  };
  function update() {
    const phase = rescue.phase;
    get('island').hidden = free;
    get('island').style.display = free ? 'none' : 'block';
    sand.hidden = !free;
    get('mission').hidden = free;
    get('sandbox').hidden = !free;
    get('gap').hidden = free || phase !== 'gap';
    get('sticker').hidden = free || phase !== 'done';
    get('bridge').setAttribute('visibility', phase === 'gap' ? 'hidden' : 'visible');
    get('plank').disabled = phase !== 'gap';
    get('flag').disabled = phase !== 'ready';
    get('plank').classList.toggle('next', phase === 'gap' && !selected);
    get('gap').classList.toggle('next', selected);
    get('flag').classList.toggle('next', phase === 'ready');
    pressed('rescue', !free); pressed('free', free); pressed('plank', selected);
    pressed('draw', drawing); pressed('walk', !drawing);
    for (const [key] of materials) pressed('mat-' + key, drawing && material === key);
    get('hint').textContent = free
      ? (drawing ? '🖍 拖一拖，画出' + physics.MATERIALS[material].name : '👣 点沙盘，让橙帽走过去')
      : (phase === 'gap' && selected ? '👇 点水沟上的 ＋，搭好桥' : messages[phase]);
  }
  function cancelDrag() {
    drag = null;
    get('plank').style.transform = '';
    get('plank').style.zIndex = '';
  }
  function mode(next) {
    cancelDrag();
    paintPointer = target = null;
    selected = false;
    free = next;
    update();
  }
  get('free').onclick = () => mode(true);
  get('rescue').onclick = () => mode(false);
  get('again').onclick = () => { rescue = makeRescue(); mode(false); };
  function place() {
    if (selected && !free) { rescue.place(); selected = false; update(); }
  }
  const plank = get('plank');
  plank.onclick = () => { if (!free && rescue.phase === 'gap') { selected = true; update(); } };
  plank.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    drag = {x:e.clientX, y:e.clientY, id:e.pointerId};
    plank.setPointerCapture(e.pointerId);
    selected = true;
    update();
  };
  plank.onpointermove = e => {
    if (drag?.id !== e.pointerId) return;
    plank.style.zIndex = '2';
    plank.style.transform = 'translate('+ (e.clientX-drag.x)+'px,'+(e.clientY-drag.y)+'px)';
  };
  plank.onpointerup = e => {
    if (drag?.id !== e.pointerId) return;
    const rect = get('gap').getBoundingClientRect();
    cancelDrag();
    if (e.clientX >= rect.left-18 && e.clientX <= rect.right+18 &&
        e.clientY >= rect.top-18 && e.clientY <= rect.bottom+18) place();
  };
  plank.onlostpointercapture = cancelDrag;
  get('gap').onclick = place;
  get('flag').onclick = () => { rescue.go(); update(); };
  function tool(draw) { drawing = draw; target = paintPointer = null; update(); }
  get('draw').onclick = () => tool(true);
  get('walk').onclick = () => tool(false);
  for (const [key, m] of materials) {
    const b = document.createElement('button');
    b.id = 'mat-' + key; b.textContent = m.name; b.style.setProperty('--color', m.color);
    b.onclick = () => { material = key; tool(true); };
    get('palette').append(b);
  }
  function point(e) {
    const r = sand.getBoundingClientRect();
    return {x:physics.clamp((e.clientX-r.left)/r.width*tiles, .35, tiles-.35),
      z:physics.clamp((e.clientY-r.top)/r.height*tiles, .35, tiles-.35)};
  }
  let lastPaint;
  function stroke(p) {
    const steps = Math.max(1, Math.ceil(Math.hypot(p.x-lastPaint.x,p.z-lastPaint.z)));
    for (let i=1; i<=steps; i++) physics.paint(world,lastPaint.x+(p.x-lastPaint.x)*i/steps,
      lastPaint.z+(p.z-lastPaint.z)*i/steps,1.65,material);
    lastPaint = p;
  }
  sand.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    const p = point(e);
    if (!drawing) { target = p; return; }
    paintPointer = e.pointerId;
    sand.setPointerCapture(e.pointerId);
    lastPaint = p; stroke(p);
  };
  sand.onpointermove = e => { if (paintPointer === e.pointerId) stroke(point(e)); };
  sand.onlostpointercapture = () => { paintPointer = null; };
  function sandbox(dt) {
    const player = world.player;
    let x = 0, z = 0;
    if (target) {
      x = target.x-player.x; z = target.z-player.z;
      if (Math.hypot(x,z)<.25) { x=z=0; target=null; }
    }
    physics.step(world, dt, {x,z});
    ctx.fillStyle = '#b8d88a'; ctx.fillRect(0,0,sand.width,sand.height);
    for (let i=0;i<world.cells.length;i++) {
      const k=world.cells[i], m=physics.MATERIALS[k], left=i%tiles*tileW, top=Math.floor(i/tiles)*tileH;
      if (m) { ctx.fillStyle=m.color; ctx.fillRect(left,top,tileW+.4,tileH+.4); }
      ctx.fillStyle=m ? m.dark : '#a4c97d';
      ctx.font='bold 13px sans-serif';
      ctx.fillText(({sand:'∴',chocolate:'▰',ketchup:'≈',cheese:'○'})[k] || '•',left+3,top+12);
    }
    for (const actor of [...world.clones,player]) {
      if (actor.hidden) continue;
      const ax=actor.x*tileW, ay=actor.z*tileH;
      ctx.save(); ctx.translate(ax,ay); ctx.beginPath(); ctx.rect(-18,-48,36,50); ctx.clip();
      ctx.translate(0,actor.depth*15); ctx.fillStyle=actor.player?'#ed883e':'#4388cb';
      ctx.fillRect(-9,-16,18,17); ctx.fillStyle='#ffdab0'; ctx.fillRect(-12,-32,24,18);
      ctx.fillStyle=actor.player?'#ed883e':'#4388cb'; ctx.fillRect(-13,-38,26,9);
      ctx.fillStyle='#413f39'; ctx.fillRect(-6,-26,2,3); ctx.fillRect(5,-26,2,3);
      ctx.fillRect(-2,-20,5,2); ctx.restore();
    }
  }
  let previous;
  function frame(time) {
    const dt=Math.min((time-(previous ?? time))/1000,.05); previous=time;
    if (free) sandbox(dt);
    else {
      const phase=rescue.phase;
      rescue.tick(dt);
      if (phase!==rescue.phase) update();
      const walking=['out','home'].includes(rescue.phase);
      const feet=148+(walking ? Math.sin(time/64)*2 : 0);
      get('hero').setAttribute('transform','translate('+rescue.x+' '+feet+')');
      const follows=['home','done'].includes(rescue.phase);
      get('friend').setAttribute('transform','translate('+(follows ? rescue.x+33 : 337)+' '+(follows ? feet+3 : 148)+')');
    }
    requestAnimationFrame(frame);
  }
  update(); requestAnimationFrame(frame);
})();
