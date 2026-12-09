// Positions follow the bridge centerline. A mode switch pauses the trip.
globalThis.makeRescue = function () {
  let phase = 'gap', x = 83;
  return {
    get phase() { return phase; },
    get x() { return x; },
    place() { if (phase === 'gap') phase = 'ready'; },
    go() { if (phase === 'ready') phase = 'out'; },
    tick(dt) {
      if (phase === 'out') {
        x = Math.min(304, x + dt * 94);
        if (x === 304) phase = 'home';
      } else if (phase === 'home') {
        x = Math.max(70, x - dt * 94);
        if (x === 70) phase = 'done';
      }
    }
  };
};
