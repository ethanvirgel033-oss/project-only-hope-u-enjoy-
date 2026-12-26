export type WeaponId =
  | 'm4v'
  | 'm4a1'
  | 'ak47x'
  | 'famas'
  | 'scar'
  | 'vx9'
  | 'mp5'
  | 'mp5k'
  | 'p90'
  | 'mg240'
  | 'dmr14'
  | 'ksr50'
  | 'dlq33'
  | 'breach12'
  | 'krm262'
  | 'deagle'
  | 'raygun'
  | 'rayshotgun'
  | 'lasergun';

export type SightId = 'iron' | 'reddot' | 'holo' | 'scope3x';
export type MuzzleId = 'none' | 'suppressor' | 'compensator' | 'flashhider';
export type CameraPerspective = 'tpp' | 'fpp';

export type GamePhase = 'lobby' | 'playing' | 'paused' | 'victory' | 'defeat';
export type MatchMode = 'tdm' | 'frontline' | 'br' | 'zombies';

export interface WeaponAttachments {
  sight: SightId;
  muzzle: MuzzleId;
}

export interface SightSpec {
  id: SightId;
  name: string;
  shortDesc: string;
  adsFovMult: number; // multiplier on weapon's base adsFov
  spreadAdsMult: number;
  adsSpeedMult: number;
  reticleColor: string;
  statDelta: {
    acc: number;
    mob: number;
    rng: number;
  };
}

export interface MuzzleSpec {
  id: MuzzleId;
  name: string;
  shortDesc: string;
  recoilMult: number;
  spreadHipMult: number;
  rangeMult: number;
  flashScale: number;
  suppressed: boolean;
  statDelta: {
    ctl: number;
    rng: number;
    mob: number;
  };
}

export const SIGHTS: Record<SightId, SightSpec> = {
  iron: {
    id: 'iron',
    name: 'Iron Sights',
    shortDesc: 'Stock metallic post & notch. Fastest ADS speed.',
    adsFovMult: 1.08,
    spreadAdsMult: 1.15,
    adsSpeedMult: 1.28,
    reticleColor: '#f59e0b',
    statDelta: { acc: -4, mob: 8, rng: -4 },
  },
  reddot: {
    id: 'reddot',
    name: 'Red Dot',
    shortDesc: 'Clear open-frame dot sight for fast target tracking.',
    adsFovMult: 0.96,
    spreadAdsMult: 0.85,
    adsSpeedMult: 1.05,
    reticleColor: '#ef4444',
    statDelta: { acc: 6, mob: 2, rng: 4 },
  },
  holo: {
    id: 'holo',
    name: 'Reflex Holo',
    shortDesc: 'Wide holographic ring for crisp mid-range bursts.',
    adsFovMult: 0.88,
    spreadAdsMult: 0.72,
    adsSpeedMult: 0.96,
    reticleColor: '#f59e0b',
    statDelta: { acc: 10, mob: -2, rng: 8 },
  },
  scope3x: {
    id: 'scope3x',
    name: 'Tactical 3x',
    shortDesc: 'Magnified tubular optic built for precision picks.',
    adsFovMult: 0.62,
    spreadAdsMult: 0.5,
    adsSpeedMult: 0.82,
    reticleColor: '#a3e635',
    statDelta: { acc: 16, mob: -8, rng: 18 },
  },
};

export const SIGHT_LIST: SightSpec[] = [SIGHTS.iron, SIGHTS.reddot, SIGHTS.holo, SIGHTS.scope3x];

