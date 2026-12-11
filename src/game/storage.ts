import {
  CONTRACTS,
  ContractDef,
  META_UPGRADES,
  PROFILE_STORAGE_KEY,
  ProfileState,
  REALMS,
  RealmId,
  UpgradeId,
} from './types';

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
    unlockedRealms: ['obsidian_forge', 'glacial_spire', 'emerald_sanctum'],
    upgrades: {
      vitality: 0,
      thrusters: 0,
      magnet: 0,
      crucible: 0,
      fortune: 0,
    },
    completedContracts: [],
  };
}

export function loadProfile(): ProfileState {
  const defaults = getDefaultProfile();
  try {
    const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<ProfileState>;
    return {
      ...defaults,
      ...parsed,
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

export function getUpgradeCost(id: UpgradeId, currentLevel: number): number {
  const def = META_UPGRADES.find((u) => u.id === id);
  if (!def) return 9999;
  return def.baseCost + currentLevel * def.costStep;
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
  score: number;
  embers: number;
  floor: number;
  enemiesCrushed: number;
  wardensSlain: number;
  slamsLanded: number;
  maxCombo: number;
  novasUsed: number;
  trialMultiplier: number;
  won: boolean;
}

export function commitRunToProfile(
  profile: ProfileState,
  summary: RunSummaryInput
): { updated: ProfileState; completedContracts: ContractDef[]; totalBanked: number } {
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

    if (met) {
      newlyCompleted.push(contract);
      bonusEmbers += contract.rewardEmbers;
    }
  }

  const scaledRunEmbers = Math.round(summary.embers * Math.max(1, summary.trialMultiplier));
  const totalBanked = scaledRunEmbers + bonusEmbers + (summary.won ? 20 : 0);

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
  };

  saveProfile(updated);
  return { updated, completedContracts: newlyCompleted, totalBanked };
}
