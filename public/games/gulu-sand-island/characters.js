// Orthographic toy portraits, drawn from the same blocks on the board and in the picker.
(function () {
  const ink = '#403d32',
    skin = '#f2cea1',
    hair = '#765238';
  function draw(ctx, role, stride = 0) {
    function polygon(points, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fill();
    }
    function block(x, y, w, h, color, d = 2) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
      polygon(
        [
          [x, y],
          [x + d, y - d],
          [x + w + d, y - d],
          [x + w, y],
        ],
        color,
      );
      polygon(
        [
          [x, y],
          [x + d, y - d],
          [x + w + d, y - d],
          [x + w, y],
        ],
        '#ffffff49',
      );
      polygon(
        [
          [x + w, y],
          [x + w + d, y - d],
          [x + w + d, y + h - d],
          [x + w, y + h],
        ],
        color,
      );
      polygon(
        [
          [x + w, y],
          [x + w + d, y - d],
          [x + w + d, y + h - d],
          [x + w, y + h],
        ],
        '#272b2738',
      );
    }
    const dog = role === 'dog',
      cat = role === 'cat',
      elephant = role === 'elephant',
      giraffe = role === 'giraffe';
    if (dog || cat || elephant || giraffe) {
      const hide = dog
        ? '#ab7549'
        : cat
          ? '#d39351'
          : elephant
            ? '#8d9ca4'
            : '#d7a659';
      const leg = giraffe ? 11 : elephant ? 7 : 5;
      const bodyY = -leg - (elephant ? 10 : 7);
      for (const [x, step] of [
        [-8, stride],
        [3, -stride],
        [-5, -stride],
        [6, stride],
      ])
        block(
          x,
          -leg + Math.min(0, step),
          giraffe ? 2 : 3,
          leg - Math.abs(step),
          hide,
          1,
        );
      block(-9, bodyY, 17, -leg - bodyY, hide);
      if (giraffe) {
        ctx.translate(stride * 0.28, -Math.abs(stride) * 0.35);
        block(2, -29, 4, 17, hide);
        block(2, -23, 2, 3, hair, 0);
        block(4, -27, 2, 2, hair, 0);
        block(0, -31, 10, 5, hide);
        block(1, -35, 2, 4, hair, 1);
        block(6, -35, 2, 4, hair, 1);
        block(-3, -31, 4, 2, hide, 1);
        block(-6, bodyY + 1, 4, 3, hair, 0);
        block(6, -30, 1.8, 1.8, ink, 0);
      } else if (elephant) {
        block(0, -22, 11, 11, hide);
        block(-3, -21, 7, 10, '#788791');
        ctx.save();
        ctx.translate(9, -15);
        ctx.rotate(stride * 0.09);
        ctx.translate(-9, 15);
        block(9, -15, 4, 12, hide, 1);
        block(12, -6, 4, 3, hide, 1);
        block(15, -15, 3, 12, hide, 1);
        ctx.restore();
        block(8, -20, 2, 2, ink, 0);
        block(6, -12, 3, 2, '#f9e6be', 1);
      } else {
        block(-12, bodyY - 4 + stride * 0.4, 3, 7, hide, 1);
        if (dog) block(-15, bodyY - 4 - stride, 4, 3, hair, 1);
        if (cat) block(-14, bodyY - 6 + stride * 0.4, 4, 3, hair, 1);
        block(-1, -21, 11, 9, hide);
        if (cat) {
          for (const x of [-1, 6])
            polygon(
              [
                [x, -21],
                [x, -28],
                [x + 5, -21],
              ],
              hide,
            );
          block(1, -20, 2, 2, hair, 0);
          block(4, -20, 2, 2, hair, 0);
        } else {
          block(-3, -23, 4, 10, hair);
          block(7, -16, 6, 4, '#dbb78c');
        }
        block(6, -18, 2, 2, ink, 0);
        block(dog ? 12 : 9, -15, 2, 2, ink, 0);
      }
      return;
    }
    const elder = role === 'elder',
      chef = role === 'chef',
      girl = role === 'girl';
    const shirt = elder
      ? '#759282'
      : chef
        ? '#f4ecda'
        : girl
          ? '#b97871'
          : '#edb14f';
    for (const [x, step] of [
      [-5, stride],
      [1, -stride],
    ])
      block(x, -8 + step, 4, 7 - Math.abs(step) * 0.5, '#4c6565');
    block(-6, -17, 12, 11, shirt);
    block(-8, -16 - stride, 3, 8, skin, 1);
    block(6, -15 + stride, 3, 7, skin, 1);
    block(-5, -26, 11, 10, skin);
    block(-5, -27, 11, 3, elder ? '#b8b9ad' : hair);
    if (girl) {
      block(-9, -23 + stride * 0.6, 4, 8, hair);
      block(6, -23 - stride * 0.6, 4, 7, hair);
      block(-9, -24, 4, 2, shirt, 1);
    }
    if (elder) {
      block(-4, -30, 6, 4, '#d5d5c8');
      block(-4, -21, 10, 2, '#5a6056', 0);
      block(9, -12 + stride, 2, 12, hair, 1);
      block(-2, -18, 6, 3, '#d5d5c8', 1);
    }
    if (chef) {
      ctx.save();
      ctx.translate(0, -Math.abs(stride) * 0.6);
      block(-5, -30, 12, 5, '#ebe7d7');
      for (const [x, y] of [
        [-8, -34],
        [-3, -36],
        [3, -35],
      ])
        block(x, y, 6, 5, '#faf7e9');
      ctx.restore();
      block(-3, -16, 7, 2, '#ad5948', 1);
    }
    for (const x of [-2, 3]) block(x, -22, 1.6, 1.8, ink, 0);
  }
  globalThis.drawSandboxToy = draw;
})();
