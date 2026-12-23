export type GamePhase =
  | 'title'
  | 'playing'
  | 'relic_draft'
  | 'paused'
  | 'victory'
  | 'defeat';

export type GameMode = 'campaign' | 'endless' | 'daily';

export type HeroClassId = 'vanguard' | 'strider' | 'arcanist';

export interface HeroClassDef {
  id: HeroClassId;
  name: string;
  shortName: string;
  role: string;
  perkSummary: string;
  accentHex: string;
  extraMaxHearts: number;
  extraAirJumps: number;
  dashCooldownMult: number;
  chronoCooldownMult: number;
  startingFury: number;
  slamRadiusMult: number;
  magnetBonus: number;
  synergyScoreMult: number;
}

export const HERO_CLASSES: HeroClassDef[] = [
  {
    id: 'vanguard',
    name: 'Solar Vanguard',
    shortName: 'Vanguard',
    role: 'Heavy Bruiser',
    perkSummary: '+1 Max Heart · +25% Meteor Slam radius · Reinforced Aegis',
    accentHex: '#FF6B1A',
    extraMaxHearts: 1,
    extraAirJumps: 0,
    dashCooldownMult: 1.0,
    chronoCooldownMult: 1.0,
    startingFury: 10,
    slamRadiusMult: 1.25,
    magnetBonus: 0,
    synergyScoreMult: 1.0,
  },
  {
    id: 'strider',
    name: 'Zephyr Strider',
    shortName: 'Strider',
    role: 'Aerial Acrobat',
    perkSummary: 'Triple Jump from Floor 1 · -20% Dash cooldown · Agile air control',
    accentHex: '#38BDF8',
    extraMaxHearts: 0,
    extraAirJumps: 1,
    dashCooldownMult: 0.8,
    chronoCooldownMult: 1.0,
    startingFury: 0,
    slamRadiusMult: 1.0,
    magnetBonus: 0.6,
    synergyScoreMult: 1.05,
  },
  {
    id: 'arcanist',
    name: 'Chrono Arcanist',
    shortName: 'Arcanist',
    role: 'Time Weaver',
    perkSummary: '+35 Starting Fury · -25% Chrono cooldown · +25% Synergy & Magnet',
    accentHex: '#C084FC',
    extraMaxHearts: 0,
    extraAirJumps: 0,
    dashCooldownMult: 0.92,
    chronoCooldownMult: 0.75,
    startingFury: 35,
    slamRadiusMult: 1.0,
    magnetBonus: 1.8,
    synergyScoreMult: 1.25,
  },
];

export type StyleRank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | '88X';

export const STYLE_RANK_ORDER: StyleRank[] = ['D', 'C', 'B', 'A', 'S', 'SS', '88X'];

export interface FloatingPopup {
  id: number;
  text: string;
  subtext?: string;
  xPct: number;
  yPct: number;
  accentHex: string;
  scale: number;
}

export interface RunGradeSummary {
  overall: StyleRank;
  speedGrade: StyleRank;
  styleGrade: StyleRank;
  flowGrade: StyleRank;
  executionGrade: StyleRank;
  peakStyleRank: StyleRank;
  parriesLanded: number;
  grazeCount: number;
  headline: string;
}

export type TrialId = 'standard' | 'solar_blitz' | 'iron_sovereign';

export interface TrialDef {
  id: TrialId;
  name: string;
  tagline: string;
  rewardMultiplier: number;
  rewardLabel: string;
  accentHex: string;
}

export const TRIALS: TrialDef[] = [
  {
    id: 'standard',
    name: 'Standard Ascent',
    tagline: 'Balanced spire climb with full heart vessels and steady threat scaling.',
    rewardMultiplier: 1.0,
    rewardLabel: '1.0x Embers',
    accentHex: '#FDE047',
  },
  {
    id: 'solar_blitz',
    name: 'Solar Blitz',
    tagline: 'Faster abyss rise, agile Sentinels, +40% starting Fury, and boosted spoils.',
    rewardMultiplier: 1.35,
    rewardLabel: '1.35x Embers',
    accentHex: '#FF6B1A',
  },
  {
    id: 'iron_sovereign',
    name: 'Iron Sovereign',
    tagline: 'High-stakes mastery: 2 base hearts, relentless Wardens from Floor 2, huge payout.',
    rewardMultiplier: 1.75,
    rewardLabel: '1.75x Embers',
    accentHex: '#FB7185',
  },
];

export type CameraPreset = 'auto' | 'dynamic' | 'classic' | 'heroic' | 'orbit360';

export type BlessingKind = 'shield' | 'double' | 'surge';

