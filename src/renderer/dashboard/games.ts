import type { StatKey } from '../shared/cultivation';

export interface GameResult {
  win: boolean;
  score: number;
}

export interface GameCallbacks {
  onTick(progress: number, hud: string): void;
  onEnd(result: GameResult): void;
}

export interface GameHandle {
  destroy(): void;
}

/** 麦当劳/肯德基上桌的垃圾食品，薯条是他的最爱，偷一次算两份。 */
const JUNK: { emoji: string; name: string; points: number }[] = [
  { emoji: '🍟', name: '薯条（他的命）', points: 2 },
  { emoji: '🍔', name: '巨无霸', points: 1 },
  { emoji: '🍗', name: '吮指原味鸡', points: 1 },
  { emoji: '🥤', name: '可乐', points: 1 },
  { emoji: '🍦', name: '圆筒冰淇淋', points: 1 },
  { emoji: '🥧', name: '香芋派', points: 1 },
  { emoji: '🍤', name: '黄金虾堡', points: 1 },
  { emoji: '🌭', name: '热狗', points: 1 },
];
const HEALTHY = ['🥗', '🌽', '🍎'];

function randomOf(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)] ?? list[0]!;
}

function makeEl(tag: string, className: string, text?: string): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** 食力：拿锤子把上桌的垃圾食品敲下去，别让赵三水吃到；素菜反而不能打。 */
function startWhack(difficulty: number, body: HTMLElement, callbacks: GameCallbacks): GameHandle {
  const TOTAL_MS = 28000;
  const target = 7 + difficulty * 2;
  const spawnMs = Math.max(320, 760 - difficulty * 45);
  const lifeMs = Math.max(620, 1250 - difficulty * 70);
  let score = 0;
  let startedAt = performance.now();
  let spawnTimer = 0;
  let raf = 0;
  const live = new Set<HTMLElement>();

  body.appendChild(makeEl('div', 'stove'));
  const clock = makeEl('div', 'sumo-hint', '薯条算双份 · 素菜别碰');
  clock.style.bottom = '56px';
  body.appendChild(clock);

  const spawn = (): void => {
    const junk = Math.random() > 0.18;
    const item = JUNK[Math.floor(Math.random() * JUNK.length)] ?? JUNK[0]!;
    const node = junk
      ? makeEl('div', 'food', item.emoji)
      : makeEl('div', 'food', randomOf(HEALTHY));
    if (junk) {
      node.dataset.points = String(item.points);
      node.title = item.name;
      node.appendChild(makeEl('span', 'food-tag', item.name));
    } else {
      node.dataset.points = '0';
      node.title = '素菜，别碰';
    }
    const width = body.clientWidth || 320;
    const height = body.clientHeight || 330;
    node.style.left = `${12 + Math.random() * Math.max(20, width - 80)}px`;
    node.style.top = `${20 + Math.random() * Math.max(20, height - 130)}px`;
    node.dataset.junk = junk ? '1' : '0';
    live.add(node);
    body.appendChild(node);
    const kill = window.setTimeout(() => {
      node.remove();
      live.delete(node);
    }, lifeMs);
    node.addEventListener('click', () => {
      window.clearTimeout(kill);
      if (node.dataset.junk === '1') {
        score += Number(node.dataset.points ?? 1);
      } else {
        score = Math.max(0, score - 1);
      }
      node.classList.add('hit');
      window.setTimeout(() => node.remove(), 180);
      live.delete(node);
    });
  };

  const frame = (now: number): void => {
    const left = TOTAL_MS - (now - startedAt);
    callbacks.onTick(Math.max(0, left / TOTAL_MS), `${score} / ${target}`);
    if (left <= 0) {
      finish();
      return;
    }
    raf = window.requestAnimationFrame(frame);
  };

  const finish = (): void => {
    window.clearInterval(spawnTimer);
    window.cancelAnimationFrame(raf);
    for (const node of live) node.remove();
    live.clear();
    callbacks.onEnd({ win: score >= target, score });
  };

  spawn();
  spawnTimer = window.setInterval(spawn, spawnMs);
  raf = window.requestAnimationFrame(frame);
  return {
    destroy: () => {
      window.clearInterval(spawnTimer);
      window.cancelAnimationFrame(raf);
      for (const node of live) node.remove();
      live.clear();
    },
  };
}

