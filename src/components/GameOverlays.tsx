import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Camera,
  Check,
  Compass,
  Crown,
  Download,
  Flame,
  Gift,
  Globe,
  Hammer,
  Infinity as InfinityIcon,
  Layers,
  Lock,
  Music,
  Play,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  APP_ICON_URL,
  CAMPAIGN_ZONES,
  CameraPreset,
  CONTRACTS,
  FORGE_MASTERY_TIERS,
  GameMode,
  HERO_CLASSES,
  HeroClassId,
  HudSnapshot,
  META_UPGRADES,
  ProfileState,
  REALMS,
  RELICS,
  RealmId,
  RelicId,
  RunGradeSummary,
  StyleRank,
  TrialId,
  TRIALS,
  UpgradeCategory,
  UpgradeId,
} from '../game/types';
import {
  exportProfileJson,
  getDailyQuestsForDate,
  getDailyTributeStatus,
  getMaxPossibleForgeLevel,
  getSovereignRankInfo,
  getSyncedDailyQuestsState,
  getTodayDateKey,
  getTotalForgeLevel,
  getTotalSpentForgeEmbers,
  getUpgradeCost,
} from '../game/storage';
import { TitleLockup } from './TitleLockup';

interface GameOverlaysProps {
  hud: HudSnapshot;
  profile: ProfileState;
  muted: boolean;
  musicEnabled: boolean;
  onStartRun: (mode: GameMode, trial: TrialId, startZone?: number, heroClass?: HeroClassId) => void;
  onSelectHeroClass: (heroClass: HeroClassId) => void;
  onContinueEndless: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnToTitle: () => void;
  onSelectRelic: (id: RelicId) => void;
  onSelectOrUnlockRealm: (realmId: RealmId) => void;
  onPurchaseUpgrade: (id: UpgradeId) => void;
  onRefundUpgrades: () => void;
  onClaimDailyTribute: () => void;
  onImportProfile: (rawJson: string) => boolean;
  onResetProfile: () => void;
  onCycleCamera: () => void;
  onResetOrbit: () => void;
  onCycleRealm: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
}

type TitleDrawer = 'none' | 'features' | 'realms' | 'forge' | 'contracts' | 'legal';

const CAMERA_NAMES: Record<CameraPreset, string> = {
  auto: 'Auto-View Director',
  dynamic: 'Dynamic Follow',
  classic: 'Classic Tower',
  heroic: 'Heroic Low-Angle',
  orbit360: '360° Auto-Orbit',
};

const FEATURE_HIGHLIGHTS = [
  {
    icon: Compass,
    accent: '#38BDF8',
    title: 'Precision Steering, 360° Alignment & Control Studio',
    body: 'Tune Precision, Balanced, or Arcade Pro curves, sensitivity, deadzone, master volume, 360° camera-aligned steering, Simple / Pro Arc / Dock / Zen layouts, Auto-Pause, and full Gamepad support.',
  },
  {
    icon: Swords,
    accent: '#FF6B1A',
    title: 'Curve Dash, Steerable Slam & Apex Air-Control',
    body: 'Bend Solar Dashes mid-flight, steer Meteor Slams onto moving bosses, snap-turn with mid-air counter-steer braking, zip-strike with Kinetic Tether, and glide with velocity-predictive landing rings.',
  },
  {
    icon: Sparkles,
    accent: '#FDE047',
    title: '3 Sovereign Classes & Style Rank (D → 88X)',
    body: 'Play Solar Vanguard, Zephyr Strider, or Chrono Arcanist—each with distinct steering physics—chaining Ember arcs, Parries, Tether Strikes, and Kinetic Synergies up to 88X (2.5x score).',
  },
  {
    icon: Skull,
    accent: '#FB7185',
    title: 'Predictive Wardens & Floor 88 Sovereign',
    body: 'Spire Wardens aim along your predicted trajectory and shift into adaptive counter-stances against your most-used ability—culminating in a 3-phase Final Boss on Floor 88.',
  },
  {
    icon: Calendar,
    accent: '#A855F7',
    title: 'Sovereign Rank 1–88, Daily Streak & Rotating Quests',
    body: 'Earn Sovereign XP every run, claim escalating Daily Ascent Tributes, clear 3 rotating Daily Quests, shatter your 3D Personal Best Beacon Ring mid-climb, and compete on today’s Daily Spire seed.',
  },
  {
    icon: Globe,
    accent: '#10B981',
    title: '5 Realms, 12 Relics & 50 Kingdom Forge Levels',
    body: 'Switch worlds live across 5 PBR realms, draft 12 mythic relics, and forge 10 permanent upgrades (50 levels, 10 Lv-5 Capstones, 5 Mastery Tiers, free Respec) that directly supercharge steering and power.',
  },
];

const GRADE_COLORS: Record<StyleRank, string> = {
  D: '#A1A1AA',
  C: '#94A3B8',
  B: '#34D399',
  A: '#38BDF8',
  S: '#FF6B1A',
  SS: '#FB7185',
  '88X': '#FDE047',
};