export type PlatformKind = 'normal' | 'moving' | 'crumble' | 'bounce' | 'spike' | 'shrine';

export type TowerEventKind = 'none' | 'updraft' | 'ember_rain' | 'eclipse' | 'meteor_storm';

export const APP_ICON_URL = '/src/assets/images/eighty_8th_ascent_icon_1796949938939.jpg';

export type RealmId =
  | 'obsidian_forge'
  | 'glacial_spire'
  | 'emerald_sanctum'
  | 'astral_citadel'
  | 'solar_cataclysm';

export interface RealmTheme {
  id: RealmId;
  name: string;
  tagline: string;
  unlockCost: number;
  skyTop: number;
  skyBottom: number;
  fogColor: number;
  fogDensity: number;
  stoneBase: string;
  stoneMortar: string;
  stoneAccent: string;
  pillarColor: number;
  trimEmissive: number;
  accentHex: string;
  secondaryHex: string;
  keyLightColor: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  rimLightColor: number;
  particleColorA: number;
  particleColorB: number;
}

export const REALMS: RealmTheme[] = [
  {
    id: 'obsidian_forge',
    name: 'Obsidian Forge',
    tagline: 'Volcanic basalt spire lit by molten furnace seams.',
    unlockCost: 0,
    skyTop: 0x07050a,
    skyBottom: 0x1f0f07,
    fogColor: 0x130a06,
    fogDensity: 0.022,
    stoneBase: '#271b14',
    stoneMortar: '#110a07',
    stoneAccent: '#4a2d1b',
    pillarColor: 0x261912,
    trimEmissive: 0xff6b1a,
    accentHex: '#FF6B1A',
    secondaryHex: '#FDE047',
    keyLightColor: 0xffb36b,
    hemiSkyColor: 0x3b4d7a,
    hemiGroundColor: 0x3d1908,
    rimLightColor: 0xff8c2b,
    particleColorA: 0xff6b1a,
    particleColorB: 0xfde047,
  },
  {
    id: 'glacial_spire',
    name: 'Glacial Spire',
    tagline: 'Sapphire ice monoliths beneath shimmering northern auroras.',
    unlockCost: 0,
    skyTop: 0x040b18,
    skyBottom: 0x0e243d,
    fogColor: 0x081728,
    fogDensity: 0.02,
    stoneBase: '#1a2c42',
    stoneMortar: '#0b1524',
    stoneAccent: '#2f5073',
    pillarColor: 0x182b40,
    trimEmissive: 0x38bdf8,
    accentHex: '#38BDF8',
    secondaryHex: '#A5F3FC',
    keyLightColor: 0xc2ecff,
    hemiSkyColor: 0x38bdf8,
    hemiGroundColor: 0x0f1d33,
    rimLightColor: 0x67e8f9,
    particleColorA: 0x38bdf8,
    particleColorB: 0xe0f2fe,
  },
  {
    id: 'emerald_sanctum',
    name: 'Emerald Sanctum',
    tagline: 'Ancient jade temple ruins alive with golden fireflies.',
    unlockCost: 0,
    skyTop: 0x04120c,
    skyBottom: 0x0e291c,
    fogColor: 0x081c13,
    fogDensity: 0.021,
    stoneBase: '#1b2e23',
    stoneMortar: '#0a1610',
    stoneAccent: '#2d523c',
    pillarColor: 0x192b21,
    trimEmissive: 0x10b981,
    accentHex: '#10B981',
    secondaryHex: '#FDE047',
    keyLightColor: 0xd9f99d,
    hemiSkyColor: 0x34d399,
    hemiGroundColor: 0x0c2116,
    rimLightColor: 0xfacc15,
    particleColorA: 0x34d399,
    particleColorB: 0xfef08a,
  },
  {
    id: 'astral_citadel',
    name: 'Astral Citadel',
    tagline: 'Star-forged indigo vaults adrift in deep violet nebulae.',
    unlockCost: 60,
    skyTop: 0x08051a,
    skyBottom: 0x1e1142,
    fogColor: 0x120a29,
    fogDensity: 0.019,
    stoneBase: '#23193d',
    stoneMortar: '#100a21',
    stoneAccent: '#443075',
    pillarColor: 0x201738,
    trimEmissive: 0xa855f7,
    accentHex: '#A855F7',
    secondaryHex: '#F59E0B',
    keyLightColor: 0xe9d5ff,
    hemiSkyColor: 0x818cf8,
    hemiGroundColor: 0x22103b,
    rimLightColor: 0xf59e0b,
    particleColorA: 0xc084fc,
    particleColorB: 0xfbbf24,
  },
  {
    id: 'solar_cataclysm',
    name: 'Solar Cataclysm',
    tagline: 'Gilded marble battlements bathed in radiant solar flares.',
    unlockCost: 120,
    skyTop: 0x1a0804,
    skyBottom: 0x3d1706,
    fogColor: 0x240d04,
    fogDensity: 0.018,
    stoneBase: '#3d2a1d',
    stoneMortar: '#1f120b',
    stoneAccent: '#78502a',
    pillarColor: 0x362418,
    trimEmissive: 0xfacc15,
    accentHex: '#FACC15',
    secondaryHex: '#FB7185',
    keyLightColor: 0xfff3b0,
    hemiSkyColor: 0xf59e0b,
    hemiGroundColor: 0x451208,
    rimLightColor: 0xfb7185,
    particleColorA: 0xfde047,
    particleColorB: 0xfb7185,
  },
];