/** 舞力：字母掉到舞池就踩空，按对字母清掉它，分数越高越难。 */
function startType(difficulty: number, body: HTMLElement, callbacks: GameCallbacks): GameHandle {
  const TOTAL_MS = 30000;
  const target = 12 + difficulty * 3;
  const letters = 'QWERASDF';
  const floor = makeEl('div', 'dance-floor');
  const line = makeEl('div', 'dance-line');
  body.appendChild(floor);
  body.appendChild(line);

  interface Note {
    el: HTMLElement;
    x: number;
    y: number;
    speed: number;
    key: string;
  }

  const notes: Note[] = [];
  let score = 0;
  let miss = 0;
  let startedAt = performance.now();
  let last = startedAt;
  let spawnAcc = 0;
  let raf = 0;
  let done = false;

  const arenaHeight = (): number => (body.clientHeight || 330) - 44;
  const floorY = arenaHeight() - 30;

  const spawn = (): void => {
    const key = letters[Math.floor(Math.random() * (difficulty > 3 ? letters.length : 5))] ?? 'Q';
    const el = makeEl('div', 'fall', key);
    const width = body.clientWidth || 320;
    const x = 10 + Math.random() * Math.max(20, width - 50);
    el.style.left = `${Math.round(x)}px`;
    el.style.top = '0px';
    body.appendChild(el);
    notes.push({ el, x, y: 0, speed: 42 + difficulty * 11 + Math.random() * 22, key });
  };

  const onKey = (event: KeyboardEvent): void => {
    const pressed = event.key.toUpperCase();
    const hit = notes.find((note) => note.key === pressed && note.y > 0);
    if (!hit) return;
    event.preventDefault();
    const index = notes.indexOf(hit);
    if (index >= 0) notes.splice(index, 1);
    hit.el.classList.add('typed');
    window.setTimeout(() => hit.el.remove(), 170);
    score += 1;
  };

  const finish = (win: boolean): void => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey);
    window.cancelAnimationFrame(raf);
    for (const note of notes) note.el.remove();
    callbacks.onEnd({ win, score });
  };

  const frame = (now: number): void => {
    const dt = Math.min(64, now - last) / 1000;
    last = now;
    const left = TOTAL_MS - (now - startedAt);
    if (left <= 0) {
      finish(score >= target);
      return;
    }
    spawnAcc += dt * 1000;
    const gap = Math.max(320, 780 - difficulty * 55);
    if (spawnAcc >= gap) {
      spawnAcc = 0;
      spawn();
    }
    for (const note of notes.slice()) {
      note.y += note.speed * dt;
      note.el.style.top = `${Math.round(note.y)}px`;
      if (note.y >= floorY) {
        const index = notes.indexOf(note);
        if (index >= 0) notes.splice(index, 1);
        note.el.remove();
        miss += 1;
      }
    }
    callbacks.onTick(Math.max(0, left / TOTAL_MS), `${score}/${target} 漏${miss}`);
    if (miss >= 5) {
      finish(false);
      return;
    }
    raf = window.requestAnimationFrame(frame);
  };

  window.addEventListener('keydown', onKey);
  spawn();
  raf = window.requestAnimationFrame(frame);
  return {
    destroy: () => {
      window.removeEventListener('keydown', onKey);
      window.cancelAnimationFrame(raf);
      for (const note of notes) note.el.remove();
    },
  };
}

