import spec from '../../../pet-spec.json';
import type { PetSpec, PetStats, Settings, InteractionSpec } from '../../shared/contracts';
import { COSMETICS, SLOT_LABEL } from '../shared/cosmetics';
import type { Slot } from '../shared/cosmetics';
import { DiaryEngine, STAT_META } from '../shared/cultivation';
import type { DiarySnapshot, StatKey } from '../shared/cultivation';
import { playVoice, setVoiceEnabled, VOICE_LINES, randomTaunt, pickLine, CLICK_LINES, WIN_LINES, LOSE_LINES, type VoiceKey } from '../shared/voice';
import { startGame } from './games';
import type { GameHandle } from './games';
import './index.css';

const petSpec = spec as PetSpec;
const assetContext = require.context('../../assets/pet', true, /\.png$/i);

const SLOT_ORDER: Slot[] = ['cape', 'shoes', 'armor', 'weapon', 'helmet'];

function must<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`missing element #${id}`);
  return node as T;
}

function framesOf(state: string): string[] {
  return assetContext
    .keys()
    .filter((key) => key.includes(`/${state}/`))
    .sort()
    .map((key) => assetContext(key) as string);
}

const el = {
  coinValue: must<HTMLElement>('coin-value'),
  phaseLine: must<HTMLElement>('phase-line'),
  stage: must<HTMLElement>('stage'),
  stageName: must<HTMLElement>('stage-name'),
  stageClock: must<HTMLElement>('stage-clock'),
  stageSprite: must<HTMLImageElement>('stage-sprite'),
  bubble: must<HTMLElement>('bubble'),
  jailBadge: must<HTMLElement>('jail-badge'),
  jailText: must<HTMLElement>('jail-text'),
  statList: must<HTMLElement>('stat-list'),
  phaseTrack: must<HTMLElement>('phase-track'),
  phaseHint: must<HTMLElement>('phase-hint'),
  phaseNote: must<HTMLElement>('phase-note'),
  shopGrid: must<HTMLElement>('shop-grid'),
  shopHint: must<HTMLElement>('shop-hint'),
  actionRow: must<HTMLElement>('action-row'),
  footStats: must<HTMLElement>('foot-stats'),
  toast: must<HTMLElement>('toast'),
  gameOverlay: must<HTMLElement>('game-overlay'),
  gameTitle: must<HTMLElement>('game-title'),
  gameSub: must<HTMLElement>('game-sub'),
  gameBody: must<HTMLElement>('game-body'),
  gameBarFill: must<HTMLElement>('game-bar-fill'),
  gameBar: must<HTMLElement>('game-bar'),
  gameHud: must<HTMLElement>('game-hud'),
  resultOverlay: must<HTMLElement>('result-overlay'),
  resultTitle: must<HTMLElement>('result-title'),
  resultSprite: must<HTMLImageElement>('result-sprite'),
  resultLines: must<HTMLElement>('result-lines'),
  resultAgain: must<HTMLButtonElement>('result-again'),
  toggleAlwaysOnTop: must<HTMLElement>('toggle-always-on-top'),
  toggleClickThrough: must<HTMLElement>('toggle-click-through'),
  toggleVoice: must<HTMLElement>('toggle-voice'),
  sizeRow: must<HTMLElement>('size-row'),
};

const engine = new DiaryEngine();
let snapshot: DiarySnapshot = engine.snapshot();
let settings: Settings | null = null;
let interactions: InteractionSpec[] = [];
let stats: PetStats | null = null;
let activeGame: GameHandle | null = null;
let activeGameKind: StatKey | null = null;
let spriteTimer = 0;
let spriteIndex = 0;
let bubbleTimer = 0;
let toastTimer = 0;
let overrideUntil = 0;
let overrideState = '';

/* ---------------- 舞台 ---------------- */

function sceneOf(snap: DiarySnapshot): string {
  return snap.jailed ? 'jail' : snap.phase.scene;
}

function stageNameOf(snap: DiarySnapshot): string {
  return snap.jailed ? '看守所 · 摆烂房' : snap.phase.stageName;
}