export type ZoneMutatorId =
  | 'balanced'
  | 'thermal_updrafts'
  | 'curved_polarity'
  | 'eclipse_shroud'
  | 'low_gravity';

export interface ZoneDef {
  zone: number;
  floorStart: number;
  floorEnd: number;
  name: string;
  mutator: ZoneMutatorId;
  mutatorLabel: string;
  mutatorDetail: string;
  perkLabel: string;
  accentColor: string;
}

export const FLOOR_STEP_UNITS = 10; // 10 world units per floor -> Floor 88 = 880m summit!
export const TARGET_EMBERS = 88;
export const TARGET_FLOOR = 88;

export const CAMPAIGN_ZONES: ZoneDef[] = [
  {
    zone: 1,
    floorStart: 1,
    floorEnd: 11,
    name: 'Ember Foundry',
    mutator: 'balanced',
    mutatorLabel: 'Foundry Baseline',
    mutatorDetail: 'Balanced gravity and crisp footing to build early Flow momentum.',
    perkLabel: 'Wisp Crush',
    accentColor: '#FF6B1A',
  },
  {
    zone: 2,
    floorStart: 12,
    floorEnd: 22,
    name: 'Thermal Kilns',
    mutator: 'thermal_updrafts',
    mutatorLabel: 'Thermal Updrafts',
    mutatorDetail: 'Rising heat currents add +14% jump lift and cushioned descent.',
    perkLabel: '+1 Max Heart',
    accentColor: '#F59E0B',
  },
  {
    zone: 3,
    floorStart: 23,
    floorEnd: 33,
    name: 'Magnetite Vaults',
    mutator: 'curved_polarity',
    mutatorLabel: 'Curved Polarity',
    mutatorDetail: 'Shifting magnetic winds gently bend airborne trajectories and pull Embers.',
    perkLabel: 'Ember Magnet',
    accentColor: '#38BDF8',
  },
  {
    zone: 4,
    floorStart: 34,
    floorEnd: 44,
    name: 'Shroud Cloister',
    mutator: 'eclipse_shroud',
    mutatorLabel: 'Eclipse Shroud',
    mutatorDetail: 'Twilight veil sharpens silhouettes and grants +35% Score & +30% Fury.',
    perkLabel: 'Aegis & +4s Relics',
    accentColor: '#A855F7',
  },
  {
    zone: 5,
    floorStart: 45,
    floorEnd: 55,
    name: 'Astral Core',
    mutator: 'low_gravity',
    mutatorLabel: 'Low-Gravity Core',
    mutatorDetail: '72% gravity unlocks soaring multi-jump chains and dramatic Meteor Slams.',
    perkLabel: '2x Aerial Flow',
    accentColor: '#67E8F9',
  },
  {
    zone: 6,
    floorStart: 56,
    floorEnd: 66,
    name: 'Crucible Gale',
    mutator: 'thermal_updrafts',
    mutatorLabel: 'Thermal Updrafts',
    mutatorDetail: 'Intense updrafts paired with predictive dual-shot Sentinels.',
    perkLabel: '1.5x Royal Score',
    accentColor: '#FBBF24',
  },
  {
    zone: 7,
    floorStart: 67,
    floorEnd: 77,
    name: 'Polarity Rift',
    mutator: 'curved_polarity',
    mutatorLabel: 'Curved Polarity',
    mutatorDetail: 'High-energy polarity waves and aggressive Void Stalker ambushes.',
    perkLabel: 'Aegis Overcharge',
    accentColor: '#C084FC',
  },
  {
    zone: 8,
    floorStart: 78,
    floorEnd: 88,
    name: '88th Crown Spire',
    mutator: 'low_gravity',
    mutatorLabel: 'Low-Gravity Core',
    mutatorDetail: 'Final zero-margin climb to Floor 88 and The 88th Apex Sovereign.',
    perkLabel: '2x Sovereign Score',
    accentColor: '#FDE047',
  },
];