export const MUZZLES: Record<MuzzleId, MuzzleSpec> = {
  none: {
    id: 'none',
    name: 'Standard',
    shortDesc: 'Factory barrel crown with balanced handling.',
    recoilMult: 1.0,
    spreadHipMult: 1.0,
    rangeMult: 1.0,
    flashScale: 1.0,
    suppressed: false,
    statDelta: { ctl: 0, rng: 0, mob: 0 },
  },
  suppressor: {
    id: 'suppressor',
    name: 'Suppressor',
    shortDesc: 'Muted shot audio, minimal flash, softer recoil.',
    recoilMult: 0.82,
    spreadHipMult: 0.92,
    rangeMult: 0.96,
    flashScale: 0.25,
    suppressed: true,
    statDelta: { ctl: 10, rng: -2, mob: -4 },
  },
  compensator: {
    id: 'compensator',
    name: 'Compensator',
    shortDesc: 'Ported muzzle brake cuts recoil kick sharply.',
    recoilMult: 0.64,
    spreadHipMult: 0.82,
    rangeMult: 1.04,
    flashScale: 1.2,
    suppressed: false,
    statDelta: { ctl: 18, rng: 4, mob: -2 },
  },
  flashhider: {
    id: 'flashhider',
    name: 'Flash Hider',
    shortDesc: 'Prong cage hides flash and tightens long-range drift.',
    recoilMult: 0.88,
    spreadHipMult: 0.88,
    rangeMult: 1.12,
    flashScale: 0.42,
    suppressed: false,
    statDelta: { ctl: 6, rng: 10, mob: 2 },
  },
};

