import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../ninja-project.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];

test('la version autonome intègre le style, le script et les neuf images', () => {
  assert.ok(script);
  assert.ok(html.includes('<style>'));
  assert.equal(html.match(/data:image\/png;base64,/g)?.length, 9);
  assert.ok(!html.includes("'./assets/"));
  assert.ok(!html.includes('src="./src/'));
  assert.ok(!html.includes('href="./styles.css"'));
  assert.doesNotThrow(() => new Script(script));
});

test('la version autonome démarre sans serveur avec une image intégrée', async () => {
  const errors = [];
  const frames = [];
  const gradient = { addColorStop() {} };
  const contextTarget = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    drawImage: () => {}
  };
  const context = new Proxy(contextTarget, {
    get(object, property) {
      if (property in object) return object[property];
      object[property] = () => {};
      return object[property];
    },
    set(object, property, value) {
      object[property] = value;
      return true;
    }
  });
  const canvas = {
    getContext: () => context,
    addEventListener: () => {},
    focus: () => {}
  };
  const help = { textContent: '' };
  const document = {
    hidden: false,
    querySelector: (selector) => selector === '#game' ? canvas : help,
    addEventListener: () => {}
  };
  const window = { addEventListener: () => {} };
  let lastImage = null;

  class FakeImage {
    constructor() {
      this.naturalWidth = 341;
      this.naturalHeight = 512;
      this.listeners = {};
      lastImage = this;
    }

    addEventListener(name, callback) {
      this.listeners[name] = callback;
    }

    set src(value) {
      this.source = value;
      queueMicrotask(() => this.listeners.load?.());
    }

    get src() {
      return this.source;
    }
  }

  const sandbox = {
    document,
    window,
    Image: FakeImage,
    performance: { now: () => 0 },
    requestAnimationFrame: (callback) => {
      frames.push(callback);
      return frames.length;
    },
    console: {
      error: (...args) => errors.push(args),
      log: () => {},
      warn: () => {}
    },
    queueMicrotask
  };

  const result = runInNewContext(script, sandbox, { timeout: 2000 });
  await result;

  assert.deepEqual(errors, []);
  assert.equal(help.textContent, '');
  assert.equal(frames.length, 1);
  assert.ok(lastImage.src.startsWith('data:image/png;base64,'));

  frames.shift()(100);
  assert.equal(frames.length, 1);
  assert.deepEqual(errors, []);
});