export function getZoneForFloor(floor: number): ZoneDef {
  const clamped = Math.max(1, floor);
  for (const z of CAMPAIGN_ZONES) {
    if (clamped >= z.floorStart && clamped <= z.floorEnd) return z;
  }
  return CAMPAIGN_ZONES[CAMPAIGN_ZONES.length - 1];
}

// Keep legacy DISTRICTS alias mapped to key milestone zones for pause reference
export interface DistrictDef {
  floor: number;
  name: string;
  perkLabel: string;
  perkDetail: string;
  minAltitude: number;
  accentColor: string;
}

export const DISTRICTS: DistrictDef[] = CAMPAIGN_ZONES.map((z) => ({
  floor: z.floorStart,
  name: `Z${z.zone} ${z.name}`,
  perkLabel: z.mutatorLabel,
  perkDetail: z.mutatorDetail,
  minAltitude: (z.floorStart - 1) * FLOOR_STEP_UNITS,
  accentColor: z.accentColor,
}));

export type AbilityTrackKey = 'dash' | 'slam' | 'stomp' | 'nova' | 'wall_kick';

export type SynergyKind = 'solar_overdrive' | 'thermal_siphon' | 'chrono_apex';

export interface ActiveSynergyCallout {
  id: number;
  kind: SynergyKind;
  title: string;
  detail: string;
  accentHex: string;
}

export type BossStanceId = 'hunter' | 'aegis_parry' | 'sky_repulsor' | 'temporal_anchor';

export interface RadarBlip {
  id: number;
  angleDeg: number; // 0 = top/up, 90 = right, 180 = down, 270 = left
  distanceNorm: number; // 0 (close) .. 1 (far)
  archetype: 'wisp' | 'sentinel' | 'stalker' | 'warden' | 'sovereign_boss';
}

export type RelicId =
  | 'phoenix_pinion'
  | 'magnet_core'
  | 'vampiric_stomp'
  | 'chrono_greaves'
  | 'golden_greed'
  | 'titan_spring'
  | 'aegis_capacitor'
  | 'nova_amplifier'
  | 'meteor_crown'
  | 'tempest_talons'
  | 'tether_overcharge'
  | 'aether_pinions';

export interface RelicDef {
  id: RelicId;
  name: string;
  rarity: 'Rare' | 'Epic' | 'Mythic';
  summary: string;
  accentHex: string;
}

export const RELICS: RelicDef[] = [
  {
    id: 'phoenix_pinion',
    name: 'Phoenix Pinion',
    rarity: 'Mythic',
    summary: 'Permanently gain +1 extra midair jump for the rest of this climb.',
    accentHex: '#FF6B1A',
  },
  {
    id: 'magnet_core',
    name: 'Lodestone Core',
    rarity: 'Rare',
    summary: 'Greatly widens Ember Magnet pull range and accelerates shard attraction.',
    accentHex: '#FBBF24',
  },
  {
    id: 'vampiric_stomp',
    name: 'Sanguine Greaves',
    rarity: 'Epic',
    summary: 'Every 3rd enemy crushed restores +1 Heart and grants +25% Fury.',
    accentHex: '#FB7185',
  },
  {
    id: 'chrono_greaves',
    name: 'Chrono Spurs',
    rarity: 'Epic',
    summary: 'Reduces Solar Dash and Chrono Slow cooldowns by 35%.',
    accentHex: '#38BDF8',
  },
  {
    id: 'golden_greed',
    name: 'Sovereign Mint',
    rarity: 'Rare',
    summary: 'Every ember shard grants +50% score and 25% chance for double embers.',
    accentHex: '#FDE047',
  },
  {
    id: 'titan_spring',
    name: 'Titan Coil',
    rarity: 'Rare',
    summary: '+13% jump height and explosive shockwave bounce on every stomp.',
    accentHex: '#34D399',
  },
  {
    id: 'aegis_capacitor',
    name: 'Aegis Capacitor',
    rarity: 'Mythic',
    summary: 'Automatically recharges a protective Aegis Shield every 22 seconds.',
    accentHex: '#67E8F9',
  },
  {
    id: 'nova_amplifier',
    name: 'Solar Crucible',
    rarity: 'Epic',
    summary: 'Fury charges 45% faster and Ember Nova unleashes a massive upward surge.',
    accentHex: '#F59E0B',
  },
  {
    id: 'meteor_crown',
    name: 'Meteor Crown',
    rarity: 'Mythic',
    summary: 'Meteor Slam creates a 50% wider shockwave and launches you skyward after impact.',
    accentHex: '#FB7185',
  },
  {
    id: 'tempest_talons',
    name: 'Tempest Talons',
    rarity: 'Epic',
    summary: 'Wall-Kicks fully recharge all mid-air jumps and grant +15% Fury.',
    accentHex: '#38BDF8',
  },
  {
    id: 'tether_overcharge',
    name: 'Arcane Tether Core',
    rarity: 'Epic',
    summary: 'Kinetic Tether resets Solar Dash on latch and sparks nearby foes with shock damage.',
    accentHex: '#22D3EE',
  },
  {
    id: 'aether_pinions',
    name: 'Aether Pinions',
    rarity: 'Mythic',
    summary: 'Solar Glide grants gentle upward lift and boosts midair precision control by +45%.',
    accentHex: '#FDE047',
  },
];

