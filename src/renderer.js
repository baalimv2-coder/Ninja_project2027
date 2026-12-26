import { VIEW_HEIGHT, VIEW_WIDTH } from './levels.js';

const TAU = Math.PI * 2;

const roundedRect = (context, x, y, width, height, radius) => {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
};

const visible = (body, camera, margin = 140) => (
  body.x + (body.w ?? 0) > camera - margin && body.x < camera + VIEW_WIDTH + margin
);

const formatTime = (seconds) => {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const remainder = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${remainder}`;
};

export const getRunPose = (player) => {
  const running = player.grounded && Math.abs(player.vx) >= 12;
  const cycle = running ? Math.sin(player.runTime) : 0;
  const stride = running ? cycle * 16 : player.grounded ? 0 : 5;
  const leftLift = running ? Math.max(0, cycle) * 10 : !player.grounded ? 8 : 0;
  const rightLift = running ? Math.max(0, -cycle) * 10 : !player.grounded ? 4 : 0;
  const armSwing = running ? cycle * 14 : 0;
  const handLift = running ? Math.abs(cycle) * 2 : 0;
  return {
    running,
    leftFoot: { x: -10 + stride, y: -8 - leftLift },
    rightFoot: { x: 10 - stride, y: -8 - rightLift },
    leftKnee: { x: -6 + stride * 0.45, y: -20 - leftLift * 0.45 },
    rightKnee: { x: 6 - stride * 0.45, y: -20 - rightLift * 0.45 },
    leftElbow: { x: -18 - armSwing * 0.45, y: -44 },
    rightElbow: { x: 18 + armSwing * 0.45, y: -44 },
    leftHand: { x: -24 - armSwing, y: -34 - handLift },
    rightHand: { x: 24 + armSwing, y: -36 - handLift }
  };
};

export const getSwordFrameIndex = (height, progress) => {
  const start = { high: 0, mid: 2, low: 4 }[height] ?? 2;
  const segment = Math.max(0, Math.min(3, Math.floor(progress * 4)));
  return start + segment;
};

export class Renderer {
  constructor(canvas, assets = {}) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.assets = assets;
    this.particles = [];
    this.shake = 0;
    this.flash = 0;
    this.idleTime = 0;
    this.locomotionBlend = 0;
    this.runningTime = 0;
    this.attackBlend = 0;
  }

  handleEvents(events) {
    for (const event of events) {
      if (event.type === 'enemy-hit') {
        this.spawnParticles(event.x, event.y, '#f4c76b', 10, 210);
        this.shake = Math.max(this.shake, 5);
      } else if (event.type === 'player-hit') {
        this.spawnParticles(event.x, event.y, '#ff6b6b', 18, 260);
        this.shake = 14;
        this.flash = 0.2;
      } else if (event.type === 'enemy-down') {
        this.spawnParticles(event.x, event.y, '#e56b8d', 24, 300);
        this.shake = Math.max(this.shake, 8);
      } else if (event.type === 'jump') {
        this.spawnParticles(event.x, event.y, '#8fa8b8', 6, 90);
      } else if (event.type === 'attack') {
        this.spawnParticles(event.x + event.facing * 42, event.y, '#8ff5df', 4, 120);
      }
    }
  }

  spawnParticles(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * TAU;
      const velocity = speed * (0.35 + Math.random() * 0.65);
      const life = 0.25 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity - 40,
        color,
        size: 2 + Math.random() * 4,
        life,
        maxLife: life
      });
    }
  }

  render(game, delta, muted) {
    const context = this.context;
    const dt = Math.min(delta, 0.05);
    const player = game.player;
    const idle = game.state === 'playing' && player.grounded && Math.abs(player.vx) < 12 && player.attackTimer <= 0;
    this.idleTime = idle ? this.idleTime + dt : 0;
    const running = (game.state === 'playing' || game.state === 'paused')
      && player.grounded
      && Math.abs(player.vx) >= 80
      && player.attackTimer <= 0;
    if (game.state === 'playing') {
      this.runningTime = running ? this.runningTime + dt : 0;
    } else if (game.state !== 'paused') {
      this.runningTime = 0;
    }
    const targetBlend = this.runningTime >= 0.12 ? 1 : 0;
    if (game.state !== 'paused') {
      const maxChange = dt * 5;
      const difference = targetBlend - this.locomotionBlend;
      this.locomotionBlend += Math.max(-maxChange, Math.min(maxChange, difference));
      const targetAttackBlend = player.attackTimer > 0 && this.hasSwordImages() ? 1 : 0;
      const maxAttackChange = dt * 8;
      const attackDifference = targetAttackBlend - this.attackBlend;
      this.attackBlend += Math.max(-maxAttackChange, Math.min(maxAttackChange, attackDifference));
    }
    this.shake = Math.max(0, this.shake - dt * 45);
    this.flash = Math.max(0, this.flash - dt);

    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 520 * dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    context.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    this.drawBackground(game);

    const shakeX = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    context.save();
    context.translate(-game.camera.x + shakeX, shakeY);
    this.drawDecorations(game);
    this.drawExit(game);
    this.drawPlatforms(game);
    for (const projectile of game.projectiles) this.drawProjectile(projectile);
    for (const enemy of game.enemies) {
      if (!enemy.dead || enemy.deathTimer > 0) this.drawEnemy(enemy, game.camera.x);
    }
    this.drawBlendedPlayer(player, this.idleTime, idle);
    this.drawParticles();
    context.restore();

    this.drawHud(game, muted);
    this.drawOverlay(game);

    if (this.flash > 0) {
      context.fillStyle = `rgba(255, 80, 90, ${this.flash * 0.55})`;
      context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    }
  }

  drawBackground(game) {
    const context = this.context;
    const sky = context.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
    sky.addColorStop(0, '#071525');
    sky.addColorStop(0.55, '#17364a');
    sky.addColorStop(1, '#d07a62');
    context.fillStyle = sky;
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    context.fillStyle = '#d9f4ef';
    for (let index = 0; index < 70; index += 1) {
      const x = (index * 193 + 37) % VIEW_WIDTH;
      const y = (index * 83 + 29) % 330;
      const alpha = 0.25 + (index % 5) * 0.12;
      context.globalAlpha = alpha;
      context.fillRect(x, y, index % 7 === 0 ? 2 : 1, index % 7 === 0 ? 2 : 1);
    }
    context.globalAlpha = 1;

    const moonX = 1040 - game.camera.x * 0.025;
    const moonGlow = context.createRadialGradient(moonX, 150, 10, moonX, 150, 110);
    moonGlow.addColorStop(0, '#fff4cf55');
    moonGlow.addColorStop(1, '#fff4cf00');
    context.fillStyle = moonGlow;
    context.fillRect(moonX - 110, 40, 220, 220);
    context.fillStyle = '#fff1c7';
    context.beginPath();
    context.arc(moonX, 150, 48, 0, TAU);
    context.fill();
    context.fillStyle = '#e5d8b8';
    context.beginPath();
    context.arc(moonX - 15, 135, 9, 0, TAU);
    context.arc(moonX + 17, 165, 12, 0, TAU);
    context.fill();

    this.drawMountainLayer(game.camera.x * 0.12, 430, '#1b3545', 170, 460);
    this.drawMountainLayer(game.camera.x * 0.24, 510, '#122b36', 130, 390);

    const forestOffset = -((game.camera.x * 0.42) % 95);
    context.fillStyle = '#0b2028';
    for (let x = forestOffset - 95; x < VIEW_WIDTH + 95; x += 95) {
      const height = 80 + ((Math.floor(x + game.camera.x * 0.42) * 17) % 70 + 70) % 70;
      context.fillRect(x + 35, 560 - height, 9, height + 80);
      context.beginPath();
      context.moveTo(x + 40, 500 - height);
      context.lineTo(x - 10, 585);
      context.lineTo(x + 90, 585);
      context.closePath();
      context.fill();
    }

    const mist = context.createLinearGradient(0, 480, 0, 680);
    mist.addColorStop(0, '#8fc6c000');
    mist.addColorStop(0.55, '#8fc6c022');
    mist.addColorStop(1, '#8fc6c000');
    context.fillStyle = mist;
    context.fillRect(0, 450, VIEW_WIDTH, 230);
  }

  drawMountainLayer(offset, baseY, color, peakHeight, spacing) {
    const context = this.context;
    const shift = -(offset % spacing);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, VIEW_HEIGHT);
    for (let x = shift - spacing; x < VIEW_WIDTH + spacing; x += spacing) {
      const index = Math.round((x - shift) / spacing);
      const height = peakHeight * (0.65 + ((index * 37) % 30) / 100);
      context.lineTo(x, baseY);
      context.lineTo(x + spacing * 0.48, baseY - height);
      context.lineTo(x + spacing, baseY);
    }
    context.lineTo(VIEW_WIDTH, VIEW_HEIGHT);
    context.closePath();
    context.fill();
  }

  drawPlatforms(game) {
    const context = this.context;
    for (const platform of game.level.platforms) {
      if (!visible(platform, game.camera.x)) continue;
      if (platform.kind === 'ground') {
        const gradient = context.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
        gradient.addColorStop(0, '#183c3d');
        gradient.addColorStop(1, '#09191f');
        context.fillStyle = gradient;
        context.fillRect(platform.x, platform.y, platform.w, platform.h);
        context.fillStyle = '#63c69b';
        context.fillRect(platform.x, platform.y, platform.w, 7);
        context.fillStyle = '#9be3b4';
        for (let x = platform.x + 12; x < platform.x + platform.w; x += 34) {
          context.fillRect(x, platform.y - 4 - (x % 3), 3, 7);
        }
        context.fillStyle = '#ffffff08';
        for (let x = platform.x + 24; x < platform.x + platform.w; x += 70) {
          context.fillRect(x, platform.y + 28, 34, 4);
        }
      } else {
        context.fillStyle = '#08151d55';
        roundedRect(context, platform.x + 7, platform.y + 9, platform.w, platform.h, 7);
        context.fill();
        const gradient = context.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
        gradient.addColorStop(0, '#b47a50');
        gradient.addColorStop(1, '#49352f');
        context.fillStyle = gradient;
        roundedRect(context, platform.x, platform.y, platform.w, platform.h, 6);
        context.fill();
        context.fillStyle = '#e0b06c';
        context.fillRect(platform.x + 5, platform.y, platform.w - 10, 4);
        context.fillStyle = '#252c31';
        context.fillRect(platform.x + 18, platform.y + 8, 8, platform.h - 8);
        context.fillRect(platform.x + platform.w - 26, platform.y + 8, 8, platform.h - 8);
      }
    }
  }

  drawDecorations(game) {
    const context = this.context;
    for (const decoration of game.level.decorations) {
      if (!visible({ x: decoration.x, w: 1 }, game.camera.x)) continue;
      if (decoration.kind === 'lantern') {
        const glow = context.createRadialGradient(decoration.x, decoration.y - 92, 2, decoration.x, decoration.y - 92, 70);
        glow.addColorStop(0, '#ffd77a55');
        glow.addColorStop(1, '#ffd77a00');
        context.fillStyle = glow;
        context.fillRect(decoration.x - 70, decoration.y - 162, 140, 140);
        context.strokeStyle = '#17252b';
        context.lineWidth = 6;
        context.beginPath();
        context.moveTo(decoration.x, decoration.y);
        context.lineTo(decoration.x, decoration.y - 92);
        context.stroke();
        context.fillStyle = '#f5bd5f';
        roundedRect(context, decoration.x - 13, decoration.y - 108, 26, 34, 7);
        context.fill();
        context.strokeStyle = '#6e4930';
        context.lineWidth = 3;
        context.stroke();
      } else if (decoration.kind === 'banner') {
        context.strokeStyle = '#26343a';
        context.lineWidth = 7;
        context.beginPath();
        context.moveTo(decoration.x, decoration.y);
        context.lineTo(decoration.x, decoration.y - 145);
        context.stroke();
        context.fillStyle = '#b94f64';
        context.beginPath();
        context.moveTo(decoration.x + 3, decoration.y - 140);
        context.lineTo(decoration.x + 62, decoration.y - 126);
        context.lineTo(decoration.x + 48, decoration.y - 72);
        context.lineTo(decoration.x + 3, decoration.y - 84);
        context.closePath();
        context.fill();
        context.strokeStyle = '#f5d8b0';
        context.lineWidth = 3;
        context.beginPath();
        context.arc(decoration.x + 28, decoration.y - 108, 12, 0, TAU);
        context.moveTo(decoration.x + 17, decoration.y - 108);
        context.lineTo(decoration.x + 39, decoration.y - 108);
        context.stroke();
      } else {
        context.fillStyle = '#263b40';
        context.beginPath();
        context.moveTo(decoration.x - 35, decoration.y);
        context.lineTo(decoration.x - 20, decoration.y - 30);
        context.lineTo(decoration.x + 12, decoration.y - 42);
        context.lineTo(decoration.x + 38, decoration.y);
        context.closePath();
        context.fill();
      }
    }
  }

  drawExit(game) {
    const context = this.context;
    const exit = game.level.exit;
    if (!visible(exit, game.camera.x)) return;
    const centerX = exit.x + exit.w / 2;
    const centerY = exit.y + exit.h / 2;
    const glow = context.createRadialGradient(centerX, centerY, 8, centerX, centerY, 105);
    glow.addColorStop(0, '#8ff5df66');
    glow.addColorStop(1, '#8ff5df00');
    context.fillStyle = glow;
    context.fillRect(centerX - 110, centerY - 110, 220, 220);
    context.strokeStyle = '#8ff5df';
    context.lineWidth = 8;
    context.beginPath();
    context.ellipse(centerX, centerY, 34, 57, 0, 0, TAU);
    context.stroke();
    context.strokeStyle = '#e9fff8';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(centerX, centerY, 24 + Math.sin(Date.now() / 240) * 3, 47, 0, 0, TAU);
    context.stroke();
    context.fillStyle = '#dcecf2';
    context.font = '600 13px system-ui';
    context.textAlign = 'center';
    context.fillText('SORTIE', centerX, exit.y - 18);
  }

  hasSwordImages() {
    const images = this.assets.swordImages;
    return Array.isArray(images) && images.length === 8 && images.every((image) => image?.naturalWidth);
  }

  drawBlendedPlayer(player, idleTime, idle) {
    const context = this.context;
    const hasHero = Boolean(this.assets.heroImage?.naturalWidth);
    const blend = hasHero ? this.locomotionBlend : 1;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 14) % 2 === 0 ? 0.4 : 1;
    const locomotionAlpha = 1 - this.attackBlend;
    const centerX = player.x + player.w / 2;
    const bottom = player.y + player.h;

    context.save();
    context.globalAlpha = blink;
    context.fillStyle = '#00000045';
    context.beginPath();
    context.ellipse(centerX, bottom + 5, player.grounded ? 28 : 18, 7, 0, 0, TAU);
    context.fill();
    context.restore();

    if (hasHero && blend < 1 && locomotionAlpha > 0) {
      context.save();
      context.globalAlpha = (1 - blend) * blink * locomotionAlpha;
      this.drawPlayer(player, idleTime, idle, false);
      context.restore();
    }

    if (blend > 0 && locomotionAlpha > 0) {
      context.save();
      context.globalAlpha = blend * blink * locomotionAlpha;
      this.drawPlayer(player, idleTime, idle, true);
      context.restore();
    }

    if (this.attackBlend > 0) {
      context.save();
      context.globalAlpha = this.attackBlend * blink;
      this.drawSwordAttack(player, centerX, bottom);
      context.restore();
    }
  }

  drawPlayer(player, idleTime = 0, idle = false, forceVector = false) {
    const context = this.context;
    const centerX = player.x + player.w / 2;
    const bottom = player.y + player.h;

    if (!forceVector && this.assets.heroImage?.naturalWidth) {
      this.drawHeroPlayer(player, idleTime, idle, centerX, bottom);
      return;
    }

    context.save();
    context.translate(centerX, bottom);
    context.scale(player.facing, 1);

    const pose = getRunPose(player);
    context.strokeStyle = '#101a2a';
    context.lineWidth = 12;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(-8, -30);
    context.lineTo(pose.leftKnee.x, pose.leftKnee.y);
    context.lineTo(pose.leftFoot.x, pose.leftFoot.y);
    context.moveTo(8, -30);
    context.lineTo(pose.rightKnee.x, pose.rightKnee.y);
    context.lineTo(pose.rightFoot.x, pose.rightFoot.y);
    context.stroke();
    context.strokeStyle = '#8ff5df';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(pose.leftFoot.x - 8, pose.leftFoot.y + 3);
    context.lineTo(pose.leftFoot.x + 5, pose.leftFoot.y + 3);
    context.moveTo(pose.rightFoot.x - 5, pose.rightFoot.y + 3);
    context.lineTo(pose.rightFoot.x + 8, pose.rightFoot.y + 3);
    context.stroke();

    context.fillStyle = '#e56b5d';
    context.beginPath();
    context.moveTo(-10, -65);
    context.quadraticCurveTo(-42, -62 - Math.sin(player.runTime) * 5, -55, -42);
    context.lineTo(-28, -48);
    context.lineTo(-8, -52);
    context.closePath();
    context.fill();

    context.fillStyle = '#173c4b';
    context.beginPath();
    context.moveTo(-17, -62);
    context.lineTo(15, -62);
    context.lineTo(20, -28);
    context.lineTo(-18, -28);
    context.closePath();
    context.fill();
    context.fillStyle = '#2f7f83';
    context.fillRect(-18, -42, 37, 7);
    context.fillStyle = '#f4c76b';
    context.fillRect(-3, -43, 8, 9);

    context.fillStyle = '#102c3b';
    context.beginPath();
    context.arc(0, -75, 18, 0, TAU);
    context.fill();
    context.fillStyle = '#e56b5d';
    context.fillRect(-18, -80, 36, 7);
    context.fillStyle = '#f4f1df';
    context.beginPath();
    context.moveTo(3, -73);
    context.lineTo(15, -76);
    context.lineTo(12, -68);
    context.lineTo(4, -68);
    context.closePath();
    context.fill();
    context.fillStyle = '#10202b';
    context.fillRect(10, -75, 3, 6);

    if (player.attackTimer > 0) {
      const progress = 1 - player.attackTimer / 0.26;
      const attackY = player.attackHeight === 'high' ? -78 : player.attackHeight === 'low' ? -18 : -48;
      context.strokeStyle = '#173c4b';
      context.lineWidth = 11;
      context.beginPath();
      context.moveTo(8, -52);
      context.lineTo(30, attackY);
      context.stroke();
      context.save();
      context.translate(28, attackY);
      context.rotate(-0.7 + progress * 1.35);
      context.strokeStyle = '#e9fff8';
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(72, 0);
      context.stroke();
      context.strokeStyle = '#f4c76b';
      context.lineWidth = 7;
      context.beginPath();
      context.moveTo(-5, 0);
      context.lineTo(8, 0);
      context.stroke();
      context.restore();
      context.strokeStyle = '#8ff5df88';
      context.lineWidth = 4;
      context.beginPath();
      context.arc(20, attackY, 65, -1.1 + progress, 0.25 + progress);
      context.stroke();
    } else {
      context.strokeStyle = '#173c4b';
      context.lineWidth = 10;
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.beginPath();
      context.moveTo(-12, -55);
      context.lineTo(pose.leftElbow.x, pose.leftElbow.y);
      context.lineTo(pose.leftHand.x, pose.leftHand.y);
      context.moveTo(12, -55);
      context.lineTo(pose.rightElbow.x, pose.rightElbow.y);
      context.lineTo(pose.rightHand.x, pose.rightHand.y);
      context.stroke();
    }
    context.restore();
  }

  drawSwordAttack(player, centerX, bottom) {
    const context = this.context;
    const progress = 1 - player.attackTimer / 0.26;
    const frameIndex = getSwordFrameIndex(player.attackHeight, progress);
    const image = this.assets.swordImages[frameIndex];
    const size = 140;
    const dx = centerX - size * 0.5;
    const dy = bottom - size * (437 / 512);

    context.save();
    context.translate(centerX, bottom);
    context.scale(player.facing, 1);
    context.translate(-centerX, -bottom);
    context.drawImage(image, dx, dy, size, size);
    context.restore();
  }

  drawHeroPlayer(player, idleTime, idle, centerX, bottom) {
    const context = this.context;
    const image = this.assets.heroImage;
    const height = 110;
    const width = height * image.naturalWidth / image.naturalHeight;
    const scaleY = height / image.naturalHeight;
    const dx = centerX - width * 0.59;
    const dy = bottom - height;
    const attackProgress = player.attackTimer > 0 ? 1 - player.attackTimer / 0.26 : 0;
    const movement = Math.max(-1, Math.min(1, player.vx / 340));
    const lean = player.attackTimer > 0
      ? Math.sin(attackProgress * Math.PI) * 0.12 * player.facing
      : movement * 0.025 * player.facing;

    context.save();
    context.translate(centerX, bottom);
    context.rotate(lean);
    context.scale(player.facing, 1);
    context.translate(-centerX, -bottom);

    if (idle) {
      const slices = 32;
      const sliceHeight = image.naturalHeight / slices;
      for (let index = 0; index < slices; index += 1) {
        const sourceY = index * sliceHeight;
        const normalizedY = (sourceY + sliceHeight / 2) / image.naturalHeight;
        const weight = normalizedY < 0.6 ? Math.sin(normalizedY / 0.6 * Math.PI) : 0;
        const bob = Math.sin(idleTime * 2.4) * 2.2 * weight;
        const sway = Math.sin(idleTime * 1.8 + normalizedY * 5) * 1.8 * weight;
        context.drawImage(
          image,
          0,
          sourceY,
          image.naturalWidth,
          sliceHeight,
          dx + sway,
          dy + sourceY * scaleY + bob,
          width,
          sliceHeight * scaleY + 0.65
        );
      }
    } else {
      const bob = player.grounded ? Math.abs(Math.sin(player.runTime)) * 1.5 : 0;
      context.drawImage(image, dx, dy - bob, width, height);
    }
    context.restore();

    if (player.attackTimer > 0) this.drawHeroAttack(player, centerX);
  }

  drawHeroAttack(player, centerX) {
    const context = this.context;
    const progress = 1 - player.attackTimer / 0.26;
    const attackY = player.y + (player.attackHeight === 'high' ? 6 : player.attackHeight === 'low' ? 66 : 36);
    context.save();
    context.translate(centerX + player.facing * 12, attackY);
    context.scale(player.facing, 1);
    context.strokeStyle = '#8ff5df55';
    context.lineWidth = 10;
    context.beginPath();
    context.arc(0, 0, 62, -1.1 + progress, 0.25 + progress);
    context.stroke();
    context.strokeStyle = '#e9fff8';
    context.lineWidth = 4;
    context.beginPath();
    context.arc(0, 0, 62, -1.1 + progress, 0.25 + progress);
    context.stroke();
    context.restore();
  }

  drawEnemy(enemy, camera) {
    if (!visible(enemy, camera)) return;
    const context = this.context;
    const centerX = enemy.x + enemy.w / 2;
    const bottom = enemy.y + enemy.h;
    const throwing = enemy.type === 'thrower';
    context.save();
    context.translate(centerX, bottom);
    context.scale(enemy.facing, 1);
    if (enemy.dead) {
      context.globalAlpha = Math.max(0, enemy.deathTimer / 0.55);
      context.rotate((1 - enemy.deathTimer / 0.55) * 1.2);
    }

    context.fillStyle = '#00000040';
    context.beginPath();
    context.ellipse(0, 4, 25, 6, 0, 0, TAU);
    context.fill();
    context.strokeStyle = throwing ? '#3b2148' : '#351d2b';
    context.lineWidth = throwing ? 9 : 12;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(-7, -27);
    context.lineTo(-11, -5);
    context.moveTo(7, -27);
    context.lineTo(11, -5);
    context.stroke();

    context.fillStyle = enemy.flashTimer > 0 ? '#ffffff' : throwing ? '#63315f' : '#7d3447';
    context.beginPath();
    context.moveTo(throwing ? -13 : -20, -59);
    context.lineTo(throwing ? 13 : 20, -59);
    context.lineTo(throwing ? 16 : 23, -25);
    context.lineTo(throwing ? -16 : -23, -25);
    context.closePath();
    context.fill();
    context.fillStyle = throwing ? '#d36b9f' : '#d36b5f';
    context.fillRect(-20, -40, 40, 6);

    context.fillStyle = enemy.flashTimer > 0 ? '#ffffff' : '#271b35';
    context.beginPath();
    context.arc(0, -70, throwing ? 15 : 17, 0, TAU);
    context.fill();
    if (!throwing) {
      context.beginPath();
      context.moveTo(-13, -82);
      context.lineTo(-22, -94);
      context.lineTo(-5, -86);
      context.moveTo(13, -82);
      context.lineTo(22, -94);
      context.lineTo(5, -86);
      context.fill();
    }
    context.fillStyle = '#ffd77a';
    context.fillRect(3, -74, 12, 4);

    context.strokeStyle = throwing ? '#d36b9f' : '#b85b64';
    context.lineWidth = 8;
    context.beginPath();
    context.moveTo(-15, -52);
    context.lineTo(-27, -32);
    context.moveTo(15, -52);
    context.lineTo(28, throwing ? -66 : -34);
    context.stroke();

    if (enemy.attackWindup > 0) {
      context.strokeStyle = '#ffd77a';
      context.lineWidth = 3;
      context.globalAlpha = 0.5 + Math.sin(Date.now() / 45) * 0.35;
      context.beginPath();
      context.arc(0, -48, 38, 0, TAU);
      context.stroke();
    }
    context.restore();

    if (!enemy.dead && enemy.hp < enemy.maxHp) {
      context.fillStyle = '#07111a';
      context.fillRect(enemy.x, enemy.y - 15, enemy.w, 5);
      context.fillStyle = '#e56b8d';
      context.fillRect(enemy.x, enemy.y - 15, enemy.w * enemy.hp / enemy.maxHp, 5);
    }
  }

  drawProjectile(projectile) {
    const context = this.context;
    const x = projectile.x + projectile.w / 2;
    const y = projectile.y + projectile.h / 2;
    context.save();
    context.translate(x, y);
    context.rotate(projectile.rotation);
    if (projectile.kind === 'player') {
      context.fillStyle = '#8ff5df';
      context.shadowColor = '#8ff5df';
      context.shadowBlur = 14;
      context.beginPath();
      for (let index = 0; index < 8; index += 1) {
        const radius = index % 2 === 0 ? 13 : 5;
        const angle = index * Math.PI / 4;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (index === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = '#f078b5';
      context.shadowColor = '#f078b5';
      context.shadowBlur = 16;
      context.beginPath();
      context.moveTo(0, -11);
      context.lineTo(9, 0);
      context.lineTo(0, 11);
      context.lineTo(-9, 0);
      context.closePath();
      context.fill();
    }
    context.restore();
  }

  drawParticles() {
    const context = this.context;
    for (const particle of this.particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x, particle.y, particle.size, particle.size);
    }
    context.globalAlpha = 1;
  }

  drawHud(game, muted) {
    const context = this.context;
    context.save();
    context.fillStyle = '#06111acc';
    roundedRect(context, 24, 22, 330, 76, 12);
    context.fill();
    context.fillStyle = '#dcecf2';
    context.font = '700 14px system-ui';
    context.textAlign = 'left';
    context.fillText('VIE', 42, 46);
    context.fillStyle = '#1d3440';
    roundedRect(context, 42, 57, 268, 18, 8);
    context.fill();
    const healthWidth = 268 * game.player.health / game.player.maxHealth;
    if (healthWidth > 0) {
      const healthColor = game.player.health > 35 ? '#58d9b1' : '#ff6b6b';
      context.fillStyle = healthColor;
      roundedRect(context, 42, 57, healthWidth, 18, 8);
      context.fill();
    }
    context.fillStyle = '#8fa8b8';
    context.font = '600 12px system-ui';
    context.fillText(`${game.player.health} / ${game.player.maxHealth}`, 42, 91);

    context.fillStyle = '#06111acc';
    roundedRect(context, 410, 22, 460, 58, 12);
    context.fill();
    context.textAlign = 'center';
    context.fillStyle = '#f4c76b';
    context.font = '700 15px system-ui';
    context.fillText(game.level.name.toUpperCase(), 640, 47);
    context.fillStyle = '#dcecf2';
    context.font = '600 14px system-ui';
    context.fillText(`${formatTime(game.elapsed)}  ·  ${game.remainingEnemies} ennemis`, 640, 68);

    context.fillStyle = '#06111acc';
    roundedRect(context, 1010, 22, 246, 76, 12);
    context.fill();
    context.textAlign = 'right';
    context.fillStyle = '#8fa8b8';
    context.font = '600 12px system-ui';
    context.fillText('SCORE', 1236, 45);
    context.fillStyle = '#f4f1df';
    context.font = '700 25px system-ui';
    context.fillText(game.score.toString().padStart(6, '0'), 1236, 75);
    context.fillStyle = '#8fa8b8';
    context.font = '600 11px system-ui';
    context.fillText(muted ? 'SON COUPÉ · M' : 'SON ACTIF · M', 1236, 91);

    if (game.state === 'playing' && game.elapsed < 12) {
      context.globalAlpha = Math.min(1, Math.max(0, 12 - game.elapsed));
      context.fillStyle = '#06111acc';
      roundedRect(context, 250, 650, 780, 44, 12);
      context.fill();
      context.fillStyle = '#dcecf2';
      context.font = '600 14px system-ui';
      context.textAlign = 'center';
      context.fillText('A/D ou Q/D : déplacer   ·   Espace : sauter   ·   J : frapper   ·   K : shuriken', 640, 678);
      context.globalAlpha = 1;
    }
    context.restore();
  }

  drawOverlay(game) {
    if (game.state === 'playing') return;
    const context = this.context;
    context.save();
    context.fillStyle = '#030911d9';
    context.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    context.textAlign = 'center';

    if (game.state === 'title') {
      context.fillStyle = '#8ff5df';
      context.font = '700 15px system-ui';
      context.fillText('PROTOTYPE ORIGINAL · 720P', 640, 170);
      context.fillStyle = '#f4f1df';
      context.font = '800 76px system-ui';
      context.fillText('NINJA PROJECT', 640, 255);
      context.fillStyle = '#e56b5d';
      context.font = '600 23px system-ui';
      context.fillText('La vallée des lanternes', 640, 297);
      context.fillStyle = '#dcecf2';
      context.font = '500 18px system-ui';
      context.fillText('Infiltrez la vallée et atteignez le portail lumineux.', 640, 360);
      context.fillStyle = '#8fa8b8';
      context.font = '500 16px system-ui';
      context.fillText('A/D ou Q/D ou ←/→ : déplacer     ·     Espace ou ↑ : sauter', 640, 420);
      context.fillText('J : frapper     ·     W/S + J : frappe haute/basse     ·     K : shuriken', 640, 452);
      context.fillText('P ou Échap : pause     ·     M : son', 640, 484);
      context.fillStyle = `rgba(244, 199, 107, ${0.7 + Math.sin(Date.now() / 320) * 0.25})`;
      context.font = '700 20px system-ui';
      context.fillText('APPUYEZ SUR ENTRÉE OU CLIQUEZ POUR COMMENCER', 640, 580);
    } else {
      const victory = game.state === 'victory';
      context.fillStyle = victory ? '#8ff5df' : '#ff7b7b';
      context.font = '800 64px system-ui';
      context.fillText(victory ? 'VALLÉE LIBÉRÉE' : 'MISSION ÉCHOUÉE', 640, 260);
      context.fillStyle = '#f4f1df';
      context.font = '600 24px system-ui';
      context.fillText(`Score : ${game.score}     ·     Temps : ${formatTime(game.elapsed)}     ·     Ennemis vaincus : ${game.kills}`, 640, 330);
      context.fillStyle = '#f4c76b';
      context.font = '700 20px system-ui';
      context.fillText('APPUYEZ SUR ENTRÉE OU CLIQUEZ POUR RECOMMENCER', 640, 440);
    }
    context.restore();
  }
}
