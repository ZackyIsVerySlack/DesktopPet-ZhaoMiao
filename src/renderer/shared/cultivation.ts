import { COSMETICS, slotOf } from './cosmetics';
import type { Slot } from './cosmetics';

export type StatKey = 'eat' | 'dance' | 'lol';

export interface Phase {
  id: 'morning' | 'afternoon' | 'evening';
  stat: StatKey;
  label: string;
  short: string;
  emoji: string;
  scene: string;
  stageName: string;
  startHour: number;
  endHour: number;
}

export const PHASES: Phase[] = [
  { id: 'morning', stat: 'eat', label: '早班 · 食力', short: '食力', emoji: '🍖', scene: 'breakfast', stageName: '早点铺擂台', startHour: 6, endHour: 14 },
  { id: 'afternoon', stat: 'dance', label: '午班 · 舞力', short: '舞力', emoji: '💃', scene: 'disco', stageName: '城中村舞厅', startHour: 14, endHour: 22 },
  { id: 'evening', stat: 'lol', label: '夜班 · lol', short: 'lol', emoji: '🎮', scene: 'netcafe', stageName: '网吧包间', startHour: 22, endHour: 6 },
];

export const STAT_META: Record<StatKey, { name: string; emoji: string; game: string; hint: string }> = {
  eat: { name: '食力值', emoji: '🍖', game: '垃圾食品阻击战', hint: '拿锤子把上桌的垃圾食品全敲下去' },
  dance: { name: '舞力值', emoji: '💃', game: '打字蹦迪', hint: '按掉落的字母，跟不上就踩空' },
  lol: { name: 'lol值', emoji: '🎮', game: 'QWER 相扑', hint: '只按 Q W E R，把对面顶出场外' },
};

const HOUR_MS = 3_600_000;
const MAX_STAT = 99;
const JAIL_MS = HOUR_MS;

export function phaseForHour(hour: number): Phase {
  const fixed = ((hour % 24) + 24) % 24;
  if (fixed >= 6 && fixed < 14) return PHASES[0]!;
  if (fixed >= 14 && fixed < 22) return PHASES[1]!;
  return PHASES[2]!;
}

export function phaseForNow(now: number): Phase {
  return phaseForHour(new Date(now).getHours());
}

export function jailMs(): number {
  return JAIL_MS;
}

export interface DiaryStore {
  stats: Record<StatKey, number>;
  coins: number;
  owned: string[];
  equipped: Partial<Record<Slot, string>>;
  lastHour: number;
  jailUntil: number | null;
  jailStat: StatKey | null;
  wins: Record<StatKey, number>;
  games: number;
  voice: boolean;
  firstRunAt: number;
}

export interface DiarySnapshot {
  stats: Record<StatKey, number>;
  coins: number;
  owned: string[];
  equipped: Partial<Record<Slot, string>>;
  phase: Phase;
  phaseIndex: number;
  hoursIntoPhase: number;
  hoursLeftInPhase: number;
  difficulty: Record<StatKey, number>;
  jailed: boolean;
  jailLeftMs: number;
  jailStat: StatKey | null;
  wins: Record<StatKey, number>;
  games: number;
  voice: boolean;
}

export type DiaryEvent =
  | { type: 'levelup'; stat: StatKey; value: number; hours: number }
  | { type: 'phase-shift'; phase: Phase }
  | { type: 'jail'; stat: StatKey; until: number }
  | { type: 'release'; stat: StatKey }
  | { type: 'coins'; delta: number; total: number };

const STORAGE_KEY = 'zss-diary-v1';

function freshStore(now: number): DiaryStore {
  return {
    stats: { eat: 2, dance: 2, lol: 2 },
    coins: 60,
    owned: [],
    equipped: {},
    lastHour: Math.floor(now / HOUR_MS),
    jailUntil: null,
    jailStat: null,
    wins: { eat: 0, dance: 0, lol: 0 },
    games: 0,
    voice: true,
    firstRunAt: now,
  };
}

function clampStat(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_STAT, Math.round(value)));
}