export type UpgradeId =
  | 'vitality'
  | 'thrusters'
  | 'magnet'
  | 'crucible'
  | 'fortune'
  | 'tether'
  | 'wings'
  | 'aegis'
  | 'chrono'
  | 'combo';

export type UpgradeCategory = 'combat' | 'mobility' | 'fortune';

export interface MetaUpgradeDef {
  id: UpgradeId;
  category: UpgradeCategory;
  accentHex: string;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  effectPerLevel: string;
  capstoneName: string;
  capstoneSummary: string;
  formatStat: (level: number) => string;
}

export const META_UPGRADES: MetaUpgradeDef[] = [
  {
    id: 'vitality',
    category: 'combat',
    accentHex: '#FB7185',
    name: 'Heartstone Vitality',
    description: 'Start every ascent with reinforced heart vessels and longer damage invulnerability.',
    maxLevel: 5,
    baseCost: 22,
    costStep: 28,
    effectPerLevel: '+1 Heart · +6% Grace',
    capstoneName: 'Immortal Hearth',
    capstoneSummary: 'Restores +1 Heart every time you enter a new Campaign Zone.',
    formatStat: (lvl) => `+${lvl} Hearts · +${lvl * 6}% Grace`,
  },
  {
    id: 'crucible',
    category: 'combat',
    accentHex: '#FF6B1A',
    name: 'Fury Crucible',
    description: 'Begin climbs with stored Fury and accelerate Fury charge rate from every action.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 26,
    effectPerLevel: '+15 Start · +15% Charge',
    capstoneName: 'Supernova Core',
    capstoneSummary: 'Ember Nova costs only 25 Fury (down from 35) and deals +1 boss damage.',
    formatStat: (lvl) => `+${lvl * 15} Start · +${lvl * 15}% Gain`,
  },
  {
    id: 'aegis',
    category: 'combat',
    accentHex: '#F97316',
    name: 'Obsidian Bastion',
    description: 'Expands Meteor Slam shockwave radius, adds lateral dive steering mid-slam, and boosts boss damage.',
    maxLevel: 5,
    baseCost: 24,
    costStep: 28,
    effectPerLevel: '+12% Slam · +14% Dive Steer',
    capstoneName: 'Shatter Quake',
    capstoneSummary: 'Meteor Slam sends dual shockwaves & +1 bonus boss damage on every impact.',
    formatStat: (lvl) => `+${lvl * 12}% Area · +${lvl * 14}% Steer`,
  },
  {
    id: 'thrusters',
    category: 'mobility',
    accentHex: '#FDE047',
    name: 'Solar Thrusters',
    description: 'Boosts lateral run/air top speed, unlocks curved mid-dash steering, and cuts Solar Dash cooldown.',
    maxLevel: 5,
    baseCost: 18,
    costStep: 24,
    effectPerLevel: '+4% Speed · Curve Dash · -10% CD',
    capstoneName: 'Twin Ignition',
    capstoneSummary: 'Crushing any enemy or parrying a shot instantly refunds 50% Dash cooldown.',
    formatStat: (lvl) => `+${lvl * 4}% Speed · -${lvl * 10}% CD`,
  },
  {
    id: 'tether',
    category: 'mobility',
    accentHex: '#22D3EE',
    name: 'Kinetic Grapple Coil',
    description: 'Extends Kinetic Tether latch reach, accelerates recharge, and grants agile post-vault air control.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 26,
    effectPerLevel: '+1.6m Reach · +Air Surge · -10% CD',
    capstoneName: 'Apex Reel',
    capstoneSummary: 'Tether enemy Zip-Strikes deal +1 bonus damage and grant +20% Fury.',
    formatStat: (lvl) => `+${(lvl * 1.6).toFixed(1)}m · -${lvl * 10}% CD`,
  },
  {
    id: 'wings',
    category: 'mobility',
    accentHex: '#38BDF8',
    name: 'Solar Glide Pinions',
    description: 'Boosts air-turn agility, counter-steer air-brake, apex hang control, glide lift, and Parry speed.',
    maxLevel: 5,
    baseCost: 18,
    costStep: 24,
    effectPerLevel: '+10% Air-Steer · +16% Glide',
    capstoneName: 'Seraphim Guard',
    capstoneSummary: 'Grounded Solar Parry dome expands +45% and grants brief Aegis on reflect.',
    formatStat: (lvl) => `+${lvl * 10}% Turn · +${lvl * 16}% Glide`,
  },
  {
    id: 'chrono',
    category: 'mobility',
    accentHex: '#60A5FA',
    name: 'Hourglass Spire',
    description: 'Extends Chrono Slow duration, cuts recharge, and grants surgical hyper-steering during dilation.',
    maxLevel: 5,
    baseCost: 22,
    costStep: 28,
    effectPerLevel: '+0.45s · +Hyper-Steer · -9% CD',
    capstoneName: 'Timeless Flow',
    capstoneSummary: 'Activating Chrono Slow resets all air jumps & boosts Style gain +35%.',
    formatStat: (lvl) => `+${(lvl * 0.45).toFixed(2)}s · -${lvl * 9}% CD`,
  },
  {
    id: 'magnet',
    category: 'fortune',
    accentHex: '#FBBF24',
    name: 'Gilded Lodestone',
    description: 'Magnetically pulls Ember Shards from farther away with faster attraction speed.',
    maxLevel: 5,
    baseCost: 18,
    costStep: 22,
    effectPerLevel: '+1.8m Radius · +12% Pull',
    capstoneName: 'Sovereign Vacuum',
    capstoneSummary: 'Automatically attracts visible Embers across the spire during Fever!',
    formatStat: (lvl) => `+${(lvl * 1.8).toFixed(1)}m · +${lvl * 12}% Pull`,
  },
  {
    id: 'fortune',
    category: 'fortune',
    accentHex: '#34D399',
    name: 'Vault Fortune',
    description: 'Boosts Geyser, Blessing & Shrine spawns and increases banked Treasury Embers.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 26,
    effectPerLevel: '+12% Luck · +10% Embers',
    capstoneName: 'Golden Tithe',
    capstoneSummary: 'Every 20 Embers collected in a run erupts for +5 bonus Embers & +15% Fury.',
    formatStat: (lvl) => `+${lvl * 12}% Luck · +${lvl * 10}% Embers`,
  },
  {
    id: 'combo',
    category: 'fortune',
    accentHex: '#C084FC',
    name: 'Sovereign Cadence',
    description: 'Extends your Ember Combo timer window and amplifies Score & Style progression.',
    maxLevel: 5,
    baseCost: 20,
    costStep: 25,
    effectPerLevel: '+0.75s Combo · +10% Score',
    capstoneName: 'Eternal Fever',
    capstoneSummary: 'Fever activates at 4x Combo (instead of 5x) and decays 30% slower.',
    formatStat: (lvl) => `+${(lvl * 0.75).toFixed(2)}s · +${lvl * 10}% Score`,
  },
];