export const MUZZLE_LIST: MuzzleSpec[] = [
  MUZZLES.none,
  MUZZLES.suppressor,
  MUZZLES.compensator,
  MUZZLES.flashhider,
];

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  category: string;
  shortDesc: string;
  damage: number;
  headshotMult: number;
  fireRate: number; // shots per second
  automatic: boolean;
  magSize: number;
  reserveStart: number;
  reloadTime: number; // seconds
  pellets: number;
  spreadHip: number; // radians
  spreadAds: number; // radians
  recoilPitch: number; // radians per shot
  recoilYaw: number;
  adsFov: number;
  range: number;
  moveSpeedMult: number;
  colorAccent: string;
  tracerLength: number;
  mysteryOnly?: boolean;
  wonder?: boolean;
  defaultAttachments: WeaponAttachments;
  stats: {
    dmg: number;
    rof: number;
    mob: number;
    rng: number;
  };
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  m4v: {
    id: 'm4v',
    name: 'M4V Carbine',
    category: 'Assault Rifle',
    shortDesc: 'Balanced full-auto rifle for mid-range control.',
    damage: 28,
    headshotMult: 1.75,
    fireRate: 9.2,
    automatic: true,
    magSize: 30,
    reserveStart: 150,
    reloadTime: 1.75,
    pellets: 1,
    spreadHip: 0.026,
    spreadAds: 0.005,
    recoilPitch: 0.011,
    recoilYaw: 0.005,
    adsFov: 46,
    range: 140,
    moveSpeedMult: 0.96,
    colorAccent: '#f59e0b',
    tracerLength: 3.4,
    defaultAttachments: { sight: 'reddot', muzzle: 'none' },
    stats: { dmg: 68, rof: 74, mob: 72, rng: 78 },
  },
  ak47x: {
    id: 'ak47x',
    name: 'AK-47X Vanguard',
    category: 'Assault Rifle',
    shortDesc: 'Hard-hitting 7.62 punch with heavy kick and deep boom.',
    damage: 36,
    headshotMult: 1.85,
    fireRate: 7.4,
    automatic: true,
    magSize: 30,
    reserveStart: 150,
    reloadTime: 1.95,
    pellets: 1,
    spreadHip: 0.032,
    spreadAds: 0.0068,
    recoilPitch: 0.0165,
    recoilYaw: 0.0078,
    adsFov: 46,
    range: 150,
    moveSpeedMult: 0.93,
    colorAccent: '#d97706',
    tracerLength: 4.0,
    defaultAttachments: { sight: 'iron', muzzle: 'compensator' },
    stats: { dmg: 82, rof: 62, mob: 66, rng: 82 },
  },
  vx9: {
    id: 'vx9',
    name: 'VX-9 Vector',
    category: 'Submachine Gun',
    shortDesc: 'High fire-rate SMG built for slide-fire rushes.',
    damage: 20,
    headshotMult: 1.6,
    fireRate: 13.8,
    automatic: true,
    magSize: 32,
    reserveStart: 192,
    reloadTime: 1.4,
    pellets: 1,
    spreadHip: 0.03,
    spreadAds: 0.0085,
    recoilPitch: 0.0085,
    recoilYaw: 0.0065,
    adsFov: 50,
    range: 95,
    moveSpeedMult: 1.07,
    colorAccent: '#38bdf8',
    tracerLength: 2.6,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 52, rof: 96, mob: 94, rng: 48 },
  },
  mp5k: {
    id: 'mp5k',
    name: 'MP5K Shadow',
    category: 'Submachine Gun',
    shortDesc: 'Compact tactical SMG with laser control and rapid ADS.',
    damage: 23,
    headshotMult: 1.65,
    fireRate: 11.2,
    automatic: true,
    magSize: 30,
    reserveStart: 180,
    reloadTime: 1.48,
    pellets: 1,
    spreadHip: 0.025,
    spreadAds: 0.0062,
    recoilPitch: 0.0072,
    recoilYaw: 0.0046,
    adsFov: 49,
    range: 105,
    moveSpeedMult: 1.05,
    colorAccent: '#64748b',
    tracerLength: 2.8,
    defaultAttachments: { sight: 'reddot', muzzle: 'suppressor' },
    stats: { dmg: 58, rof: 84, mob: 92, rng: 56 },
  },
  mg240: {
    id: 'mg240',
    name: 'MG-240 Apex',
    category: 'Light Machine Gun',
    shortDesc: '65-round belt-fed powerhouse for relentless lane pressure.',
    damage: 31,
    headshotMult: 1.65,
    fireRate: 8.6,
    automatic: true,
    magSize: 65,
    reserveStart: 260,
    reloadTime: 2.75,
    pellets: 1,
    spreadHip: 0.042,
    spreadAds: 0.0085,
    recoilPitch: 0.013,
    recoilYaw: 0.0075,
    adsFov: 48,
    range: 155,
    moveSpeedMult: 0.86,
    colorAccent: '#eab308',
    tracerLength: 4.1,
    defaultAttachments: { sight: 'holo', muzzle: 'flashhider' },
    stats: { dmg: 76, rof: 72, mob: 46, rng: 84 },
  },
  dmr14: {
    id: 'dmr14',
    name: 'DMR-14 Sentinel',
    category: 'Marksman Rifle',
    shortDesc: 'Crisp semi-auto rifle rewarded for precision taps.',
    damage: 54,
    headshotMult: 2.0,
    fireRate: 3.8,
    automatic: false,
    magSize: 16,
    reserveStart: 80,
    reloadTime: 1.85,
    pellets: 1,
    spreadHip: 0.048,
    spreadAds: 0.0022,
    recoilPitch: 0.025,
    recoilYaw: 0.0055,
    adsFov: 38,
    range: 180,
    moveSpeedMult: 0.94,
    colorAccent: '#22c55e',
    tracerLength: 5.0,
    defaultAttachments: { sight: 'holo', muzzle: 'compensator' },
    stats: { dmg: 88, rof: 44, mob: 68, rng: 92 },
  },
  ksr50: {
    id: 'ksr50',
    name: 'KSR-50 Recon',
    category: 'Marksman Sniper',
    shortDesc: 'Heavy bolt rifle. One-shot headshot elimination.',
    damage: 96,
    headshotMult: 2.25,
    fireRate: 1.15,
    automatic: false,
    magSize: 8,
    reserveStart: 40,
    reloadTime: 2.15,
    pellets: 1,
    spreadHip: 0.065,
    spreadAds: 0.001,
    recoilPitch: 0.042,
    recoilYaw: 0.007,
    adsFov: 34,
    range: 200,
    moveSpeedMult: 0.9,
    colorAccent: '#a3e635',
    tracerLength: 6.2,
    defaultAttachments: { sight: 'scope3x', muzzle: 'suppressor' },
    stats: { dmg: 98, rof: 26, mob: 60, rng: 98 },
  },
  breach12: {
    id: 'breach12',
    name: 'Breach-12',
    category: 'Tactical Shotgun',
    shortDesc: '7-pellet close-quarters sweeper with heavy punch.',
    damage: 19,
    headshotMult: 1.5,
    fireRate: 1.55,
    automatic: false,
    magSize: 8,
    reserveStart: 48,
    reloadTime: 1.9,
    pellets: 7,
    spreadHip: 0.068,
    spreadAds: 0.042,
    recoilPitch: 0.036,
    recoilYaw: 0.012,
    adsFov: 54,
    range: 42,
    moveSpeedMult: 1.02,
    colorAccent: '#fb7185',
    tracerLength: 2.0,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 92, rof: 34, mob: 86, rng: 26 },
  },
  m4a1: {
    id: 'm4a1',
    name: 'M4A1 Classic',
    category: 'Assault Rifle',
    shortDesc: 'Iconic 5.56 service carbine with smooth recoil and crisp handling.',
    damage: 27,
    headshotMult: 1.75,
    fireRate: 9.6,
    automatic: true,
    magSize: 30,
    reserveStart: 150,
    reloadTime: 1.72,
    pellets: 1,
    spreadHip: 0.025,
    spreadAds: 0.0046,
    recoilPitch: 0.01,
    recoilYaw: 0.0045,
    adsFov: 46,
    range: 145,
    moveSpeedMult: 0.97,
    colorAccent: '#94a3b8',
    tracerLength: 3.4,
    defaultAttachments: { sight: 'iron', muzzle: 'flashhider' },
    stats: { dmg: 66, rof: 77, mob: 75, rng: 80 },
  },
  mp5: {
    id: 'mp5',
    name: 'MP5 Tactical',
    category: 'Submachine Gun',
    shortDesc: 'Full-size roller-delayed SMG with tight bursts and quick ADS.',
    damage: 25,
    headshotMult: 1.65,
    fireRate: 11.4,
    automatic: true,
    magSize: 30,
    reserveStart: 180,
    reloadTime: 1.55,
    pellets: 1,
    spreadHip: 0.026,
    spreadAds: 0.006,
    recoilPitch: 0.008,
    recoilYaw: 0.0048,
    adsFov: 48,
    range: 115,
    moveSpeedMult: 1.04,
    colorAccent: '#38bdf8',
    tracerLength: 2.9,
    defaultAttachments: { sight: 'iron', muzzle: 'suppressor' },
    stats: { dmg: 62, rof: 85, mob: 89, rng: 62 },
  },
  dlq33: {
    id: 'dlq33',
    name: 'DLQ-33',
    category: 'Marksman Sniper',
    shortDesc: 'Heavy .50-class bolt sniper. Thunderous one-shot stopping power.',
    damage: 112,
    headshotMult: 2.2,
    fireRate: 0.98,
    automatic: false,
    magSize: 6,
    reserveStart: 36,
    reloadTime: 2.25,
    pellets: 1,
    spreadHip: 0.072,
    spreadAds: 0.0008,
    recoilPitch: 0.048,
    recoilYaw: 0.0065,
    adsFov: 32,
    range: 220,
    moveSpeedMult: 0.88,
    colorAccent: '#f59e0b',
    tracerLength: 6.8,
    defaultAttachments: { sight: 'scope3x', muzzle: 'compensator' },
    stats: { dmg: 100, rof: 22, mob: 56, rng: 100 },
  },
  krm262: {
    id: 'krm262',
    name: 'KRM-262',
    category: 'Tactical Shotgun',
    shortDesc: 'Heavy 8-pellet pump sweeper built for brutal close-range one-taps.',
    damage: 22,
    headshotMult: 1.5,
    fireRate: 1.28,
    automatic: false,
    magSize: 8,
    reserveStart: 48,
    reloadTime: 2.0,
    pellets: 8,
    spreadHip: 0.06,
    spreadAds: 0.036,
    recoilPitch: 0.042,
    recoilYaw: 0.013,
    adsFov: 54,
    range: 46,
    moveSpeedMult: 1.0,
    colorAccent: '#f97316',
    tracerLength: 2.2,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 96, rof: 29, mob: 82, rng: 30 },
  },
  famas: {
    id: 'famas',
    name: 'FR .556',
    category: 'Assault Rifle',
    shortDesc: 'Bullpup rifle with lightning fire rate and laser mid-range bursts.',
    damage: 26,
    headshotMult: 1.75,
    fireRate: 10.6,
    automatic: true,
    magSize: 30,
    reserveStart: 150,
    reloadTime: 1.68,
    pellets: 1,
    spreadHip: 0.025,
    spreadAds: 0.0044,
    recoilPitch: 0.0096,
    recoilYaw: 0.0042,
    adsFov: 46,
    range: 145,
    moveSpeedMult: 0.99,
    colorAccent: '#a3e635',
    tracerLength: 3.3,
    defaultAttachments: { sight: 'reddot', muzzle: 'compensator' },
    stats: { dmg: 64, rof: 83, mob: 78, rng: 78 },
  },
  scar: {
    id: 'scar',
    name: 'DR-H SCAR',
    category: 'Assault Rifle',
    shortDesc: 'Heavy .308 battle rifle built to shred armor in 3-4 taps.',
    damage: 39,
    headshotMult: 1.9,
    fireRate: 6.8,
    automatic: true,
    magSize: 25,
    reserveStart: 125,
    reloadTime: 1.92,
    pellets: 1,
    spreadHip: 0.032,
    spreadAds: 0.0052,
    recoilPitch: 0.0155,
    recoilYaw: 0.0058,
    adsFov: 45,
    range: 162,
    moveSpeedMult: 0.93,
    colorAccent: '#eab308',
    tracerLength: 4.2,
    defaultAttachments: { sight: 'holo', muzzle: 'compensator' },
    stats: { dmg: 86, rof: 58, mob: 68, rng: 86 },
  },
  p90: {
    id: 'p90',
    name: 'CBR4 P90',
    category: 'Submachine Gun',
    shortDesc: '50-round top-fed PDW built for relentless aggressive pushes.',
    damage: 21,
    headshotMult: 1.6,
    fireRate: 13.2,
    automatic: true,
    magSize: 50,
    reserveStart: 250,
    reloadTime: 1.82,
    pellets: 1,
    spreadHip: 0.028,
    spreadAds: 0.0072,
    recoilPitch: 0.0078,
    recoilYaw: 0.0054,
    adsFov: 49,
    range: 108,
    moveSpeedMult: 1.06,
    colorAccent: '#38bdf8',
    tracerLength: 2.8,
    defaultAttachments: { sight: 'reddot', muzzle: 'flashhider' },
    stats: { dmg: 54, rof: 94, mob: 92, rng: 58 },
  },
  deagle: {
    id: 'deagle',
    name: '.50 GS',
    category: 'Heavy Pistol',
    shortDesc: 'Chrome .50 AE hand cannon with lethal headshot snap.',
    damage: 64,
    headshotMult: 2.1,
    fireRate: 2.9,
    automatic: false,
    magSize: 7,
    reserveStart: 56,
    reloadTime: 1.48,
    pellets: 1,
    spreadHip: 0.036,
    spreadAds: 0.0058,
    recoilPitch: 0.036,
    recoilYaw: 0.0085,
    adsFov: 52,
    range: 115,
    moveSpeedMult: 1.1,
    colorAccent: '#e2e8f0',
    tracerLength: 3.6,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 90, rof: 38, mob: 98, rng: 66 },
  },
  raygun: {
    id: 'raygun',
    name: 'Ray Gun',
    category: 'Wonder Weapon',
    shortDesc: 'Rare 1% Mystery Box plasma blaster with explosive splash rounds.',
    damage: 185,
    headshotMult: 1.8,
    fireRate: 3.6,
    automatic: true,
    magSize: 20,
    reserveStart: 160,
    reloadTime: 1.55,
    pellets: 1,
    spreadHip: 0.012,
    spreadAds: 0.002,
    recoilPitch: 0.012,
    recoilYaw: 0.004,
    adsFov: 50,
    range: 150,
    moveSpeedMult: 1.12,
    colorAccent: '#22d3ee',
    tracerLength: 5.5,
    mysteryOnly: true,
    wonder: true,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 100, rof: 65, mob: 96, rng: 92 },
  },
  rayshotgun: {
    id: 'rayshotgun',
    name: 'Ray Shotgun',
    category: 'Wonder Weapon',
    shortDesc: 'Rare 1% plasma scattergun firing 7 devastating energy bolts.',
    damage: 48,
    headshotMult: 1.6,
    fireRate: 2.0,
    automatic: true,
    magSize: 12,
    reserveStart: 96,
    reloadTime: 1.65,
    pellets: 7,
    spreadHip: 0.052,
    spreadAds: 0.032,
    recoilPitch: 0.028,
    recoilYaw: 0.01,
    adsFov: 52,
    range: 62,
    moveSpeedMult: 1.08,
    colorAccent: '#c084fc',
    tracerLength: 4.0,
    mysteryOnly: true,
    wonder: true,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 100, rof: 48, mob: 92, rng: 62 },
  },
  lasergun: {
    id: 'lasergun',
    name: 'Laser Gun',
    category: 'Wonder Weapon',
    shortDesc: 'Rare 1% piercing beam emitter that cuts through zombie hordes.',
    damage: 118,
    headshotMult: 2.0,
    fireRate: 8.5,
    automatic: true,
    magSize: 40,
    reserveStart: 320,
    reloadTime: 1.45,
    pellets: 1,
    spreadHip: 0.005,
    spreadAds: 0.0005,
    recoilPitch: 0.004,
    recoilYaw: 0.002,
    adsFov: 46,
    range: 190,
    moveSpeedMult: 1.1,
    colorAccent: '#38bdf8',
    tracerLength: 8.0,
    mysteryOnly: true,
    wonder: true,
    defaultAttachments: { sight: 'iron', muzzle: 'none' },
    stats: { dmg: 100, rof: 92, mob: 94, rng: 100 },
  },
};

