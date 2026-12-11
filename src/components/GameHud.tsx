import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Clock,
  Compass,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Globe,
  Music,
  Pause,
  Shield,
  Skull,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import {
  CameraPreset,
  FloatingPopup,
  HudSnapshot,
  RadarBlip,
  REALMS,
  StyleRank,
  TARGET_EMBERS,
  TARGET_FLOOR,
} from '../game/types';
import { VirtualJoystick } from './VirtualJoystick';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  musicEnabled: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onTogglePause: () => void;
  onAnalogMove: (x: number, y: number) => void;
  onJumpButtonHeld: (pressed: boolean) => void;
  onTriggerSlam: () => void;
  onTriggerDash: () => void;
  onTriggerNova: () => void;
  onTriggerChrono: () => void;
  onCycleCamera: () => void;
  onToggleAutoView: () => void;
  onAdjustOrbit: (deltaAzimuthRad: number, deltaPitchRad?: number) => void;
  onAdjustZoom: (delta: number) => void;
  onResetOrbit: () => void;
  onCycleRealm: () => void;
}

const CAMERA_LABELS: Record<CameraPreset, string> = {
  auto: 'Auto-View',
  dynamic: 'Dynamic',
  classic: 'Tower',
  heroic: 'Heroic',
  orbit360: '360° Auto',
};

const EVENT_LABELS: Record<string, { name: string; color: string }> = {
  updraft: { name: 'Solar Updraft', color: '#FDE047' },
  ember_rain: { name: 'Ember Rain', color: '#FF6B1A' },
  eclipse: { name: 'Arcane Eclipse', color: '#C084FC' },
  meteor_storm: { name: 'Meteor Storm', color: '#FB7185' },
};

const RADAR_COLORS: Record<RadarBlip['archetype'], string> = {
  sovereign_boss: '#FDE047',
  warden: '#FB7185',
  stalker: '#C084FC',
  sentinel: '#38BDF8',
  wisp: '#FF8C42',
};

const STYLE_RANK_COLORS: Record<StyleRank, string> = {
  D: '#A1A1AA',
  C: '#94A3B8',
  B: '#34D399',
  A: '#38BDF8',
  S: '#FF6B1A',
  SS: '#FB7185',
  '88X': '#FDE047',
};