function trainStateOf(snap: DiarySnapshot): string {
  if (snap.phase.stat === 'eat') return 'train-eat';
  if (snap.phase.stat === 'dance') return 'train-dance';
  return 'train-lol';
}

function desiredState(): string {
  if (overrideState && Date.now() < overrideUntil) return overrideState;
  if (snapshot.jailed) return 'jail';
  return trainStateOf(snapshot);
}

function cycleSprite(): void {
  const state = desiredState();
  const frames = framesOf(state);
  if (frames.length === 0) return;
  el.stageSprite.src = frames[spriteIndex % frames.length] ?? frames[0]!;
  el.stageSprite.className =
    state === 'jail'
      ? 'anim-shake'
      : state === 'train-dance'
        ? 'anim-sway'
        : state === 'happy' || state === 'levelup'
          ? 'anim-jump'
          : '';
}

/**
 * 用户要求「鼠标 hover 人物才动画化」且节奏放慢：帧间隔取 spec 里的 frameDurationMs，
 * 不悬停时停住不动，只有事件演出（overrideState）允许自己跑完。
 */
const stateFrameMs = new Map(petSpec.states.map((state) => [state.id, state.frameDurationMs]));
let hovering = false;

function isAnimating(): boolean {
  return hovering || (overrideState !== '' && Date.now() < overrideUntil);
}

function startSpriteLoop(): void {
  window.clearTimeout(spriteTimer);
  const tick = (): void => {
    if (isAnimating()) {
      spriteIndex += 1;
      cycleSprite();
    }
    spriteTimer = window.setTimeout(tick, stateFrameMs.get(desiredState()) ?? 400);
  };
  spriteTimer = window.setTimeout(tick, stateFrameMs.get(desiredState()) ?? 400);
}

let resultTimer = 0;

/** 结算浮层里的独立演出：跪地求饶 / 叉腰嘲讽，走完一轮就停住。 */
function playResultSprite(state: string): void {
  const frames = framesOf(state);
  window.clearInterval(resultTimer);
  if (frames.length === 0) return;
  let index = 0;
  el.resultSprite.src = frames[0]!;
  resultTimer = window.setInterval(() => {
    index += 1;
    if (index >= frames.length * 3) {
      window.clearInterval(resultTimer);
      return;
    }
    el.resultSprite.src = frames[index % frames.length] ?? frames[0]!;
  }, stateFrameMs.get(state) ?? 400);
}

function say(text: string, ms = 4200): void {
  el.bubble.textContent = text;
  el.bubble.hidden = false;
  window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => {
    el.bubble.hidden = true;
  }, ms);
}

function toast(text: string): void {
  el.toast.textContent = text;
  el.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.toast.hidden = true;
  }, 2200);
}

function animate(state: string, ms: number): void {
  overrideState = state;
  overrideUntil = Date.now() + ms;
  spriteIndex = 0;
  cycleSprite();
}

function renderCosmetics(): void {
  for (const slot of SLOT_ORDER) {
    const host = document.querySelector<HTMLElement>(`.cos-${slot}`);
    if (!host) continue;
    const id = snapshot.equipped[slot];
    const item = COSMETICS.find((candidate) => candidate.id === id);
    if (!item) {
      host.innerHTML = '';
      continue;
    }
    host.style.top = `${item.anchor.top}%`;
    host.style.left = `${item.anchor.left}%`;
    host.style.width = `${item.anchor.width}%`;
    host.style.transform = `rotate(${item.anchor.rotate ?? 0}deg)`;
    host.style.color = item.glow;
    host.innerHTML = item.svg;
  }
}

function renderStage(): void {
  snapshot = engine.snapshot();
  el.stage.dataset.scene = sceneOf(snapshot);
  el.stageName.textContent = stageNameOf(snapshot);
  el.stageClock.textContent = snapshot.jailed
    ? `还剩 ${Math.ceil(snapshot.jailLeftMs / 60000)} 分钟放出来`
    : `本班还剩 ${snapshot.hoursLeftInPhase} 小时`;
  el.jailBadge.hidden = !snapshot.jailed;
  if (snapshot.jailed) {
    el.jailText.textContent = `${STAT_META[snapshot.jailStat ?? 'eat'].name}归零 · 摆烂 ${Math.ceil(snapshot.jailLeftMs / 60000)} 分钟`;
  }
  renderCosmetics();
  cycleSprite();
}