function loadStore(now: number): DiaryStore {
  const base = freshStore(now);
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return base;
  }
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw) as Partial<DiaryStore>;
    const stats = (parsed.stats ?? {}) as Partial<Record<StatKey, number>>;
    return {
      stats: {
        eat: clampStat(Number(stats.eat ?? base.stats.eat)),
        dance: clampStat(Number(stats.dance ?? base.stats.dance)),
        lol: clampStat(Number(stats.lol ?? base.stats.lol)),
      },
      coins: Math.max(0, Math.round(Number(parsed.coins ?? base.coins))),
      owned: Array.isArray(parsed.owned) ? parsed.owned.filter((id): id is string => typeof id === 'string' && COSMETICS.some((item) => item.id === id)) : [],
      equipped: sanitizeEquipped(parsed.equipped, parsed.owned ?? []),
      lastHour: Number.isFinite(parsed.lastHour) ? Number(parsed.lastHour) : base.lastHour,
      jailUntil: typeof parsed.jailUntil === 'number' && parsed.jailUntil > 0 ? parsed.jailUntil : null,
      jailStat: parsed.jailStat === 'eat' || parsed.jailStat === 'dance' || parsed.jailStat === 'lol' ? parsed.jailStat : null,
      wins: {
        eat: Math.max(0, Math.round(Number(parsed.wins?.eat ?? 0))),
        dance: Math.max(0, Math.round(Number(parsed.wins?.dance ?? 0))),
        lol: Math.max(0, Math.round(Number(parsed.wins?.lol ?? 0))),
      },
      games: Math.max(0, Math.round(Number(parsed.games ?? 0))),
      voice: parsed.voice !== false,
      firstRunAt: Number(parsed.firstRunAt ?? base.firstRunAt),
    };
  } catch {
    return base;
  }
}

function sanitizeEquipped(equipped: Partial<Record<Slot, string>> | undefined, owned: string[]): Partial<Record<Slot, string>> {
  const result: Partial<Record<Slot, string>> = {};
  if (!equipped || typeof equipped !== 'object') return result;
  for (const [slot, id] of Object.entries(equipped)) {
    if (typeof id !== 'string') continue;
    const item = COSMETICS.find((candidate) => candidate.id === id);
    if (!item || !owned.includes(id) || item.slot !== slot) continue;
    result[item.slot] = item.id;
  }
  return result;
}

export interface GameOutcome {
  blocked: boolean;
  win: boolean;
  coins: number;
  stat: number;
  jailed: boolean;
  message: string;
}

export class DiaryEngine {
  private store: DiaryStore;
  private readonly listeners = new Set<(event: DiaryEvent) => void>();

  constructor(private readonly clock: () => number = () => Date.now()) {
    this.store = loadStore(this.clock());
  }

