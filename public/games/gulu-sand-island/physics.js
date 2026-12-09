/* Independent deterministic simulation. Classic script so file:// works without a server. */
(function (root) {
  'use strict';
  const SIZE = 36;
  const HEIGHT = 1.85;
  const MAX_CLONES = 24;
  const MATERIALS = {
    sand: {
      name: '黄沙',
      color: '#d6ae5f',
      dark: '#ad813a',
      light: '#eed598',
      buoyancy: 0.68,
      viscosity: 0.44,
    },
    chocolate: {
      name: '巧克力',
      color: '#79523c',
      dark: '#543624',
      light: '#bd8862',
      buoyancy: 0.42,
      viscosity: 0.27,
    },
    ketchup: {
      name: '番茄酱',
      color: '#cc5941',
      dark: '#9d3c2c',
      light: '#f39972',
      buoyancy: 0.15,
      viscosity: 0.6,
    },
    cheese: {
      name: '芝士',
      color: '#f4c951',
      dark: '#cb921e',
      light: '#ffe38b',
      buoyancy: 0.82,
      viscosity: 0.34,
    },
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const safe = (x, z) => x >= 1 && x < 6 && z >= 1 && z < 6;
  const ROLES = {
    boy: ['小男孩', 1], girl: ['小女孩', 1.30], cat: ['猫', 1.50], dog: ['狗', 1.75],
    elephant: ['大象', 0.60], giraffe: ['长颈鹿', 1.15], elder: ['老人', 0.45], chef: ['厨师', 0.85],
  };
  const roleIds = Object.keys(ROLES);
  function actor(id, player, role = 'boy') {
    return {
      id, role,
      player,
      x: 3.5,
      z: 3.5,
      depth: 0,
      heading: 0,
      phase: 0,
      moving: false,
      material: null,
      respawns: 0,
      hidden: 0,
      turn: 0,
      dx: 1,
      dz: 0,
    };
  }
  function createWorld(random = Math.random) {
    return {
      cells: Array(SIZE * SIZE).fill(null),
      player: actor(0, true),
      clones: [],
      random,
      nextId: 1,
    };
  }
  function materialAt(world, x, z) {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return null;
    return world.cells[Math.floor(z) * SIZE + Math.floor(x)];
  }
  function paint(world, x, z, radius, material) {
    if (material !== null && !MATERIALS[material]) return 0;
    let changed = 0;
    for (
      let iz = Math.max(0, Math.floor(z - radius));
      iz <= Math.min(SIZE - 1, Math.ceil(z + radius));
      iz++
    ) {
      for (
        let ix = Math.max(0, Math.floor(x - radius));
        ix <= Math.min(SIZE - 1, Math.ceil(x + radius));
        ix++
      ) {
        if (safe(ix, iz) || Math.hypot(ix + 0.5 - x, iz + 0.5 - z) > radius)
          continue;
        const index = iz * SIZE + ix;
        if (world.cells[index] !== material) {
          world.cells[index] = material;
          changed++;
        }
      }
    }
    return changed;
  }
  function spawnClone(world, x, z) {
    if (
      world.clones.length >= MAX_CLONES ||
      x < 0 ||
      z < 0 ||
      x >= SIZE ||
      z >= SIZE
    )
      return null;
    const role = roleIds[Math.floor(world.random() * roleIds.length)];
    const clone = actor(world.nextId++, false, role);
    clone.x = clamp(x, 0.5, SIZE - 0.5);
    clone.z = clamp(z, 0.5, SIZE - 0.5);
    clone.turn = 0;
    world.clones.push(clone);
    return clone;
  }
  function setDestination(world, x, z) {
    const player = world.player;
    if (player.hidden || !(x >= 0 && z >= 0 && x < SIZE && z < SIZE)) return;
    player.destination = { x: clamp(x, 0.35, SIZE - 0.35), z: clamp(z, 0.35, SIZE - 0.35) };
  }
  function reset(world) {
    world.cells.fill(null);
    world.clones.length = 0;
    world.player = actor(0, true, world.player.role);
    world.nextId = 1;
  }
  function updateActor(world, a, dt, dx, dz, maxDistance = Infinity) {
    if (a.hidden > 0) {
      a.hidden = Math.max(0, a.hidden - dt);
      if (a.hidden === 0) {
        a.x = 3.5;
        a.z = 3.5;
        a.depth = 0;
        a.material = null;
      }
      return;
    }
    const len = Math.hypot(dx, dz);
    const trying = len > 0.001;
    const before = MATERIALS[materialAt(world, a.x, a.z)];
    const speed =
      (a.player ? 3.7 : 1.7) * ROLES[a.role][1] *
      (before
        ? before.viscosity * Math.max(0.12, 1 - (a.depth / HEIGHT) * 0.85)
        : 1);
    const px = a.x,
      pz = a.z;
    if (trying) {
      const distance = Math.min(speed * dt, maxDistance);
      a.x = clamp(a.x + (dx / len) * distance, 0.35, SIZE - 0.35);
      a.z = clamp(a.z + (dz / len) * distance, 0.35, SIZE - 0.35);
      a.heading = Math.atan2(dx, dz);
    }
    a.moving = Math.hypot(a.x - px, a.z - pz) > 0.0001;
    if (a.moving) a.phase += dt * (before ? 5 : 10) * ROLES[a.role][1];
    a.material = materialAt(world, a.x, a.z);
    const m = MATERIALS[a.material];
    if (m)
      a.depth += (0.2 + (1 - m.buoyancy) * 0.35) * (trying ? 0.68 : 1) * dt;
    else a.depth = Math.max(0, a.depth - dt * 2.3);
    if (a.depth >= HEIGHT) {
      a.depth = HEIGHT;
      a.hidden = 0.7;
      a.respawns++;
      a.moving = false;
    }
  }
  function step(world, dt, move = { x: 0, z: 0 }) {
    dt = clamp(dt, 0, 0.05);
    const player = world.player;
    if (move.x || move.z || player.hidden) player.destination = null;
    const goal = player.destination;
    if (goal) {
      const dx = goal.x - player.x, dz = goal.z - player.z;
      updateActor(world, player, dt, dx, dz, Math.hypot(dx, dz));
      if (player.hidden || Math.hypot(goal.x - player.x, goal.z - player.z) < 0.01)
        player.destination = null;
    } else updateActor(world, player, dt, move.x, move.z);
    for (const a of world.clones) {
      a.turn -= dt;
      if (a.turn <= 0) {
        const angle = world.random() * Math.PI * 2;
        a.dx = Math.cos(angle);
        a.dz = Math.sin(angle);
        a.turn = 1.5 + world.random() * 3;
      }
      if ((a.x < 0.6 && a.dx < 0) || (a.x > SIZE - 0.6 && a.dx > 0)) a.dx *= -1;
      if ((a.z < 0.6 && a.dz < 0) || (a.z > SIZE - 0.6 && a.dz > 0)) a.dz *= -1;
      updateActor(world, a, dt, a.dx, a.dz);
    }
  }
  root.QuicksandPhysics = {
    SIZE, ROLES,
    HEIGHT,
    MAX_CLONES,
    MATERIALS,
    clamp,
    safe,
    createWorld,
    setDestination,
    materialAt,
    paint,
    spawnClone,
    reset,
    step,
  };
})(globalThis);
