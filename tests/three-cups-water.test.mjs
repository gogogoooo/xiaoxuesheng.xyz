import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../public/games/three-cups-water/index.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]+?)<\/script>/)?.[1];
assert.ok(script, 'game contains its inline script');

function mount(address = 'https://example.test/games/three-cups-water/') {
  let focus;
  let updates = 0;
  function node() {
    const attrs = new Map();
    const listeners = new Map();
    const children = new Map();
    const classes = new Set();
    return {
      appended: [], dataset: {}, style: { setProperty() {} },
      classList: {
        add: (...values) => values.forEach(value => classes.add(value)),
        remove: (...values) => values.forEach(value => classes.delete(value)),
        toggle: (value, enabled) => enabled ? classes.add(value) : classes.delete(value),
        contains: value => classes.has(value),
      },
      focus() { focus = this; },
      append(child) { this.appended.push(child); },
      setAttribute(key, value) { attrs.set(key, value); },
      getAttribute(key) { return attrs.get(key); },
      querySelector(selector) {
        if (!children.has(selector)) children.set(selector, node());
        return children.get(selector);
      },
      addEventListener(type, fn) { listeners.set(type, fn); },
      fire(type = 'click', event = {}) { listeners.get(type)?.(event); },
    };
  }
  const ids = new Map([...html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)].map(([tag, id]) => {
    const el = node();
    el.hidden = /\shidden(?:\s|>)/.test(tag);
    return [id, el];
  }));
  const get = id => {
    const el = ids.get(id);
    assert.ok(el, 'expected markup ID: ' + id);
    return el;
  };
  const window = {
    location: { href: address },
    history: {
      state: { marker: 1 },
      replaceState(state, _title, href) {
        assert.equal(state, this.state);
        window.location.href = href;
        updates++;
      },
    },
  };
  const context = { document: { getElementById: get, createElement: node }, window, URL, matchMedia: () => ({ matches: true }) };
  runInNewContext(script, context);
  return {
    get, window,
    state: () => JSON.parse(runInNewContext('JSON.stringify({level,water,won,selected,hintFrom,hintTo})', context)),
    updates: () => updates,
    focus: () => focus,
    choices: get('level-options').appended,
    cups: get('cups').appended,
    choose(i) { get('level-picker-toggle').fire(); this.choices[i].fire(); },
    solve() {
      for (let i = 0; i < 16; i++) {
        if (this.state().won) return;
        get('hint').fire();
        const { hintFrom, hintTo } = this.state();
        this.cups[hintFrom].fire();
        this.cups[hintTo].fire();
      }
      assert.fail('hints failed to solve the level');
    },
  };
}

const base = 'https://example.test/games/three-cups-water/';
const targets = [2, 1, 4, 5, 2, 3, 2, 4, 1, 4, 1, 6, 2, 1, 6, 4];
const capacities = [[8,5,3],[5,3,2],[7,5,2],[9,6,2],[7,4,3],[10,5,4],[9,6,5],[8,5,3],[6,3,2],[9,3,2],[7,5,3],[9,8,5],[10,4,3],[9,7,3],[8,4,3],[10,7,5]];
const levelCount = targets.length;
test('the base link starts at level 1; URLs can directly open all sixteen puzzles, preserving the original eight', () => {
  assert.equal(mount().window.location.href, base);
  for (let index = 0; index < targets.length; index++) {
    const page = mount(base + '?level=' + (index + 1));
    assert.equal(page.state().level, index);
    assert.deepEqual(page.state().water, [capacities[index][0], 0, 0]);
    assert.equal(page.get('target-number').textContent, targets[index]);
    page.cups.forEach((cup, i) => assert.match(cup.getAttribute('aria-label'), new RegExp('能装 ' + capacities[index][i] + ' 毫升')));
    assert.equal(page.choices.filter(choice => choice.getAttribute('aria-current') === 'true').length, 1);
    assert.equal(page.choices[index].getAttribute('aria-current'), 'true');
    assert.equal(page.updates(), 0);
  }
});

test('an invalid or ambiguous level falls back to 1 and preserves other URL parts', () => {
  for (const query of ['level=', 'level=-1', 'level=17', 'level=4.0', 'level=04', 'level=four', 'level=4&level=5']) {
    const page = mount(base + '?' + query + '&via=link#game');
    const url = new URL(page.window.location.href);
    assert.equal(page.state().level, 0);
    assert.deepEqual(url.searchParams.getAll('level'), ['1']);
    assert.equal(url.searchParams.get('via'), 'link');
    assert.equal(url.hash, '#game');
  }
});

