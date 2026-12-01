// EMBERFALL — 餘燼求生：every tuning number and colour in one place.
// Logical canvas 1280x720; the world is bigger and the camera follows the player.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 1920, height: 1280 };
export const STEP = 1 / 60;

/** One full day: 0.00-0.60 daylight, 0.60-0.70 dusk, 0.70-1.00 night. */
export const DAY_LENGTH = 90;

export const PLAYER = {
  radius: 16,
  speed: 265,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger drains to empty in about four minutes of play. */
  hungerDrain: 100 / 240,
  starveDps: 3,
  fireHealDps: 4,
  swingReach: 82,
  swingArc: 1.9,
  swingDamage: 15,
  swingTime: 0.32,
  gatherReach: 74,
  gatherTime: 0.3,
};

export const WOLF = {
  radius: 15,
  hp: 30,
  speed: 168,
  damage: 12,
  attackCooldown: 1.1,
  attackReach: 42,
  /** Wolves only hunt at night; at dawn they flee and fade out. */
  nightSpawn: 2,
  maxPack: 5,
};

/** Chop / mine / pick hit points, and what each hit yields. */
export const NODE = {
  tree: { hp: 3, yield: { wood: 2 }, name: '松樹' },
  rock: { hp: 3, yield: { stone: 2 }, name: '岩石' },
  bush: { hp: 1, yield: { berry: 3 }, name: '漿果叢', regrow: 40 },
  grass: { hp: 1, yield: { fiber: 2 }, name: '草叢' },
};

export const BUILD = {
  campfire: { name: '營火', cost: { wood: 5, stone: 3 }, key: '1', blurb: '取暖回血 · 照亮黑夜 · 驅狼' },
  wall: { name: '木牆', cost: { wood: 4 }, key: '2', hp: 40, blurb: '擋住狼群' },
  spike: { name: '尖刺', cost: { wood: 3, stone: 2 }, key: '3', hp: 30, blurb: '刺傷踩上的狼' },
};

export const FOOD = {
  berry: { hunger: 30, name: '漿果' },
  meat: { hunger: 35, name: '狼肉' },
};

export const PALETTE = {
  grassDay: '#5d8a48',
  grassNight: '#1d2f22',
  ground: '#4a7038',
  dirt: '#7a5c3e',
  water: '#3f7fa8',
  tree: '#2e6b34',
  treeDark: '#1e4a26',
  trunk: '#6b4a2f',
  rock: '#8d9299',
  rockDark: '#5d6167',
  berry: '#d94f6a',
  player: '#e8b64c',
  cloak: '#3d5a80',
  wolf: '#3a3f4a',
  wolfEye: '#ff5340',
  fire: '#ff9a3c',
  fireCore: '#ffd23c',
  wall: '#8a6b42',
  spike: '#c9c2b4',
  hud: 'rgba(12, 16, 12, 0.72)',
  text: '#f2ead8',
  muted: '#b8c4a8',
  danger: '#ff5340',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'emberfall.best-days';
