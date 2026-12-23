import {
  CONTRACTS,
  CONTROLS_STORAGE_KEY,
  ContractDef,
  ControlSettings,
  DailyQuestDef,
  DailyQuestState,
  DEFAULT_CONTROL_SETTINGS,
  GameMode,
  HERO_CLASSES,
  HeroClassId,
  META_UPGRADES,
  PROFILE_STORAGE_KEY,
  ProfileState,
  REALMS,
  RealmId,
  STYLE_RANK_ORDER,
  StyleRank,
  UpgradeId,
} from './types';

export function loadControlSettings(): ControlSettings {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  try {
    const raw = window.localStorage.getItem(CONTROLS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_CONTROL_SETTINGS, reducedShake: prefersReducedMotion };
    }
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    const layout =
      parsed.layout === 'simple' ||
      parsed.layout === 'radial' ||
      parsed.layout === 'dock' ||
      parsed.layout === 'zen'
        ? parsed.layout
        : DEFAULT_CONTROL_SETTINGS.layout;
    const handedness =
      parsed.handedness === 'left' || parsed.handedness === 'right'
        ? parsed.handedness
        : DEFAULT_CONTROL_SETTINGS.handedness;
    const steeringProfile =
      parsed.steeringProfile === 'precision' ||
      parsed.steeringProfile === 'balanced' ||
      parsed.steeringProfile === 'pro'
        ? parsed.steeringProfile
        : DEFAULT_CONTROL_SETTINGS.steeringProfile;
    return {
      layout,
      handedness,
      scale:
        typeof parsed.scale === 'number'
          ? Math.max(0.85, Math.min(1.25, parsed.scale))
          : DEFAULT_CONTROL_SETTINGS.scale,
      opacity:
        typeof parsed.opacity === 'number'
          ? Math.max(0.45, Math.min(1, parsed.opacity))
          : DEFAULT_CONTROL_SETTINGS.opacity,
      floatingStick:
        typeof parsed.floatingStick === 'boolean'
          ? parsed.floatingStick
          : DEFAULT_CONTROL_SETTINGS.floatingStick,
      smartAssist:
        typeof parsed.smartAssist === 'boolean'
          ? parsed.smartAssist
          : DEFAULT_CONTROL_SETTINGS.smartAssist,
      flickToDash:
        typeof parsed.flickToDash === 'boolean'
          ? parsed.flickToDash
          : DEFAULT_CONTROL_SETTINGS.flickToDash,
      reducedShake:
        typeof parsed.reducedShake === 'boolean'
          ? parsed.reducedShake
          : prefersReducedMotion,
      steeringProfile,
      steeringSensitivity:
        typeof parsed.steeringSensitivity === 'number'
          ? Math.max(0.75, Math.min(1.4, parsed.steeringSensitivity))
          : DEFAULT_CONTROL_SETTINGS.steeringSensitivity,
      deadzone:
        typeof parsed.deadzone === 'number'
          ? Math.max(0.04, Math.min(0.18, parsed.deadzone))
          : DEFAULT_CONTROL_SETTINGS.deadzone,
      cameraRelativeSteering:
        typeof parsed.cameraRelativeSteering === 'boolean'
          ? parsed.cameraRelativeSteering
          : DEFAULT_CONTROL_SETTINGS.cameraRelativeSteering,
      autoPauseOnBlur:
        typeof parsed.autoPauseOnBlur === 'boolean'
          ? parsed.autoPauseOnBlur
          : DEFAULT_CONTROL_SETTINGS.autoPauseOnBlur,
      hapticsEnabled:
        typeof parsed.hapticsEnabled === 'boolean'
          ? parsed.hapticsEnabled
          : DEFAULT_CONTROL_SETTINGS.hapticsEnabled,
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.masterVolume))
          : DEFAULT_CONTROL_SETTINGS.masterVolume,
    };
  } catch {
    return { ...DEFAULT_CONTROL_SETTINGS, reducedShake: prefersReducedMotion };
  }
}