export interface ForgeMasteryTier {
  levelRequired: number;
  title: string;
  bonus: string;
}

export const FORGE_MASTERY_TIERS: ForgeMasteryTier[] = [
  { levelRequired: 10, title: 'Apprentice Smith', bonus: '+10% All Score' },
  { levelRequired: 20, title: 'Spire Artificer', bonus: '+15% Treasury Embers' },
  { levelRequired: 30, title: 'Solar Forgemaster', bonus: '+1 Permanent Air Jump' },
  { levelRequired: 40, title: 'Apex Runesmith', bonus: '+25% Fury & -10% All Cooldowns' },
  { levelRequired: 50, title: 'Grandmaster of 88', bonus: 'Start Every Climb with Aegis Shield' },
];

export interface ContractDef {
  id: string;
  title: string;
  description: string;
  rewardEmbers: number;
  target: number;
  metric: 'wisps' | 'combo' | 'floor' | 'embers' | 'score' | 'nova' | 'wardens' | 'slams' | 'tethers';
}

export const CONTRACTS: ContractDef[] = [
  {
    id: 'c_wisp_hunter',
    title: 'Sky Cleanser',
    description: 'Crush 4 enemies in a single ascent.',
    rewardEmbers: 30,
    target: 4,
    metric: 'wisps',
  },
  {
    id: 'c_ember_streak',
    title: 'Fever Chain',
    description: 'Reach an 8x Ember Combo streak.',
    rewardEmbers: 25,
    target: 8,
    metric: 'combo',
  },
  {
    id: 'c_nova_blast',
    title: 'Solar Detonation',
    description: 'Unleash Ember Nova 2 times in a run.',
    rewardEmbers: 30,
    target: 2,
    metric: 'nova',
  },
  {
    id: 'c_chapel_spire',
    title: 'Zone Breaker',
    description: 'Reach Floor 34 (Shroud Cloister) in one ascent.',
    rewardEmbers: 35,
    target: 34,
    metric: 'floor',
  },
  {
    id: 'c_hoard_50',
    title: 'Royal Treasurer',
    description: 'Gather 50 Embers in a single climb.',
    rewardEmbers: 40,
    target: 50,
    metric: 'embers',
  },
  {
    id: 'c_high_score',
    title: 'Sovereign Legend',
    description: 'Score 2,500+ points in one ascent.',
    rewardEmbers: 50,
    target: 2500,
    metric: 'score',
  },
  {
    id: 'c_warden_slayer',
    title: 'Warden Breaker',
    description: 'Vanquish 2 Spire Warden minibosses in a single climb.',
    rewardEmbers: 65,
    target: 2,
    metric: 'wardens',
  },
  {
    id: 'c_meteor_master',
    title: 'Meteor Striker',
    description: 'Land 4 Meteor Ground Slams in a single ascent.',
    rewardEmbers: 40,
    target: 4,
    metric: 'slams',
  },
  {
    id: 'c_eighty_eighth',
    title: 'Eighty 8th Emblem',
    description: 'Collect 88 Embers in a single climb.',
    rewardEmbers: 88,
    target: 88,
    metric: 'embers',
  },
  {
    id: 'c_tether_ace',
    title: 'Tether Acrobat',
    description: 'Land 5 Kinetic Tether latches or zip-strikes in one ascent.',
    rewardEmbers: 45,
    target: 5,
    metric: 'tethers',
  },
];