export const WEAPON_LIST: WeaponSpec[] = [
  WEAPONS.m4v,
  WEAPONS.m4a1,
  WEAPONS.ak47x,
  WEAPONS.famas,
  WEAPONS.scar,
  WEAPONS.vx9,
  WEAPONS.mp5,
  WEAPONS.mp5k,
  WEAPONS.p90,
  WEAPONS.mg240,
  WEAPONS.dmr14,
  WEAPONS.ksr50,
  WEAPONS.dlq33,
  WEAPONS.breach12,
  WEAPONS.krm262,
  WEAPONS.deagle,
];

export const WONDER_WEAPON_IDS: WeaponId[] = ['raygun', 'rayshotgun', 'lasergun'];

export const ZOMBIE_WEAPON_PRICES: Record<WeaponId, number> = {
  deagle: 400,
  vx9: 600,
  mp5k: 650,
  mp5: 700,
  breach12: 750,
  krm262: 850,
  p90: 900,
  m4v: 1000,
  m4a1: 1000,
  famas: 1050,
  ak47x: 1150,
  scar: 1200,
  dmr14: 1250,
  mg240: 1450,
  ksr50: 1500,
  dlq33: 1650,
  raygun: 0,
  rayshotgun: 0,
  lasergun: 0,
};

export interface BrLootBanner {
  weaponName: string;
  sightName: string;
  muzzleName: string;
  rarity: 'common' | 'rare' | 'epic';
}

