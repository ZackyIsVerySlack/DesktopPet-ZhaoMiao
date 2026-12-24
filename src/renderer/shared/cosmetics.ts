export type Slot = 'weapon' | 'armor' | 'cape' | 'helmet' | 'shoes';

export interface Cosmetic {
  id: string;
  name: string;
  slot: Slot;
  price: number;
  tagline: string;
  glow: string;
  /** 在 320×320 舞台上的定位：top/left 为百分比，width 为相对舞台宽度的百分比 */
  anchor: { top: number; left: number; width: number; rotate?: number };
  svg: string;
}

const PIXEL = 'shape-rendering="crispEdges"';

/** 所有时装都是 16×16 手绘像素图，避免再拉一套贴图，也保证放大后仍是硬边像素。 */
export const COSMETICS: Cosmetic[] = [
  {
    id: 'pan',
    name: '平底锅·毕业款',
    slot: 'weapon',
    price: 120,
    tagline: '敲人一下，pia 一声，倍儿响',
    glow: '#FFC63A',
    anchor: { top: 44, left: 66, width: 30, rotate: -12 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="2" y="7" width="9" height="6" fill="#2B2F3A"/>
      <rect x="2" y="6" width="9" height="1" fill="#8C93A5"/>
      <rect x="3" y="7" width="7" height="1" fill="#C9D0DE"/>
      <rect x="3" y="12" width="7" height="1" fill="#1A1D25"/>
      <rect x="11" y="8" width="4" height="2" fill="#7A4A26"/>
      <rect x="11" y="8" width="2" height="1" fill="#B07A45"/>
      <rect x="6" y="8" width="2" height="2" fill="#FFC63A"/>
    </g></svg>`,
  },
  {
    id: 'gatling',
    name: '辣条加特林',
    slot: 'weapon',
    price: 260,
    tagline: '连发三千根，辣到对面喊妈',
    glow: '#FF5B4A',
    anchor: { top: 40, left: 62, width: 34, rotate: -8 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="1" y="6" width="12" height="2" fill="#B3261E"/>
      <rect x="1" y="8" width="12" height="2" fill="#8A1A15"/>
      <rect x="3" y="4" width="8" height="2" fill="#E8452F"/>
      <rect x="4" y="10" width="6" height="2" fill="#E8452F"/>
      <rect x="12" y="6" width="3" height="4" fill="#FFB199"/>
      <rect x="13" y="12" width="2" height="3" fill="#4A2A1A"/>
      <rect x="2" y="7" width="1" height="1" fill="#FFD24A"/>
      <rect x="6" y="7" width="1" height="1" fill="#FFD24A"/>
      <rect x="9" y="7" width="1" height="1" fill="#FFD24A"/>
    </g></svg>`,
  },
  {
    id: 'wand',
    name: '老豆腐魔杖',
    slot: 'weapon',
    price: 220,
    tagline: '一根豆腐，震得方圆十里不敢吱声',
    glow: '#7CF9FF',
    anchor: { top: 38, left: 64, width: 28, rotate: 6 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="7" y="6" width="2" height="9" fill="#6B4A2A"/>
      <rect x="5" y="2" width="6" height="5" fill="#F3F0DE"/>
      <rect x="5" y="2" width="6" height="1" fill="#FFFFFF"/>
      <rect x="5" y="6" width="6" height="1" fill="#C9C4A8"/>
      <rect x="6" y="3" width="1" height="2" fill="#7CF9FF"/>
      <rect x="9" y="4" width="1" height="1" fill="#7CF9FF"/>
    </g></svg>`,
  },
  {
    id: 'mahjong',
    name: '麻将战甲',
    slot: 'armor',
    price: 300,
    tagline: '胸前一个红中，逢赌必赢',
    glow: '#9BFF6A',
    anchor: { top: 34, left: 30, width: 40 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="2" y="3" width="12" height="10" fill="#2F7A5C"/>
      <rect x="2" y="3" width="12" height="1" fill="#57C08D"/>
      <rect x="2" y="12" width="12" height="1" fill="#1E5540"/>
      <rect x="6" y="5" width="4" height="6" fill="#F6F4E8"/>
      <rect x="7" y="6" width="2" height="4" fill="#E23B2E"/>
      <rect x="0" y="5" width="2" height="5" fill="#2F7A5C"/>
      <rect x="14" y="5" width="2" height="5" fill="#2F7A5C"/>
    </g></svg>`,
  },
  {
    id: 'door',
    name: '防盗门护心镜',
    slot: 'armor',
    price: 380,
    tagline: '谁也别想撬开他的心',
    glow: '#C9A0FF',
    anchor: { top: 33, left: 32, width: 36 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="3" y="2" width="10" height="12" fill="#6E7688"/>
      <rect x="4" y="3" width="8" height="10" fill="#98A2B8"/>
      <rect x="7" y="6" width="2" height="3" fill="#3A3F4D"/>
      <rect x="5" y="4" width="6" height="1" fill="#C7CFE0"/>
      <rect x="5" y="11" width="6" height="1" fill="#4C5364"/>
      <rect x="11" y="7" width="1" height="2" fill="#FFD24A"/>
    </g></svg>`,
  },
  {
    id: 'cape',
    name: '大花披风',
    slot: 'cape',
    price: 240,
    tagline: '风一吹，街坊都喊他一声哥',
    glow: '#FF6FB5',
    anchor: { top: 30, left: 22, width: 56 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="4" y="1" width="8" height="13" fill="#C21F3A"/>
      <rect x="3" y="4" width="10" height="10" fill="#A4162D"/>
      <rect x="5" y="6" width="2" height="2" fill="#FFD24A"/>
      <rect x="9" y="9" width="2" height="2" fill="#FFD24A"/>
      <rect x="10" y="5" width="1" height="1" fill="#FF88B6"/>
      <rect x="6" y="11" width="1" height="1" fill="#FF88B6"/>
      <rect x="4" y="1" width="8" height="1" fill="#F2455F"/>
    </g></svg>`,
  },
  {
    id: 'helmet',
    name: '土豪金安全帽',
    slot: 'helmet',
    price: 180,
    tagline: '工地上最靓的仔，安全又显眼',
    glow: '#FFD24A',
    anchor: { top: 8, left: 34, width: 30 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="3" y="5" width="10" height="6" fill="#E8B21C"/>
      <rect x="4" y="3" width="8" height="2" fill="#FFD24A"/>
      <rect x="1" y="10" width="14" height="2" fill="#C48F10"/>
      <rect x="7" y="6" width="2" height="3" fill="#FFF0A8"/>
      <rect x="2" y="10" width="2" height="1" fill="#FFE066"/>
    </g></svg>`,
  },
  {
    id: 'crown',
    name: '夜宵之王王冠',
    slot: 'helmet',
    price: 420,
    tagline: '凌晨三点，全城的串儿任他挑',
    glow: '#FFE066',
    anchor: { top: 4, left: 34, width: 32 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="2" y="9" width="12" height="4" fill="#E8B21C"/>
      <rect x="2" y="7" width="2" height="2" fill="#FFD24A"/>
      <rect x="7" y="5" width="2" height="4" fill="#FFD24A"/>
      <rect x="12" y="7" width="2" height="2" fill="#FFD24A"/>
      <rect x="4" y="10" width="2" height="2" fill="#E23B2E"/>
      <rect x="10" y="10" width="2" height="2" fill="#2F7A5C"/>
      <rect x="7" y="10" width="2" height="2" fill="#7CF9FF"/>
    </g></svg>`,
  },
  {
    id: 'slippers',
    name: '风火轮拖鞋',
    slot: 'shoes',
    price: 160,
    tagline: '踩上去自带火花，走哪都带风',
    glow: '#58E1FF',
    anchor: { top: 84, left: 28, width: 44 },
    svg: `<svg viewBox="0 0 16 16" ${PIXEL}><g>
      <rect x="1" y="7" width="6" height="3" fill="#242832"/>
      <rect x="2" y="5" width="4" height="1" fill="#3B4252"/>
      <rect x="9" y="7" width="6" height="3" fill="#242832"/>
      <rect x="10" y="5" width="4" height="1" fill="#3B4252"/>
      <rect x="0" y="10" width="4" height="1" fill="#58E1FF"/>
      <rect x="8" y="10" width="4" height="1" fill="#58E1FF"/>
      <rect x="5" y="11" width="2" height="1" fill="#FFD24A"/>
      <rect x="13" y="11" width="2" height="1" fill="#FFD24A"/>
    </g></svg>`,
  },
];

export function slotOf(itemId: string): Slot | undefined {
  return COSMETICS.find((item) => item.id === itemId)?.slot;
}

export function cosmeticById(itemId: string): Cosmetic | undefined {
  return COSMETICS.find((item) => item.id === itemId);
}

export const SLOT_LABEL: Record<Slot, string> = {
  weapon: '兵器',
  armor: '战甲',
  cape: '披风',
  helmet: '头盔',
  shoes: '鞋',
};