function RunGradeCard({
  grade,
  isNewBest,
  mode,
}: {
  grade: RunGradeSummary;
  isNewBest: boolean;
  mode: GameMode;
}) {
  const accent = GRADE_COLORS[grade.overall];
  return (
    <div
      className="mt-4 rounded-xl border bg-[#150e0b] p-3.5"
      style={{ borderColor: `${accent}55` }}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border font-display text-xl font-extrabold"
            style={{
              borderColor: `${accent}70`,
              backgroundColor: '#0c0705',
              color: accent,
            }}
          >
            {grade.overall}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display text-xs sm:text-sm font-bold text-[#FAF5EE]">
                Ascension Mastery Grade
              </span>
              {isNewBest && (
                <span className="font-mono-num text-[10px] font-bold text-[#FDE047]">
                  {mode === 'daily' ? 'NEW DAILY BEST' : 'NEW RECORD'}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-[#FAF5EE]/65 truncate">{grade.headline}</p>
          </div>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2 border-t border-white/10 pt-2.5 text-center">
        {[
          { label: 'Speed', val: grade.speedGrade },
          { label: 'Style', val: grade.styleGrade },
          { label: 'Flow', val: grade.flowGrade },
          { label: 'Combat', val: grade.executionGrade },
        ].map((item) => (
          <div key={item.label}>
            <div className="text-[10px] text-[#FAF5EE]/50">{item.label}</div>
            <div
              className="mt-0.5 font-display text-sm font-bold"
              style={{ color: GRADE_COLORS[item.val] }}
            >
              {item.val}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-center gap-3 text-[10px] font-mono-num text-[#FAF5EE]/60">
        <span>Peak Style {grade.peakStyleRank}</span>
        <span>·</span>
        <span>Parries {grade.parriesLanded}</span>
        <span>·</span>
        <span>Grazes {grade.grazeCount}</span>
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function RunProgressionSection({
  hud,
  profile,
  onPurchaseUpgrade,
  accentGold,
}: {
  hud: HudSnapshot;
  profile: ProfileState;
  onPurchaseUpgrade: (id: UpgradeId) => void;
  accentGold?: boolean;
}) {
  const rankInfo = getSovereignRankInfo(profile.accountXp ?? 0);
  const nonMaxedUpgrades = META_UPGRADES.map((u) => {
    const level = profile.upgrades[u.id] ?? 0;
    return { def: u, level, cost: getUpgradeCost(u.id, level) };
  })
    .filter((entry) => entry.level < entry.def.maxLevel)
    .sort((a, b) => a.cost - b.cost);

  const quickForge = nonMaxedUpgrades.find((u) => profile.treasuryEmbers >= u.cost) ?? null;
  const nextGoal = quickForge ? null : (nonMaxedUpgrades[0] ?? null);

  return (
    <div className="mt-3.5 flex flex-col gap-2.5">
      {/* Banked Treasury + Record Floor + Newly Completed Quests/Bounties */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm ${
          accentGold
            ? 'border-[#FDE047]/25 bg-[#1b1209]'
            : 'border-white/12 bg-[#160f0c]'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[#FAF5EE]/80 truncate">Banked to Treasury</span>
            {hud.isNewRecordFloor && (
              <span className="font-mono-num text-[10px] font-bold text-[#FDE047] shrink-0">
                NEW FLOOR RECORD
              </span>
            )}
          </div>
          <span className="font-mono-num font-bold text-[#FDE047] shrink-0">
            +{hud.runBankedEmbers} Embers
          </span>
        </div>

        {/* Sovereign Rank XP Bar */}
        <div className="mt-2 border-t border-white/10 pt-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#FAF5EE]/90">
              Rank <span className="font-mono-num text-[#FDE047]">{rankInfo.rank}</span> ·{' '}
              <span className="text-[#FAF5EE]/65">{rankInfo.title}</span>
            </span>
            <span className="font-mono-num font-semibold text-[#38BDF8]">
              +{hud.runXpEarned} XP
              {hud.runRankedUpTo !== null && (
                <span className="ml-1.5 text-[#FDE047]">
                  RANK UP LV {hud.runRankedUpTo} (+20)
                </span>
              )}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${rankInfo.progressPct}%`,
                background:
                  hud.runRankedUpTo !== null
                    ? 'linear-gradient(90deg, #FDE047, #FF6B1A)'
                    : 'linear-gradient(90deg, #38BDF8, #FDE047)',
              }}
            />
          </div>
        </div>

        {/* Newly Completed Daily Quests & Lifetime Bounties */}
        {(hud.newlyCompletedDailyQuests.length > 0 || hud.newlyCompletedContracts.length > 0) && (
          <div className="mt-2 border-t border-white/10 pt-2 flex flex-col gap-1">
            {hud.newlyCompletedDailyQuests.map((q) => (
              <div
                key={`dq-${q.id}`}
                className="flex items-center justify-between text-xs text-[#38BDF8]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 shrink-0" />
                  Daily Quest: {q.title}
                </span>
                <span className="font-mono-num font-semibold">+{q.rewardEmbers}</span>
              </div>
            ))}
            {hud.newlyCompletedContracts.map((c) => (
              <div
                key={`ct-${c.id}`}
                className="flex items-center justify-between text-xs text-[#34D399]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5 shrink-0" />
                  Bounty: {c.title}
                </span>
                <span className="font-mono-num font-semibold">+{c.rewardEmbers}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Instant 1-Click Quick-Forge Upgrade Loop (or Next Upgrade Momentum Bar) */}
      {quickForge ? (
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-[#FBBF24]/35 bg-[#1d130a] px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FDE047]">
              <Hammer className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Quick-Forge Ready · {quickForge.def.name} Lv {quickForge.level + 1}
              </span>
            </div>
            <div className="text-[11px] text-[#FAF5EE]/65 truncate">
              {quickForge.def.effectPerLevel} · Treasury {profile.treasuryEmbers} Embers
            </div>
          </div>
          <button
            type="button"
            onClick={() => onPurchaseUpgrade(quickForge.def.id)}
            className="shrink-0 h-8 rounded-lg bg-[#FF6B1A] px-3 font-mono-num text-xs font-bold text-white hover:brightness-110 active:scale-[0.98] cursor-pointer"
          >
            Forge -{quickForge.cost}
          </button>
        </div>
      ) : nextGoal ? (
        <div className="rounded-xl border border-white/10 bg-[#140d0a] px-3.5 py-2">
          <div className="flex items-center justify-between text-[11px] text-[#FAF5EE]/70">
            <span>
              Next Forge: <strong className="text-[#FAF5EE]">{nextGoal.def.name}</strong> Lv{' '}
              {nextGoal.level + 1}
            </span>
            <span className="font-mono-num text-[#FDE047]">
              {Math.max(0, nextGoal.cost - profile.treasuryEmbers)} Embers away
            </span>
          </div>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#FF6B1A]"
              style={{
                width: `${Math.min(100, Math.round((profile.treasuryEmbers / Math.max(1, nextGoal.cost)) * 100))}%`,
              }}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function AppIconImage({ sizeClass }: { sizeClass: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${sizeClass} flex items-center justify-center rounded-2xl border border-[#FBBF24]/45 bg-gradient-to-br from-[#2a150a] via-[#120906] to-[#0a1324] font-display font-bold text-[#FDE047] shadow-lg`}
      >
        88
      </div>
    );
  }

  return (
    <img
      src={APP_ICON_URL}
      alt="Eighty 8th Ascent official app icon"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-2xl border border-[#FBBF24]/45 object-cover shadow-xl`}
    />
  );
}

export const GameOverlays: React.FC<GameOverlaysProps> = ({
  hud,
  profile,
  muted,
  musicEnabled,
  onStartRun,
  onSelectHeroClass,
  onContinueEndless,
  onResume,
  onRestart,
  onReturnToTitle,
  onSelectRelic,
  onSelectOrUnlockRealm,
  onPurchaseUpgrade,
  onRefundUpgrades,
  onClaimDailyTribute,
  onImportProfile,
  onResetProfile,
  onCycleCamera,
  onResetOrbit,
  onCycleRealm,
  onToggleMute,
  onToggleMusic,
}) => {
  const [selectedMode, setSelectedMode] = useState<GameMode>('campaign');
  const [selectedTrial, setSelectedTrial] = useState<TrialId>('standard');
  const [selectedZone, setSelectedZone] = useState<number>(1);
  const [drawer, setDrawer] = useState<TitleDrawer>('none');
  const [forgeCategory, setForgeCategory] = useState<'all' | UpgradeCategory>('all');
  const [confirmRespec, setConfirmRespec] = useState(false);
  const [confirmResetSave, setConfirmResetSave] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const todayKey = getTodayDateKey();
  const todayDailyBest = profile.dailyBestDate === todayKey ? profile.dailyBestScore : 0;
  const activeClassDef =
    HERO_CLASSES.find((c) => c.id === profile.selectedClass) ?? HERO_CLASSES[0];
  const unlockedZones = CAMPAIGN_ZONES.filter((z) => profile.highestFloor >= z.floorStart);
  const totalForgeLevel = getTotalForgeLevel(profile.upgrades);
  const maxForgeLevel = getMaxPossibleForgeLevel();
  const totalSpentForgeEmbers = getTotalSpentForgeEmbers(profile.upgrades);
  const currentMasteryTier = [...FORGE_MASTERY_TIERS]
    .reverse()
    .find((t) => totalForgeLevel >= t.levelRequired);
  const rankInfo = getSovereignRankInfo(profile.accountXp ?? 0);
  const dailyTribute = getDailyTributeStatus(profile);
  const dailyQuestState = getSyncedDailyQuestsState(profile.dailyQuests);
  const todaysDailyQuests = getDailyQuestsForDate(dailyQuestState.dateKey);
  const dailyQuestsDoneCount = dailyQuestState.completedIds.length;

  const handleExportSave = () => {
    const json = exportProfileJson(profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eighty-8th-ascent-save-${getTodayDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setSaveNotice('Save backup downloaded.');
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportProfile(String(reader.result ?? ''));
      setSaveNotice(ok ? 'Save profile restored successfully!' : 'Invalid save file format.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Close drawer on Escape, or launch match on Enter from Title Screen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (drawer !== 'none') {
        if (e.code === 'Escape') {
          e.preventDefault();
          setDrawer('none');
        }
        return;
      }
      if (hud.phase === 'title' && e.code === 'Enter' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'A' && tag !== 'INPUT') {
          e.preventDefault();
          onStartRun(
            selectedMode,
            selectedTrial,
            selectedMode === 'campaign' ? selectedZone : 1,
            profile.selectedClass
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawer, hud.phase, onStartRun, profile.selectedClass, selectedMode, selectedTrial, selectedZone]);

  const activeRealm = REALMS.find((r) => r.id === profile.selectedRealm) ?? REALMS[0];

  const canAffordAnyUpgrade = META_UPGRADES.some((u) => {
    const lvl = profile.upgrades[u.id] ?? 0;
    return lvl < u.maxLevel && profile.treasuryEmbers >= getUpgradeCost(u.id, lvl);
  });

  // ---------------------------------------------------------------------------
  // SHARED MODAL RENDERER FOR FEATURES / LEGAL (Accessible from Title & Pause)
  // ---------------------------------------------------------------------------
  const renderSharedDrawer = () => {
    if (drawer === 'features') {
      return (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="animate-modal-enter flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0e0907] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-3.5">
                <AppIconImage sizeClass="h-12 w-12 shrink-0" />
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#FAF5EE]">
                    Eighty 8th Ascent · Features & Capabilities
                  </h2>
                  <p className="mt-0.5 text-xs text-[#FAF5EE]/60">
                    Next-level 3D HD vertical roguelite crafted for Vann Family Ventures LLC
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="Close features screen"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 text-[#FAF5EE]/75 hover:border-white/30 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 flex flex-col gap-5">
              {/* Official App Icon Showcase Banner */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-white/12 bg-[#160f0c] p-4">
                <div className="flex items-center gap-4">
                  <AppIconImage sizeClass="h-20 w-20 shrink-0" />
                  <div>
                    <div className="font-display text-base font-bold text-[#FAF5EE]">
                      Official Eighty 8th Ascent App Icon
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#FAF5EE]/70 max-w-md">
                      Sculpted volcanic obsidian spire crowned by the radiant golden 88 emblem, wired directly as the browser & home-screen icon.
                    </p>
                  </div>
                </div>
                <a
                  href={APP_ICON_URL}
                  download="eighty-8th-ascent-icon.jpg"
                  className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[#FBBF24]/45 bg-[#29170a] px-4 text-xs font-semibold text-[#FDE047] transition-colors hover:bg-[#3a200e] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Save Icon</span>
                </a>
              </div>

              {/* 6-Card Feature Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {FEATURE_HIGHLIGHTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="rounded-xl border border-white/10 bg-[#150e0b] p-4"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 shrink-0" style={{ color: item.accent }} />
                        <h3 className="font-display text-sm font-bold text-[#FAF5EE]">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-[#FAF5EE]/70">
                        {item.body}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Action Footer Inside Features Screen */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-white/10 pt-4">
                <span className="text-[11px] text-[#FAF5EE]/50">
                  © 2026 Vann Family Ventures LLC. All rights reserved.
                </span>
                <div className="flex items-center gap-2">
                  {hud.phase === 'title' && (
                    <>
                      <button
                        type="button"
                        onClick={() => setDrawer('realms')}
                        className="h-9 rounded-lg border border-white/15 bg-[#160f0c] px-3 text-xs font-semibold text-[#FAF5EE] hover:border-white/30 cursor-pointer"
                      >
                        Explore Realms
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDrawer('none');
                          onStartRun(
                            selectedMode,
                            selectedTrial,
                            selectedMode === 'campaign' ? selectedZone : 1,
                            profile.selectedClass
                          );
                        }}
                        className="h-9 rounded-lg bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] px-4 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
                      >
                        Play Now
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (drawer === 'legal') {
      return (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="animate-modal-enter w-full max-w-lg rounded-2xl border border-white/15 bg-[#0e0907] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-2.5">
                <Shield className="h-4 w-4 text-[#FBBF24]" />
                <h2 className="font-display text-lg font-bold text-[#FAF5EE]">
                  Legal Notice & Terms
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDrawer('none')}
                aria-label="Close legal notice"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 text-[#FAF5EE]/75 hover:border-white/30 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-xs leading-relaxed text-[#FAF5EE]/75">
              <p className="font-semibold text-[#FAF5EE]">
                © 2026 Vann Family Ventures LLC. All rights reserved.
              </p>
              <p>
                <strong>Eighty 8th Ascent</strong>, including its visual design, 3D realm architecture, emblem iconography, procedural sound synthesis, and interactive game systems, is proprietary intellectual property of <strong>Vann Family Ventures LLC</strong>.
              </p>
              <p>
                <strong>Privacy & Data Storage:</strong> Game progress, Royal Treasury Embers, unlocked 3D realms, Kingdom Forge upgrades, and Bounty records are stored locally in your browser via localStorage. No personal data is sold or transmitted to third parties.
              </p>
              <p>
                <strong>Use License:</strong> Provided for personal, non-commercial entertainment. Unauthorized redistribution, reverse engineering, or commercial repackaging without written consent from Vann Family Ventures LLC is prohibited.
              </p>

              {/* Save Data Backup, Restore & Safe Reset */}
              <div className="mt-1 rounded-xl border border-white/10 bg-[#150e0b] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold text-[#FAF5EE]">
                    Local Save Data Backup & Recovery
                  </span>
                  <span className="font-mono-num text-[10px] text-[#FAF5EE]/50">
                    Forge Lv {totalForgeLevel}/{maxForgeLevel}
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportSave}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-[#1e1511] px-3 text-[11px] font-semibold text-[#FAF5EE] hover:border-[#FDE047]/50 hover:text-[#FDE047] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-[#1e1511] px-3 text-[11px] font-semibold text-[#7DD3FC] hover:border-[#38BDF8]/60 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Import JSON</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFileChange}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmResetSave) {
                        setConfirmResetSave(true);
                        return;
                      }
                      onResetProfile();
                      setConfirmResetSave(false);
                      setSaveNotice('Progress reset to fresh starter treasury.');
                    }}
                    onMouseLeave={() => setConfirmResetSave(false)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[11px] font-semibold cursor-pointer ${
                      confirmResetSave
                        ? 'border-[#FB7185] bg-[#3a1019] text-[#FFE4E6]'
                        : 'border-white/12 bg-[#1e1511] text-[#FDA4AF] hover:border-[#FB7185]/50'
                    }`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{confirmResetSave ? 'Click Again to Wipe' : 'Reset Save'}</span>
                  </button>
                </div>
                {saveNotice && (
                  <div className="mt-2 text-[11px] font-medium text-[#34D399]">{saveNotice}</div>
                )}
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setConfirmResetSave(false);
                  setSaveNotice(null);
                  setDrawer('none');
                }}
                className="h-9 rounded-lg border border-white/15 bg-[#160f0c] px-4 text-xs font-semibold text-[#FAF5EE] hover:border-white/35 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  // ---------------------------------------------------------------------------
  // 1. TITLE SCREEN OVER LIVE 360°-DRAGGABLE 3D ROTATING SPIRE
  // ---------------------------------------------------------------------------
  if (hud.phase === 'title') {
    return (
      <div className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none select-none">
        {/* Directional scrim so live 3D tower shines cleanly on the right & stays draggable */}
        <div
          className="absolute inset-0 -z-10"
          style={{
            background:
              'linear-gradient(96deg, rgba(8,5,4,0.92) 0%, rgba(8,5,4,0.68) 42%, rgba(8,5,4,0.14) 74%, rgba(8,5,4,0) 100%)',
          }}
        />

        {/* Top Bar: Quiet Realm, Sovereign Rank, Streak, Treasury & Sound Controls */}
        <div className="flex shrink-0 items-center justify-between px-4 pt-2.5 pb-1 sm:px-7 sm:pt-3.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm text-[#FAF5EE]/75 font-medium">
            <span>{activeRealm.name}</span>
            <span className="text-white/25">·</span>
            <span className="font-mono-num text-[#38BDF8]">
              Rank {rankInfo.rank}
            </span>
            <span className="hidden sm:inline text-[#FAF5EE]/60">{rankInfo.title}</span>
            {dailyTribute.currentStreak > 0 && (
              <>
                <span className="text-white/25">·</span>
                <span className="inline-flex items-center gap-1 font-mono-num text-[#FF7B29]">
                  <Flame className="h-3.5 w-3.5" />
                  Day {dailyTribute.currentStreak}
                </span>
              </>
            )}
            <span className="text-white/25">·</span>
            <span className="font-mono-num text-[#FDE047]">
              {profile.treasuryEmbers} Embers
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={onResetOrbit}
              title="Reset 360° Spire Camera"
              className="hidden sm:flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-[#0d0806]/90 px-3 text-xs font-medium text-[#FAF5EE]/85 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>360° Drag Ready</span>
            </button>
            <button
              type="button"
              onClick={onToggleMusic}
              title={musicEnabled ? 'Disable Spire music pulse' : 'Enable Spire music pulse'}
              aria-label={musicEnabled ? 'Disable Spire music pulse' : 'Enable Spire music pulse'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border bg-[#0d0806]/90 transition-colors hover:border-white/35 cursor-pointer ${
                musicEnabled && !muted
                  ? 'border-[#FBBF24]/40 text-[#FDE047]'
                  : 'border-white/15 text-[#FAF5EE]/45'
              }`}
            >
              <Music className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#0d0806]/90 text-[#FAF5EE]/85 transition-colors hover:border-white/35 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Main Left Hero Stage (Compact & scroll-safe so Start CTA is always visible above the fold) */}
        <div className="min-h-0 flex-1 flex items-center px-4 py-1.5 sm:px-7 md:px-12">
          <div className="pointer-events-auto max-h-full w-full max-w-[468px] overflow-y-auto pr-1 flex flex-col gap-2 sm:gap-2.5">
            {/* Official App Icon + Bespoke SVG Wordmark */}
            <div className="flex items-center gap-3">
              <AppIconImage sizeClass="h-12 w-12 sm:h-14 sm:w-14 shrink-0" />
              <TitleLockup className="w-[195px] sm:w-[255px] h-auto" />
            </div>

            <div className="flex flex-col gap-1">
              <p className="text-xs sm:text-[13px] leading-snug text-[#FAF5EE]/78 max-w-[440px]">
                Climb 88 floors across 8 mutator zones with SpireDirector pacing, Solar Parry counters, adaptive Wardens, and the Floor 88 Sovereign boss.
              </p>

              {/* Quiet Unboxed Personal Stats */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-mono-num text-[#FAF5EE]/68">
                <span>Best {profile.bestScore.toLocaleString()}</span>
                <span className="text-white/25">·</span>
                <span>Floor {profile.highestFloor}</span>
                <span className="text-white/25">·</span>
                <span>
                  Style{' '}
                  <strong style={{ color: GRADE_COLORS[profile.bestStyleRank ?? 'D'] }}>
                    {profile.bestStyleRank ?? 'D'}
                  </strong>
                </span>
                <span className="text-white/25">·</span>
                <span>Crowns {profile.victories}</span>
              </div>
            </div>

            {/* Daily Ascent Streak Tribute (compact 1-row claim bar when ready) */}
            {dailyTribute.canClaim && (
              <button
                type="button"
                onClick={onClaimDailyTribute}
                className="flex h-9 w-full shrink-0 items-center justify-between gap-2 rounded-xl border border-[#FDE047]/45 bg-[#24160a]/95 px-3 text-xs font-semibold text-[#FEF08A] transition-colors hover:border-[#FDE047] hover:bg-[#2f1d0d] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Gift className="h-3.5 w-3.5 text-[#FDE047] shrink-0" />
                  <span className="truncate">
                    Claim Day {dailyTribute.nextStreakDay} Ascent Tribute
                  </span>
                </span>
                <span className="font-mono-num font-bold text-[#FDE047] shrink-0">
                  +{dailyTribute.rewardEmbers} Embers
                </span>
              </button>
            )}

            {/* Primary CTA placed prominently so starting a climb is effortless */}
            <button
              type="button"
              onClick={() =>
                onStartRun(
                  selectedMode,
                  selectedTrial,
                  selectedMode === 'campaign' ? selectedZone : 1,
                  profile.selectedClass
                )
              }
              className="flex h-11 sm:h-12 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] px-5 text-sm sm:text-base font-bold text-white shadow-lg transition-transform hover:brightness-110 active:scale-[0.99] cursor-pointer whitespace-nowrap"
            >
              <Play className="h-4 w-4 sm:h-5 sm:w-5 fill-current" />
              <span>
                {selectedMode === 'daily'
                  ? 'Launch Daily Spire'
                  : selectedMode === 'endless'
                    ? 'Enter Endless Spire'
                    : selectedZone > 1
                      ? `Warp to Zone ${selectedZone} Climb`
                      : 'Start Campaign Climb'}
              </span>
            </button>

            {/* 3-Way Mode Selector: Campaign / Daily Spire / Endless */}
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/12 bg-[#0d0806]/92 p-1">
              <button
                type="button"
                onClick={() => setSelectedMode('campaign')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedMode === 'campaign'
                    ? 'bg-[#2a170d] text-[#FDE047] border border-[#FF6B1A]/50'
                    : 'text-[#FAF5EE]/65 hover:text-[#FAF5EE]'
                }`}
              >
                <Crown className="h-3.5 w-3.5" />
                <span>Campaign</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedMode('daily')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedMode === 'daily'
                    ? 'bg-[#0c2130] text-[#7DD3FC] border border-[#38BDF8]/55'
                    : 'text-[#FAF5EE]/65 hover:text-[#FAF5EE]'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Daily Spire</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedMode('endless')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  selectedMode === 'endless'
                    ? 'bg-[#2a170d] text-[#FDE047] border border-[#FF6B1A]/50'
                    : 'text-[#FAF5EE]/65 hover:text-[#FAF5EE]'
                }`}
              >
                <InfinityIcon className="h-3.5 w-3.5" />
                <span>Endless</span>
              </button>
            </div>

            {/* Sovereign Hero Class Selector */}
            <div className="rounded-xl border border-white/10 bg-[#0d0806]/90 p-1">
              <div className="grid grid-cols-3 gap-1">
                {HERO_CLASSES.map((cls) => {
                  const active = profile.selectedClass === cls.id;
                  return (
                    <button
                      key={cls.id}
                      type="button"
                      onClick={() => onSelectHeroClass(cls.id)}
                      className={`flex flex-col items-center justify-center rounded-lg px-2 py-1 text-center transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#21140d] border text-[#FAF5EE]'
                          : 'border border-transparent text-[#FAF5EE]/60 hover:text-[#FAF5EE]'
                      }`}
                      style={{
                        borderColor: active ? `${cls.accentHex}88` : undefined,
                      }}
                    >
                      <span
                        className="text-[11px] font-bold whitespace-nowrap"
                        style={{ color: active ? cls.accentHex : undefined }}
                      >
                        {cls.shortName}
                      </span>
                      <span className="text-[10px] text-[#FAF5EE]/50 whitespace-nowrap">
                        {cls.role}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-1 px-1.5 text-[10px] sm:text-[11px] text-[#FAF5EE]/70 truncate">
                <span className="font-semibold" style={{ color: activeClassDef.accentHex }}>
                  {activeClassDef.name}:
                </span>{' '}
                {activeClassDef.perkSummary}
              </div>
            </div>

            {/* Daily Seed Summary OR Strategic Trial + Waystone Selector */}
            {selectedMode === 'daily' ? (
              <div className="flex items-center justify-between rounded-xl border border-[#38BDF8]/35 bg-[#0a1824]/92 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-semibold text-[#BAE6FD]">
                    Daily Seed · {todayKey}
                  </div>
                  <div className="mt-0.5 text-[10px] sm:text-[11px] text-[#FAF5EE]/65 truncate">
                    Deterministic layout · Solar Blitz · +25% Embers
                  </div>
                </div>
                <div className="text-right shrink-0 pl-2">
                  <div className="text-[10px] text-[#FAF5EE]/50">Today&apos;s Best</div>
                  <div className="font-mono-num text-xs sm:text-sm font-bold text-[#FDE047]">
                    {todayDailyBest.toLocaleString()}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-[#0d0806]/90 p-1">
                  {TRIALS.map((trialDef) => {
                    const active = selectedTrial === trialDef.id;
                    return (
                      <button
                        key={trialDef.id}
                        type="button"
                        onClick={() => setSelectedTrial(trialDef.id)}
                        title={trialDef.tagline}
                        className={`flex flex-col items-center justify-center rounded-lg px-2 py-1 text-center transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#21130b] border border-white/25 text-[#FAF5EE]'
                            : 'text-[#FAF5EE]/60 hover:text-[#FAF5EE]'
                        }`}
                      >
                        <span className="text-[11px] font-semibold whitespace-nowrap">
                          {trialDef.name.replace(' Ascent', '')}
                        </span>
                        <span
                          className="font-mono-num text-[10px]"
                          style={{ color: active ? trialDef.accentHex : 'rgba(250,245,238,0.45)' }}
                        >
                          {trialDef.rewardLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Unlocked Zone Waystone Fast-Warp (Campaign only, once Zone 2+ unlocked) */}
                {selectedMode === 'campaign' && unlockedZones.length > 1 && (
                  <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-[#0d0806]/90 px-2 py-1">
                    <span className="text-[10px] font-semibold text-[#FAF5EE]/55 shrink-0 px-1">
                      Waystone
                    </span>
                    {unlockedZones.map((z) => {
                      const active = selectedZone === z.zone;
                      return (
                        <button
                          key={z.zone}
                          type="button"
                          onClick={() => setSelectedZone(z.zone)}
                          className={`rounded-lg px-2 py-0.5 font-mono-num text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-[#29170b] text-[#FDE047] border border-[#FBBF24]/50'
                              : 'text-[#FAF5EE]/65 hover:text-white border border-transparent'
                          }`}
                        >
                          {z.zone === 1 ? 'F1 Full' : `Z${z.zone} · F${z.floorStart}`}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Secondary Functional Panels: Features, Realms, Forge, Bounties */}
            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => setDrawer('features')}
                className="flex h-9 items-center justify-center gap-1 rounded-xl border border-[#38BDF8]/35 bg-[#0c1822]/92 px-2 text-[11px] sm:text-xs font-semibold text-[#BAE6FD] transition-colors hover:border-[#38BDF8]/70 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
                <span>Features</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawer('realms')}
                className="flex h-9 items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#0d0806]/92 px-2 text-[11px] sm:text-xs font-medium text-[#FAF5EE]/90 transition-colors hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Globe className="h-3.5 w-3.5 shrink-0" style={{ color: activeRealm.accentHex }} />
                <span>Realms</span>
              </button>

              <button
                type="button"
                onClick={() => setDrawer('forge')}
                className="flex h-9 items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#0d0806]/92 px-2 text-[11px] sm:text-xs font-medium text-[#FAF5EE]/90 transition-colors hover:border-[#FDE047]/45 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Hammer className="h-3.5 w-3.5 text-[#FBBF24] shrink-0" />
                <span>Forge</span>
                {canAffordAnyUpgrade && (
                  <span className="font-mono-num text-[10px] font-bold text-[#FDE047]">+</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setDrawer('contracts')}
                className="flex h-9 items-center justify-center gap-1 rounded-xl border border-white/12 bg-[#0d0806]/92 px-2 text-[11px] sm:text-xs font-medium text-[#FAF5EE]/90 transition-colors hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <ScrollText className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
                <span>
                  Bounties{' '}
                  <span className="font-mono-num text-[10px] text-[#FAF5EE]/55">
                    {profile.completedContracts.length}/{CONTRACTS.length}
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Controls Hint + Vann Family Ventures LLC Legal Footer */}
        <footer className="flex shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-t border-white/10 bg-[#080504]/88 px-4 py-2 sm:px-7 text-[11px] text-[#FAF5EE]/55">
          <div className="truncate">
            Move Stick/A-D · Jump/Hold Glide Space · Dash/Snap Shift · Parry/Slam S · Nova/Chrono Q/C · Gamepad Ready
          </div>
          <div className="pointer-events-auto flex items-center gap-2 shrink-0 text-[#FAF5EE]/70">
            <span>© 2026 Vann Family Ventures LLC. All rights reserved.</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <button
              type="button"
              onClick={() => setDrawer('legal')}
              className="underline decoration-white/30 underline-offset-2 transition-colors hover:text-[#FDE047] cursor-pointer"
            >
              Legal & Terms
            </button>
          </div>
        </footer>

        {/* Shared Features & Legal Modals */}
        {renderSharedDrawer()}

        {/* ------------------------------------------------------------------- */}
        {/* TITLE DRAWER MODALS: REALMS / KINGDOM FORGE / CONTRACTS             */}
        {/* ------------------------------------------------------------------- */}
        {(drawer === 'realms' || drawer === 'forge' || drawer === 'contracts') && (
          <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
            <div className="animate-modal-enter flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0e0907] shadow-2xl">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <div>
                  <h2 className="font-display text-lg sm:text-xl font-bold text-[#FAF5EE]">
                    {drawer === 'realms'
                      ? 'Select 3D Realm'
                      : drawer === 'forge'
                        ? 'Kingdom Forge Armory'
                        : 'Royal Bounties & Mastery'}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#FAF5EE]/60">
                    {drawer === 'realms'
                      ? 'Transform the 3D tower architecture, lighting, and atmosphere instantly.'
                      : drawer === 'forge'
                        ? 'Permanent upgrades carry across every Campaign and Endless ascent.'
                        : 'Complete run milestones to earn bonus Treasury Embers.'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-sm font-mono-num font-semibold text-[#FDE047]">
                    <Flame className="h-4 w-4 text-[#FF6B1A]" />
                    <span>{profile.treasuryEmbers}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawer('none')}
                    aria-label="Close panel"
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 text-[#FAF5EE]/75 hover:border-white/30 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Content */}
              <div className="overflow-y-auto p-5">
                {drawer === 'realms' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {REALMS.map((realm) => {
                      const unlocked = profile.unlockedRealms.includes(realm.id);
                      const isSelected = profile.selectedRealm === realm.id;
                      const canAfford = profile.treasuryEmbers >= realm.unlockCost;

                      return (
                        <div
                          key={realm.id}
                          className="flex flex-col justify-between overflow-hidden rounded-xl border bg-[#150e0b] p-4 transition-colors"
                          style={{
                            borderColor: isSelected
                              ? realm.accentHex
                              : 'rgba(255,255,255,0.1)',
                          }}
                        >
                          <div>
                            <div
                              className="mb-3 h-10 w-full rounded-lg border border-white/10"
                              style={{
                                background: `linear-gradient(120deg, ${realm.stoneBase} 0%, ${realm.accentHex}55 55%, ${realm.secondaryHex}66 100%)`,
                              }}
                            />
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-display text-base font-bold text-[#FAF5EE]">
                                {realm.name}
                              </h3>
                              {isSelected && (
                                <span
                                  className="text-xs font-semibold"
                                  style={{ color: realm.accentHex }}
                                >
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-[#FAF5EE]/65">
                              {realm.tagline}
                            </p>
                          </div>

                          <div className="mt-4">
                            {unlocked ? (
                              <button
                                type="button"
                                onClick={() => onSelectOrUnlockRealm(realm.id)}
                                disabled={isSelected}
                                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-[#FAF5EE] transition-colors hover:bg-white/12 disabled:opacity-50 cursor-pointer"
                              >
                                {isSelected ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Equipped</span>
                                  </>
                                ) : (
                                  <span>Preview & Equip</span>
                                )}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onSelectOrUnlockRealm(realm.id)}
                                disabled={!canAfford}
                                className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[#2a190d] border border-[#FF6B1A]/45 text-xs font-semibold text-[#FDE047] transition-colors hover:bg-[#3b2210] disabled:opacity-45 cursor-pointer"
                              >
                                <Lock className="h-3.5 w-3.5" />
                                <span className="font-mono-num">
                                  Unlock · {realm.unlockCost} Embers
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {drawer === 'forge' && (
                  <div className="flex flex-col gap-4">
                    {/* Forge Mastery Progression Header + Free 2-Step Respec */}
                    <div className="rounded-xl border border-[#FBBF24]/25 bg-[#160e0a] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <Crown className="h-4 w-4 text-[#FDE047]" />
                            <span className="font-display text-sm font-bold text-[#FAF5EE]">
                              {currentMasteryTier ? currentMasteryTier.title : 'Initiate Forgesmith'}
                            </span>
                            <span className="font-mono-num text-xs font-semibold text-[#FDE047]">
                              Forge Lv {totalForgeLevel}/{maxForgeLevel}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#FAF5EE]/60">
                            Upgrade any gear to Lv 5 to awaken its Capstone Power & unlock global Mastery Tiers.
                          </p>
                        </div>

                        {totalSpentForgeEmbers > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!confirmRespec) {
                                setConfirmRespec(true);
                                return;
                              }
                              onRefundUpgrades();
                              setConfirmRespec(false);
                            }}
                            onMouseLeave={() => setConfirmRespec(false)}
                            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              confirmRespec
                                ? 'border-[#FB7185] bg-[#3a1019] text-[#FFE4E6]'
                                : 'border-white/15 bg-[#1e1511] text-[#FAF5EE]/85 hover:border-[#FDE047]/50 hover:text-[#FDE047]'
                            }`}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span className="font-mono-num">
                              {confirmRespec
                                ? `Confirm Refund +${totalSpentForgeEmbers}?`
                                : `Free Respec (+${totalSpentForgeEmbers})`}
                            </span>
                          </button>
                        )}
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${Math.min(100, (totalForgeLevel / Math.max(1, maxForgeLevel)) * 100)}%`,
                            background: 'linear-gradient(90deg, #FF6B1A 0%, #FDE047 100%)',
                          }}
                        />
                      </div>

                      {/* 5 Global Forge Mastery Milestones */}
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                        {FORGE_MASTERY_TIERS.map((tier) => {
                          const unlocked = totalForgeLevel >= tier.levelRequired;
                          return (
                            <div
                              key={tier.levelRequired}
                              className="rounded-lg border px-2 py-1.5 text-left"
                              style={{
                                borderColor: unlocked
                                  ? 'rgba(52,211,153,0.45)'
                                  : 'rgba(255,255,255,0.08)',
                                backgroundColor: unlocked ? '#0c2219' : '#110b09',
                              }}
                            >
                              <div className="flex items-center justify-between text-[10px] font-mono-num font-bold">
                                <span style={{ color: unlocked ? '#34D399' : '#FDE047' }}>
                                  Lv {tier.levelRequired}
                                </span>
                                {unlocked && <Check className="h-3 w-3 text-[#34D399]" />}
                              </div>
                              <div className="mt-0.5 text-[10px] leading-tight text-[#FAF5EE]/75">
                                {tier.bonus}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Category Filter Tabs */}
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-white/10 bg-[#150e0b] p-1">
                      {(
                        [
                          { id: 'all', label: `All (${META_UPGRADES.length})` },
                          { id: 'combat', label: 'Combat (3)' },
                          { id: 'mobility', label: 'Mobility (4)' },
                          { id: 'fortune', label: 'Fortune (3)' },
                        ] as { id: 'all' | UpgradeCategory; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setForgeCategory(tab.id)}
                          className={`h-8 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                            forgeCategory === tab.id
                              ? 'bg-[#2a170d] text-[#FDE047] border border-[#FF6B1A]/50'
                              : 'text-[#FAF5EE]/65 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* Upgrade Cards */}
                    <div className="flex flex-col gap-2.5">
                      {META_UPGRADES.filter(
                        (u) => forgeCategory === 'all' || u.category === forgeCategory
                      ).map((upg) => {
                        const lvl = profile.upgrades[upg.id] ?? 0;
                        const maxed = lvl >= upg.maxLevel;
                        const cost = getUpgradeCost(upg.id, lvl);
                        const canAfford = profile.treasuryEmbers >= cost;

                        return (
                          <div
                            key={upg.id}
                            className="flex flex-col gap-2.5 rounded-xl border border-white/10 bg-[#150e0b] p-4"
                            style={{ borderLeftColor: upg.accentHex, borderLeftWidth: '3px' }}
                          >
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                                  <h3 className="font-display text-sm sm:text-base font-bold text-[#FAF5EE]">
                                    {upg.name}
                                  </h3>
                                  <span
                                    className="font-mono-num text-[11px] font-semibold"
                                    style={{ color: upg.accentHex }}
                                  >
                                    {lvl > 0 ? upg.formatStat(lvl) : upg.effectPerLevel}
                                  </span>
                                  {!maxed && lvl > 0 && (
                                    <span className="font-mono-num text-[10px] text-[#FAF5EE]/45">
                                      → {upg.formatStat(lvl + 1)}
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-[#FAF5EE]/65">{upg.description}</p>
                                <div className="mt-2.5 flex items-center gap-1.5">
                                  {Array.from({ length: upg.maxLevel }).map((_, i) => (
                                    <span
                                      key={i}
                                      className="h-1.5 w-7 rounded-full transition-colors"
                                      style={{
                                        backgroundColor:
                                          i < lvl ? upg.accentHex : 'rgba(255,255,255,0.14)',
                                      }}
                                    />
                                  ))}
                                  <span className="ml-1.5 font-mono-num text-[11px] text-[#FAF5EE]/55">
                                    Lv {lvl}/{upg.maxLevel}
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => onPurchaseUpgrade(upg.id)}
                                disabled={maxed || !canAfford}
                                className="flex h-10 min-w-[132px] shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45"
                                style={{
                                  borderColor: maxed
                                    ? 'rgba(52,211,153,0.4)'
                                    : canAfford
                                      ? 'rgba(255,107,26,0.65)'
                                      : 'rgba(255,255,255,0.12)',
                                  backgroundColor: maxed
                                    ? '#0c2419'
                                    : canAfford
                                      ? '#2c160a'
                                      : '#1a120f',
                                  color: maxed ? '#34D399' : '#FDE047',
                                }}
                              >
                                {maxed ? (
                                  <>
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Max Forged</span>
                                  </>
                                ) : (
                                  <>
                                    <Hammer className="h-3.5 w-3.5" />
                                    <span className="font-mono-num">{cost} Embers</span>
                                  </>
                                )}
                              </button>
                            </div>

                            {/* Level 5 Capstone Power Row */}
                            <div
                              className="flex items-start justify-between gap-2 rounded-lg border px-3 py-1.5 text-[11px]"
                              style={{
                                borderColor: maxed
                                  ? 'rgba(253,224,71,0.45)'
                                  : 'rgba(255,255,255,0.07)',
                                backgroundColor: maxed ? '#221809' : '#100a08',
                              }}
                            >
                              <div className="min-w-0">
                                <span
                                  className="font-semibold"
                                  style={{ color: maxed ? '#FDE047' : '#FAF5EE' }}
                                >
                                  Lv 5 Capstone · {upg.capstoneName}:{' '}
                                </span>
                                <span className="text-[#FAF5EE]/65">{upg.capstoneSummary}</span>
                              </div>
                              <span
                                className="shrink-0 font-mono-num text-[10px] font-bold"
                                style={{ color: maxed ? '#34D399' : 'rgba(250,245,238,0.4)' }}
                              >
                                {maxed ? 'ACTIVE' : 'LV 5'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {drawer === 'contracts' && (
                  <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div className="rounded-xl border border-white/10 bg-[#150e0b] p-3">
                        <div className="text-[11px] text-[#FAF5EE]/55">Total Runs</div>
                        <div className="mt-1 font-mono-num text-lg font-bold text-[#FAF5EE]">
                          {profile.totalRuns}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#150e0b] p-3">
                        <div className="text-[11px] text-[#FAF5EE]/55">Enemies Crushed</div>
                        <div className="mt-1 font-mono-num text-lg font-bold text-[#FAF5EE]">
                          {profile.totalWispsCrushed}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#150e0b] p-3">
                        <div className="text-[11px] text-[#FAF5EE]/55">Wardens Slain</div>
                        <div className="mt-1 font-mono-num text-lg font-bold text-[#FB7185]">
                          {profile.totalWardensSlain ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-[#150e0b] p-3">
                        <div className="text-[11px] text-[#FAF5EE]/55">Crowns Won</div>
                        <div className="mt-1 font-mono-num text-lg font-bold text-[#FF6B1A]">
                          {profile.victories}
                        </div>
                      </div>
                    </div>

                    {/* Today's 3 Rotating Daily Quests */}
                    <div className="rounded-xl border border-[#38BDF8]/25 bg-[#0e151d] p-3.5">
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-[#38BDF8]" />
                          <span className="font-display text-sm font-bold text-[#FAF5EE]">
                            Today’s Daily Quests
                          </span>
                          <span className="font-mono-num text-xs text-[#38BDF8]">
                            {dailyQuestsDoneCount}/{todaysDailyQuests.length}
                          </span>
                        </div>
                        <span className="font-mono-num text-[11px] text-[#FAF5EE]/55">
                          Resets Daily · {dailyQuestState.dateKey}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {todaysDailyQuests.map((quest) => {
                          const prog = dailyQuestState.progress[quest.id] ?? 0;
                          const done = dailyQuestState.completedIds.includes(quest.id);
                          const pct = Math.min(100, Math.round((prog / Math.max(1, quest.target)) * 100));
                          return (
                            <div
                              key={quest.id}
                              className="rounded-xl border bg-[#121a24] p-3 flex flex-col justify-between gap-2"
                              style={{
                                borderColor: done
                                  ? 'rgba(52,211,153,0.45)'
                                  : 'rgba(56,189,248,0.2)',
                              }}
                            >
                              <div>
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="font-display text-xs font-bold text-[#FAF5EE]">
                                    {quest.title}
                                  </span>
                                  <span
                                    className="font-mono-num text-[11px] font-bold shrink-0"
                                    style={{ color: done ? '#34D399' : '#FDE047' }}
                                  >
                                    {done ? 'Claimed' : `+${quest.rewardEmbers}`}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-[#FAF5EE]/65 leading-snug">
                                  {quest.description}
                                </p>
                              </div>
                              <div>
                                <div className="flex items-center justify-between font-mono-num text-[10px] text-[#FAF5EE]/60">
                                  <span>{done ? 'Complete' : 'Progress'}</span>
                                  <span>
                                    {Math.min(prog, quest.target)}/{quest.target}
                                  </span>
                                </div>
                                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${pct}%`,
                                      backgroundColor: done ? '#34D399' : '#38BDF8',
                                    }}
                                  />
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {CONTRACTS.map((contract) => {
                        const done = profile.completedContracts.includes(contract.id);
                        return (
                          <div
                            key={contract.id}
                            className="flex items-start justify-between gap-3 rounded-xl border bg-[#150e0b] p-3.5"
                            style={{
                              borderColor: done
                                ? 'rgba(52,211,153,0.4)'
                                : 'rgba(255,255,255,0.1)',
                            }}
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-display text-sm font-bold text-[#FAF5EE]">
                                  {contract.title}
                                </span>
                                {done && <Check className="h-3.5 w-3.5 text-[#34D399]" />}
                              </div>
                              <p className="mt-1 text-xs text-[#FAF5EE]/65">
                                {contract.description}
                              </p>
                            </div>
                            <span
                              className="shrink-0 font-mono-num text-xs font-semibold"
                              style={{ color: done ? '#34D399' : '#FDE047' }}
                            >
                              {done ? 'Claimed' : `+${contract.rewardEmbers}`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 2. MID-RUN ROGUELITE RELIC DRAFT MODAL
  // ---------------------------------------------------------------------------
  if (hud.phase === 'relic_draft') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 select-none">
        <div className="animate-modal-enter w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0e0907] p-5 sm:p-7 shadow-2xl">
          <div className="text-center">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FDE047]">
              <Sparkles className="h-4 w-4" />
              <span>Relic Shrine Awakened</span>
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#FAF5EE]">
              Forge a Relic into Your Ascent
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#FAF5EE]/65">
              Click a relic or press 1, 2, or 3 to bind its power and resume climbing.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {hud.draftChoices.map((relic, index) => (
              <button
                key={relic.id}
                type="button"
                onClick={() => onSelectRelic(relic.id)}
                className="group flex flex-col justify-between overflow-hidden rounded-xl border border-white/12 bg-[#160f0c] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-white/35 cursor-pointer"
                style={{ borderTopColor: relic.accentHex, borderTopWidth: '3px' }}
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold" style={{ color: relic.accentHex }}>
                      {relic.rarity}
                    </span>
                    <span className="font-mono-num text-[#FAF5EE]/45">[{index + 1}]</span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-bold text-[#FAF5EE] group-hover:text-white">
                    {relic.name}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#FAF5EE]/75">
                    {relic.summary}
                  </p>
                </div>

                <div className="mt-5 flex h-9 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-xs font-semibold text-[#FAF5EE] transition-colors group-hover:bg-white/12">
                  Bind Relic
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. PAUSE MODAL
  // ---------------------------------------------------------------------------
  if (hud.phase === 'paused') {
    const boundRelics = hud.activeRelics
      .map((id) => RELICS.find((r) => r.id === id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 select-none">
        <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-white/15 bg-[#0e0907] p-6 shadow-2xl">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#FAF5EE]">Climb Paused</h2>
              <p className="mt-0.5 text-xs text-[#FAF5EE]/60">
                F{hud.floor} · Z{hud.zoneIndex} {hud.zoneName} · Flow {Math.round(hud.flowScore)} · {formatTime(hud.elapsedSeconds)}
              </p>
            </div>
            <button
              type="button"
              onClick={onResume}
              aria-label="Resume climb"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/12 text-[#FAF5EE]/75 hover:border-white/30 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] text-sm font-bold text-white hover:brightness-110 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>Resume Climb</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onCycleCamera}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] px-3 text-xs font-medium text-[#FAF5EE] hover:border-white/30 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5 text-[#FAF5EE]/70" />
                <span>{CAMERA_NAMES[hud.cameraPreset]}</span>
              </button>
              <button
                type="button"
                onClick={onCycleRealm}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] px-3 text-xs font-medium text-[#FAF5EE] hover:border-white/30 cursor-pointer"
              >
                <Globe className="h-3.5 w-3.5" style={{ color: activeRealm.accentHex }} />
                <span className="truncate">{activeRealm.name}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDrawer('features')}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#38BDF8]/30 bg-[#0d1a24] text-xs font-medium text-[#BAE6FD] hover:border-[#38BDF8]/60 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5 text-[#38BDF8]" />
                <span>Features</span>
              </button>
              <button
                type="button"
                onClick={onResetOrbit}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] text-xs font-medium text-[#FAF5EE]/85 hover:border-white/30 cursor-pointer"
              >
                <Compass className="h-3.5 w-3.5 text-[#FDE047]" />
                <span>Reset 360° Cam</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onToggleMute}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] text-xs font-medium text-[#FAF5EE]/85 hover:border-white/30 cursor-pointer"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? 'Muted' : 'Sound'}</span>
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] text-xs font-medium text-[#FAF5EE]/85 hover:border-white/30 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="flex h-10 items-center justify-center rounded-xl border border-white/12 bg-[#160f0c] text-xs font-medium text-[#FAF5EE]/85 hover:border-white/30 cursor-pointer"
              >
                Title
              </button>
            </div>
          </div>

          {boundRelics.length > 0 && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <div className="text-xs font-semibold text-[#FAF5EE]/70">Bound Relics</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {boundRelics.map((relic) => (
                  <div
                    key={relic.id}
                    className="rounded-lg border border-white/10 bg-[#160f0c] px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-semibold" style={{ color: relic.accentHex }}>
                      {relic.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-white/10 pt-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#FAF5EE]/70">
              <span>88-Floor Campaign Zones</span>
              <span className="font-mono-num text-[11px] text-[#7DD3FC]">
                {hud.zoneMutatorLabel}
              </span>
            </div>
            <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#FAF5EE]/60">
              {CAMPAIGN_ZONES.map((z) => {
                const isCurrent = hud.zoneIndex === z.zone;
                const reached = hud.floor >= z.floorStart;
                return (
                  <div
                    key={z.zone}
                    className={`flex items-center justify-between gap-1 truncate ${
                      isCurrent ? 'font-semibold text-[#FAF5EE]' : ''
                    }`}
                  >
                    <span
                      className="truncate"
                      style={{ color: reached ? z.accentColor : undefined }}
                    >
                      Z{z.zone} {z.name}
                    </span>
                    <span className="font-mono-num text-[10px] text-[#FAF5EE]/45 shrink-0">
                      F{z.floorStart}-{z.floorEnd}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 border-t border-white/10 pt-3 flex items-center justify-between text-[11px] text-[#FAF5EE]/50">
            <span>© 2026 Vann Family Ventures LLC</span>
            <button
              type="button"
              onClick={() => setDrawer('legal')}
              className="underline hover:text-[#FAF5EE] cursor-pointer"
            >
              Legal
            </button>
          </div>
        </div>

        {renderSharedDrawer()}
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 4. VICTORY MODAL (CAMPAIGN CROWN + ENDLESS SPIRE CONTINUATION)
  // ---------------------------------------------------------------------------
  if (hud.phase === 'victory') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4 select-none">
        <div
          className="animate-modal-enter max-h-[92vh] overflow-y-auto w-full max-w-lg rounded-2xl border border-white/15 bg-[#0e0907] p-5 sm:p-6 shadow-2xl"
          style={{ borderTopColor: '#FDE047', borderTopWidth: '3px' }}
        >
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#FDE047]/35 bg-[#29190b] text-[#FDE047]">
              <Crown className="h-6 w-6" />
            </div>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl font-bold text-[#FAF5EE]">
              Sovereign Crown Claimed
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#FAF5EE]/70">
              You vanquished The 88th Apex Sovereign on Floor 88 in {formatTime(hud.elapsedSeconds)}. Push beyond into the Endless Spire or bank your spoils.
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Score</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FDE047]">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Embers</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FF6B1A]">
                {hud.embers}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Crushed</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FAF5EE]">
                {hud.enemiesCrushed}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Wardens</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FB7185]">
                {hud.wardensSlain}
              </div>
            </div>
          </div>

          {hud.runGrade && (
            <RunGradeCard
              grade={hud.runGrade}
              isNewBest={hud.isNewBestScore}
              mode={hud.mode}
            />
          )}

          <RunProgressionSection
            hud={hud}
            profile={profile}
            onPurchaseUpgrade={onPurchaseUpgrade}
            accentGold
          />

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onContinueEndless}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] text-sm sm:text-base font-bold text-white hover:brightness-110 cursor-pointer"
            >
              <InfinityIcon className="h-5 w-5" />
              <span>Continue into Endless Spire</span>
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] text-xs sm:text-sm font-semibold text-[#FAF5EE] hover:border-white/30 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Play Again</span>
              </button>
              <button
                type="button"
                onClick={onReturnToTitle}
                className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#160f0c] text-xs sm:text-sm font-semibold text-[#FAF5EE] hover:border-white/30 cursor-pointer"
              >
                <Hammer className="h-4 w-4 text-[#FBBF24]" />
                <span>Title & Forge</span>
              </button>
            </div>
          </div>

          <div className="mt-4 text-center text-[11px] text-[#FAF5EE]/45">
            © 2026 Vann Family Ventures LLC · Eighty 8th Ascent
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 5. DEFEAT MODAL
  // ---------------------------------------------------------------------------
  if (hud.phase === 'defeat') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4 select-none">
        <div
          className="animate-modal-enter max-h-[92vh] overflow-y-auto w-full max-w-lg rounded-2xl border border-white/15 bg-[#0e0907] p-5 sm:p-6 shadow-2xl"
          style={{ borderTopColor: '#FB7185', borderTopWidth: '3px' }}
        >
          <div className="text-center">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#FAF5EE]">
              Ascent Ended
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#FDA4AF]">
              {hud.causeOfDefeat || 'Consumed by the volcanic ascent.'}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Floor</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FAF5EE]">
                {hud.floor}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Score</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FDE047]">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Best</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FAF5EE]">
                {profile.bestScore.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#160f0c] p-2.5 text-center">
              <div className="text-[11px] text-[#FAF5EE]/55">Embers</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FF6B1A]">
                {hud.embers}
              </div>
            </div>
          </div>

          {hud.runGrade && (
            <RunGradeCard
              grade={hud.runGrade}
              isNewBest={hud.isNewBestScore}
              mode={hud.mode}
            />
          )}

          <RunProgressionSection
            hud={hud}
            profile={profile}
            onPurchaseUpgrade={onPurchaseUpgrade}
          />

          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onRestart}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] text-sm sm:text-base font-bold text-white hover:brightness-110 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Climb Again</span>
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="flex h-12 sm:w-44 items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#160f0c] text-sm font-semibold text-[#FAF5EE] hover:border-white/35 cursor-pointer"
            >
              <Hammer className="h-4 w-4 text-[#FBBF24]" />
              <span>Title & Forge</span>
            </button>
          </div>

          <div className="mt-4 text-center text-[11px] text-[#FAF5EE]/45">
            © 2026 Vann Family Ventures LLC · Eighty 8th Ascent
          </div>
        </div>
      </div>
    );
  }

  return null;
};