export type AttachmentMap = Record<WeaponId, WeaponAttachments>;

export function createDefaultAttachmentMap(): AttachmentMap {
  const map = {} as AttachmentMap;
  for (const w of WEAPON_LIST) {
    map[w.id] = { ...w.defaultAttachments };
  }
  return map;
}

export interface EffectiveWeapon {
  base: WeaponSpec;
  sight: SightSpec;
  muzzle: MuzzleSpec;
  spreadHip: number;
  spreadAds: number;
  recoilPitch: number;
  recoilYaw: number;
  adsFov: number;
  range: number;
  suppressed: boolean;
  flashScale: number;
  adsSpeedMult: number;
  displayStats: {
    dmg: number;
    rof: number;
    mob: number;
    rng: number;
    ctl: number;
  };
}

export function computeEffectiveWeapon(id: WeaponId, att: WeaponAttachments): EffectiveWeapon {
  const base = WEAPONS[id];
  const sight = SIGHTS[att.sight] || SIGHTS.iron;
  const muzzle = MUZZLES[att.muzzle] || MUZZLES.none;
  return {
    base,
    sight,
    muzzle,
    spreadHip: base.spreadHip * muzzle.spreadHipMult,
    spreadAds: base.spreadAds * sight.spreadAdsMult,
    recoilPitch: base.recoilPitch * muzzle.recoilMult,
    recoilYaw: base.recoilYaw * muzzle.recoilMult,
    adsFov: Math.max(18, Math.min(58, base.adsFov * sight.adsFovMult)),
    range: base.range * muzzle.rangeMult,
    suppressed: muzzle.suppressed,
    flashScale: muzzle.flashScale,
    adsSpeedMult: sight.adsSpeedMult,
    displayStats: {
      dmg: base.stats.dmg,
      rof: base.stats.rof,
      mob: Math.max(20, Math.min(100, base.stats.mob + sight.statDelta.mob + muzzle.statDelta.mob)),
      rng: Math.max(15, Math.min(100, base.stats.rng + sight.statDelta.rng + muzzle.statDelta.rng)),
      ctl: Math.max(20, Math.min(100, 62 + sight.statDelta.acc + muzzle.statDelta.ctl)),
    },
  };
}