export function saveControlSettings(settings: ControlSettings): void {
  try {
    window.localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DAILY_STREAK_REWARDS = [25, 35, 45, 60, 75, 90, 125] as const;

const DAILY_QUEST_POOL: DailyQuestDef[] = [
  {
    id: 'dq_embers_35',
    title: 'Ember Collector',
    description: 'Collect 35 Embers across your runs today.',
    metric: 'embers',
    target: 35,
    rewardEmbers: 25,
    accentHex: '#FDE047',
  },
  {
    id: 'dq_enemies_6',
    title: 'Spire Sweeper',
    description: 'Crush 6 Spire foes across your runs today.',
    metric: 'enemies',
    target: 6,
    rewardEmbers: 30,
    accentHex: '#FB7185',
  },
  {
    id: 'dq_directives_2',
    title: 'Directive Hunter',
    description: 'Complete 2 Live Spire Directives today.',
    metric: 'directives',
    target: 2,
    rewardEmbers: 35,
    accentHex: '#34D399',
  },
  {
    id: 'dq_floor_12',
    title: 'Zone Climber',
    description: 'Reach Floor 12 or higher in a run today.',
    metric: 'floor',
    target: 12,
    rewardEmbers: 30,
    accentHex: '#38BDF8',
  },
  {
    id: 'dq_combo_6',
    title: 'Fever Pulse',
    description: 'Hit a 6x Ember Combo streak in a run today.',
    metric: 'combo',
    target: 6,
    rewardEmbers: 25,
    accentHex: '#FF6B1A',
  },
  {
    id: 'dq_slams_3',
    title: 'Kinetic Breaker',
    description: 'Land 3 Meteor Slams or Solar Parries today.',
    metric: 'slams_parries',
    target: 3,
    rewardEmbers: 30,
    accentHex: '#F97316',
  },
  {
    id: 'dq_embers_60',
    title: 'Golden Hoard',
    description: 'Collect 60 Embers across your runs today.',
    metric: 'embers',
    target: 60,
    rewardEmbers: 40,
    accentHex: '#FBBF24',
  },
  {
    id: 'dq_enemies_10',
    title: 'Vanguard Purge',
    description: 'Crush 10 Spire foes across your runs today.',
    metric: 'enemies',
    target: 10,
    rewardEmbers: 40,
    accentHex: '#F43F5E',
  },
  {
    id: 'dq_directives_4',
    title: 'Master of Flow',
    description: 'Complete 4 Live Spire Directives today.',
    metric: 'directives',
    target: 4,
    rewardEmbers: 45,
    accentHex: '#22D3EE',
  },
];

export function getDailyQuestsForDate(dateKey: string): DailyQuestDef[] {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const picked: DailyQuestDef[] = [];
  const usedMetrics = new Set<string>();
  let cursor = Math.abs(hash) % DAILY_QUEST_POOL.length;
  for (let step = 0; step < DAILY_QUEST_POOL.length && picked.length < 3; step++) {
    const q = DAILY_QUEST_POOL[(cursor + step * 2) % DAILY_QUEST_POOL.length];
    if (!usedMetrics.has(q.metric)) {
      usedMetrics.add(q.metric);
      picked.push(q);
    }
  }
  return picked;
}

export function getSyncedDailyQuestsState(
  existing: DailyQuestState | undefined,
  todayKey = getTodayDateKey()
): DailyQuestState {
  if (existing && existing.dateKey === todayKey) {
    return {
      dateKey: todayKey,
      progress: { ...(existing.progress ?? {}) },
      completedIds: Array.isArray(existing.completedIds) ? [...existing.completedIds] : [],
    };
  }
  return { dateKey: todayKey, progress: {}, completedIds: [] };
}

export interface SovereignRankInfo {
  rank: number;
  title: string;
  xpInLevel: number;
  xpForNext: number;
  progressPct: number;
}

export function getSovereignRankInfo(totalXp: number): SovereignRankInfo {
  const safeXp = Math.max(0, Math.floor(totalXp || 0));
  let rank = 1;
  let rem = safeXp;
  while (rank < 88) {
    const need = 120 + (rank - 1) * 55;
    if (rem < need) {
      return {
        rank,
        title: getSovereignRankTitle(rank),
        xpInLevel: rem,
        xpForNext: need,
        progressPct: Math.min(100, Math.round((rem / need) * 100)),
      };
    }
    rem -= need;
    rank += 1;
  }
  return {
    rank: 88,
    title: 'Legend of 88',
    xpInLevel: 1,
    xpForNext: 1,
    progressPct: 100,
  };
}

function getSovereignRankTitle(rank: number): string {
  if (rank >= 88) return 'Legend of 88';
  if (rank >= 75) return 'High Regent';
  if (rank >= 55) return 'Apex Sovereign';
  if (rank >= 35) return 'Ascendant Vanguard';
  if (rank >= 22) return 'Warden Breaker';
  if (rank >= 12) return 'Solar Knight';
  if (rank >= 5) return 'Spire Runner';
  return 'Ember Initiate';
}

export interface DailyTributeStatus {
  canClaim: boolean;
  nextStreakDay: number;
  rewardEmbers: number;
  currentStreak: number;
}

export function getDailyTributeStatus(profile: ProfileState): DailyTributeStatus {
  const today = getTodayDateKey();
  const yesterday = getYesterdayDateKey();
  if (profile.lastDailyClaimDate === today) {
    const streak = Math.max(1, profile.dailyStreak || 1);
    const rewardIdx = Math.min(DAILY_STREAK_REWARDS.length - 1, streak - 1);
    return {
      canClaim: false,
      nextStreakDay: streak,
      rewardEmbers: DAILY_STREAK_REWARDS[rewardIdx],
      currentStreak: streak,
    };
  }
  const nextStreakDay =
    profile.lastDailyClaimDate === yesterday ? Math.max(1, (profile.dailyStreak || 0) + 1) : 1;
  const rewardIdx = Math.min(DAILY_STREAK_REWARDS.length - 1, nextStreakDay - 1);
  return {
    canClaim: true,
    nextStreakDay,
    rewardEmbers: DAILY_STREAK_REWARDS[rewardIdx],
    currentStreak: profile.lastDailyClaimDate === yesterday ? profile.dailyStreak || 0 : 0,
  };
}

export function claimDailyTribute(profile: ProfileState): ProfileState | null {
  const status = getDailyTributeStatus(profile);
  if (!status.canClaim) return null;
  const updated: ProfileState = {
    ...profile,
    treasuryEmbers: profile.treasuryEmbers + status.rewardEmbers,
    dailyStreak: status.nextStreakDay,
    lastDailyClaimDate: getTodayDateKey(),
  };
  saveProfile(updated);
  return updated;
}

export function getDefaultProfile(): ProfileState {
  return {
    treasuryEmbers: 40, // Friendly starter treasury so players can explore Armory early
    bestScore: 0,
    highestFloor: 1,
    victories: 0,
    totalRuns: 0,
    totalWispsCrushed: 0,
    totalWardensSlain: 0,
    selectedRealm: 'obsidian_forge',
    selectedClass: 'vanguard',
    unlockedRealms: ['obsidian_forge', 'glacial_spire', 'emerald_sanctum'],
    upgrades: {
      vitality: 0,
      thrusters: 0,
      magnet: 0,
      crucible: 0,
      fortune: 0,
      tether: 0,
      wings: 0,
      aegis: 0,
      chrono: 0,
      combo: 0,
    },
    completedContracts: [],
    dailyBestDate: '',
    dailyBestScore: 0,
    bestStyleRank: 'D',
    accountXp: 0,
    dailyStreak: 0,
    lastDailyClaimDate: '',
    dailyQuests: {
      dateKey: getTodayDateKey(),
      progress: {},
      completedIds: [],
    },
  };
}

export function loadProfile(): ProfileState {
  const defaults = getDefaultProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ProfileState>;
    const validClass = HERO_CLASSES.some((c) => c.id === parsed.selectedClass)
      ? (parsed.selectedClass as HeroClassId)
      : defaults.selectedClass;
    const validRank = STYLE_RANK_ORDER.includes(parsed.bestStyleRank as StyleRank)
      ? (parsed.bestStyleRank as StyleRank)
      : defaults.bestStyleRank;
    return {
      ...defaults,
      ...parsed,
      selectedClass: validClass,
      bestStyleRank: validRank,
      accountXp:
        typeof parsed.accountXp === 'number' && Number.isFinite(parsed.accountXp)
          ? Math.max(0, Math.floor(parsed.accountXp))
          : 0,
      dailyStreak:
        typeof parsed.dailyStreak === 'number' && Number.isFinite(parsed.dailyStreak)
          ? Math.max(0, Math.floor(parsed.dailyStreak))
          : 0,
      lastDailyClaimDate:
        typeof parsed.lastDailyClaimDate === 'string' ? parsed.lastDailyClaimDate : '',
      dailyQuests: getSyncedDailyQuestsState(parsed.dailyQuests),
      unlockedRealms: Array.isArray(parsed.unlockedRealms)
        ? Array.from(new Set([...defaults.unlockedRealms, ...parsed.unlockedRealms]))
        : defaults.unlockedRealms,
      upgrades: {
        ...defaults.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      completedContracts: Array.isArray(parsed.completedContracts)
        ? parsed.completedContracts
        : [],
    };
  } catch {
    return defaults;
  }
}

export function saveProfile(profile: ProfileState): void {
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function exportProfileJson(profile: ProfileState): string {
  return JSON.stringify(
    {
      app: 'Eighty 8th Ascent',
      publisher: 'Vann Family Ventures LLC',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      profile,
    },
    null,
    2
  );
}

export function importProfileJson(rawJson: string): ProfileState | null {
  try {
    const parsed = JSON.parse(rawJson) as { profile?: Partial<ProfileState> } | Partial<ProfileState>;
    const candidate =
      parsed && typeof parsed === 'object' && 'profile' in parsed && parsed.profile
        ? parsed.profile
        : (parsed as Partial<ProfileState>);
    if (!candidate || typeof candidate !== 'object') return null;

    const defaults = getDefaultProfile();
    const validClass = HERO_CLASSES.some((c) => c.id === candidate.selectedClass)
      ? (candidate.selectedClass as HeroClassId)
      : defaults.selectedClass;
    const validRealm = REALMS.some((r) => r.id === candidate.selectedRealm)
      ? (candidate.selectedRealm as RealmId)
      : defaults.selectedRealm;
    const validRank = STYLE_RANK_ORDER.includes(candidate.bestStyleRank as StyleRank)
      ? (candidate.bestStyleRank as StyleRank)
      : defaults.bestStyleRank;

    const sanitizedUpgrades = { ...defaults.upgrades };
    if (candidate.upgrades && typeof candidate.upgrades === 'object') {
      for (const def of META_UPGRADES) {
        const rawLvl = (candidate.upgrades as Record<string, unknown>)[def.id];
        if (typeof rawLvl === 'number' && Number.isFinite(rawLvl)) {
          sanitizedUpgrades[def.id] = Math.max(0, Math.min(def.maxLevel, Math.floor(rawLvl)));
        }
      }
    }

    const validUnlockedRealms = Array.isArray(candidate.unlockedRealms)
      ? Array.from(
          new Set([
            ...defaults.unlockedRealms,
            ...candidate.unlockedRealms.filter((id): id is RealmId =>
              REALMS.some((r) => r.id === id)
            ),
          ])
        )
      : defaults.unlockedRealms;

    const validContracts = Array.isArray(candidate.completedContracts)
      ? Array.from(
          new Set(
            candidate.completedContracts.filter((id): id is string =>
              CONTRACTS.some((c) => c.id === id)
            )
          )
        )
      : [];

    const restored: ProfileState = {
      treasuryEmbers:
        typeof candidate.treasuryEmbers === 'number' && Number.isFinite(candidate.treasuryEmbers)
          ? Math.max(0, Math.floor(candidate.treasuryEmbers))
          : defaults.treasuryEmbers,
      bestScore:
        typeof candidate.bestScore === 'number' && Number.isFinite(candidate.bestScore)
          ? Math.max(0, Math.floor(candidate.bestScore))
          : 0,
      highestFloor:
        typeof candidate.highestFloor === 'number' && Number.isFinite(candidate.highestFloor)
          ? Math.max(1, Math.floor(candidate.highestFloor))
          : 1,
      victories:
        typeof candidate.victories === 'number' && Number.isFinite(candidate.victories)
          ? Math.max(0, Math.floor(candidate.victories))
          : 0,
      totalRuns:
        typeof candidate.totalRuns === 'number' && Number.isFinite(candidate.totalRuns)
          ? Math.max(0, Math.floor(candidate.totalRuns))
          : 0,
      totalWispsCrushed:
        typeof candidate.totalWispsCrushed === 'number' && Number.isFinite(candidate.totalWispsCrushed)
          ? Math.max(0, Math.floor(candidate.totalWispsCrushed))
          : 0,
      totalWardensSlain:
        typeof candidate.totalWardensSlain === 'number' && Number.isFinite(candidate.totalWardensSlain)
          ? Math.max(0, Math.floor(candidate.totalWardensSlain))
          : 0,
      selectedRealm: validUnlockedRealms.includes(validRealm) ? validRealm : defaults.selectedRealm,
      selectedClass: validClass,
      unlockedRealms: validUnlockedRealms,
      upgrades: sanitizedUpgrades,
      completedContracts: validContracts,
      dailyBestDate: typeof candidate.dailyBestDate === 'string' ? candidate.dailyBestDate : '',
      dailyBestScore:
        typeof candidate.dailyBestScore === 'number' && Number.isFinite(candidate.dailyBestScore)
          ? Math.max(0, Math.floor(candidate.dailyBestScore))
          : 0,
      bestStyleRank: validRank,
      accountXp:
        typeof candidate.accountXp === 'number' && Number.isFinite(candidate.accountXp)
          ? Math.max(0, Math.floor(candidate.accountXp))
          : 0,
      dailyStreak:
        typeof candidate.dailyStreak === 'number' && Number.isFinite(candidate.dailyStreak)
          ? Math.max(0, Math.floor(candidate.dailyStreak))
          : 0,
      lastDailyClaimDate:
        typeof candidate.lastDailyClaimDate === 'string' ? candidate.lastDailyClaimDate : '',
      dailyQuests: getSyncedDailyQuestsState(candidate.dailyQuests),
    };

    saveProfile(restored);
    return restored;
  } catch {
    return null;
  }
}

export function resetProfile(): ProfileState {
  const fresh = getDefaultProfile();
  saveProfile(fresh);
  return fresh;
}

export function selectHeroClass(profile: ProfileState, heroClass: HeroClassId): ProfileState {
  const updated: ProfileState = { ...profile, selectedClass: heroClass };
  saveProfile(updated);
  return updated;
}

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = META_UPGRADES.find((u) => u.id === id);
  if (!def) return 9999;
  return def.baseCost + currentLevel * def.costStep;
}

export function getTotalForgeLevel(upgrades: Record<UpgradeId, number>): number {
  return META_UPGRADES.reduce((sum, def) => sum + Math.min(def.maxLevel, upgrades[def.id] ?? 0), 0);
}

export function getMaxPossibleForgeLevel(): number {
  return META_UPGRADES.reduce((sum, def) => sum + def.maxLevel, 0);
}

export function getTotalSpentForgeEmbers(upgrades: Record<UpgradeId, number>): number {
  let spent = 0;
  for (const def of META_UPGRADES) {
    const lvl = Math.min(def.maxLevel, upgrades[def.id] ?? 0);
    for (let i = 0; i < lvl; i++) {
      spent += def.baseCost + i * def.costStep;
    }
  }
  return spent;
}

export function refundAllUpgrades(profile: ProfileState): ProfileState | null {
  const spent = getTotalSpentForgeEmbers(profile.upgrades);
  if (spent <= 0) return null;
  const resetUpgrades: Record<UpgradeId, number> = {
    vitality: 0,
    thrusters: 0,
    magnet: 0,
    crucible: 0,
    fortune: 0,
    tether: 0,
    wings: 0,
    aegis: 0,
    chrono: 0,
    combo: 0,
  };
  const updated: ProfileState = {
    ...profile,
    treasuryEmbers: profile.treasuryEmbers + spent,
    upgrades: resetUpgrades,
  };
  saveProfile(updated);
  return updated;
}

export function purchaseUpgrade(profile: ProfileState, id: UpgradeId): ProfileState | null {
  const def = META_UPGRADES.find((u) => u.id === id);
  if (!def) return null;
  const lvl = profile.upgrades[id] ?? 0;
  if (lvl >= def.maxLevel) return null;
  const cost = getUpgradeCost(id, lvl);
  if (profile.treasuryEmbers < cost) return null;

  const updated: ProfileState = {
    ...profile,
    treasuryEmbers: profile.treasuryEmbers - cost,
    upgrades: {
      ...profile.upgrades,
      [id]: lvl + 1,
    },
  };
  saveProfile(updated);
  return updated;
}

export function unlockOrSelectRealm(profile: ProfileState, realmId: RealmId): ProfileState | null {
  const theme = REALMS.find((r) => r.id === realmId);
  if (!theme) return null;

  if (profile.unlockedRealms.includes(realmId)) {
    const updated: ProfileState = { ...profile, selectedRealm: realmId };
    saveProfile(updated);
    return updated;
  }

  if (profile.treasuryEmbers < theme.unlockCost) return null;

  const updated: ProfileState = {
    ...profile,
    treasuryEmbers: profile.treasuryEmbers - theme.unlockCost,
    unlockedRealms: [...profile.unlockedRealms, realmId],
    selectedRealm: realmId,
  };
  saveProfile(updated);
  return updated;
}

export interface RunSummaryInput {
  mode: GameMode;
  score: number;
  embers: number;
  floor: number;
  enemiesCrushed: number;
  wardensSlain: number;
  slamsLanded: number;
  parriesLanded?: number;
  tethersUsed?: number;
  directivesCompleted?: number;
  maxCombo: number;
  novasUsed: number;
  trialMultiplier: number;
  peakStyleRank: StyleRank;
  won: boolean;
}

export function commitRunToProfile(
  profile: ProfileState,
  summary: RunSummaryInput
): {
  updated: ProfileState;
  completedContracts: ContractDef[];
  completedDailyQuests: DailyQuestDef[];
  totalBanked: number;
  xpEarned: number;
  rankedUpTo: number | null;
  isNewBestScore: boolean;
  isNewRecordFloor: boolean;
} {
  const newlyCompleted: ContractDef[] = [];
  let bonusEmbers = 0;

  for (const contract of CONTRACTS) {
    if (profile.completedContracts.includes(contract.id)) continue;
    let met = false;
    if (contract.metric === 'wisps' && summary.enemiesCrushed >= contract.target) met = true;
    if (contract.metric === 'combo' && summary.maxCombo >= contract.target) met = true;
    if (contract.metric === 'nova' && summary.novasUsed >= contract.target) met = true;
    if (contract.metric === 'floor' && summary.floor >= contract.target) met = true;
    if (contract.metric === 'embers' && summary.embers >= contract.target) met = true;
    if (contract.metric === 'score' && summary.score >= contract.target) met = true;
    if (contract.metric === 'wardens' && summary.wardensSlain >= contract.target) met = true;
    if (contract.metric === 'slams' && summary.slamsLanded >= contract.target) met = true;
    if (contract.metric === 'tethers' && (summary.tethersUsed ?? 0) >= contract.target) met = true;

    if (met) {
      newlyCompleted.push(contract);
      bonusEmbers += contract.rewardEmbers;
    }
  }

  // Update & auto-award rotating Daily Quests
  const todayKey = getTodayDateKey();
  const dailyState = getSyncedDailyQuestsState(profile.dailyQuests, todayKey);
  const todaysQuests = getDailyQuestsForDate(todayKey);
  const completedDailyQuests: DailyQuestDef[] = [];

  for (const q of todaysQuests) {
    if (dailyState.completedIds.includes(q.id)) continue;
    const prev = dailyState.progress[q.id] ?? 0;
    let next = prev;
    if (q.metric === 'embers') next = prev + summary.embers;
    if (q.metric === 'enemies') next = prev + summary.enemiesCrushed;
    if (q.metric === 'directives') next = prev + (summary.directivesCompleted ?? 0);
    if (q.metric === 'slams_parries') next = prev + summary.slamsLanded + (summary.parriesLanded ?? 0);
    if (q.metric === 'floor') next = Math.max(prev, summary.floor);
    if (q.metric === 'combo') next = Math.max(prev, summary.maxCombo);

    dailyState.progress[q.id] = Math.min(q.target, next);
    if (next >= q.target) {
      dailyState.completedIds.push(q.id);
      completedDailyQuests.push(q);
      bonusEmbers += q.rewardEmbers;
    }
  }

  // Sovereign Rank XP & Level-Up Ember Rewards (+20 Embers per Rank Up)
  const prevRankInfo = getSovereignRankInfo(profile.accountXp ?? 0);
  const styleBonusXp = STYLE_RANK_ORDER.indexOf(summary.peakStyleRank) * 25;
  const xpEarned = Math.max(
    25,
    Math.round(
      summary.floor * 16 +
        summary.embers * 2 +
        summary.enemiesCrushed * 12 +
        (summary.directivesCompleted ?? 0) * 45 +
        summary.wardensSlain * 90 +
        styleBonusXp +
        (summary.won ? 240 : 0)
    )
  );
  const nextAccountXp = (profile.accountXp ?? 0) + xpEarned;
  const nextRankInfo = getSovereignRankInfo(nextAccountXp);
  const ranksGained = Math.max(0, nextRankInfo.rank - prevRankInfo.rank);
  const rankedUpTo = ranksGained > 0 ? nextRankInfo.rank : null;
  bonusEmbers += ranksGained * 20;

  const dailyMult = summary.mode === 'daily' ? 1.25 : 1.0;
  const fortuneEmberMult = 1 + (profile.upgrades.fortune ?? 0) * 0.1;
  const masteryEmberMult = getTotalForgeLevel(profile.upgrades) >= 20 ? 1.15 : 1.0;
  const scaledRunEmbers = Math.round(
    summary.embers * Math.max(1, summary.trialMultiplier) * dailyMult * fortuneEmberMult * masteryEmberMult
  );
  const totalBanked = scaledRunEmbers + bonusEmbers + (summary.won ? 20 : 0);

  const prevDailyBest = profile.dailyBestDate === todayKey ? profile.dailyBestScore : 0;
  const isDailyRun = summary.mode === 'daily';
  const nextDailyBest = isDailyRun ? Math.max(prevDailyBest, summary.score) : prevDailyBest;
  const isNewBestScore = isDailyRun
    ? summary.score > prevDailyBest && summary.score > 0
    : summary.score > profile.bestScore && summary.score > 0;
  const isNewRecordFloor = summary.floor > profile.highestFloor && profile.totalRuns > 0;

  const prevRankIdx = STYLE_RANK_ORDER.indexOf(profile.bestStyleRank ?? 'D');
  const nextRankIdx = STYLE_RANK_ORDER.indexOf(summary.peakStyleRank);
  const bestStyleRank = nextRankIdx > prevRankIdx ? summary.peakStyleRank : profile.bestStyleRank ?? 'D';

  const updated: ProfileState = {
    ...profile,
    treasuryEmbers: profile.treasuryEmbers + totalBanked,
    bestScore: Math.max(profile.bestScore, summary.score),
    highestFloor: Math.max(profile.highestFloor, summary.floor),
    victories: profile.victories + (summary.won ? 1 : 0),
    totalRuns: profile.totalRuns + 1,
    totalWispsCrushed: profile.totalWispsCrushed + summary.enemiesCrushed,
    totalWardensSlain: (profile.totalWardensSlain ?? 0) + summary.wardensSlain,
    completedContracts: [
      ...profile.completedContracts,
      ...newlyCompleted.map((c) => c.id),
    ],
    dailyBestDate: isDailyRun ? todayKey : profile.dailyBestDate,
    dailyBestScore: nextDailyBest,
    bestStyleRank,
    accountXp: nextAccountXp,
    dailyQuests: dailyState,
  };

  saveProfile(updated);
  return {
    updated,
    completedContracts: newlyCompleted,
    completedDailyQuests,
    totalBanked,
    xpEarned,
    rankedUpTo,
    isNewBestScore,
    isNewRecordFloor,
  };
}