function FloatingCombatPopups({ popups }: { popups: FloatingPopup[] }) {
  if (popups.length === 0) return null;
  return (
    <div className="pointer-events-none fixed inset-0 z-15 overflow-hidden" aria-hidden="true">
      {popups.map((p) => (
        <div
          key={p.id}
          className="animate-popup-float absolute flex flex-col items-center text-center"
          style={{
            left: `${p.xPct}%`,
            top: `${p.yPct}%`,
          }}
        >
          <span
            className="font-display font-extrabold tracking-wide whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)]"
            style={{
              color: p.accentHex,
              fontSize: `${Math.round(14 * p.scale)}px`,
            }}
          >
            {p.text}
          </span>
          {p.subtext && (
            <span className="font-mono-num text-[10px] font-bold text-[#FAF5EE] whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {p.subtext}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="16"
      height="15"
      viewBox="0 0 24 22"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M12 20.4L10.35 18.9C4.5 13.6 0.75 10.2 0.75 6.05C0.75 2.65 3.4 0 6.8 0C8.72 0 10.56 0.9 12 2.34C13.44 0.9 15.28 0 17.2 0C20.6 0 23.25 2.65 23.25 6.05C23.25 10.2 19.5 13.6 13.65 18.9L12 20.4Z"
        fill={filled ? '#FB7185' : 'rgba(255,255,255,0.12)'}
        stroke={filled ? '#FECDD3' : 'rgba(255,255,255,0.22)'}
        strokeWidth="1.2"
      />
    </svg>
  );
}

function EmberDiamondIcon({ color }: { color: string }) {
  return (
    <svg width="13" height="15" viewBox="0 0 16 18" fill="none" aria-hidden="true">
      <path d="M8 1L14.5 9L8 17L1.5 9L8 1Z" fill={color} stroke="#FEF08A" strokeWidth="1.1" />
      <path d="M8 3.6L11.2 9L8 14.4L4.8 9L8 3.6Z" fill="#FFFBEB" fillOpacity="0.45" />
    </svg>
  );
}

/**
 * Diegetic 360° Curved Perimeter Threat Radar:
 * Renders subtle curved side-rim arcs and directional chevrons for off-screen / nearby threats
 * without ever encroaching on the center playfield.
 */
function PerimeterThreatRadar({ blips }: { blips: RadarBlip[] }) {
  if (blips.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="xMidYMid meet"
        className="h-[92vmin] w-[92vmin] max-h-[820px] max-w-[820px]"
      >
        {/* Subtle curved left & right perimeter arcs */}
        <path
          d="M 145 275 A 420 420 0 0 0 145 725"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="2"
          strokeDasharray="6 10"
        />
        <path
          d="M 855 275 A 420 420 0 0 1 855 725"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="2"
          strokeDasharray="6 10"
        />
        <path
          d="M 330 112 A 420 420 0 0 1 670 112"
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1.5"
          strokeDasharray="4 10"
        />

        {blips.map((blip) => {
          const rad = ((blip.angleDeg - 90) * Math.PI) / 180;
          const radius = 420;
          const x = 500 + Math.cos(rad) * radius;
          const y = 500 + Math.sin(rad) * radius;
          const isBoss =
            blip.archetype === 'warden' || blip.archetype === 'sovereign_boss';
          const scale = isBoss ? 1.35 : 0.85 + (1 - blip.distanceNorm) * 0.45;
          const opacity = Math.max(0.45, Math.min(0.98, 1.05 - blip.distanceNorm * 0.55));
          const color = RADAR_COLORS[blip.archetype];

          return (
            <g
              key={blip.id}
              transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${blip.angleDeg.toFixed(1)}) scale(${scale.toFixed(2)})`}
              opacity={opacity}
            >
              <polygon
                points="0,-14 9,9 0,3 -9,9"
                fill={color}
                stroke="#080504"
                strokeWidth="1.4"
              />
              {isBoss && (
                <circle
                  cx="0"
                  cy="2"
                  r="16"
                  fill="none"
                  stroke={color}
                  strokeWidth="1.6"
                  strokeOpacity="0.65"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  muted,
  musicEnabled,
  onToggleMute,
  onToggleMusic,
  onTogglePause,
  onAnalogMove,
  onJumpButtonHeld,
  onTriggerSlam,
  onTriggerDash,
  onTriggerNova,
  onTriggerChrono,
  onCycleCamera,
  onToggleAutoView,
  onAdjustOrbit,
  onResetOrbit,
  onCycleRealm,
}) => {
  const [controlsVisible, setControlsVisible] = useState(true);

  const realm = REALMS.find((r) => r.id === hud.realmId) ?? REALMS[0];
  const isEndless = hud.mode === 'endless';
  const isDaily = hud.mode === 'daily';
  const floorProgress =
    isEndless || isDaily
      ? hud.fury
      : Math.min(100, (Math.min(hud.floor, TARGET_FLOOR) / TARGET_FLOOR) * 100);
  const styleColor = STYLE_RANK_COLORS[hud.styleRank];

  const dashReady = hud.dashCooldown <= 0.01;
  const dashPct = dashReady
    ? 100
    : Math.max(
        0,
        Math.min(100, (1 - hud.dashCooldown / Math.max(0.1, hud.dashMaxCooldown)) * 100)
      );

  const slamReady = hud.slamCooldown <= 0.01 && !hud.slamActive;
  const novaReady = hud.fury >= 35;
  const chronoReady = hud.chronoCooldown <= 0.01 && !hud.chronoActive;
  const chronoPct = hud.chronoActive
    ? 100
    : chronoReady
      ? 100
      : Math.max(
          0,
          Math.min(100, (1 - hud.chronoCooldown / Math.max(0.1, hud.chronoMaxCooldown)) * 100)
        );

  const activeEventMeta = hud.activeEvent !== 'none' ? EVENT_LABELS[hud.activeEvent] : null;
  const flowColor =
    hud.flowBand === 'Apex'
      ? '#FDE047'
      : hud.flowBand === 'Flow'
        ? '#38BDF8'
        : '#A1A1AA';

  const magmaBarColor =
    hud.abyssDanger || hud.magmaPressurePct >= 72
      ? '#FB7185'
      : hud.magmaPressurePct >= 45
        ? '#FF6B1A'
        : '#F59E0B';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Diegetic 360° Curved Perimeter Threat Radar */}
      <PerimeterThreatRadar blips={hud.radarBlips} />

      {/* 3D-Projected Floating Combat Popups */}
      <FloatingCombatPopups popups={hud.popups} />

      {/* TOP PERIMETER HUD BAR (Compact, leaves full 3D spire clear) */}
      <div className="fixed inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5 sm:p-3.5">
        {/* Top-Left: Hearts, Jump Pips, Embers, Score & SpireDirector Flow */}
        <div className="flex flex-col gap-1 rounded-xl border border-white/10 bg-[#0d0806]/86 px-3 py-2 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div
              className="flex items-center gap-0.5"
              aria-label={`Health ${hud.hearts} of ${hud.maxHearts}`}
            >
              {Array.from({ length: hud.maxHearts }).map((_, idx) => (
                <HeartIcon key={idx} filled={idx < hud.hearts} />
              ))}
            </div>

            {/* Double-Jump / Multi-Jump Pips */}
            <div className="flex items-center gap-1 text-[10px] font-mono-num text-[#7DD3FC]">
              <span className="flex items-center gap-0.5">
                {Array.from({ length: hud.maxJumps }).map((_, i) => (
                  <span
                    key={i}
                    className="inline-block h-2 w-2 rotate-45 border"
                    style={{
                      backgroundColor:
                        i < hud.jumpsRemaining ? '#38BDF8' : 'rgba(255,255,255,0.1)',
                      borderColor:
                        i < hud.jumpsRemaining ? '#BAE6FD' : 'rgba(255,255,255,0.2)',
                    }}
                  />
                ))}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-num text-[#FAF5EE]">
            <span className="inline-flex items-center gap-1 font-semibold text-[#FDE047]">
              <EmberDiamondIcon color={realm.accentHex} />
              <span>
                {hud.embers}
                {!isEndless && (
                  <span className="text-[#FAF5EE]/45 font-normal">/{TARGET_EMBERS}</span>
                )}
              </span>
            </span>

            <span className="text-white/20" aria-hidden="true">
              ·
            </span>

            <span className="font-semibold tracking-tight text-[#FAF5EE]">
              {hud.score.toLocaleString()}
            </span>

            {hud.combo >= 2 && (
              <>
                <span className="text-white/20" aria-hidden="true">
                  ·
                </span>
                <span
                  className="font-semibold"
                  style={{ color: hud.feverActive ? '#FDE047' : realm.accentHex }}
                >
                  x{hud.combo}
                  {hud.feverActive ? ' Fever' : ''}
                </span>
              </>
            )}

            {hud.airChain >= 2 && (
              <>
                <span className="text-white/20" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-[#38BDF8]">Air x{hud.airChain}</span>
              </>
            )}

            {hud.grazeCount >= 1 && (
              <>
                <span className="text-white/20" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-[#7DD3FC]">Graze {hud.grazeCount}</span>
              </>
            )}

            {hud.parriesLanded >= 1 && (
              <>
                <span className="text-white/20" aria-hidden="true">
                  ·
                </span>
                <span className="font-semibold text-[#FDE047]">Parry {hud.parriesLanded}</span>
              </>
            )}
          </div>

          {/* Live SpireDirector Flow + Style Rank Meter */}
          <div className="flex items-center justify-between gap-2.5 pt-0.5">
            <div className="flex items-center gap-1.5">
              <span
                className="inline-flex items-center gap-1 text-[10px] font-mono-num font-semibold whitespace-nowrap"
                style={{ color: flowColor }}
              >
                <Activity className="h-3 w-3" />
                Flow {Math.round(hud.flowScore)}
              </span>
              <div className="h-1 w-11 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(4, Math.min(100, hud.flowScore))}%`,
                    backgroundColor: flowColor,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className="font-display text-xs font-extrabold leading-none"
                style={{ color: styleColor }}
              >
                {hud.styleRank}
              </span>
              <span className="font-mono-num text-[10px] font-semibold text-[#FAF5EE]/75 whitespace-nowrap">
                {hud.styleMultiplier.toFixed(2)}x
              </span>
              <div className="h-1 w-10 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(4, hud.stylePoints)}%`,
                    backgroundColor: styleColor,
                  }}
                />
              </div>
            </div>
          </div>

          {hud.clutchActive && (
            <div className="text-[10px] font-mono-num font-semibold text-[#FDA4AF] whitespace-nowrap">
              Clutch Focus · +35% Fury Gain
            </div>
          )}
        </div>

        {/* Top-Center: 88-Floor Zone & Mutator, Boss Adaptation Callout, Kinetic Synergy & Banner */}
        <div className="flex flex-col items-center gap-1.5 max-w-[46vw] sm:max-w-[360px]">
          <div className="w-full min-w-[175px] sm:min-w-[270px] rounded-xl border border-white/10 bg-[#0d0806]/86 px-3 py-1.5 shadow-lg">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-display font-semibold text-[#FAF5EE] truncate">
                {isDaily
                  ? `F${hud.floor} · Daily Spire`
                  : isEndless
                    ? `F${hud.floor} · Endless Spire`
                    : `F${Math.min(hud.floor, TARGET_FLOOR)}/${TARGET_FLOOR} · Z${hud.zoneIndex} ${hud.zoneName}`}
              </span>
              <span className="font-mono-num text-[11px] text-[#FAF5EE]/65 shrink-0">
                {hud.altitudeMeters}m
              </span>
            </div>

            <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${floorProgress}%`,
                  background: isEndless
                    ? 'linear-gradient(90deg, #FF6B1A, #FDE047)'
                    : `linear-gradient(90deg, ${realm.accentHex}, ${realm.secondaryHex})`,
                }}
              />
            </div>

            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#FAF5EE]/65">
              <span className="inline-flex items-center gap-1 truncate">
                <span className="truncate">{hud.zoneMutatorLabel}</span>
                {hud.zoneMutator === 'curved_polarity' && Math.abs(hud.polaritySign) > 0.15 && (
                  <span className="inline-flex items-center text-[#38BDF8] font-semibold">
                    {hud.polaritySign > 0 ? (
                      <ArrowRight className="h-3 w-3" />
                    ) : (
                      <ArrowLeft className="h-3 w-3" />
                    )}
                  </span>
                )}
              </span>

              {hud.abyssDanger ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#FB7185] shrink-0">
                  <AlertTriangle className="h-3 w-3" />
                  Magma Near
                </span>
              ) : (
                activeEventMeta && (
                  <span
                    className="inline-flex items-center gap-1 font-medium shrink-0"
                    style={{ color: activeEventMeta.color }}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    {activeEventMeta.name} {Math.ceil(hud.eventTimer)}s
                  </span>
                )
              )}
            </div>
          </div>

          {/* Active Warden / Floor 88 Sovereign Boss Bar + Adaptive Stance Callout */}
          {hud.activeWarden && (
            <div
              className="w-full rounded-xl border bg-[#160a0d]/92 px-3 py-2 shadow-xl"
              style={{
                borderColor: hud.activeWarden.isFinalBoss
                  ? 'rgba(253,224,71,0.58)'
                  : 'rgba(251,113,133,0.48)',
              }}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span
                  className="inline-flex items-center gap-1.5 truncate"
                  style={{
                    color: hud.activeWarden.isFinalBoss ? '#FDE047' : '#FECDD3',
                  }}
                >
                  {hud.activeWarden.isFinalBoss ? (
                    <Crown className="h-3.5 w-3.5 text-[#FDE047] shrink-0" />
                  ) : (
                    <Skull className="h-3.5 w-3.5 text-[#FB7185] shrink-0" />
                  )}
                  <span className="truncate">{hud.activeWarden.name}</span>
                </span>
                <span className="font-mono-num text-[11px] text-[#FAF5EE]/85 shrink-0">
                  {hud.activeWarden.maxPhases > 1
                    ? `P${hud.activeWarden.phase}/${hud.activeWarden.maxPhases} · `
                    : ''}
                  {hud.activeWarden.hp}/{hud.activeWarden.maxHp}
                </span>
              </div>

              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        (hud.activeWarden.hp / Math.max(1, hud.activeWarden.maxHp)) * 100
                      )
                    )}%`,
                    background: hud.activeWarden.isFinalBoss
                      ? 'linear-gradient(90deg, #FF6B1A, #FDE047)'
                      : 'linear-gradient(90deg, #E11D48, #FB7185)',
                  }}
                />
              </div>

              {/* Boss Adaptation Callout & Counter Hint */}
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                <span className="font-semibold text-[#FDE047] truncate">
                  {hud.activeWarden.stanceLabel}
                </span>
                <span className="text-[#7DD3FC] font-medium truncate">
                  {hud.activeWarden.counterHint}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] text-[#FAF5EE]/65 truncate">
                {hud.activeWarden.adaptationCallout}
              </div>
            </div>
          )}

          {/* SpireDirector Kinetic Synergy Callout */}
          {hud.activeSynergy && (
            <div
              key={hud.activeSynergy.id}
              className="animate-toast-slide rounded-lg border bg-[#120b08]/92 px-3 py-1 text-center shadow-lg"
              style={{ borderColor: `${hud.activeSynergy.accentHex}88` }}
            >
              <div
                className="font-display text-xs font-bold tracking-wide"
                style={{ color: hud.activeSynergy.accentHex }}
              >
                {hud.activeSynergy.title}
              </div>
              <div className="text-[10px] text-[#FAF5EE]/75">{hud.activeSynergy.detail}</div>
            </div>
          )}

          {/* Zone / Milestone Banner */}
          {hud.banner && (
            <div
              key={hud.banner.id}
              className="animate-toast-slide rounded-xl border border-white/15 bg-[#120b08]/92 px-3.5 py-1.5 text-center shadow-xl"
              style={{ borderTopColor: hud.banner.accentHex, borderTopWidth: '2px' }}
            >
              <div className="font-display text-xs sm:text-sm font-bold text-[#FAF5EE]">
                {hud.banner.title}
              </div>
              <div className="text-[11px] text-[#FAF5EE]/75">{hud.banner.subtitle}</div>
            </div>
          )}
        </div>

        {/* Top-Right: Auto-View Director, Camera Preset, Orbit Reset, Realm, Controls Toggle, Audio, Pause */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleAutoView}
              title="Toggle intelligent Auto-View camera that rotates and adjusts to the best tactical angle"
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                hud.cameraPreset === 'auto'
                  ? 'border-[#38BDF8]/70 bg-[#0b1f2e]/92 text-[#BAE6FD]'
                  : 'border-white/12 bg-[#0d0806]/86 text-[#FAF5EE]/70 hover:border-white/30 hover:text-white'
              }`}
            >
              <Compass
                className={`h-3.5 w-3.5 ${
                  hud.cameraPreset === 'auto' ? 'text-[#38BDF8]' : 'text-[#FAF5EE]/60'
                }`}
              />
              <span>
                {hud.cameraPreset === 'auto' ? `Auto · ${hud.autoViewFocus}` : 'Auto-View'}
              </span>
            </button>

            <button
              type="button"
              onClick={onCycleCamera}
              title="Cycle 3D camera preset (V)"
              className="hidden sm:flex h-9 items-center gap-1 rounded-xl border border-white/12 bg-[#0d0806]/86 px-2.5 text-[11px] font-medium text-[#FAF5EE]/85 transition-colors hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Camera className="h-3.5 w-3.5 text-[#FAF5EE]/70" />
              <span>{CAMERA_LABELS[hud.cameraPreset]}</span>
            </button>

            <button
              type="button"
              onClick={onResetOrbit}
              title="Reset 360° camera angle & re-engage Auto-View (0)"
              className="hidden lg:flex h-9 items-center gap-1 rounded-xl border border-white/12 bg-[#0d0806]/86 px-2 font-mono-num text-[11px] font-semibold text-[#FDE047] transition-colors hover:border-white/30 cursor-pointer whitespace-nowrap"
            >
              <span>{hud.orbitAngleDeg}°</span>
            </button>

            <button
              type="button"
              onClick={onCycleRealm}
              title="Switch unlocked 3D realm"
              aria-label="Switch 3D realm"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#0d0806]/86 transition-colors hover:border-white/30 cursor-pointer"
            >
              <Globe className="h-4 w-4" style={{ color: realm.accentHex }} />
            </button>

            <button
              type="button"
              onClick={() => setControlsVisible((v) => !v)}
              title={controlsVisible ? 'Hide on-screen controls' : 'Show on-screen controls'}
              aria-label={controlsVisible ? 'Hide on-screen controls' : 'Show on-screen controls'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#0d0806]/86 text-[#FAF5EE]/80 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            >
              {controlsVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              title={musicEnabled ? 'Mute Spire music pulse' : 'Enable Spire music pulse'}
              aria-label={musicEnabled ? 'Disable music pulse' : 'Enable music pulse'}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border bg-[#0d0806]/86 transition-colors hover:border-white/30 cursor-pointer ${
                musicEnabled && !muted
                  ? 'border-[#FBBF24]/35 text-[#FDE047]'
                  : 'border-white/12 text-[#FAF5EE]/45'
              }`}
            >
              <Music className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#0d0806]/86 text-[#FAF5EE]/85 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onTogglePause}
              title="Pause climb (Esc)"
              aria-label="Pause climb"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#0d0806]/86 text-[#FAF5EE]/85 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {/* Active Blessing Timer (Compact, below top-right controls) */}
          {hud.blessing && (
            <div className="flex flex-col rounded-xl border border-white/12 bg-[#0d0806]/86 px-2.5 py-1.5 text-[11px] shadow-lg min-w-[116px]">
              <div className="flex items-center justify-between gap-2 font-medium text-[#FAF5EE]">
                <span className="inline-flex items-center gap-1">
                  {hud.blessing === 'shield' && <Shield className="h-3 w-3 text-[#38BDF8]" />}
                  {hud.blessing === 'double' && <Sparkles className="h-3 w-3 text-[#FDE047]" />}
                  {hud.blessing === 'surge' && <Zap className="h-3 w-3 text-[#FF6B1A]" />}
                  <span>
                    {hud.blessing === 'shield'
                      ? 'Aegis'
                      : hud.blessing === 'double'
                        ? 'Air Surge'
                        : 'Solar'}
                  </span>
                </span>
                <span className="font-mono-num text-[#FAF5EE]/75">
                  {Math.ceil(hud.blessingTime)}s
                </span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (hud.blessingTime / Math.max(0.1, hud.blessingMaxTime)) * 100)
                    )}%`,
                    backgroundColor:
                      hud.blessing === 'shield'
                        ? '#38BDF8'
                        : hud.blessing === 'double'
                          ? '#FDE047'
                          : '#FF6B1A',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* DIEGETIC MAGMA PROXIMITY GAUGE (Far-Left Vertical Edge, above Bottom-Left Joystick) */}
      <div
        className="pointer-events-none fixed left-3 sm:left-4 bottom-[140px] sm:bottom-[152px] flex flex-col items-center gap-1"
        aria-label={`Magma distance ${hud.magmaDistanceMeters.toFixed(1)} meters`}
      >
        <div
          className="flex flex-col items-center rounded-xl border bg-[#0d0806]/84 px-1.5 py-2 shadow-lg"
          style={{
            borderColor: hud.abyssDanger
              ? 'rgba(251,113,133,0.65)'
              : 'rgba(255,255,255,0.12)',
          }}
        >
          <Flame className="h-3.5 w-3.5" style={{ color: magmaBarColor }} />
          <div className="my-1.5 relative h-24 w-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="absolute inset-x-0 bottom-0 rounded-full transition-all duration-150"
              style={{
                height: `${Math.max(8, Math.min(100, hud.magmaPressurePct))}%`,
                background: `linear-gradient(0deg, #E11D48 0%, ${magmaBarColor} 100%)`,
              }}
            />
          </div>
          <span
            className="font-mono-num text-[10px] font-semibold"
            style={{ color: hud.abyssDanger ? '#FDA4AF' : '#FAF5EE' }}
          >
            {hud.magmaDistanceMeters.toFixed(0)}m
          </span>
        </div>
      </div>

      {/* SPLIT BOTTOM-LEFT & BOTTOM-RIGHT CONTROLS (Center & Bottom-Center 100% Open!) */}
      {controlsVisible && (
        <>
          {/* BOTTOM-LEFT: Sculpted 3D Arcade Joystick (🕹) */}
          <div className="pointer-events-auto fixed bottom-3.5 left-3.5 sm:bottom-5 sm:left-5">
            <VirtualJoystick
              onMoveVector={onAnalogMove}
              onOrbitDelta={onAdjustOrbit}
              onQuickDash={onTriggerDash}
              accentHex={realm.accentHex}
            />
          </div>

          {/* BOTTOM-RIGHT: Ergonomic Action Cluster (Primary Jump + Dash / Slam / Nova / Chrono) */}
          <div className="pointer-events-auto fixed bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 flex items-end gap-2">
            {/* Secondary Ability 2x2 Stack (Left of Jump) */}
            <div className="grid grid-cols-2 gap-1.5">
              {/* Chrono Slow */}
              <button
                type="button"
                onClick={onTriggerChrono}
                disabled={!chronoReady}
                className="flex h-12 w-[66px] sm:h-[52px] sm:w-[74px] flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-colors hover:border-[#38BDF8]/65 disabled:opacity-50 cursor-pointer active:scale-95"
                style={{
                  borderColor: hud.chronoActive
                    ? 'rgba(56,189,248,0.85)'
                    : 'rgba(255,255,255,0.14)',
                  backgroundColor: hud.chronoActive ? '#0a1c29' : 'rgba(13,8,6,0.86)',
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#FAF5EE] whitespace-nowrap">
                  <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span className="font-mono-num text-[10px] text-[#FAF5EE]/65">
                    {hud.chronoActive
                      ? 'ON'
                      : chronoReady
                        ? 'C'
                        : `${Math.ceil(hud.chronoCooldown)}s`}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-[#FAF5EE]/85 whitespace-nowrap">
                    Chrono
                  </span>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full bg-[#38BDF8]" style={{ width: `${chronoPct}%` }} />
                  </div>
                </div>
              </button>

              {/* Ember Nova */}
              <button
                type="button"
                onClick={onTriggerNova}
                disabled={!novaReady}
                className="flex h-12 w-[66px] sm:h-[52px] sm:w-[74px] flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                style={{
                  borderColor: novaReady
                    ? 'rgba(253,224,71,0.72)'
                    : 'rgba(255,255,255,0.14)',
                  backgroundColor: novaReady ? '#261409' : 'rgba(13,8,6,0.86)',
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#FAF5EE] whitespace-nowrap">
                  <Flame
                    className="h-3.5 w-3.5"
                    style={{ color: novaReady ? '#FDE047' : '#A1A1AA' }}
                  />
                  <span className="font-mono-num text-[10px] text-[#FDE047]">
                    {novaReady ? 'Q' : `${Math.round(hud.fury)}%`}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-[#FAF5EE]/85 whitespace-nowrap">
                    Nova
                  </span>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full"
                      style={{
                        width: `${hud.fury}%`,
                        background: novaReady
                          ? 'linear-gradient(90deg, #FF6B1A, #FDE047)'
                          : '#9A5B25',
                      }}
                    />
                  </div>
                </div>
              </button>

              {/* Meteor Slam */}
              <button
                type="button"
                onClick={onTriggerSlam}
                disabled={!slamReady}
                className="flex h-12 w-[66px] sm:h-[52px] sm:w-[74px] flex-col justify-between rounded-xl border border-white/14 bg-[#0d0806]/86 px-2 py-1.5 text-left transition-colors hover:border-[#FB7185]/65 disabled:opacity-50 cursor-pointer active:scale-95"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#FAF5EE] whitespace-nowrap">
                  <ArrowDown className="h-3.5 w-3.5 text-[#FB7185]" />
                  <span className="font-mono-num text-[10px] text-[#FAF5EE]/65">
                    {slamReady ? 'S' : `${hud.slamCooldown.toFixed(1)}s`}
                  </span>
                </div>
                <span className="text-[10px] font-medium text-[#FAF5EE]/85 whitespace-nowrap">
                  Slam
                </span>
              </button>

              {/* Solar Dash (with Solar-Snap Lock-On Highlight) */}
              <button
                type="button"
                onClick={onTriggerDash}
                disabled={!dashReady}
                className="flex h-12 w-[66px] sm:h-[52px] sm:w-[74px] flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                style={{
                  borderColor:
                    dashReady && hud.lockOnActive
                      ? 'rgba(253,224,71,0.85)'
                      : 'rgba(255,255,255,0.14)',
                  backgroundColor:
                    dashReady && hud.lockOnActive ? '#26180a' : 'rgba(13,8,6,0.86)',
                }}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-[#FAF5EE] whitespace-nowrap">
                  <Wind
                    className="h-3.5 w-3.5"
                    style={{ color: dashReady && hud.lockOnActive ? '#FDE047' : '#FF8C42' }}
                  />
                  <span
                    className="font-mono-num text-[10px]"
                    style={{
                      color:
                        dashReady && hud.lockOnActive
                          ? '#FDE047'
                          : 'rgba(250,245,238,0.65)',
                    }}
                  >
                    {dashReady
                      ? hud.lockOnActive
                        ? 'SNAP'
                        : 'Shift'
                      : `${hud.dashCooldown.toFixed(1)}s`}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-[#FAF5EE]/85 whitespace-nowrap">
                    Dash
                  </span>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full"
                      style={{
                        width: `${dashPct}%`,
                        backgroundColor: hud.lockOnActive ? '#FDE047' : '#FF6B1A',
                      }}
                    />
                  </div>
                </div>
              </button>
            </div>

            {/* Primary Large JUMP / Wall-Kick Thumb Button (Far Bottom-Right Corner) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onJumpButtonHeld(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                onJumpButtonHeld(false);
              }}
              onPointerCancel={() => onJumpButtonHeld(false)}
              onPointerLeave={() => onJumpButtonHeld(false)}
              className="flex h-[102px] w-[72px] sm:h-[110px] sm:w-[80px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#38BDF8]/65 bg-[#0c1e2e]/92 text-center shadow-xl transition-transform hover:border-[#7DD3FC] active:scale-95 cursor-pointer touch-none"
            >
              <ArrowUp className="h-6 w-6 text-[#38BDF8]" />
              <span className="font-display text-xs sm:text-sm font-bold text-[#FAF5EE] whitespace-nowrap">
                {hud.wallSliding ? 'Kick' : 'Jump'}
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-[#7DD3FC]">
                {hud.jumpsRemaining}/{hud.maxJumps}
              </span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
