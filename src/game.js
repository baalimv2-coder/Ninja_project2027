import { VIEW_HEIGHT, VIEW_WIDTH } from './levels.js';

export const FIXED_STEP = 1 / 60;
const GRAVITY = 2100;
const PLAYER_SPEED = 340;
const JUMP_SPEED = 760;

const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));
const approach = (value, target, amount) => {
  if (value < target) return Math.min(value + amount, target);
  if (value > target) return Math.max(value - amount, target);
  return target;
};

export const overlaps = (a, b) => (
  a.x < b.x + b.w
  && a.x + a.w > b.x
  && a.y < b.y + b.h
  && a.y + a.h > b.y
);

const normalizeInput = (input) => ({
  left: Boolean(input.left),
  right: Boolean(input.right),
  up: Boolean(input.up),
  down: Boolean(input.down),
  jump: Boolean(input.jump),
  attack: Boolean(input.attack),
  shuriken: Boolean(input.shuriken),
  pause: Boolean(input.pause),
  confirm: Boolean(input.confirm)
});

const createEnemy = (specification, index) => {
  const throwing = specification.type === 'thrower';
  const height = throwing ? 70 : 66;
  return {
    id: index,
    type: specification.type,
    x: specification.x,
    y: specification.y,
    w: throwing ? 50 : 48,
    h: height,
    vx: 0,
    vy: 0,
    facing: -1,
    grounded: false,
    hp: throwing ? 75 : 100,
    maxHp: throwing ? 75 : 100,
    dead: false,
    deathTimer: 0,
    flashTimer: 0,
    attackCooldown: 0.5 + index * 0.07,
    attackWindup: 0,
    attackDone: false,
    contactCooldown: 0,
    patrolMin: specification.patrolMin,
    patrolMax: specification.patrolMax,
    patrolDirection: index % 2 === 0 ? 1 : -1
  };
};

export class Game {
  constructor(level) {
    this.level = level;
    this.reset();
    this.state = 'title';
  }

  reset() {
    this.player = {
      x: this.level.spawn.x,
      y: this.level.spawn.y,
      w: 46,
      h: 80,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      health: 100,
      maxHealth: 100,
      invulnerable: 0,
      attackTimer: 0,
      attackCooldown: 0,
      attackHeight: 'mid',
      attackHits: new Set(),
      shurikenCooldown: 0,
      runTime: 0
    };
    this.enemies = this.level.enemies.map(createEnemy);
    this.projectiles = [];
    this.camera = { x: 0 };
    this.score = 0;
    this.elapsed = 0;
    this.kills = 0;
    this.events = [];
    this.previousInput = {};
    this.state = 'playing';
  }

  start() {
    this.reset();
  }

  step(input = {}) {
    const current = normalizeInput(input);
    const pressed = (action) => current[action] && !this.previousInput[action];

    if (this.state === 'title') {
      if (pressed('confirm') || pressed('attack') || pressed('jump')) this.start();
      this.previousInput = current;
      return;
    }

    if (this.state === 'gameover' || this.state === 'victory') {
      if (pressed('confirm') || pressed('attack')) this.start();
      this.previousInput = current;
      return;
    }

    if (pressed('pause') && (this.state === 'playing' || this.state === 'paused')) {
      this.state = this.state === 'playing' ? 'paused' : 'playing';
      this.previousInput = current;
      return;
    }

    if (this.state !== 'playing') {
      this.previousInput = current;
      return;
    }

    this.elapsed += FIXED_STEP;
    this.updatePlayer(current, pressed);
    this.updateEnemies();
    this.updateProjectiles();
    this.updateCamera();
    if (this.state === 'playing') this.checkExit();
    this.previousInput = current;
  }

  updatePlayer(input, pressed) {
    const player = this.player;
    player.invulnerable = Math.max(0, player.invulnerable - FIXED_STEP);
    player.attackCooldown = Math.max(0, player.attackCooldown - FIXED_STEP);
    player.shurikenCooldown = Math.max(0, player.shurikenCooldown - FIXED_STEP);
    player.attackTimer = Math.max(0, player.attackTimer - FIXED_STEP);

    const direction = Number(input.right) - Number(input.left);
    if (direction !== 0) player.facing = direction;
    const targetSpeed = direction * PLAYER_SPEED;
    const acceleration = player.grounded ? 2600 : 1500;
    player.vx = approach(player.vx, targetSpeed, acceleration * FIXED_STEP);

    if (pressed('jump') && player.grounded) {
      player.vy = -JUMP_SPEED;
      player.grounded = false;
      this.events.push({ type: 'jump', x: player.x + player.w / 2, y: player.y + player.h });
    }

    const gravityScale = player.vy < 0 && !input.jump ? 1.65 : 1;
    player.vy += GRAVITY * gravityScale * FIXED_STEP;
    this.moveBody(player);
    player.runTime += Math.abs(player.vx) * FIXED_STEP * 0.055;

    if (player.y > VIEW_HEIGHT + 160) {
      player.health = 0;
      this.finishGame(false);
      return;
    }

    if (pressed('attack') && player.attackCooldown <= 0) {
      player.attackTimer = 0.26;
      player.attackCooldown = 0.34;
      player.attackHeight = input.up ? 'high' : input.down ? 'low' : 'mid';
      player.attackHits = new Set();
      this.events.push({
        type: 'attack',
        x: player.x + player.w / 2,
        y: player.y + player.h / 2,
        facing: player.facing,
        height: player.attackHeight
      });
    }

    if (player.attackTimer > 0) this.resolvePlayerAttack();

    if (pressed('shuriken') && player.shurikenCooldown <= 0) {
      const ownProjectiles = this.projectiles.filter((projectile) => projectile.kind === 'player').length;
      if (ownProjectiles < 6) {
        this.projectiles.push({
          kind: 'player',
          x: player.x + player.w / 2 + player.facing * 34,
          y: player.y + 28,
          w: 22,
          h: 22,
          vx: player.facing * 760,
          vy: 0,
          life: 1.5,
          rotation: 0,
          damage: 25
        });
        player.shurikenCooldown = 0.3;
        this.events.push({ type: 'shuriken', x: player.x, y: player.y });
      }
    }
  }

