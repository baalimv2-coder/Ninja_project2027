export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

const level = {
  name: 'Vallée des Lanternes',
  worldWidth: 5200,
  spawn: { x: 120, y: 520 },
  exit: { x: 4970, y: 476, w: 92, h: 124 },
  platforms: [
    { x: -200, y: 600, w: 1300, h: 160, kind: 'ground' },
    { x: 1240, y: 600, w: 960, h: 160, kind: 'ground' },
    { x: 2340, y: 600, w: 1060, h: 160, kind: 'ground' },
    { x: 3540, y: 600, w: 1800, h: 160, kind: 'ground' },
    { x: 380, y: 480, w: 240, h: 24, kind: 'platform' },
    { x: 700, y: 400, w: 180, h: 24, kind: 'platform' },
    { x: 1320, y: 470, w: 240, h: 24, kind: 'platform' },
    { x: 1660, y: 390, w: 220, h: 24, kind: 'platform' },
    { x: 2020, y: 500, w: 140, h: 24, kind: 'platform' },
    { x: 2440, y: 460, w: 260, h: 24, kind: 'platform' },
    { x: 2820, y: 380, w: 200, h: 24, kind: 'platform' },
    { x: 3160, y: 490, w: 180, h: 24, kind: 'platform' },
    { x: 3650, y: 460, w: 240, h: 24, kind: 'platform' },
    { x: 4050, y: 380, w: 220, h: 24, kind: 'platform' },
    { x: 4440, y: 490, w: 260, h: 24, kind: 'platform' }
  ],
  enemies: [
    { type: 'guard', x: 780, y: 534, patrolMin: 650, patrolMax: 1000 },
    { type: 'guard', x: 1380, y: 404, patrolMin: 1330, patrolMax: 1500 },
    { type: 'thrower', x: 1740, y: 320, patrolMin: 1680, patrolMax: 1810 },
    { type: 'guard', x: 2020, y: 534, patrolMin: 1950, patrolMax: 2140 },
    { type: 'guard', x: 2500, y: 394, patrolMin: 2460, patrolMax: 2630 },
    { type: 'thrower', x: 2880, y: 310, patrolMin: 2840, patrolMax: 2940 },
    { type: 'guard', x: 3200, y: 534, patrolMin: 3050, patrolMax: 3340 },
    { type: 'guard', x: 3700, y: 394, patrolMin: 3670, patrolMax: 3820 },
    { type: 'thrower', x: 4100, y: 310, patrolMin: 4070, patrolMax: 4200 },
    { type: 'guard', x: 4550, y: 534, patrolMin: 4400, patrolMax: 4800 }
  ],
  decorations: [
    { kind: 'lantern', x: 300, y: 600 },
    { kind: 'banner', x: 570, y: 600 },
    { kind: 'lantern', x: 940, y: 600 },
    { kind: 'lantern', x: 1300, y: 470 },
    { kind: 'rock', x: 1570, y: 600 },
    { kind: 'banner', x: 1940, y: 600 },
    { kind: 'lantern', x: 2380, y: 600 },
    { kind: 'lantern', x: 2490, y: 460 },
    { kind: 'rock', x: 3070, y: 600 },
    { kind: 'banner', x: 3440, y: 600 },
    { kind: 'lantern', x: 3710, y: 460 },
    { kind: 'lantern', x: 4300, y: 600 },
    { kind: 'banner', x: 4640, y: 600 },
    { kind: 'lantern', x: 4890, y: 600 }
  ]
};

export function createLevel() {
  return {
    ...level,
    spawn: { ...level.spawn },
    exit: { ...level.exit },
    platforms: level.platforms.map((platform) => ({ ...platform })),
    enemies: level.enemies.map((enemy) => ({ ...enemy })),
    decorations: level.decorations.map((decoration) => ({ ...decoration }))
  };
}
