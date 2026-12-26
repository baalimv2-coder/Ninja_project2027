import { Sound } from './audio.js';
import { FIXED_STEP, Game } from './game.js';
import { Input } from './input.js';
import { createLevel } from './levels.js';
import { Renderer } from './renderer.js';

const canvas = document.querySelector('#game');
const game = new Game(createLevel());
const input = new Input(window);
const loadImage = (source) => new Promise((resolve, reject) => {
  const image = new Image();
  image.addEventListener('load', () => resolve(image), { once: true });
  image.addEventListener('error', () => reject(new Error(`Impossible de charger ${source}`)), { once: true });
  image.src = source;
});

let heroImage = null;
try {
  heroImage = await loadImage('./assets/hero-idle.png');
} catch {
  heroImage = null;
}
const swordImagePaths = [
  './assets/sword/attack-1.png',
  './assets/sword/attack-2.png',
  './assets/sword/attack-3.png',
  './assets/sword/attack-4.png',
  './assets/sword/attack-5.png',
  './assets/sword/attack-6.png',
  './assets/sword/attack-7.png',
  './assets/sword/attack-8.png'
];
const swordImages = await Promise.all(swordImagePaths.map(async (source) => {
  try {
    return await loadImage(source);
  } catch {
    return null;
  }
}));
const renderer = new Renderer(canvas, { heroImage, swordImages });
const sound = new Sound();
let previousTime = performance.now();
let accumulator = 0;

const activateAudio = () => sound.ensure();
window.addEventListener('keydown', activateAudio, { once: true });
window.addEventListener('pointerdown', activateAudio, { once: true });

canvas.addEventListener('pointerdown', () => {
  canvas.focus({ preventScroll: true });
  if (game.state === 'title' || game.state === 'gameover' || game.state === 'victory') {
    game.start();
  } else if (game.state === 'paused') {
    game.state = 'playing';
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.state === 'playing') game.state = 'paused';
});

const frame = (now) => {
  const delta = Math.min((now - previousTime) / 1000, 0.1);
  previousTime = now;
  accumulator += delta;

  if (input.consumeMute()) sound.toggle();
  const snapshot = input.snapshot();

  while (accumulator >= FIXED_STEP) {
    game.step(snapshot);
    const events = game.drainEvents();
    renderer.handleEvents(events);
    for (const event of events) sound.play(event.type);
    accumulator -= FIXED_STEP;
  }

  renderer.render(game, delta, sound.muted);
  requestAnimationFrame(frame);
};

canvas.focus({ preventScroll: true });
requestAnimationFrame(frame);