/** lol 值：QWER 相扑，按对亮起的键往前顶，对面也会顶你。 */
function startSumo(difficulty: number, body: HTMLElement, callbacks: GameCallbacks): GameHandle {
  const TOTAL_MS = 34000;
  const keys = ['Q', 'W', 'E', 'R'];
  const arena = makeEl('div', 'sumo-arena');
  const center = makeEl('div', 'sumo-center');
  const me = makeEl('div', 'sumo-figure', '🐷');
  const foe = makeEl('div', 'sumo-figure', '👹');
  const hint = makeEl('div', 'sumo-hint', '按亮起来的键把人顶出去');
  const labelMe = makeEl('div', 'sumo-label me', '赵三水');
  const labelFoe = makeEl('div', 'sumo-label foe', '对面');
  arena.append(center, me, foe, hint, labelMe, labelFoe);
  body.appendChild(arena);

  const pads = keys.map((key) => makeEl('div', 'key', key));
  const padRow = makeEl('div', 'key-row');
  padRow.style.position = 'absolute';
  padRow.style.left = '0';
  padRow.style.right = '0';
  padRow.style.bottom = '8px';
  pads.forEach((pad) => padRow.appendChild(pad));
  body.appendChild(padRow);

  let push = 50; // 100 = 我把对面顶出去，0 = 我被顶出去
  let score = 0;
  let active = Math.floor(Math.random() * keys.length);
  let startedAt = performance.now();
  let raf = 0;
  let foeTimer = 0;
  let done = false;

  const render = (): void => {
    const width = arena.clientWidth || 280;
    const height = arena.clientHeight || 300;
    const meX = Math.max(4, Math.min(width - 40, (push / 100) * (width - 46) + 2));
    const foeX = Math.max(4, Math.min(width - 40, ((100 - push) / 100) * (width - 46) + 2));
    me.style.left = `${Math.round(meX)}px`;
    me.style.top = `${Math.round(height / 2 - 26)}px`;
    foe.style.left = `${Math.round(foeX)}px`;
    foe.style.top = `${Math.round(height / 2 + 4)}px`;
    pads.forEach((pad, index) => {
      pad.classList.toggle('on', index === active);
    });
  };

  const nextActive = (): void => {
    active = Math.floor(Math.random() * keys.length);
    render();
  };

  const finish = (win: boolean): void => {
    if (done) return;
    done = true;
    window.removeEventListener('keydown', onKey);
    window.clearInterval(foeTimer);
    window.cancelAnimationFrame(raf);
    callbacks.onEnd({ win, score });
  };

  const hit = (): void => {
    push = Math.min(100, push + 7 + Math.random() * 3);
    score += 1;
    nextActive();
    render();
    if (push >= 100) finish(true);
  };

  function onKey(event: KeyboardEvent): void {
    const pressed = event.key.toUpperCase();
    const index = keys.indexOf(pressed);
    if (index < 0) return;
    event.preventDefault();
    if (index === active) hit();
    else push = Math.max(0, push - 3);
    render();
    if (push <= 0) finish(false);
  }

  const frame = (now: number): void => {
    const left = TOTAL_MS - (now - startedAt);
    callbacks.onTick(Math.max(0, push / 100), `${Math.round(push)}% · 剩${Math.ceil(Math.max(0, left) / 1000)}秒`);
    if (left <= 0) {
      finish(push > 60);
      return;
    }
    raf = window.requestAnimationFrame(frame);
  };

  foeTimer = window.setInterval(() => {
    push = Math.max(0, push - (1.6 + difficulty * 0.55));
    render();
    if (push <= 0) finish(false);
  }, 620);

  window.addEventListener('keydown', onKey);
  for (const pad of pads) {
    pad.addEventListener('click', () => {
      if (pads.indexOf(pad) === active) hit();
      else {
        push = Math.max(0, push - 3);
        render();
      }
    });
  }

  render();
  raf = window.requestAnimationFrame(frame);
  return {
    destroy: () => {
      window.removeEventListener('keydown', onKey);
      window.clearInterval(foeTimer);
      window.cancelAnimationFrame(raf);
    },
  };
}

export function startGame(kind: StatKey, difficulty: number, body: HTMLElement, callbacks: GameCallbacks): GameHandle {
  body.innerHTML = '';
  if (kind === 'eat') return startWhack(difficulty, body, callbacks);
  if (kind === 'dance') return startType(difficulty, body, callbacks);
  return startSumo(difficulty, body, callbacks);
}
