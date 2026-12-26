const KEY_ACTIONS = {
  ArrowLeft: ['left'],
  KeyA: ['left'],
  KeyQ: ['left'],
  ArrowRight: ['right'],
  KeyD: ['right'],
  ArrowUp: ['jump'],
  Space: ['jump', 'confirm'],
  KeyW: ['up'],
  KeyZ: ['up'],
  ArrowDown: ['down'],
  KeyS: ['down'],
  KeyJ: ['attack'],
  KeyK: ['shuriken'],
  Escape: ['pause'],
  KeyP: ['pause'],
  Enter: ['confirm']
};

const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'attack', 'shuriken', 'pause', 'confirm'];

export class Input {
  constructor(target = window) {
    this.codes = new Set();
    this.muteRequested = false;

    target.addEventListener('keydown', (event) => {
      if (KEY_ACTIONS[event.code]) {
        event.preventDefault();
        this.codes.add(event.code);
      }
      if (event.code === 'KeyM' && !event.repeat) {
        this.muteRequested = true;
      }
    });

    target.addEventListener('keyup', (event) => {
      this.codes.delete(event.code);
    });

    target.addEventListener('blur', () => {
      this.codes.clear();
    });
  }

  snapshot() {
    const snapshot = Object.fromEntries(ACTIONS.map((action) => [action, false]));
    for (const code of this.codes) {
      for (const action of KEY_ACTIONS[code] ?? []) {
        snapshot[action] = true;
      }
    }
    return snapshot;
  }

  consumeMute() {
    const requested = this.muteRequested;
    this.muteRequested = false;
    return requested;
  }
}