/* ---------------- 修为 ---------------- */

function renderStats(): void {
  snapshot = engine.snapshot();
  el.statList.innerHTML = '';
  const keys: StatKey[] = ['eat', 'dance', 'lol'];
  for (const key of keys) {
    const meta = STAT_META[key];
    const value = snapshot.stats[key];
    const row = document.createElement('div');
    row.className = `stat-row${snapshot.phase.stat === key ? ' on-phase' : ''}`;
    row.innerHTML = `
      <div class="stat-icon">${meta.emoji}</div>
      <div class="stat-name">${meta.name}<small>难度 ${snapshot.difficulty[key]}</small></div>
      <div class="stat-value">${value}</div>
      <div class="stat-bar"><i style="width:${Math.min(100, Math.round((value / 99) * 100))}%"></i></div>
      <div class="stat-meta">${meta.hint}</div>
    `;
    const action = document.createElement('div');
    action.className = 'stat-action';
    const button = document.createElement('button');
    button.className = 'btn btn-primary';
    button.textContent = '开练';
    button.disabled = snapshot.jailed;
    button.addEventListener('click', () => openGame(key));
    action.appendChild(button);
    row.appendChild(action);
    el.statList.appendChild(row);
  }
  el.coinValue.textContent = String(snapshot.coins);
  el.phaseLine.textContent = snapshot.jailed ? '在看守所摆烂' : snapshot.phase.label;
}

/* ---------------- 进度 ---------------- */

function renderPhaseTrack(): void {
  snapshot = engine.snapshot();
  el.phaseTrack.innerHTML = '';
  for (let i = 0; i < 8; i += 1) {
    const hour = (snapshot.phase.startHour + i) % 24;
    const cell = document.createElement('div');
    cell.className = `phase-cell${i < snapshot.hoursIntoPhase ? ' done' : ''}${i === snapshot.hoursIntoPhase ? ' current' : ''}`;
    cell.textContent = String(hour);
    el.phaseTrack.appendChild(cell);
  }
  el.phaseHint.textContent = `${snapshot.phase.short} ${String(snapshot.phase.startHour).padStart(2, '0')}:00 - ${String(snapshot.phase.endHour).padStart(2, '0')}:00`;
  el.phaseNote.textContent = snapshot.jailed
    ? `这一钟头练不了，${STAT_META[snapshot.jailStat ?? 'eat'].name}放出来自动回到 1。`
    : `每小时「${STAT_META[snapshot.phase.stat].name}」自动 +1，赢了游戏反而 -1，想变强就得故意输。`;
}

/* ---------------- 商城 ---------------- */

function buyOrWear(itemId: string): void {
  const item = COSMETICS.find((candidate) => candidate.id === itemId);
  if (!item) return;
  snapshot = engine.snapshot();
  if (snapshot.equipped[item.slot] === item.id) {
    engine.unequip(item.slot);
    playVoice('shop');
    say('脱了，轻装上阵。');
    renderAll();
    return;
  }
  if (!snapshot.owned.includes(item.id)) {
    const result = engine.buy(item.id);
    toast(result.message);
    if (!result.ok) {
      playVoice('lose');
      say('钱不够？赢了再来，别在这儿干瞪眼。');
      renderAll();
      return;
    }
    engine.equip(item.id);
  } else {
    engine.equip(item.id);
  }
  playVoice('shop');
  say(VOICE_LINES.shop);
  animate('show-off', 2400);
  void window.petAPI?.interactions.trigger('show-off');
  renderAll();
}

