import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHash } from 'node:crypto';

const base = new URL('../public/games/quicksand-simulator/', import.meta.url);
// Execute the real classic scripts with DOM/Canvas adapters. Browser visual QA is separate.
function boot() {
  let frame,
    drawCalls = 0;
  const paintedEllipses = [];
  const context2d = new Proxy(
    {},
    {
      get(target, key) {
        if (key in target) return target[key];
        return (...args) => {
          if (key === 'beginPath') target.pendingEllipse = null;
          if (key === 'ellipse') target.pendingEllipse = args;
          if (key === 'fill' && target.pendingEllipse) {
            paintedEllipses.push({
              color: target.fillStyle,
              args: target.pendingEllipse,
            });
            target.pendingEllipse = null;
          }
          if (['lineTo', 'moveTo', 'fillRect', 'ellipse'].includes(key)) {
            assert.ok(
              args.filter((v) => typeof v === 'number').every(Number.isFinite),
              `Invalid ${key} coordinates`,
            );
            drawCalls++;
          }
        };
      },
    },
  );
  function element(id, dataset = {}) {
    return {
      id,
      dataset,
      style: {},
      value: '',
      textContent: '',
      hidden: id === 'help-panel',
      attrs: {},
      handlers: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener(type, fn) {
        this.handlers[type] = fn;
      },
      setAttribute(key, value) {
        this.attrs[key] = value;
      },
      getContext() {
        return context2d;
      },
      getBoundingClientRect() {
        return { width: 900, height: 730, left: 0, top: 0 };
      },
      focus() {},
      setPointerCapture() {},
      matches() {
        return false;
      },
    };
  }
  const html = fs.readFileSync(new URL('index.html', base), 'utf8');
  const elements = Object.fromEntries(
    [...html.matchAll(/id="([^"]+)"/g)].map(([, id]) => [id, element(id)]),
  );
  const groups = {
    '[data-tool]': ['paint', 'erase', 'orbit'].map((tool) =>
      element(tool, { tool }),
    ),
    '[data-material]': [...html.matchAll(/data-material="([^"]+)"/g)].map(
      ([, material]) => element(material, { material }),
    ),
    '[data-move]': ['w', 'a', 's', 'd'].map((move) => element(move, { move })),
  };
  const docHandlers = {};
  const sandbox = {
    document: {
      getElementById: (id) => elements[id],
      createElement: () => element('cache'),
      querySelectorAll: (q) => groups[q],
      addEventListener: (e, fn) => (docHandlers[e] = fn),
    },
    devicePixelRatio: 1,
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class {
      observe() {}
    },
    performance: { now: () => 0 },
    setTimeout: () => 1,
    clearTimeout() {},
    requestAnimationFrame: (fn) => (frame = fn),
    addEventListener() {},
  };
  sandbox.window = sandbox;
  const scope = vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(new URL('physics.js', base), 'utf8'), scope);
  vm.runInContext(fs.readFileSync(new URL('characters.js', base), 'utf8'), scope);
  vm.runInContext(fs.readFileSync(new URL('game.js', base), 'utf8'), scope);
  let time = 0;
  return {
    elements,
    groups,
    docHandlers,
    tick(n = 1) {
      for (let i = 0; i < n; i++) {
        time += 1000 / 60;
        frame(time);
      }
    },
    draws: () => drawCalls,
    cheeseHoles: () =>
      paintedEllipses.filter((item) => item.color === '#b47d1e').length,
    event(id, type, options = {}) {
      elements[id].handlers[type]({
        preventDefault() {},
        pointerId: 1,
        isPrimary: true,
        button: 0,
        target: elements[id],
        ...options,
      });
    },
  };
}