export type ControlLayoutMode = 'simple' | 'radial' | 'dock' | 'zen';
export type SteeringProfileId = 'precision' | 'balanced' | 'pro';

export interface ControlSettings {
  layout: ControlLayoutMode;
  handedness: 'right' | 'left';
  scale: number; // 0.85 .. 1.25
  opacity: number; // 0.45 .. 1.0
  floatingStick: boolean;
  smartAssist: boolean; // Auto-ledge vault forgiveness + smart tether/dash aim assist
  flickToDash: boolean; // Quick flick past stick rim triggers Solar Dash
  reducedShake: boolean; // Motion comfort: softens camera shake intensity
  steeringProfile: SteeringProfileId;
  steeringSensitivity: number; // 0.75 .. 1.40
  deadzone: number; // 0.04 .. 0.18
  cameraRelativeSteering: boolean; // Aligns left/right steering automatically when orbiting behind tower
  autoPauseOnBlur: boolean; // Commercial safeguard: auto-pauses active runs on tab/window switch
  hapticsEnabled: boolean; // Tactile micro-vibrations on touch devices
  masterVolume: number; // 0.0 .. 1.0 smooth audio mix
}

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  layout: 'simple',
  handedness: 'right',
  scale: 1,
  opacity: 0.94,
  floatingStick: false,
  smartAssist: true,
  flickToDash: true,
  reducedShake: false,
  steeringProfile: 'balanced',
  steeringSensitivity: 1.0,
  deadzone: 0.08,
  cameraRelativeSteering: true,
  autoPauseOnBlur: true,
  hapticsEnabled: true,
  masterVolume: 0.85,
};

export type DirectiveMetric =
  | 'embers'
  | 'combo'
  | 'enemies'
  | 'slams_parries'
  | 'tethers'
  | 'climb_floors';

export interface ActiveDirective {
  id: number;
  title: string;
  detail: string;
  metric: DirectiveMetric;
  progress: number;
  target: number;
  rewardEmbers: number;
  rewardScore: number;
  accentHex: string;
  streak: number;
}

export type DailyQuestMetric =
  | 'embers'
  | 'enemies'
  | 'directives'
  | 'floor'
  | 'combo'
  | 'slams_parries';

export interface DailyQuestDef {
  id: string;
  title: string;
  description: string;
  metric: DailyQuestMetric;
  target: number;
  rewardEmbers: number;
  accentHex: string;
}