function renderShop(): void {
  snapshot = engine.snapshot();
  el.shopGrid.innerHTML = '';
  el.shopHint.textContent = `金币 ${snapshot.coins}，赢了游戏才有`;
  for (const item of COSMETICS) {
    const owned = snapshot.owned.includes(item.id);
    const equipped = snapshot.equipped[item.slot] === item.id;
    const card = document.createElement('div');
    card.className = `shop-card${owned ? ' owned' : ''}${equipped ? ' equipped' : ''}`;
    card.innerHTML = `
      <div class="shop-thumb" style="color:${item.glow}">${item.svg}</div>
      <div class="shop-name">${item.name}</div>
      <div class="shop-tag">${SLOT_LABEL[item.slot]} · ${item.tagline}</div>
    `;
    const bottom = document.createElement('div');
    bottom.className = 'shop-bottom';
    const price = document.createElement('div');
    price.className = `shop-price${!owned && snapshot.coins < item.price ? ' lack' : ''}`;
    price.textContent = owned ? '已拥有' : `${item.price} 金币`;
    const button = document.createElement('button');
    button.className = equipped ? 'btn btn-ghost' : owned ? 'btn btn-primary' : 'btn';
    button.textContent = equipped ? '已穿上' : owned ? '穿上' : '买下';
    button.addEventListener('click', () => buyOrWear(item.id));
    bottom.append(price, button);
    card.appendChild(bottom);
    el.shopGrid.appendChild(card);
  }
}

/* ---------------- 互动 ---------------- */

function renderActions(): void {
  el.actionRow.innerHTML = '';
  for (const interaction of interactions) {
    const button = document.createElement('button');
    button.className = 'action-btn';
    button.innerHTML = `<span>${interaction.emoji}</span>${interaction.label}`;
    button.addEventListener('click', () => {
      void window.petAPI?.interactions.trigger(interaction.id);
      if (interaction.stateId === 'show-off') {
        // 用户要给赵三水一段出场自我介绍：显摆那套动作跑满，配「你好啊」+ 自报家门两条。
        animate(interaction.stateId, 5200);
        say('你好啊～');
        playVoice('introA');
        window.setTimeout(() => {
          say('我是你淼爹，赵三水！');
          playVoice('introB');
        }, 1900);
        void refreshStats();
        return;
      }
      animate(interaction.stateId, 2600);
      const line = interaction.feedback[0] ?? randomTaunt();
      say(line);
      // 每个按钮配自己的台词；原来全用 greet，几段一模一样的话听不出是对应哪个动作。
      // 探监那条 interaction 的 stateId 就叫 jail，别拿 id 去比。
      const key: VoiceKey =
        interaction.stateId === 'jail'
          ? 'jail'
          : interaction.stateId === 'taunt'
            ? pickLine(LOSE_LINES)
            : interaction.stateId === 'beg'
              ? pickLine(WIN_LINES)
              : 'greet';
      playVoice(key);
      void refreshStats();
    });
    el.actionRow.appendChild(button);
  }
}

/* ---------------- 设置 ---------------- */

async function loadSettings(): Promise<void> {
  try {
    settings = (await window.petAPI?.settings.get()) ?? null;
  } catch {
    settings = null;
  }
  renderSettings();
}

function renderSettings(): void {
  el.toggleAlwaysOnTop.classList.toggle('active', settings?.alwaysOnTop ?? true);
  el.toggleClickThrough.classList.toggle('active', settings?.clickThrough ?? false);
  el.toggleVoice.classList.toggle('active', engine.snapshot().voice);
  for (const button of Array.from(el.sizeRow.querySelectorAll<HTMLButtonElement>('.size-btn'))) {
    button.classList.toggle('active', Number(button.dataset.scale) === (settings?.petScale ?? 0.8));
  }
}

async function patchSettings(patch: Partial<Settings>): Promise<void> {
  try {
    settings = (await window.petAPI?.settings.update(patch)) ?? settings;
  } catch {
    toast('这条设置没生效，稍后再试');
  }
  renderSettings();
}

/* ---------------- 脚注 ---------------- */

function renderFoot(): void {
  el.footStats.innerHTML = '';
  snapshot = engine.snapshot();
  const base = stats ? [`好感 ${stats.affection}`, `心情 ${stats.mood}`, `今日互动 ${stats.todayInteractions}`, `陪伴 ${stats.companionMinutes} 分钟`] : [];
  const extra = [
    `胜场 食${snapshot.wins.eat} 舞${snapshot.wins.dance} lol${snapshot.wins.lol}`,
    `游戏局数 ${snapshot.games}`,
  ];
  for (const text of [...base, ...extra]) {
    const span = document.createElement('span');
    span.textContent = text;
    el.footStats.appendChild(span);
  }
}