test('classic scripts initialize, render finite geometry, place clones and reset through UI events', () => {
  const app = boot();
  app.tick(10);
  assert.ok(app.draws() > 100);
  app.event('clone', 'click');
  app.event('world', 'pointerdown', { clientX: 450, clientY: 416 });
  app.event('world', 'pointerup');
  app.tick(10);
  assert.equal(app.elements['clone-count'].textContent, 1);
  app.event('reset', 'click');
  app.tick(10);
  assert.equal(app.elements['clone-count'].textContent, 0);
  assert.equal(app.elements.coverage.textContent, '0%');
  app.groups['[data-tool]'][0].handlers.click();
  app.event('world', 'pointerdown', { clientX: 450, clientY: 416 });
  app.event('world', 'pointerup');
  app.tick(10);
  assert.notEqual(app.elements.coverage.textContent, '0%');
  app.event('world', 'pointerdown', { clientX: 450, clientY: 416, button: 2 });
  app.event('world', 'pointerup');
  app.tick(10);
  assert.equal(app.elements.coverage.textContent, '0%');
});

test('cheese button selects the material and draws its pool', () => {
  const app = boot();
  const cheese = app.groups['[data-material]'].find(
    (button) => button.dataset.material === 'cheese',
  );
  assert.ok(cheese, '芝士材质按钮应显示在面板中');
  cheese.handlers.click();
  assert.equal(cheese.attrs['aria-pressed'], true);
  app.event('reset', 'click');
  app.event('world', 'pointerdown', { clientX: 450, clientY: 416 });
  app.event('world', 'pointerup');
  app.tick(10);
  assert.notEqual(app.elements.coverage.textContent, '0%');
});

test('cheese surface has visible holes that disappear when the pool is erased', () => {
  const app = boot();
  app.tick();
  const initialHoles = app.cheeseHoles();
  assert.ok(initialHoles > 0, '初始芝士流沙应绘出洞洞');
  app.event('reset', 'click');
  app.tick();
  assert.equal(app.cheeseHoles(), initialHoles, '重置后不应继续绘制洞洞');
});

test('camera, help and pause UI remain operable', () => {
  const app = boot();
  app.tick();
  app.event('world', 'wheel', { deltaY: -100 });
  assert.equal(app.elements['zoom-value'].textContent, '111%');
  app.event('view-reset', 'click');
  assert.equal(app.elements['zoom-value'].textContent, '100%');
  app.groups['[data-tool]'][2].handlers.click();
  app.event('world', 'pointerdown', { clientX: 450, clientY: 416 });
  app.event('world', 'pointermove', { clientX: 600, clientY: 460 });
  app.event('world', 'pointerup');
  app.tick();
  app.event('help', 'click');
  assert.equal(app.elements['help-panel'].hidden, false);
  assert.equal(app.elements.pause.attrs['aria-pressed'], true);
  app.event('help-close', 'click');
  assert.equal(app.elements['help-panel'].hidden, true);
  assert.equal(app.elements.pause.attrs['aria-pressed'], false);
});

test('offline entry uses only existing relative classic scripts and styles', () => {
  const html = fs.readFileSync(new URL('index.html', base), 'utf8');
  const references = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(
    (m) => m[1],
  );
  for (const ref of references) {
    assert.ok(!/^(?:https?:|\/\/|\/)/.test(ref));
    assert.ok(fs.existsSync(new URL(ref, base)));
  }
  assert.ok(!html.includes('type="module"'));
});

test('entry versions every game asset using their shared content hash', () => {
  const assets = ['physics.js', 'characters.js', 'game.js', 'style.css'];
  const hash = createHash('sha256');
  for (const asset of assets)
    hash.update(fs.readFileSync(new URL(asset, base), 'utf8').replaceAll('\r\n', '\n'));
  const version = hash.digest('hex').slice(0, 12);
  const html = fs.readFileSync(new URL('index.html', base), 'utf8');
  for (const asset of assets) {
    assert.ok(
      html.includes(`"${asset}?v=${version}"`),
      `${asset} should use current shared asset version ${version}`,
    );
  }
});
