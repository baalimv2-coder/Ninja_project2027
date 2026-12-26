import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { createLevel } from '../src/levels.js';
import { Renderer } from '../src/renderer.js';

const createContext = () => {
  const gradient = { addColorStop() {} };
  const target = {
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient
  };
  return new Proxy(target, {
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