  moveBody(body) {
    body.x += body.vx * FIXED_STEP;
    body.x = clamp(body.x, 0, this.level.worldWidth - body.w);
    const previousBottom = body.y + body.h;
    body.y += body.vy * FIXED_STEP;
    body.grounded = false;

    if (body.vy < 0) return;

    const newBottom = body.y + body.h;
    let landing = null;
    for (const platform of this.level.platforms) {
      const horizontal = body.x + body.w > platform.x && body.x < platform.x + platform.w;
      const crossed = previousBottom <= platform.y + 4 && newBottom >= platform.y;
      if (horizontal && crossed && body.y < platform.y) {
        if (!landing || platform.y < landing.y) landing = platform;
      }
    }

    if (landing) {
      body.y = landing.y - body.h;
      body.vy = 0;
      body.grounded = true;
    }
  }

  getAttackBox() {
    const player = this.player;
    const heights = {
      high: { y: player.y - 18, h: 38 },
      mid: { y: player.y + 22, h: 38 },
      low: { y: player.y + player.h - 30, h: 30 }
    };
    const vertical = heights[player.attackHeight];
    return {
      x: player.facing === 1 ? player.x + player.w - 6 : player.x - 70,
      y: vertical.y,
      w: 76,
      h: vertical.h
    };
  }

  resolvePlayerAttack() {
    const progress = 1 - this.player.attackTimer / 0.26;
    if (progress < 0.25 || progress > 0.75) return;
    const attackBox = this.getAttackBox();
    for (const enemy of this.enemies) {
      if (enemy.dead || this.player.attackHits.has(enemy.id)) continue;
      if (overlaps(attackBox, enemy)) {
        this.player.attackHits.add(enemy.id);
        this.damageEnemy(enemy, 34, 'melee');
      }
    }
  }

  damageEnemy(enemy, amount, source) {
    if (enemy.dead) return;
    enemy.hp = Math.max(0, enemy.hp - amount);
    enemy.flashTimer = 0.12;
    this.events.push({
      type: 'enemy-hit',
      x: enemy.x + enemy.w / 2,
      y: enemy.y + enemy.h / 2,
      source
    });
    if (enemy.hp === 0) {
      enemy.dead = true;
      enemy.deathTimer = 0.55;
      this.kills += 1;
      this.score += enemy.type === 'thrower' ? 150 : 100;
      this.events.push({
        type: 'enemy-down',
        x: enemy.x + enemy.w / 2,
        y: enemy.y + enemy.h / 2
      });
    }
  }