test('the picker is keyboard dismissible and switching levels resets only the puzzle state', () => {
  const page = mount(base + '?via=share#game');
  assert.equal(page.get('level-picker').hidden, true);
  page.cups[0].fire();
  page.cups[1].fire();
  const before = page.state();
  page.get('level-picker-toggle').fire();
  assert.equal(page.get('level-picker-toggle').getAttribute('aria-expanded'), 'true');
  assert.equal(page.focus(), page.choices[0]);
  page.get('level-picker').fire('keydown', { key: 'Escape' });
  assert.equal(page.get('level-picker').hidden, true);
  assert.equal(page.focus(), page.get('level-picker-toggle'));
  assert.deepEqual(page.state(), before);

  page.choose(0);
  assert.deepEqual(page.state(), before, 'reselecting the current level does not discard water');
  page.choose(3);
  assert.equal(page.get('level-picker').hidden, true);
  assert.deepEqual(page.state().water, [9, 0, 0]);
  assert.equal(page.state().selected, null);
  assert.equal(page.get('undo').disabled, true);
  assert.equal(page.focus(), page.cups[0]);
  assert.match(page.get('signal').textContent, /第 4 关，量出 5 毫升/);
  const url = new URL(page.window.location.href);
  assert.equal(url.searchParams.get('level'), '4');
  assert.equal(url.searchParams.get('via'), 'share');
  assert.equal(url.hash, '#game');
});

test('hints, undo, reset, Next and replay still work with URL sync from every level', () => {
  const page = mount();
  for (let index = 0; index < levelCount; index++) {
    assert.equal(page.state().level, index);
    const initial = page.state().water;
    page.solve();
    assert.equal(page.get('finish').hidden, false);
    const win = page.state();
    page.get('undo').fire();
    assert.equal(page.state().won, false);
    page.solve();
    assert.deepEqual(page.state().water, win.water);
    page.get('reset').fire();
    assert.deepEqual(page.state().water, initial);
    page.solve();
    assert.equal(page.get('next').textContent, index === levelCount - 1 ? '再玩一轮' : '下一关');
    if (index === levelCount - 1) assert.equal(page.get('finish-text').textContent, '全部关卡都过啦！');
    page.get('next').fire();
    assert.equal(new URL(page.window.location.href).searchParams.get('level'), String((index + 1) % levelCount + 1));
    assert.equal(page.focus(), page.cups[0]);
  }
  assert.equal(page.state().level, 0);
  const directLast = mount(base + '?level=' + levelCount);
  directLast.solve();
  assert.equal(directLast.get('finish-text').textContent, '量对啦！');
});

function shortestDistance(cap, target) {
  const first = [cap[0],0,0];
  const queue = [[first,0]];
  const visited = new Set([first.join()]);
  for (let i = 0; i < queue.length; i++) {
    const [water, distance] = queue[i];
    if (water.includes(target)) return distance;
    for (let from = 0; from < water.length; from++) {
      for (let to = 0; to < water.length; to++) {
        if (from === to || water[from] === 0 || water[to] === cap[to]) continue;
        const next = water.slice();
        const missing = cap[to] - water[to];
        if (water[from] <= missing) {
          next[from] = 0;
          next[to] += water[from];
        } else {
          next[from] -= missing;
          next[to] = cap[to];
        }
        const key = next.join();
        if (!visited.has(key)) {
          visited.add(key);
          queue.push([next, distance + 1]);
        }
      }
    }
  }
  return Infinity;
}

test('new puzzles are distinct, fit within ten and need only two to six pours', () => {
  const originalShapes = new Set(capacities.slice(0, 8).map(cap => cap.join()));
  const newShapes = new Set();
  for (let i = 8; i < levelCount; i++) {
    const cap = capacities[i], target = targets[i];
    assert(cap[0] > cap[1] && cap[1] > cap[2] && cap[2] >= 1 && cap[0] <= 10);
    assert(Number.isInteger(target) && target > 0 && target < cap[0]);
    assert(!originalShapes.has(cap.join()) && !newShapes.has(cap.join()));
    newShapes.add(cap.join());
  }
  assert.deepEqual(capacities.slice(8).map((cap, i) => shortestDistance(cap, targets[i + 8])), [2,2,3,3,4,4,5,6]);
});