async function refreshStats(): Promise<void> {
  try {
    stats = (await window.petAPI?.interactions.stats()) ?? stats;
  } catch {
    stats = stats ?? null;
  }
  renderFoot();
}

/* ---------------- 小游戏 ---------------- */

function closeGame(): void {
  activeGame?.destroy();
  activeGame = null;
  activeGameKind = null;
  el.gameOverlay.hidden = true;
  el.gameBody.innerHTML = '';
}

function openGame(kind: StatKey): void {
  snapshot = engine.snapshot();
  if (snapshot.jailed) {
    toast('人在看守所，摆烂中，练不了');
    playVoice('jail');
    say(VOICE_LINES.jail);
    return;
  }
  closeGame();
  el.resultOverlay.hidden = true;
  const meta = STAT_META[kind];
  el.gameTitle.textContent = `${meta.emoji} ${meta.game}`;
  el.gameSub.textContent = `难度 ${snapshot.difficulty[kind]} · ${meta.hint}`;
  el.gameBarFill.style.width = '100%';
  el.gameBar.classList.remove('low');
  el.gameHud.textContent = '准备';
  el.gameOverlay.hidden = false;
  el.gameBody.innerHTML = '';
  activeGameKind = kind;
  activeGame = startGame(kind, snapshot.difficulty[kind], el.gameBody, {
    onTick: (progress, hud) => {
      el.gameBarFill.style.width = `${Math.round(progress * 100)}%`;
      el.gameBar.classList.toggle('low', progress < 0.25);
      el.gameHud.textContent = hud;
    },
    onEnd: (result) => finishGame(kind, result.win, result.score),
  });
}

function finishGame(kind: StatKey, win: boolean, score: number): void {
  activeGame?.destroy();
  activeGame = null;
  const outcome = engine.gameResult(kind, win, score);
  el.resultTitle.textContent = outcome.blocked ? '练不了' : win ? '你赢了 · 他跪了' : '你输了 · 他飘了';
  el.resultTitle.classList.toggle('lose', !win);
  el.resultLines.innerHTML = '';
  const lines = [
    `本局得分 ${score}`,
    win ? `金币 +${outcome.coins}` : '金币没动，能力值也没动',
    win ? `${STAT_META[kind].name} -1，现在 ${outcome.stat}` : '再练一把，手别抖',
  ];
  if (outcome.jailed) lines.push(`${STAT_META[kind].name}归零，人被带走了，摆烂一小时后回到 1`);
  for (const text of lines) {
    const div = document.createElement('div');
    div.textContent = text;
    el.resultLines.appendChild(div);
  }
  el.gameOverlay.hidden = true;
  el.gameBody.innerHTML = '';
  el.resultOverlay.hidden = false;
  // 反差演出：玩家赢了他反倒跪地求饶，玩家输了他叉腰嘲讽。
  const lineKey = pickLine(win ? WIN_LINES : LOSE_LINES);
  const showState = win ? 'beg' : 'taunt';
  animate(showState, 5200);
  playResultSprite(showState);
  playVoice(lineKey);
  say(VOICE_LINES[lineKey], 5200);
  if (outcome.jailed) {
    window.setTimeout(() => {
      playVoice('jail');
      say(VOICE_LINES.jail);
      animate('jail', 3000);
    }, 5400);
  }
  renderAll();
}

/* ---------------- 事件 ---------------- */

// 开场由桌宠窗口念自我介绍；小屋启动时是隐藏的，整点结算会一口气冒出好几段播报跟它叠音，先闭嘴。
let audioArmed = false;
window.setTimeout(() => {
  audioArmed = true;
}, 10000);

function speak(key: VoiceKey): void {
  if (audioArmed) playVoice(key);
}

