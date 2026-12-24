import { VOICE_DATA } from './voice-data';

export type VoiceKey =
  | 'levelup'
  | 'levelup2'
  | 'phase'
  | 'jail'
  | 'out'
  | 'win'
  | 'lose'
  | 'shop'
  | 'greet'
  | 'eatwin'
  | 'dancewin'
  | 'lolwin'
  | 'beg'
  | 'beg2'
  | 'taunt'
  | 'taunt2'
  | 'click1'
  | 'click2'
  | 'click3'
  | 'introA'
  | 'introB';

/** 配音对应的字幕；用户要求除了「麻麻我升级啦」，其余越贱越嚣张越好。 */
export const VOICE_LINES: Record<VoiceKey, string> = {
  levelup: '麻麻我升级啦！',
  levelup2: '又涨一点！介还早着呢，接着冲！',
  phase: '换班！谁说我累了？换场子接着造！',
  jail: '哎哟喂，给关进来了？得，爷先摆烂一个钟头。',
  out: '出来啦！养精蓄锐这一钟头，谁来谁完蛋！',
  win: '就这？爷赢了，服不服？不服再来一把！',
  lose: '输了？不可能！介破键盘卡了，赖它！',
  shop: '钱不白花，帅就完事儿了，瞅瞅我这身行头。',
  greet: '爷来了啊！一天三班倒，练到称霸为止，都给我让道！',
  eatwin: '嗝——介一桌子垃圾食品，全让我收拾干净了！',
  dancewin: '瞅见没，介跨扭的，倍儿溜！全场就我一个会跳！',
  lolwin: 'Q W E R 全是我的人！这把稳了，稳得不能再稳！',
  beg: '爷！我错了我错了！膝盖都跪麻了，您老下手真狠呐！',
  beg2: '别打了别打了！我服了，我这不都认怂了嘛！',
  taunt: '就这？就这水平还想赢我？回炉重造去吧您呐！',
  taunt2: '哎哟喂——手抖了？我还没使劲呢，你先趴下了！',
  click1: '哎哟喂，你戳我干嘛？手欠是不是？',
  click2: '嘛呢嘛呢？再戳我可就翻脸了啊！',
  click3: '别怼了别怼了，我这身上都是肉，一戳一个坑！',
  introA: '你好啊～（天津人学广东话）',
  introB: '我是你淼爹，赵三水！',
};

/** 赢了要跪地求饶、输了要嘲讽——用户明确要求的反常结算演出。 */
export const WIN_LINES: VoiceKey[] = ['beg', 'beg2'];
export const LOSE_LINES: VoiceKey[] = ['taunt', 'taunt2'];
export const CLICK_LINES: VoiceKey[] = ['click1', 'click2', 'click3'];

export function pickLine(pool: readonly VoiceKey[]): VoiceKey {
  return pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!;
}

const EXTRA_TAUNTS = [
  '练着呢，别打扰，回头一拳给你打飞。',
  '你瞅啥？再看我把你练成素材。',
  '这屋里就我一个高手，剩下全是观众。',
  '我这肚子不是胖，是内力太足。',
  '一小时涨一点，我这是稳扎稳打。',
];

let enabled = true;
let current: HTMLAudioElement | null = null;
let lastPlayedAt = 0;

export function setVoiceEnabled(value: boolean): void {
  enabled = value;
  if (!value && current) {
    current.pause();
    current = null;
  }
}

export function isVoiceEnabled(): boolean {
  return enabled;
}

export function randomTaunt(): string {
  return EXTRA_TAUNTS[Math.floor(Math.random() * EXTRA_TAUNTS.length)] ?? EXTRA_TAUNTS[0]!;
}

/** 同一时刻只放一条，新的直接掐掉旧的，避免一小时一次的播报叠成一团。 */
export function playVoice(key: VoiceKey): void {
  if (!enabled) return;
  const source = VOICE_DATA[key];
  if (!source) return;
  const now = Date.now();
  // 600ms 太宽：连点两个按钮时第二下只出动画不出声，用户会当成没配音。只挡同一帧的重复触发。
  if (current && now - lastPlayedAt < 150) return;
  try {
    if (current) current.pause();
    const audio = new Audio(source);
    audio.volume = 0.9;
    current = audio;
    lastPlayedAt = now;
    void audio.play().catch(() => {
      // 没有音频设备或被系统拦下时静默失败，不影响玩法。
    });
  } catch {
    // data URI 解码失败同样不该打断修炼计时。
  }
}

export function voiceLineOf(key: VoiceKey): string {
  return VOICE_LINES[key];
}