export interface LoadoutConfig {
  primary: WeaponId;
  secondary: WeaponId;
  mode: MatchMode;
  perspective: CameraPerspective;
  attachments: AttachmentMap;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  playerInvolved: boolean;
  time: number;
}

export interface FloatingDamage {
  id: number;
  amount: number;
  x: number;
  y: number;
  headshot: boolean;
  armorBreak: boolean;
  createdAt: number;
}

export interface ProjectedMarker {
  id: string;
  x: number;
  y: number;
  distance: number;
  hpRatio: number;
  armorRatio: number;
  name: string;
  revealed: boolean;
}

export interface MinimapObstacle {
  x: number;
  z: number;
  w: number;
  d: number;
  color: string;
  height: number;
}

export interface MinimapEntity {
  x: number;
  z: number;
  yaw: number;
  kind: 'player' | 'ally' | 'enemy' | 'zombie' | 'loot' | 'mysterybox' | 'gunshop';
  alert: boolean;
}

export type BrStage = 'plane' | 'freefall' | 'parachute' | 'ground';

export interface HudSnapshot {
  phase: GamePhase;
  perspective: CameraPerspective;
  pointerLocked: boolean;
  pointerLockFailed: boolean;
  mode: MatchMode;
  targetKills: number;
  playerKills: number;
  allyKills: number;
  enemyKills: number;
  deaths: number;
  streak: number;
  matchTime: number;
  brAlive: number;
  brStage: BrStage;
  brAltitude: number;
  brSpeed: number;
  brPlaneProgress: number;
  brPlaneStartX: number;
  brPlaneStartZ: number;
  brPlaneEndX: number;
  brPlaneEndZ: number;
  brPlaneX: number;
  brPlaneZ: number;
  brPlaneYaw: number;
  brZoneRadius: number;
  brZoneTargetRadius: number;
  brZoneCenterX: number;
  brZoneCenterZ: number;
  brZonePhase: number;
  brInStorm: boolean;
  brCash: number;
  brPoiName: string;
  brStamina: number;
  brMapHalf: number;
  isTacSprinting: boolean;
  isCrouching: boolean;
  isDiving: boolean;
  isMantling: boolean;
  nearSupplyBox: boolean;
  brLootBanner: BrLootBanner | null;
  zombiePoints: number;
  zombiesLeft: number;
  waveBreakTimer: number;
  nearGunShop: boolean;
  gunShopOpen: boolean;
  nearMysteryBox: boolean;
  mysteryBoxState: 'idle' | 'spinning' | 'won_wonder' | 'won_gun';
  mysteryBoxLabel: string;
  mysteryBoxCost: number;
  respawnShield: boolean;
  hp: number;
  maxHp: number;
  armor: number;
  maxArmor: number;
  plates: number;
  maxPlates: number;
  platingProgress: number;
  grenades: number;
  maxGrenades: number;
  grenadeRecharge: number;
  flashes: number;
  maxFlashes: number;
  flashRecharge: number;
  blindFlash: number;
  uavCharge: number;
  uavActiveTimer: number;
  activeSlot: 0 | 1 | 2;
  hasPrimary: boolean;
  hasSecondary: boolean;
  primaryWeapon: WeaponId;
  secondaryWeapon: WeaponId;
  activeSight: SightId;
  activeMuzzle: MuzzleId;
  ammoInMag: number;
  magSize: number;
  reserveAmmo: number;
  reloadingProgress: number;
  isAds: boolean;
  isSliding: boolean;
  isSprinting: boolean;
  shoulderSide: 1 | -1;
  spreadNorm: number;
  aimAssistActive: boolean;
  hitmarkerKind: 'none' | 'hit' | 'head' | 'break' | 'kill';
  hitmarkerSeq: number;
  damageDirAngle: number | null;
  damageDirAlpha: number;
  hurtFlash: number;
  waveNumber: number;
  killFeed: KillFeedItem[];
  floatingDamages: FloatingDamage[];
  markers: ProjectedMarker[];
  minimapEntities: MinimapEntity[];
  playerX: number;
  playerZ: number;
  playerYaw: number;
  stats: {
    damageDealt: number;
    headshots: number;
    shotsFired: number;
    shotsHit: number;
    longestStreak: number;
  };
  muted: boolean;
}

export interface ControlSettings {
  lookSens: number;
  adsSens: number;
  aimAssistEnabled: boolean;
  aimAssistStrength: number;
}

export const DEFAULT_CONTROLS: ControlSettings = {
  lookSens: 0.85,
  adsSens: 0.65,
  aimAssistEnabled: true,
  aimAssistStrength: 0.65,
};

export interface SavedProfile {
  bestKills: number;
  bestWave: number;
  wins: number;
  totalElims: number;
  primary: WeaponId;
  secondary: WeaponId;
  mode: MatchMode;
  perspective: CameraPerspective;
  attachments: AttachmentMap;
  controls: ControlSettings;
}

export const DEFAULT_PROFILE: SavedProfile = {
  bestKills: 0,
  bestWave: 1,
  wins: 0,
  totalElims: 0,
  primary: 'm4v',
  secondary: 'deagle',
  mode: 'tdm',
  perspective: 'tpp',
  attachments: createDefaultAttachmentMap(),
  controls: { ...DEFAULT_CONTROLS },
};