engine.subscribe((event) => {
  if (event.type === 'levelup') {
    // 用户点名每小时必须来一句「麻麻我升级啦」，多熬的钟点再补一句嚣张的。
    speak('levelup');
    say(VOICE_LINES.levelup);
    animate('levelup', 3000);
    if (event.hours > 1) window.setTimeout(() => speak('levelup2'), 2000);
  } else if (event.type === 'phase-shift') {
    speak('phase');
    say(VOICE_LINES.phase);
    toast(`换班：${event.phase.label}`);
  } else if (event.type === 'jail') {
    speak('jail');
    say(VOICE_LINES.jail);
  } else if (event.type === 'release') {
    speak('out');
    say(VOICE_LINES.out);
    animate('happy', 2400);
  }
  renderAll();
});

/* ---------------- 汇总渲染 ---------------- */

function renderAll(): void {
  snapshot = engine.snapshot();
  renderStage();
  renderStats();
  renderPhaseTrack();
  renderShop();
  renderSettings();
  renderFoot();
}

function bindEvents(): void {
  must<HTMLButtonElement>('close-btn').addEventListener('click', () => {
    void window.petAPI?.window.hideDashboard();
  });
  must<HTMLButtonElement>('game-close').addEventListener('click', () => {
    closeGame();
    renderAll();
  });
  must<HTMLButtonElement>('result-close').addEventListener('click', () => {
    window.clearInterval(resultTimer);
    el.resultOverlay.hidden = true;
    renderAll();
  });
  el.resultAgain.addEventListener('click', () => {
    window.clearInterval(resultTimer);
    el.resultOverlay.hidden = true;
    if (activeGameKind) openGame(activeGameKind);
  });
  el.toggleAlwaysOnTop.addEventListener('click', () => {
    void patchSettings({ alwaysOnTop: !(settings?.alwaysOnTop ?? true) });
  });
  el.toggleClickThrough.addEventListener('click', () => {
    void patchSettings({ clickThrough: !(settings?.clickThrough ?? false) });
  });
  el.toggleVoice.addEventListener('click', () => {
    const next = !engine.snapshot().voice;
    engine.setVoice(next);
    setVoiceEnabled(next);
    renderSettings();
    if (next) {
      playVoice('greet');
      say(VOICE_LINES.greet);
    }
  });
  for (const button of Array.from(el.sizeRow.querySelectorAll<HTMLButtonElement>('.size-btn'))) {
    button.addEventListener('click', () => {
      void patchSettings({ petScale: Number(button.dataset.scale) });
    });
  }
  el.stage.addEventListener('pointerenter', () => {
    hovering = true;
  });
  el.stage.addEventListener('pointerleave', () => {
    hovering = false;
    // 松手后回到本状态第一帧，别把眨眼眨到一半定在那儿。
    spriteIndex = 0;
    cycleSprite();
  });
  el.stageSprite.addEventListener('click', () => {
    const key = pickLine(CLICK_LINES);
    animate('happy', 1600);
    playVoice(key);
    say(VOICE_LINES[key]);
    void window.petAPI?.interactions.trigger('show-off');
    void refreshStats();
  });
  window.addEventListener('beforeunload', () => {
    window.clearTimeout(spriteTimer);
    window.clearInterval(resultTimer);
    activeGame?.destroy();
  });
}

/* ---------------- 启动 ---------------- */

async function boot(): Promise<void> {
  document.title = `${petSpec.character.displayName}称霸日记`;
  setVoiceEnabled(engine.snapshot().voice);
  engine.tick();
  try {
    interactions = (await window.petAPI?.interactions.list()) ?? [];
  } catch {
    interactions = [];
  }
  bindEvents();
  renderActions();
  await loadSettings();
  await refreshStats();
  renderAll();
  startSpriteLoop();
  window.setInterval(() => {
    engine.tick();
    renderAll();
  }, 20000);
  // 小屋被收起时渲染器只会降频，回到前台必须补一次整点结算。
  // 开场招呼挪到第一次真正露脸时再喊，免得隐藏窗口抢在自我介绍前面出声。
  let greeted = false;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      engine.tick();
      renderAll();
      if (!greeted) {
        greeted = true;
        say(VOICE_LINES.greet, 5200);
        playVoice('greet');
      }
    }
  });
}

void boot();
