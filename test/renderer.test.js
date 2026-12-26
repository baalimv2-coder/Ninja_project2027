import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/game.js';
import { createLevel } from '../src/levels.js';
import { getRunPose, Renderer } from '../src/renderer.js';

const createContext = (drawImage = () => {}, onAlpha = () => {}) => {
  const gradient = { addColorStop() {} };
  const target = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    drawImage
  };
  return new Proxy(target, {
    get(object, property) {
      if (property in object) return object[property];
      object[property] = () => {};
      return object[property];
    },
    set(object, property, value) {
      if (property === 'globalAlpha') onAlpha(value);
      object[property] = value;
      return true;
    }
  });
};

test('le rendu peut dessiner tous les états et les effets sans erreur', () => {
  const context = createContext();
  const renderer = new Renderer({ getContext: () => context });
  const game = new Game(createLevel());

  assert.doesNotThrow(() => renderer.render(game, 1 / 60, false));
  game.start();
  renderer.handleEvents([
    { type: 'enemy-hit', x: 200, y: 500 },
    { type: 'player-hit', x: 160, y: 520 },
    { type: 'enemy-down', x: 240, y: 500 },
    { type: 'jump', x: 120, y: 600 },
    { type: 'attack', x: 120, y: 560, facing: 1 }
  ]);
  assert.doesNotThrow(() => renderer.render(game, 1 / 60, true));

  for (const state of ['paused', 'victory', 'gameover']) {
    game.state = state;
    assert.doesNotThrow(() => renderer.render(game, 1 / 60, false));
  }
});

test('le sprite principal anime le buste sans déplacer les bandes basses', () => {
  const calls = [];
  const context = createContext((...args) => calls.push(args));
  const heroImage = { naturalWidth: 341, naturalHeight: 512 };
  const renderer = new Renderer({ getContext: () => context }, { heroImage });
  const game = new Game(createLevel());
  game.start();
  game.player.grounded = true;
  game.player.vx = 0;

  renderer.render(game, 1 / 60, false);

  assert.equal(calls.length, 32);
  const scaleY = 110 / 512;
  const bottom = game.player.y + game.player.h;
  const movingIndex = 12;
  const movingOffset = calls[movingIndex][6] - (bottom - 110 + movingIndex * 16 * scaleY);
  assert.ok(Math.abs(movingOffset) > 0.001);
  const lastIndex = 31;
  const lastOffset = calls[lastIndex][6] - (bottom - 110 + lastIndex * 16 * scaleY);
  assert.ok(Math.abs(lastOffset) < 0.000001);

  calls.length = 0;
  game.player.vx = 200;
  renderer.render(game, 1 / 60, false);
  assert.equal(calls.length, 1);
});

test('le sprite principal est un PNG RGBA aux dimensions attendues', () => {
  const data = readFileSync(new URL('../assets/hero-idle.png', import.meta.url));
  assert.equal(data.toString('ascii', 1, 4), 'PNG');
  assert.equal(data.readUInt32BE(16), 341);
  assert.equal(data.readUInt32BE(20), 512);
  assert.equal(data[25], 6);
});

test('la course alterne les jambes et les bras en opposition', () => {
  const first = getRunPose({ grounded: true, vx: 200, runTime: Math.PI / 2 });
  const second = getRunPose({ grounded: true, vx: 200, runTime: Math.PI * 1.5 });

  assert.ok(first.leftFoot.x > first.rightFoot.x);
  assert.ok(second.leftFoot.x < second.rightFoot.x);
  assert.ok(first.leftHand.x < -12 && first.rightHand.x > 12);
  assert.ok(second.leftHand.x > -12 && second.rightHand.x < 12);

  const idle = getRunPose({ grounded: true, vx: 0, runTime: Math.PI / 2 });
  assert.equal(idle.leftFoot.x, -10);
  assert.equal(idle.rightFoot.x, 10);
  assert.equal(idle.leftHand.x, -24);
  assert.equal(idle.rightHand.x, 24);
});

test('le fondu transitionne progressivement du portrait vers la course et inversement', () => {
  const calls = [];
  const alphas = [];
  const context = createContext((...args) => calls.push(args), (value) => alphas.push(value));
  const heroImage = { naturalWidth: 341, naturalHeight: 512 };
  const renderer = new Renderer({ getContext: () => context }, { heroImage });
  const game = new Game(createLevel());
  game.start();
  game.player.grounded = true;
  game.player.vx = 0;

  renderer.render(game, 1 / 60, false);
  assert.equal(renderer.locomotionBlend, 0);
  assert.equal(calls.length, 32);

  game.player.vx = 200;
  renderer.render(game, 1 / 60, false);
  assert.equal(renderer.locomotionBlend, 0);
  for (let index = 0; index < 7; index += 1) renderer.render(game, 1 / 60, false);
  assert.ok(renderer.locomotionBlend > 0 && renderer.locomotionBlend < 1);
  assert.ok(alphas.includes(1 - renderer.locomotionBlend));
  assert.ok(alphas.includes(renderer.locomotionBlend));

  for (let index = 0; index < 30; index += 1) renderer.render(game, 1 / 60, false);
  assert.equal(renderer.locomotionBlend, 1);
  calls.length = 0;
  renderer.render(game, 1 / 60, false);
  assert.equal(calls.length, 0);

  game.player.vx = 0;
  for (let index = 0; index < 30; index += 1) renderer.render(game, 1 / 60, false);
  assert.equal(renderer.locomotionBlend, 0);
});

test('le portrait reste actif pour les petits mouvements, les sauts et les attaques', () => {
  const scenarios = [
    { vx: 40, grounded: true, attackTimer: 0 },
    { vx: 200, grounded: false, attackTimer: 0 },
    { vx: 0, grounded: true, attackTimer: 0.2 }
  ];

  for (const scenario of scenarios) {
    const context = createContext();
    const heroImage = { naturalWidth: 341, naturalHeight: 512 };
    const renderer = new Renderer({ getContext: () => context }, { heroImage });
    const game = new Game(createLevel());
    game.start();
    Object.assign(game.player, scenario);

    for (let index = 0; index < 30; index += 1) renderer.render(game, 1 / 60, false);
    assert.equal(renderer.locomotionBlend, 0);
    assert.equal(renderer.runningTime, 0);
  }
});
