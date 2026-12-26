import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../src/game.js';
import { createLevel } from '../src/levels.js';

const blankInput = () => ({
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  attack: false,
  shuriken: false,
  pause: false,
  confirm: false
});

const step = (game, input = {}) => game.step({ ...blankInput(), ...input });
const playingGame = () => {
  const game = new Game(createLevel());
  game.start();
  step(game);
  return game;
};

test('le jeu démarre depuis l’écran titre avec une confirmation', () => {
  const game = new Game(createLevel());
  assert.equal(game.state, 'title');
  step(game, { confirm: true });
  assert.equal(game.state, 'playing');
  assert.equal(game.player.health, 100);
});

test('le joueur se déplace et la caméra le suit', () => {
  const game = playingGame();
  const startX = game.player.x;
  for (let index = 0; index < 90; index += 1) step(game, { right: true });
  assert.ok(game.player.x > startX + 350);
  assert.ok(game.camera.x > 0);
  assert.equal(game.player.facing, 1);
});

test('le saut quitte le sol puis la gravité ramène le joueur', () => {
  const game = playingGame();
  assert.equal(game.player.grounded, true);
  step(game, { jump: true });
  assert.equal(game.player.grounded, false);
  assert.ok(game.player.vy < 0);
  for (let index = 0; index < 120; index += 1) step(game, { jump: true });
  assert.equal(game.player.grounded, true);
  assert.equal(game.player.y, 520);
});

test('une frappe touche une cible proche une seule fois par animation', () => {
  const game = playingGame();
  const enemy = game.enemies[0];
  Object.assign(game.player, {
    x: enemy.x - 60,
    y: enemy.y + enemy.h - game.player.h,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true
  });
  const initialHp = enemy.hp;
  step(game, { attack: true });
  assert.equal(enemy.hp, initialHp);
  for (let index = 0; index < 5; index += 1) step(game);
  assert.ok(enemy.hp < initialHp);
  const hpAfterHit = enemy.hp;
  for (let index = 0; index < 8; index += 1) step(game, { attack: true });
  assert.equal(enemy.hp, hpAfterHit);
});

test('les modificateurs haut et bas changent la hauteur de frappe', () => {
  const highGame = playingGame();
  step(highGame, { attack: true, up: true });
  assert.equal(highGame.player.attackHeight, 'high');

  const lowGame = playingGame();
  step(lowGame, { attack: true, down: true });
  assert.equal(lowGame.player.attackHeight, 'low');
});

test('un shuriken voyage et inflige des dégâts à un ennemi', () => {
  const game = playingGame();
  const enemy = game.enemies[0];
  enemy.attackCooldown = 99;
  Object.assign(game.player, {
    x: enemy.x - 260,
    y: 520,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true
  });
  const initialHp = enemy.hp;
  step(game, { shuriken: true });
  assert.equal(game.projectiles.filter((projectile) => projectile.kind === 'player').length, 1);
  for (let index = 0; index < 40; index += 1) step(game);
  assert.ok(enemy.hp < initialHp);
});

test('les dégâts respectent les frames d’invulnérabilité et peuvent terminer la partie', () => {
  const game = playingGame();
  game.hurtPlayer(10, game.player.x - 50);
  game.hurtPlayer(10, game.player.x - 50);
  assert.equal(game.player.health, 90);
  game.player.invulnerable = 0;
  game.hurtPlayer(200, game.player.x - 50);
  assert.equal(game.player.health, 0);
  assert.equal(game.state, 'gameover');
});

test('la pause fige le temps et peut être désactivée', () => {
  const game = playingGame();
  step(game, { pause: true });
  assert.equal(game.state, 'paused');
  const elapsed = game.elapsed;
  for (let index = 0; index < 10; index += 1) step(game);
  assert.equal(game.elapsed, elapsed);
  step(game, { pause: true });
  assert.equal(game.state, 'playing');
});

test('atteindre le portail déclenche la victoire et attribue un bonus', () => {
  const game = playingGame();
  game.player.x = game.level.exit.x;
  game.player.y = game.level.exit.y + 20;
  game.player.vx = 0;
  game.player.vy = 0;
  step(game);
  assert.equal(game.state, 'victory');
  assert.ok(game.score > 0);
});

test('une chute sous le niveau termine la partie', () => {
  const game = playingGame();
  game.player.y = 900;
  game.player.vy = 0;
  step(game);
  assert.equal(game.state, 'gameover');
  assert.equal(game.player.health, 0);
});

test('chaque niveau créé possède des données indépendantes', () => {
  const first = createLevel();
  const second = createLevel();
  first.enemies[0].x = 0;
  first.platforms[0].y = 0;
  assert.notEqual(second.enemies[0].x, 0);
  assert.notEqual(second.platforms[0].y, 0);
});