export interface DailyQuestState {
  dateKey: string;
  progress: Record<string, number>;
  completedIds: string[];
}

export interface ProfileState {
  treasuryEmbers: number;
  bestScore: number;
  highestFloor: number;
  victories: number;
  totalRuns: number;
  totalWispsCrushed: number;
  totalWardensSlain: number;
  selectedRealm: RealmId;
  selectedClass: HeroClassId;
  unlockedRealms: RealmId[];
  upgrades: Record<UpgradeId, number>;
  completedContracts: string[];
  dailyBestDate: string;
  dailyBestScore: number;
  bestStyleRank: StyleRank;
  accountXp: number;
  dailyStreak: number;
  lastDailyClaimDate: string;
  dailyQuests: DailyQuestState;
}

export interface DistrictBanner {
  id: number;
  title: string;
  subtitle: string;
  accentHex: string;
}

export interface ActiveWardenInfo {
  name: string;
  hp: number;
  maxHp: number;
  isFinalBoss: boolean;
  phase: number;
  maxPhases: number;
  stance: BossStanceId;
  stanceLabel: string;
  adaptationCallout: string;
  counterHint: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  trial: TrialId;
  heroClass: HeroClassId;
  startZone: number;
  dailySeedLabel: string;
  realmId: RealmId;
  cameraPreset: CameraPreset;
  hearts: number;
  maxHearts: number;
  embers: number;
  score: number;
  floor: number;
  zoneIndex: number;
  zoneName: string;
  zoneMutator: ZoneMutatorId;
  zoneMutatorLabel: string;
  polaritySign: number; // -1..+1 live magnetic wave when curved_polarity active
  altitudeMeters: number;
  combo: number;
  feverActive: boolean;
  fury: number; // 0..100
  novaCost: number; // 35 default, 25 with Crucible Lv 5 Capstone
  flowScore: number; // 0..100 real-time SpireDirector Flow Score
  flowBand: 'Calm' | 'Flow' | 'Apex';
  styleRank: StyleRank;
  stylePoints: number; // 0..100 progress inside current rank band
  styleMultiplier: number; // 1.0x .. 2.5x live score multiplier
  parriesLanded: number;
  clutchActive: boolean;
  popups: FloatingPopup[];
  activeSynergy: ActiveSynergyCallout | null;
  activeDirective: ActiveDirective | null;
  directivesCompleted: number;
  jumpsRemaining: number;
  maxJumps: number;
  onGround: boolean;
  gliding: boolean;
  wallSliding: boolean;
  slamActive: boolean;
  slamCooldown: number;
  parryActive: boolean;
  parryCooldown: number;
  parryMaxCooldown: number;
  tetherActive: boolean;
  tetherCooldown: number;
  tetherMaxCooldown: number;
  tetherTargetKind: 'none' | 'enemy' | 'ledge';
  tethersUsed: number;
  gamepadConnected: boolean;
  abyssDanger: boolean;
  magmaDistanceMeters: number;
  magmaPressurePct: number; // 0 (safe) .. 100 (imminent)
  eightyEighthClaimed: boolean;
  threatLevel: number;
  threatLabel: string;
  activeWarden: ActiveWardenInfo | null;
  wardensSlain: number;
  slamsLanded: number;
  radarBlips: RadarBlip[];
  autoViewFocus: string;
  airChain: number;
  grazeCount: number;
  lockOnActive: boolean;
  orbitAngleDeg: number;
  cameraZoom: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  chronoCooldown: number;
  chronoMaxCooldown: number;
  chronoActive: boolean;
  blessing: BlessingKind | null;
  blessingTime: number;
  blessingMaxTime: number;
  activeEvent: TowerEventKind;
  eventTimer: number;
  activeRelics: RelicId[];
  draftChoices: RelicDef[];
  elapsedSeconds: number;
  enemiesCrushed: number;
  novasUsed: number;
  maxComboReached: number;
  runBankedEmbers: number;
  runXpEarned: number;
  runRankedUpTo: number | null;
  newlyCompletedContracts: ContractDef[];
  newlyCompletedDailyQuests: DailyQuestDef[];
  causeOfDefeat: string;
  banner: DistrictBanner | null;
  runGrade: RunGradeSummary | null;
  isNewBestScore: boolean;
  isNewRecordFloor: boolean;
}

export const PROFILE_STORAGE_KEY = 'amber_ascent_profile_3d_v2';
export const MUTE_STORAGE_KEY = 'amber_ascent_muted_v1';
export const MUSIC_STORAGE_KEY = 'eighty_8th_music_v1';
export const CONTROLS_STORAGE_KEY = 'eighty_8th_controls_v1';