  subscribe(listener: (event: DiaryEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: DiaryEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  private save(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.store));
    } catch {
      // 存储满了或隐私模式：本轮仍可玩，不该因此崩掉桌宠。
    }
  }

  jailLeftMs(now = this.clock()): number {
    if (!this.store.jailUntil) return 0;
    return Math.max(0, this.store.jailUntil - now);
  }

  isJailed(now = this.clock()): boolean {
    return this.jailLeftMs(now) > 0;
  }

  /** 修炼计时：每满一小时对应能力值 +1，刑满释放时把该值抬回 1。 */
  tick(now = this.clock()): void {
    let dirty = false;
    let releaseHour = 0;
    if (this.store.jailUntil && now >= this.store.jailUntil) {
      const stat = this.store.jailStat ?? 'eat';
      this.store.stats[stat] = 1;
      releaseHour = this.store.jailUntil;
      this.store.jailUntil = null;
      this.store.jailStat = null;
      dirty = true;
      this.emit({ type: 'release', stat });
    }
    const hour = Math.floor(now / HOUR_MS);
    if (!Number.isFinite(this.store.lastHour) || this.store.lastHour <= 0) {
      this.store.lastHour = hour;
      dirty = true;
    } else if (hour > this.store.lastHour) {
      const gap = hour - this.store.lastHour;
      if (gap > 8) {
        // 关机/睡眠太久不算修炼，直接从当前小时重新起算。
        this.store.lastHour = hour;
        dirty = true;
      } else {
        const gained: Record<StatKey, number> = { eat: 0, dance: 0, lol: 0 };
        const startPhase = phaseForHour(new Date(this.store.lastHour * HOUR_MS).getHours());
        for (let step = 1; step <= gap; step += 1) {
          const hourStart = (this.store.lastHour + step) * HOUR_MS;
          this.store.lastHour += 1;
          // 摆烂那一整小时不算修炼，否则刚恢复的 1 点会立刻被加成 2。
          if (this.store.jailUntil && hourStart < this.store.jailUntil) continue;
          if (releaseHour && hourStart <= releaseHour) continue;
          const phase = phaseForHour(new Date(hourStart).getHours());
          this.store.stats[phase.stat] = clampStat(this.store.stats[phase.stat] + 1);
          gained[phase.stat] += 1;
        }
        dirty = true;
        const endPhase = phaseForNow(now);
        for (const stat of ['eat', 'dance', 'lol'] as StatKey[]) {
          if (gained[stat] > 0) this.emit({ type: 'levelup', stat, value: this.store.stats[stat], hours: gained[stat] });
        }
        if (endPhase.id !== startPhase.id) this.emit({ type: 'phase-shift', phase: endPhase });
      }
    }
    if (dirty) this.save();
  }

  difficulty(stat: StatKey): number {
    return Math.max(1, Math.min(10, 1 + Math.floor(this.store.stats[stat] / 10)));
  }

  snapshot(now = this.clock()): DiarySnapshot {
    const phase = phaseForNow(now);
    const hourOfDay = new Date(now).getHours();
    const span = (phase.endHour - phase.startHour + 24) % 24 || 24;
    const into = (hourOfDay - phase.startHour + 24) % 24;
    return {
      stats: { ...this.store.stats },
      coins: this.store.coins,
      owned: [...this.store.owned],
      equipped: { ...this.store.equipped },
      phase,
      phaseIndex: PHASES.findIndex((item) => item.id === phase.id),
      hoursIntoPhase: into,
      hoursLeftInPhase: Math.max(0, span - into),
      difficulty: { eat: this.difficulty('eat'), dance: this.difficulty('dance'), lol: this.difficulty('lol') },
      jailed: this.isJailed(now),
      jailLeftMs: this.jailLeftMs(now),
      jailStat: this.store.jailStat,
      wins: { ...this.store.wins },
      games: this.store.games,
      voice: this.store.voice,
    };
  }

  setVoice(enabled: boolean): void {
    this.store.voice = enabled;
    this.save();
  }

  gameResult(game: StatKey, win: boolean, score: number): GameOutcome {
    if (this.isJailed()) {
      return { blocked: true, win: false, coins: 0, stat: this.store.stats[game], jailed: true, message: '人在看守所，摆烂中，练不了。' };
    }
    this.store.games += 1;
    if (!win) {
      this.save();
      return { blocked: false, win: false, coins: 0, stat: this.store.stats[game], jailed: false, message: '这局没赢，能力值没动。' };
    }
    const level = this.difficulty(game);
    const bonus = Math.min(24, Math.round(score / 2));
    const coins = 12 + level * 5 + bonus;
    this.store.coins += coins;
    this.store.wins[game] += 1;
    const before = this.store.stats[game];
    this.store.stats[game] = clampStat(before - 1);
    let jailed = false;
    if (this.store.stats[game] === 0) {
      jailed = true;
      this.store.jailUntil = this.clock() + JAIL_MS;
      this.store.jailStat = game;
    }
    this.save();
    this.emit({ type: 'coins', delta: coins, total: this.store.coins });
    if (jailed) this.emit({ type: 'jail', stat: game, until: this.store.jailUntil ?? 0 });
    return { blocked: false, win: true, coins, stat: this.store.stats[game], jailed, message: jailed ? '赢是赢了，能力值归零，人进去了。' : '赢了，能力值降 1，金币到手。' };
  }

  buy(itemId: string): { ok: boolean; message: string } {
    const item = COSMETICS.find((candidate) => candidate.id === itemId);
    if (!item) return { ok: false, message: '没有这件东西。' };
    if (this.store.owned.includes(itemId)) return { ok: false, message: '早就买过了。' };
    if (this.store.coins < item.price) return { ok: false, message: `还差 ${item.price - this.store.coins} 金币。` };
    this.store.coins -= item.price;
    this.store.owned = [...this.store.owned, itemId];
    this.save();
    this.emit({ type: 'coins', delta: -item.price, total: this.store.coins });
    return { ok: true, message: `拿下「${item.name}」！` };
  }

  equip(itemId: string): { ok: boolean; message: string } {
    const item = COSMETICS.find((candidate) => candidate.id === itemId);
    if (!item) return { ok: false, message: '没有这件东西。' };
    if (!this.store.owned.includes(itemId)) return { ok: false, message: '先买再穿。' };
    this.store.equipped = { ...this.store.equipped, [item.slot]: itemId };
    this.save();
    return { ok: true, message: `穿上「${item.name}」。` };
  }

  unequip(slot: Slot): void {
    const next = { ...this.store.equipped };
    delete next[slot];
    this.store.equipped = next;
    this.save();
  }

  slotOfItem(itemId: string): Slot | undefined {
    return slotOf(itemId);
  }
}