  updateEnemies() {
    const player = this.player;
    for (const enemy of this.enemies) {
      enemy.flashTimer = Math.max(0, enemy.flashTimer - FIXED_STEP);
      enemy.contactCooldown = Math.max(0, enemy.contactCooldown - FIXED_STEP);
      if (enemy.dead) {
        enemy.deathTimer = Math.max(0, enemy.deathTimer - FIXED_STEP);
        continue;
      }

      enemy.attackCooldown = Math.max(0, enemy.attackCooldown - FIXED_STEP);
      const dx = player.x + player.w / 2 - (enemy.x + enemy.w / 2);
      const dy = player.y + player.h / 2 - (enemy.y + enemy.h / 2);
      const absoluteX = Math.abs(dx);
      const absoluteY = Math.abs(dy);
      const direction = Math.sign(dx) || enemy.facing;
      const aggro = enemy.type === 'thrower'
        ? absoluteX < 520 && absoluteY < 190
        : absoluteX < 400 && absoluteY < 130;

      if (aggro) enemy.facing = direction;

      if (enemy.attackWindup > 0) {
        enemy.attackWindup -= FIXED_STEP;
        enemy.vx = approach(enemy.vx, 0, 1400 * FIXED_STEP);
        if (enemy.attackWindup <= 0 && !enemy.attackDone) {
          enemy.attackDone = true;
          if (enemy.type === 'thrower') {
            this.spawnEnemyProjectile(enemy);
          } else {
            if (absoluteX < 100 && absoluteY < 110) this.hurtPlayer(16, enemy.x);
            this.events.push({ type: 'enemy-attack', x: enemy.x, y: enemy.y });
          }
        }
      } else if (aggro) {
        if (enemy.type === 'thrower') {
          const movement = absoluteX < 190 ? -direction * 105 : absoluteX > 350 ? direction * 75 : 0;
          enemy.vx = approach(enemy.vx, movement, 700 * FIXED_STEP);
          if (enemy.attackCooldown <= 0) {
            enemy.attackWindup = 0.45;
            enemy.attackCooldown = 2.1;
            enemy.attackDone = false;
          }
        } else if (absoluteX > 76) {
          enemy.vx = approach(enemy.vx, direction * 135, 850 * FIXED_STEP);
        } else {
          enemy.vx = approach(enemy.vx, 0, 1200 * FIXED_STEP);
          if (enemy.attackCooldown <= 0) {
            enemy.attackWindup = 0.32;
            enemy.attackCooldown = 1.15;
            enemy.attackDone = false;
          }
        }
      } else {
        if (enemy.x <= enemy.patrolMin) enemy.patrolDirection = 1;
        if (enemy.x + enemy.w >= enemy.patrolMax) enemy.patrolDirection = -1;
        enemy.facing = enemy.patrolDirection;
        enemy.vx = approach(enemy.vx, enemy.patrolDirection * 55, 500 * FIXED_STEP);
      }

      enemy.vy += GRAVITY * FIXED_STEP;
      this.moveBody(enemy);

      if (overlaps(enemy, player) && enemy.contactCooldown <= 0) {
        enemy.contactCooldown = 1;
        this.hurtPlayer(8, enemy.x);
      }
    }
  }

  spawnEnemyProjectile(enemy) {
    const player = this.player;
    const startX = enemy.x + enemy.w / 2;
    const startY = enemy.y + 27;
    const targetX = player.x + player.w / 2;
    const targetY = player.y + player.h / 2;
    const length = Math.hypot(targetX - startX, targetY - startY) || 1;
    this.projectiles.push({
      kind: 'enemy',
      x: startX,
      y: startY,
      w: 18,
      h: 18,
      vx: (targetX - startX) / length * 430,
      vy: (targetY - startY) / length * 430,
      life: 2.4,
      rotation: 0,
      damage: 12
    });
    this.events.push({ type: 'enemy-shot', x: startX, y: startY });
  }

  updateProjectiles() {
    for (const projectile of this.projectiles) {
      projectile.life -= FIXED_STEP;
      projectile.x += projectile.vx * FIXED_STEP;
      projectile.y += projectile.vy * FIXED_STEP;
      projectile.rotation += FIXED_STEP * 12;

      if (projectile.life <= 0 || projectile.x < -100 || projectile.x > this.level.worldWidth + 100 || projectile.y > VIEW_HEIGHT + 100) {
        projectile.dead = true;
        continue;
      }

      if (this.level.platforms.some((platform) => overlaps(projectile, platform))) {
        projectile.dead = true;
        continue;
      }

      if (projectile.kind === 'player') {
        for (const enemy of this.enemies) {
          if (!enemy.dead && overlaps(projectile, enemy)) {
            this.damageEnemy(enemy, projectile.damage, 'shuriken');
            projectile.dead = true;
            break;
          }
        }
      } else if (overlaps(projectile, this.player)) {
        this.hurtPlayer(projectile.damage, projectile.x);
        projectile.dead = true;
      }
    }
    this.projectiles = this.projectiles.filter((projectile) => !projectile.dead);
  }

  hurtPlayer(amount, sourceX) {
    const player = this.player;
    if (this.state !== 'playing' || player.invulnerable > 0) return;
    player.health = Math.max(0, player.health - amount);
    player.invulnerable = 1;
    const direction = Math.sign(player.x + player.w / 2 - sourceX) || 1;
    player.vx = direction * 260;
    player.vy = -300;
    this.events.push({ type: 'player-hit', x: player.x + player.w / 2, y: player.y + player.h / 2 });
    if (player.health === 0) this.finishGame(false);
  }

  updateCamera() {
    const target = clamp(
      this.player.x + this.player.w / 2 - VIEW_WIDTH * 0.38,
      0,
      this.level.worldWidth - VIEW_WIDTH
    );
    this.camera.x += (target - this.camera.x) * Math.min(1, FIXED_STEP * 6);
  }

  checkExit() {
    if (!overlaps(this.player, this.level.exit)) return;
    this.score += Math.max(0, 5000 - Math.floor(this.elapsed) * 10) + this.player.health * 10;
    this.finishGame(true);
  }

  finishGame(victory) {
    this.state = victory ? 'victory' : 'gameover';
    this.events.push({ type: victory ? 'victory' : 'gameover' });
  }

  drainEvents() {
    return this.events.splice(0, this.events.length);
  }

  get remainingEnemies() {
    return this.enemies.filter((enemy) => !enemy.dead).length;
  }
}
