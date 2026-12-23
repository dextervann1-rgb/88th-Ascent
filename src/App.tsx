/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverlays } from './components/GameOverlays';
import { SoundEngine } from './game/audio';
import { AmberAscent3DEngine } from './game/engine3d';
import {
  claimDailyTribute,
  getTodayDateKey,
  importProfileJson,
  loadControlSettings,
  loadProfile,
  purchaseUpgrade,
  refundAllUpgrades,
  resetProfile,
  saveControlSettings,
  selectHeroClass,
  unlockOrSelectRealm,
} from './game/storage';
import {
  ControlSettings,
  GameMode,
  HeroClassId,
  HudSnapshot,
  ProfileState,
  RealmId,
  RelicId,
  TrialId,
  UpgradeId,
} from './game/types';

function createInitialHud(profile: ProfileState): HudSnapshot {
  return {
    phase: 'title',
    mode: 'campaign',
    trial: 'standard',
    heroClass: profile.selectedClass ?? 'vanguard',
    startZone: 1,
    dailySeedLabel: getTodayDateKey(),
    realmId: profile.selectedRealm,
    cameraPreset: 'auto',
    hearts: 3 + (profile.upgrades.vitality ?? 0),
    maxHearts: 3 + (profile.upgrades.vitality ?? 0),
    embers: 0,
    score: 0,
    floor: 1,
    zoneIndex: 1,
    zoneName: 'Ember Foundry',
    zoneMutator: 'balanced',
    zoneMutatorLabel: 'Foundry Baseline',
    polaritySign: 0,
    altitudeMeters: 0,
    combo: 0,
    feverActive: false,
    fury: Math.min(100, (profile.upgrades.crucible ?? 0) * 15),
    novaCost: (profile.upgrades.crucible ?? 0) >= 5 ? 25 : 35,
    flowScore: 36,
    flowBand: 'Calm',
    styleRank: 'D',
    stylePoints: 0,
    styleMultiplier: 1.0,
    parriesLanded: 0,
    clutchActive: false,
    popups: [],
    activeSynergy: null,
    activeDirective: null,
    directivesCompleted: 0,
    jumpsRemaining: 2,
    maxJumps: 2,
    onGround: true,
    gliding: false,
    wallSliding: false,
    slamActive: false,
    slamCooldown: 0,
    parryActive: false,
    parryCooldown: 0,
    parryMaxCooldown: 1.6,
    tetherActive: false,
    tetherCooldown: 0,
    tetherMaxCooldown: 3.2,
    tetherTargetKind: 'none',
    tethersUsed: 0,
    gamepadConnected: false,
    abyssDanger: false,
    magmaDistanceMeters: 9.6,
    magmaPressurePct: 18,
    eightyEighthClaimed: false,
    threatLevel: 1,
    threatLabel: 'Tier I · Ember Trail',
    activeWarden: null,
    wardensSlain: 0,
    slamsLanded: 0,
    radarBlips: [],
    autoViewFocus: 'Route',
    airChain: 0,
    grazeCount: 0,
    lockOnActive: false,
    orbitAngleDeg: 0,
    cameraZoom: 1,
    dashCooldown: 0,
    dashMaxCooldown: 2.2,
    chronoCooldown: 0,
    chronoMaxCooldown: 10,
    chronoActive: false,
    blessing: null,
    blessingTime: 0,
    blessingMaxTime: 8,
    activeEvent: 'none',
    eventTimer: 0,
    activeRelics: [],
    draftChoices: [],
    elapsedSeconds: 0,
    enemiesCrushed: 0,
    novasUsed: 0,
    maxComboReached: 0,
    runBankedEmbers: 0,
    newlyCompletedContracts: [],
    newlyCompletedDailyQuests: [],
    runXpEarned: 0,
    runRankedUpTo: null,
    isNewRecordFloor: false,
    causeOfDefeat: '',
    banner: null,
    runGrade: null,
    isNewBestScore: false,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<AmberAscent3DEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);

  const [profile, setProfile] = useState<ProfileState>(() => loadProfile());
  const [controlSettings, setControlSettings] = useState<ControlSettings>(() =>
    loadControlSettings()
  );
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(loadProfile()));
  const [muted, setMuted] = useState<boolean>(false);
  const [musicEnabled, setMusicEnabled] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Mount Three.js 3D WebGL engine once inside isolated container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialProfile = loadProfile();
    const initialControls = loadControlSettings();
    setProfile(initialProfile);
    setControlSettings(initialControls);

    const sound = new SoundEngine();
    sound.setMasterVolume(initialControls.masterVolume);
    soundRef.current = sound;
    setMuted(sound.isMuted());
    setMusicEnabled(sound.isMusicEnabled());

    let engine: AmberAscent3DEngine | null = null;
    try {
      engine = new AmberAscent3DEngine(
        container,
        sound,
        initialProfile,
        (snapshot) => setHud(snapshot),
        (updatedProfile) => setProfile(updatedProfile)
      );
      engine.setSmartAssist(initialControls.smartAssist);
      engine.setReducedShake(initialControls.reducedShake);
      engine.setSteeringOptions({
        sensitivity: initialControls.steeringSensitivity,
        deadzone: initialControls.deadzone,
        cameraRelative: initialControls.cameraRelativeSteering,
      });
      engineRef.current = engine;
      engine.start();
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : '3D graphics acceleration (WebGL) is unavailable in this browser session.'
      );
      return;
    }

    const onKeyMuteSync = (e: KeyboardEvent) => {
      if (e.code === 'KeyM') {
        const nextMuted = sound.toggleMute();
        setMuted(nextMuted);
      }
    };
    window.addEventListener('keydown', onKeyMuteSync);

    return () => {
      window.removeEventListener('keydown', onKeyMuteSync);
      engine?.destroy();
      engineRef.current = null;
      soundRef.current = null;
    };
  }, []);

  // Commercial Safeguard: Auto-Pause active climb on tab switch / window blur
  useEffect(() => {
    if (!controlSettings.autoPauseOnBlur) return;
    const onVisibility = () => {
      if (document.hidden) {
        engineRef.current?.pauseIfPlaying();
      }
    };
    const onBlur = () => {
      engineRef.current?.pauseIfPlaying();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [controlSettings.autoPauseOnBlur]);

  const handleToggleMute = useCallback(() => {
    if (!soundRef.current) return;
    setMuted(soundRef.current.toggleMute());
  }, []);

  const handleToggleMusic = useCallback(() => {
    if (!soundRef.current) return;
    soundRef.current.unlock();
    setMusicEnabled(soundRef.current.toggleMusic());
  }, []);

  const handleStartRun = useCallback(
    (mode: GameMode, trial: TrialId = 'standard', startZone = 1, heroClass?: HeroClassId) => {
      soundRef.current?.unlock();
      engineRef.current?.startNewRun(mode, trial, startZone, heroClass ?? profile.selectedClass);
    },
    [profile.selectedClass]
  );

  const handleSelectHeroClass = useCallback(
    (heroClass: HeroClassId) => {
      const updated = selectHeroClass(profile, heroClass);
      setProfile(updated);
      engineRef.current?.setProfile(updated);
      soundRef.current?.unlock();
      soundRef.current?.playUiClick();
    },
    [profile]
  );

  const handleContinueEndless = useCallback(() => {
    soundRef.current?.unlock();
    engineRef.current?.continueIntoEndless();
  }, []);

  const handleTogglePause = useCallback(() => {
    engineRef.current?.togglePause();
  }, []);

  const handleRestart = useCallback(() => {
    soundRef.current?.unlock();
    engineRef.current?.startNewRun(hud.mode, hud.trial, hud.startZone, hud.heroClass);
  }, [hud.mode, hud.trial, hud.startZone, hud.heroClass]);

  const handleReturnToTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleSelectRelic = useCallback((id: RelicId) => {
    engineRef.current?.selectRelic(id);
  }, []);

  const handleAnalogMove = useCallback((x: number, y: number) => {
    engineRef.current?.setAnalogStick(x, y);
  }, []);

  const handleJumpButtonHeld = useCallback((pressed: boolean) => {
    engineRef.current?.setJumpButtonHeld(pressed);
  }, []);

  const handleTriggerParryOrSlam = useCallback(() => {
    engineRef.current?.triggerParryOrSlam();
  }, []);

  const handleTriggerTether = useCallback(() => {
    engineRef.current?.triggerTether();
  }, []);

  const handleTriggerSmartMobility = useCallback(() => {
    engineRef.current?.triggerSmartMobility();
  }, []);

  const handleTriggerSmartUltimate = useCallback(() => {
    engineRef.current?.triggerSmartUltimate();
  }, []);

  const handleUpdateControlSettings = useCallback((next: ControlSettings) => {
    setControlSettings(next);
    saveControlSettings(next);
    engineRef.current?.setSmartAssist(next.smartAssist);
    engineRef.current?.setReducedShake(next.reducedShake);
    engineRef.current?.setSteeringOptions({
      sensitivity: next.steeringSensitivity,
      deadzone: next.deadzone,
      cameraRelative: next.cameraRelativeSteering,
    });
    soundRef.current?.setMasterVolume(next.masterVolume);
  }, []);

  const handleTriggerDash = useCallback(() => {
    engineRef.current?.triggerDash();
  }, []);

  const handleTriggerNova = useCallback(() => {
    engineRef.current?.triggerNova();
  }, []);

  const handleTriggerChrono = useCallback(() => {
    engineRef.current?.triggerChrono();
  }, []);

  const handleCycleCamera = useCallback(() => {
    engineRef.current?.cycleCameraPreset();
  }, []);

  const handleToggleAutoView = useCallback(() => {
    engineRef.current?.toggleAutoView();
  }, []);

  const handleAdjustOrbit = useCallback((deltaAzimuthRad: number, deltaPitchRad = 0) => {
    engineRef.current?.adjustOrbit(deltaAzimuthRad, deltaPitchRad);
  }, []);

  const handleAdjustZoom = useCallback((delta: number) => {
    engineRef.current?.adjustZoom(delta);
  }, []);

  const handleResetOrbit = useCallback(() => {
    engineRef.current?.resetOrbit();
  }, []);

  const handleSelectOrUnlockRealm = useCallback(
    (realmId: RealmId) => {
      const wasUnlocked = profile.unlockedRealms.includes(realmId);
      const updated = unlockOrSelectRealm(profile, realmId);
      if (!updated) return;
      setProfile(updated);
      engineRef.current?.setProfile(updated);
      engineRef.current?.applyRealm(realmId);
      if (!wasUnlocked) {
        soundRef.current?.unlock();
        soundRef.current?.playUpgradeBuy();
      }
    },
    [profile]
  );

  const handleCycleRealm = useCallback(() => {
    const unlocked = profile.unlockedRealms;
    if (unlocked.length <= 1) return;
    const idx = unlocked.indexOf(hud.realmId);
    const nextRealm = unlocked[(idx + 1) % unlocked.length];
    const updated = unlockOrSelectRealm(profile, nextRealm);
    if (!updated) return;
    setProfile(updated);
    engineRef.current?.setProfile(updated);
    engineRef.current?.applyRealm(nextRealm);
  }, [profile, hud.realmId]);

  const handlePurchaseUpgrade = useCallback(
    (id: UpgradeId) => {
      const updated = purchaseUpgrade(profile, id);
      if (!updated) return;
      setProfile(updated);
      engineRef.current?.setProfile(updated);
      soundRef.current?.unlock();
      soundRef.current?.playUpgradeBuy();
    },
    [profile]
  );

  const handleRefundUpgrades = useCallback(() => {
    const updated = refundAllUpgrades(profile);
    if (!updated) return;
    setProfile(updated);
    engineRef.current?.setProfile(updated);
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
  }, [profile]);

  const handleClaimDailyTribute = useCallback(() => {
    const updated = claimDailyTribute(profile);
    if (!updated) return;
    setProfile(updated);
    engineRef.current?.setProfile(updated);
    soundRef.current?.unlock();
    soundRef.current?.playUpgradeBuy();
  }, [profile]);

  const handleImportProfile = useCallback((rawJson: string): boolean => {
    const restored = importProfileJson(rawJson);
    if (!restored) return false;
    setProfile(restored);
    engineRef.current?.setProfile(restored);
    soundRef.current?.unlock();
    soundRef.current?.playUpgradeBuy();
    return true;
  }, []);

  const handleResetProfile = useCallback(() => {
    const fresh = resetProfile();
    setProfile(fresh);
    engineRef.current?.setProfile(fresh);
    soundRef.current?.unlock();
    soundRef.current?.playUiClick();
  }, []);

  if (webglError) {
    return (
      <main className="flex h-screen w-screen flex-col items-center justify-center bg-[#080504] p-6 text-center text-[#FAF5EE]">
        <div className="max-w-md rounded-2xl border border-[#FF6B1A]/35 bg-[#120b08] p-6 shadow-2xl">
          <h1 className="font-display text-2xl font-bold text-[#FDE047]">Eighty 8th Ascent</h1>
          <p className="mt-2 text-sm text-[#FAF5EE]/75">
            3D WebGL graphics could not start on this device. Please enable hardware acceleration or try a modern desktop/mobile browser.
          </p>
          <p className="mt-2 font-mono-num text-[11px] text-[#FAF5EE]/45">{webglError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 h-10 rounded-xl bg-gradient-to-b from-[#FF7B29] to-[#D94D0C] px-5 text-sm font-bold text-white hover:brightness-110 cursor-pointer"
          >
            Retry Launch
          </button>
          <p className="mt-4 text-[11px] text-[#FAF5EE]/45">
            © 2026 Vann Family Ventures LLC. All rights reserved.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#080504] text-[#FAF5EE]">
      {/* Isolated WebGL Three.js Mount Container (drag to orbit 360°, scroll to zoom) */}
      <div ref={mountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Active Gameplay HUD with Simple Smart Controls, Radial Arc, Control Studio & 360° Joystick */}
      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          isFirstRun={profile.totalRuns === 0}
          muted={muted}
          musicEnabled={musicEnabled}
          controlSettings={controlSettings}
          onUpdateControlSettings={handleUpdateControlSettings}
          onToggleMute={handleToggleMute}
          onToggleMusic={handleToggleMusic}
          onTogglePause={handleTogglePause}
          onAnalogMove={handleAnalogMove}
          onJumpButtonHeld={handleJumpButtonHeld}
          onTriggerParryOrSlam={handleTriggerParryOrSlam}
          onTriggerTether={handleTriggerTether}
          onTriggerDash={handleTriggerDash}
          onTriggerSmartMobility={handleTriggerSmartMobility}
          onTriggerSmartUltimate={handleTriggerSmartUltimate}
          onTriggerNova={handleTriggerNova}
          onTriggerChrono={handleTriggerChrono}
          onCycleCamera={handleCycleCamera}
          onToggleAutoView={handleToggleAutoView}
          onAdjustOrbit={handleAdjustOrbit}
          onAdjustZoom={handleAdjustZoom}
          onResetOrbit={handleResetOrbit}
          onCycleRealm={handleCycleRealm}
        />
      )}

      {/* Title Screen, Features Showcase, Relic Draft, Pause, Victory, Defeat & Legal Modals */}
      <GameOverlays
        hud={hud}
        profile={profile}
        muted={muted}
        musicEnabled={musicEnabled}
        onStartRun={handleStartRun}
        onSelectHeroClass={handleSelectHeroClass}
        onContinueEndless={handleContinueEndless}
        onResume={handleTogglePause}
        onRestart={handleRestart}
        onReturnToTitle={handleReturnToTitle}
        onSelectRelic={handleSelectRelic}
        onSelectOrUnlockRealm={handleSelectOrUnlockRealm}
        onPurchaseUpgrade={handlePurchaseUpgrade}
        onRefundUpgrades={handleRefundUpgrades}
        onClaimDailyTribute={handleClaimDailyTribute}
        onImportProfile={handleImportProfile}
        onResetProfile={handleResetProfile}
        onCycleCamera={handleCycleCamera}
        onResetOrbit={handleResetOrbit}
        onCycleRealm={handleCycleRealm}
        onToggleMute={handleToggleMute}
        onToggleMusic={handleToggleMusic}
      />
    </main>
  );
}
