import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  Clock,
  Compass,
  Crown,
  Feather,
  Flame,
  Gamepad2,
  Globe,
  Music,
  Pause,
  RotateCcw,
  Shield,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  CameraPreset,
  ControlLayoutMode,
  ControlSettings,
  DEFAULT_CONTROL_SETTINGS,
  FloatingPopup,
  HudSnapshot,
  RadarBlip,
  REALMS,
  SteeringProfileId,
  StyleRank,
  TARGET_EMBERS,
  TARGET_FLOOR,
} from '../game/types';
import { VirtualJoystick } from './VirtualJoystick';

interface GameHudProps {
  hud: HudSnapshot;
  isFirstRun: boolean;
  muted: boolean;
  musicEnabled: boolean;
  controlSettings: ControlSettings;
  onUpdateControlSettings: (next: ControlSettings) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onTogglePause: () => void;
  onAnalogMove: (x: number, y: number) => void;
  onJumpButtonHeld: (pressed: boolean) => void;
  onTriggerParryOrSlam: () => void;
  onTriggerTether: () => void;
  onTriggerDash: () => void;
  onTriggerSmartMobility: () => void;
  onTriggerSmartUltimate: () => void;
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
 * Diegetic 360° Curved Perimeter Threat Radar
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

/**
 * Tactile Circular Action Orb with SVG Radial Cooldown Sweep
 */
function RadialActionOrb({
  label,
  hotkey,
  pct,
  accent,
  ready,
  highlighted,
  size = 58,
  bgHex,
  onClick,
  title,
  children,
}: {
  label: string;
  hotkey: string;
  pct: number;
  accent: string;
  ready: boolean;
  highlighted?: boolean;
  size?: number;
  bgHex?: string;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  const r = size / 2 - 3;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0, Math.min(100, pct)) / 100);

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (ready) onClick();
      }}
      disabled={!ready}
      title={title}
      className="relative flex flex-col items-center justify-center rounded-full text-center transition-transform active:scale-92 disabled:opacity-55 cursor-pointer touch-none shadow-lg"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: bgHex ?? (highlighted ? '#22140a' : 'rgba(13,8,6,0.92)'),
        boxShadow: highlighted
          ? `0 6px 18px rgba(0,0,0,0.72), 0 0 14px ${accent}55`
          : '0 6px 14px rgba(0,0,0,0.68)',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="pointer-events-none absolute inset-0 -rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="2.6"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={ready || highlighted ? accent : `${accent}88`}
          strokeWidth={highlighted ? '3.4' : '2.6'}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-center justify-center leading-none">
        {children}
        <span
          className="mt-0.5 text-[9px] font-bold tracking-tight whitespace-nowrap"
          style={{ color: highlighted ? accent : '#FAF5EE' }}
        >
          {label}
        </span>
        <span className="font-mono-num text-[8px] text-[#FAF5EE]/60 whitespace-nowrap">
          {hotkey}
        </span>
      </div>
    </button>
  );
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  isFirstRun,
  muted,
  musicEnabled,
  controlSettings,
  onUpdateControlSettings,
  onToggleMute,
  onToggleMusic,
  onTogglePause,
  onAnalogMove,
  onJumpButtonHeld,
  onTriggerParryOrSlam,
  onTriggerTether,
  onTriggerDash,
  onTriggerSmartMobility,
  onTriggerSmartUltimate,
  onTriggerNova,
  onTriggerChrono,
  onCycleCamera,
  onToggleAutoView,
  onAdjustOrbit,
  onResetOrbit,
  onCycleRealm,
}) => {
  const [studioOpen, setStudioOpen] = useState(false);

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

  const tetherReady = hud.tetherCooldown <= 0.01 && !hud.tetherActive && hud.tetherTargetKind !== 'none';
  const tetherCooldownReady = hud.tetherCooldown <= 0.01;
  const tetherPct = tetherCooldownReady
    ? 100
    : Math.max(
        0,
        Math.min(100, (1 - hud.tetherCooldown / Math.max(0.1, hud.tetherMaxCooldown)) * 100)
      );

  // Context-Aware Slam (airborne) / Solar Parry (grounded)
  const isParryMode = hud.onGround;
  const slamOrParryReady = isParryMode
    ? hud.parryCooldown <= 0.01 && !hud.parryActive
    : hud.slamCooldown <= 0.01 && !hud.slamActive;
  const slamOrParryPct = isParryMode
    ? hud.parryCooldown <= 0.01
      ? 100
      : Math.max(0, Math.min(100, (1 - hud.parryCooldown / Math.max(0.1, hud.parryMaxCooldown)) * 100))
    : hud.slamCooldown <= 0.01
      ? 100
      : Math.max(0, Math.min(100, (1 - hud.slamCooldown / 1.3) * 100));

  const novaCost = Math.max(1, hud.novaCost || 35);
  const novaReady = hud.fury >= novaCost;
  const novaChargePct = Math.min(100, (hud.fury / novaCost) * 100);
  const chronoReady = hud.chronoCooldown <= 0.01 && !hud.chronoActive;
  const chronoPct = hud.chronoActive
    ? 100
    : chronoReady
      ? 100
      : Math.max(
          0,
          Math.min(100, (1 - hud.chronoCooldown / Math.max(0.1, hud.chronoMaxCooldown)) * 100)
        );

  // Smart Mobility & Smart Ultimate state for Simple Mode
  const smartMobilityIsTether = !dashReady && tetherReady;
  const smartMobilityReady = dashReady || tetherReady;
  const smartUltimateIsNova = novaReady || (!chronoReady && !hud.chronoActive);
  const smartUltimateReady = novaReady || chronoReady;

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

  const isMirrored = controlSettings.handedness === 'left';
  const showControls = controlSettings.layout !== 'zen';

  const patchSettings = (patch: Partial<ControlSettings>) => {
    onUpdateControlSettings({ ...controlSettings, ...patch });
  };

  // Primary Circular Jump / Wall-Kick / Hold-Glide Orb for Radial Arc Mode
  const jumpOrbSize = 86;
  const jumpOrbR = jumpOrbSize / 2 - 4;
  const jumpOrbCirc = 2 * Math.PI * jumpOrbR;
  const jumpChargeFrac = hud.maxJumps > 0 ? hud.jumpsRemaining / hud.maxJumps : 1;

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
                <span className="font-semibold text-[#38BDF8]">Air {hud.airChain}x</span>
              </>
            )}
          </div>

          {/* Live Combat Style Rank + SpireDirector Flow Score */}
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num text-[#FAF5EE]/65">
            <span className="inline-flex items-center gap-1.5">
              <strong
                className="font-display text-xs font-extrabold tracking-tight"
                style={{ color: styleColor }}
              >
                {hud.styleRank}
              </strong>
              <span style={{ color: styleColor }}>{hud.styleMultiplier.toFixed(2)}x</span>
              <span className="text-white/20">·</span>
              <Activity className="h-3 w-3" style={{ color: flowColor }} />
              <span style={{ color: flowColor }}>
                {hud.flowBand} {hud.flowScore}
              </span>
            </span>
            {hud.gliding ? (
              <span className="font-semibold text-[#7DD3FC]">Glide</span>
            ) : hud.clutchActive ? (
              <span className="font-semibold text-[#FDA4AF]">Clutch</span>
            ) : (
              <span className="text-[#FAF5EE]/50">T{hud.threatLevel}</span>
            )}
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${Math.max(4, hud.stylePoints)}%`,
                backgroundColor: styleColor,
              }}
            />
          </div>

          {/* Live Spire Directive Micro-Loop Tracker */}
          {hud.activeDirective && (
            <div className="mt-1 border-t border-white/10 pt-1.5">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span
                  className="font-semibold truncate max-w-[140px]"
                  style={{ color: hud.activeDirective.accentHex }}
                >
                  {hud.activeDirective.detail}
                </span>
                <span className="font-mono-num font-bold text-[#FAF5EE]/85 shrink-0">
                  {Math.min(hud.activeDirective.progress, hud.activeDirective.target)}/
                  {hud.activeDirective.target}
                </span>
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.min(
                      100,
                      (hud.activeDirective.progress / Math.max(1, hud.activeDirective.target)) * 100
                    )}%`,
                    backgroundColor: hud.activeDirective.accentHex,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Center: 8-Zone Progress, Active Mutator, Warden Adaptation & Synergy Callout */}
        <div className="flex flex-col items-center gap-1.5 max-w-[340px]">
          <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#0d0806]/86 px-3.5 py-1.5 shadow-lg min-w-[180px] sm:min-w-[230px]">
            <div className="flex items-center gap-2 text-xs font-medium text-[#FAF5EE]">
              <Crown className="h-3.5 w-3.5 text-[#FBBF24] shrink-0" />
              <span className="font-mono-num font-semibold whitespace-nowrap">
                {isDaily
                  ? `Daily · F${hud.floor}`
                  : isEndless
                    ? `Floor ${hud.floor}`
                    : `Floor ${hud.floor}/${TARGET_FLOOR}`}
              </span>
              <span className="text-white/20" aria-hidden="true">
                ·
              </span>
              <span className="truncate max-w-[125px] text-[#FAF5EE]/80">
                Z{hud.zoneIndex} {hud.zoneName}
              </span>
            </div>

            <div className="mt-1 flex items-center gap-2 text-[10px] text-[#FAF5EE]/65 whitespace-nowrap">
              <span>{hud.zoneMutatorLabel}</span>
              {hud.zoneMutator === 'curved_polarity' && (
                <span className="inline-flex items-center gap-0.5 font-mono-num text-[#38BDF8]">
                  {hud.polaritySign >= 0 ? (
                    <ArrowRight className="h-2.5 w-2.5" />
                  ) : (
                    <ArrowLeft className="h-2.5 w-2.5" />
                  )}
                  <span>{hud.polaritySign >= 0 ? 'East' : 'West'}</span>
                </span>
              )}
              {hud.gamepadConnected && (
                <span className="inline-flex items-center gap-0.5 text-[#34D399]">
                  <Gamepad2 className="h-2.5 w-2.5" />
                  <span>Pad</span>
                </span>
              )}
            </div>

            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.max(3, floorProgress)}%`,
                  background: `linear-gradient(90deg, ${realm.accentHex}, #FDE047)`,
                }}
              />
            </div>

            {hud.abyssDanger ? (
              <div className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-[#FDA4AF] whitespace-nowrap">
                <AlertTriangle className="h-3 w-3" />
                <span>Abyss Rising · {hud.magmaDistanceMeters.toFixed(1)}m</span>
              </div>
            ) : activeEventMeta ? (
              <div
                className="mt-1 text-[11px] font-semibold whitespace-nowrap"
                style={{ color: activeEventMeta.color }}
              >
                {activeEventMeta.name} · {hud.eventTimer}s
              </div>
            ) : null}
          </div>

          {/* Spire Warden / Floor 88 Sovereign Boss Health & Adaptation Stance Bar */}
          {hud.activeWarden && (
            <div className="w-[260px] sm:w-[320px] rounded-xl border border-[#FB7185]/45 bg-[#19090d]/92 px-3 py-2 shadow-xl">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#FFE4E6]">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Skull className="h-3.5 w-3.5 text-[#FB7185] shrink-0" />
                  <span className="truncate">{hud.activeWarden.name}</span>
                </span>
                <span className="font-mono-num text-[11px] text-[#FDA4AF] shrink-0">
                  {hud.activeWarden.isFinalBoss
                    ? `P${hud.activeWarden.phase}/${hud.activeWarden.maxPhases} · ${hud.activeWarden.hp}/${hud.activeWarden.maxHp}`
                    : `${hud.activeWarden.hp}/${hud.activeWarden.maxHp}`}
                </span>
              </div>
              <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${Math.max(
                      4,
                      (hud.activeWarden.hp / Math.max(1, hud.activeWarden.maxHp)) * 100
                    )}%`,
                    background: hud.activeWarden.isFinalBoss
                      ? 'linear-gradient(90deg, #FF6B1A, #FDE047)'
                      : 'linear-gradient(90deg, #E11D48, #FB7185)',
                  }}
                />
              </div>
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
              key={`synergy-${hud.activeSynergy.id}`}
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
              key={`banner-${hud.banner.id}`}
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

        {/* Top-Right: Auto-View, Camera, Control Studio, Realm, Audio, Pause */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleAutoView}
              title="Toggle intelligent Auto-View camera"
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
              <span className="hidden md:inline">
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
              <span className="hidden lg:inline">{CAMERA_LABELS[hud.cameraPreset]}</span>
            </button>

            <button
              type="button"
              onClick={onResetOrbit}
              title="Reset 360° camera angle (0)"
              className="hidden xl:flex h-9 items-center gap-1 rounded-xl border border-white/12 bg-[#0d0806]/86 px-2 font-mono-num text-[11px] font-semibold text-[#FDE047] transition-colors hover:border-white/30 cursor-pointer whitespace-nowrap"
            >
              <span>{hud.orbitAngleDeg}°</span>
            </button>

            <button
              type="button"
              onClick={() => setStudioOpen((v) => !v)}
              title="Dynamic Control Studio: switch Radial / Dock / Zen layout, mirror handedness, scale & assists"
              aria-label="Open Dynamic Control Studio"
              className={`flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                studioOpen
                  ? 'border-[#FDE047]/75 bg-[#29170a] text-[#FDE047]'
                  : 'border-white/15 bg-[#0d0806]/88 text-[#FAF5EE]/85 hover:border-white/35 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#FBBF24]" />
              <span className="hidden sm:inline">Controls</span>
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
              onClick={onToggleMusic}
              title={musicEnabled ? 'Mute Spire music pulse' : 'Enable Spire music pulse'}
              aria-label={musicEnabled ? 'Disable music pulse' : 'Enable music pulse'}
              className={`hidden sm:flex h-9 w-9 items-center justify-center rounded-xl border bg-[#0d0806]/86 transition-colors hover:border-white/30 cursor-pointer ${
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

          {/* LIVE DYNAMIC CONTROL STUDIO POPOVER (Solid Obsidian, zero blur stall) */}
          {studioOpen && (
            <div className="pointer-events-auto max-h-[78vh] overflow-y-auto w-[290px] sm:w-[320px] rounded-2xl border border-white/15 bg-[#0e0907] p-3.5 shadow-2xl flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#FBBF24]" />
                  <span className="font-display text-xs font-bold text-[#FAF5EE]">
                    Control & Steering Studio
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setStudioOpen(false)}
                  aria-label="Close control studio"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#FAF5EE]/65 hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Layout Mode Selector */}
              <div>
                <div className="mb-1.5 text-[10px] font-medium text-[#FAF5EE]/60">
                  Control Layout
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-lg border border-white/10 bg-[#150e0b] p-1">
                  {(
                    [
                      { id: 'simple', label: 'Simple' },
                      { id: 'radial', label: 'Pro Arc' },
                      { id: 'dock', label: 'Dock' },
                      { id: 'zen', label: 'Zen' },
                    ] as { id: ControlLayoutMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => patchSettings({ layout: opt.id })}
                      className={`rounded-md py-1.5 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        controlSettings.layout === opt.id
                          ? 'bg-[#2a170d] text-[#FDE047] border border-[#FF6B1A]/50'
                          : 'text-[#FAF5EE]/65 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Steering Feel Preset */}
              <div>
                <div className="mb-1.5 text-[10px] font-medium text-[#FAF5EE]/60">
                  Steering Feel Preset
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-white/10 bg-[#150e0b] p-1">
                  {(
                    [
                      { id: 'precision', label: 'Precision', sens: 0.9, dz: 0.1 },
                      { id: 'balanced', label: 'Balanced', sens: 1.0, dz: 0.08 },
                      { id: 'pro', label: 'Arcade Pro', sens: 1.2, dz: 0.05 },
                    ] as { id: SteeringProfileId; label: string; sens: number; dz: number }[]
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        patchSettings({
                          steeringProfile: preset.id,
                          steeringSensitivity: preset.sens,
                          deadzone: preset.dz,
                        })
                      }
                      className={`rounded-md py-1 text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        controlSettings.steeringProfile === preset.id
                          ? 'bg-[#0c2130] text-[#7DD3FC] border border-[#38BDF8]/50'
                          : 'text-[#FAF5EE]/65 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Steering Sensitivity & Deadzone Sliders */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[10px] text-[#FAF5EE]/70">
                  <span className="flex justify-between font-mono-num">
                    <span>Sensitivity</span>
                    <span className="text-[#FDE047]">
                      {Math.round(controlSettings.steeringSensitivity * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={75}
                    max={140}
                    step={5}
                    value={Math.round(controlSettings.steeringSensitivity * 100)}
                    onChange={(e) =>
                      patchSettings({ steeringSensitivity: Number(e.target.value) / 100 })
                    }
                    className="accent-[#FF6B1A] cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#FAF5EE]/70">
                  <span className="flex justify-between font-mono-num">
                    <span>Deadzone</span>
                    <span className="text-[#7DD3FC]">
                      {Math.round(controlSettings.deadzone * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={4}
                    max={18}
                    step={1}
                    value={Math.round(controlSettings.deadzone * 100)}
                    onChange={(e) => patchSettings({ deadzone: Number(e.target.value) / 100 })}
                    className="accent-[#38BDF8] cursor-pointer"
                  />
                </label>
              </div>

              {/* Handedness */}
              <div>
                <div className="mb-1.5 text-[10px] font-medium text-[#FAF5EE]/60">
                  Handedness Mirror
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-[#150e0b] p-1">
                  <button
                    type="button"
                    onClick={() => patchSettings({ handedness: 'right' })}
                    className={`rounded-md py-1 text-[11px] font-semibold cursor-pointer ${
                      controlSettings.handedness === 'right'
                        ? 'bg-[#0c2130] text-[#7DD3FC] border border-[#38BDF8]/50'
                        : 'text-[#FAF5EE]/65 hover:text-white'
                    }`}
                  >
                    Standard (L Stick)
                  </button>
                  <button
                    type="button"
                    onClick={() => patchSettings({ handedness: 'left' })}
                    className={`rounded-md py-1 text-[11px] font-semibold cursor-pointer ${
                      controlSettings.handedness === 'left'
                        ? 'bg-[#0c2130] text-[#7DD3FC] border border-[#38BDF8]/50'
                        : 'text-[#FAF5EE]/65 hover:text-white'
                    }`}
                  >
                    Mirrored (R Stick)
                  </button>
                </div>
              </div>

              {/* Scale, Opacity & Master Volume Sliders */}
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[10px] text-[#FAF5EE]/70">
                  <span className="flex justify-between font-mono-num">
                    <span>HUD Size</span>
                    <span className="text-[#FDE047]">{Math.round(controlSettings.scale * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={85}
                    max={125}
                    step={5}
                    value={Math.round(controlSettings.scale * 100)}
                    onChange={(e) => patchSettings({ scale: Number(e.target.value) / 100 })}
                    className="accent-[#FF6B1A] cursor-pointer"
                  />
                </label>

                <label className="flex flex-col gap-1 text-[10px] text-[#FAF5EE]/70">
                  <span className="flex justify-between font-mono-num">
                    <span>Opacity</span>
                    <span className="text-[#7DD3FC]">
                      {Math.round(controlSettings.opacity * 100)}%
                    </span>
                  </span>
                  <input
                    type="range"
                    min={45}
                    max={100}
                    step={5}
                    value={Math.round(controlSettings.opacity * 100)}
                    onChange={(e) => patchSettings({ opacity: Number(e.target.value) / 100 })}
                    className="accent-[#38BDF8] cursor-pointer"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-[10px] text-[#FAF5EE]/70">
                <span className="flex justify-between font-mono-num">
                  <span>Master Audio Volume</span>
                  <span className="text-[#34D399]">
                    {Math.round(controlSettings.masterVolume * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round(controlSettings.masterVolume * 100)}
                  onChange={(e) => patchSettings({ masterVolume: Number(e.target.value) / 100 })}
                  className="accent-[#34D399] cursor-pointer"
                />
              </label>

              {/* Dynamic Behavior & Commercial Comfort Toggles */}
              <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2">
                {[
                  {
                    key: 'cameraRelativeSteering' as const,
                    label: '360° Camera-Aligned Steer',
                    desc: 'Auto-aligns left/right when orbiting behind tower',
                  },
                  {
                    key: 'smartAssist' as const,
                    label: 'Smart Ledge Vault',
                    desc: 'Auto-mantle near-miss platform edges',
                  },
                  {
                    key: 'flickToDash' as const,
                    label: 'Flick-to-Dash',
                    desc: 'Fast stick throw triggers Solar Dash',
                  },
                  {
                    key: 'floatingStick' as const,
                    label: 'Floating Joystick',
                    desc: 'Snaps under thumb anywhere in corner',
                  },
                  {
                    key: 'autoPauseOnBlur' as const,
                    label: 'Auto-Pause on Tab Switch',
                    desc: 'Pauses climb automatically if window loses focus',
                  },
                  {
                    key: 'hapticsEnabled' as const,
                    label: 'Touch Haptics',
                    desc: 'Subtle vibration cues on stick & dash zones',
                  },
                  {
                    key: 'reducedShake' as const,
                    label: 'Reduced Screen Shake',
                    desc: 'Softens impact camera shake for comfort',
                  },
                ].map((item) => {
                  const active = controlSettings[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => patchSettings({ [item.key]: !active })}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#150e0b] px-2.5 py-1.5 text-left hover:border-white/20 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-[#FAF5EE]">{item.label}</div>
                        <div className="text-[10px] text-[#FAF5EE]/50 truncate">{item.desc}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded-md px-1.5 py-0.5 font-mono-num text-[10px] font-bold ${
                          active ? 'bg-[#0d281f] text-[#34D399]' : 'bg-white/5 text-[#FAF5EE]/45'
                        }`}
                      >
                        {active ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Footer: Quick Keys + Reset */}
              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-[#FAF5EE]/55">
                <span>Space Jump/Glide · Shift Dash · S Parry/Slam</span>
                <button
                  type="button"
                  onClick={() => onUpdateControlSettings({ ...DEFAULT_CONTROL_SETTINGS })}
                  className="inline-flex items-center gap-1 text-[#FDE047] hover:underline cursor-pointer shrink-0 ml-2"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>
          )}

          {/* Active Blessing Timer */}
          {hud.blessing && !studioOpen && (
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

      {/* DIEGETIC MAGMA PROXIMITY GAUGE (Tracks Stick Side so Radial Arc stays clear) */}
      <div
        className={`pointer-events-none fixed bottom-[156px] sm:bottom-[168px] flex flex-col items-center gap-1 ${
          isMirrored ? 'right-3 sm:right-4' : 'left-3 sm:left-4'
        }`}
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

      {/* DYNAMIC ERGONOMIC GAMEPLAY CONTROLS (Radial Arc OR Tactical Dock, Mirrorable & Scalable) */}
      {showControls && (
        <>
          {/* JOYSTICK CLUSTER */}
          <div
            className={`pointer-events-auto fixed bottom-3.5 sm:bottom-5 ${
              isMirrored
                ? 'right-3.5 sm:right-5 origin-bottom-right'
                : 'left-3.5 sm:left-5 origin-bottom-left'
            }`}
            style={{
              opacity: controlSettings.opacity,
              transform: `scale(${controlSettings.scale})`,
            }}
          >
            <VirtualJoystick
              onMoveVector={onAnalogMove}
              onOrbitDelta={onAdjustOrbit}
              onQuickDash={onTriggerDash}
              accentHex={realm.accentHex}
              handedness={controlSettings.handedness}
              floating={controlSettings.floatingStick}
              flickToDash={controlSettings.flickToDash}
              deadzone={controlSettings.deadzone}
              steeringProfile={controlSettings.steeringProfile}
              hapticsEnabled={controlSettings.hapticsEnabled}
            />
          </div>

          {/* SUBTLE FIRST-RUN QUICK TIP (Floors 1-2 only, non-blocking) */}
          {isFirstRun && hud.floor <= 2 && (
            <div className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-2 rounded-xl border border-white/12 bg-[#0d0806]/86 px-3.5 py-1.5 text-[11px] text-[#FAF5EE]/80 shadow-lg whitespace-nowrap">
              <span className="text-[#38BDF8] font-semibold">Move</span>
              <span>Stick / A-D</span>
              <span className="text-white/20">·</span>
              <span className="text-[#38BDF8] font-semibold">Jump / Glide</span>
              <span>Space</span>
              <span className="text-white/20">·</span>
              <span className="text-[#FF8C42] font-semibold">Dash / Snap</span>
              <span>Shift</span>
              <span className="text-white/20">·</span>
              <span className="text-[#FDE047] font-semibold">Parry / Slam</span>
              <span>S</span>
            </div>
          )}

          {/* ACTION CLUSTER: SIMPLE USER-FRIENDLY SMART MODE (Default: 3 Big Buttons + Smart Ultimate) */}
          {controlSettings.layout === 'simple' ? (
            <div
              className={`pointer-events-none fixed bottom-3.5 sm:bottom-5 h-[192px] w-[198px] ${
                isMirrored
                  ? 'left-3.5 sm:left-5 origin-bottom-left'
                  : 'right-3.5 sm:right-5 origin-bottom-right'
              }`}
              style={{
                opacity: controlSettings.opacity,
                transform: `scale(${controlSettings.scale})`,
              }}
            >
              {/* 1. BIG PRIMARY JUMP / HOLD-GLIDE ORB */}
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
                title="Tap to Jump / Double Jump / Wall-Kick · Hold midair to Glide (Space)"
                className={`pointer-events-auto absolute bottom-0 flex flex-col items-center justify-center rounded-full text-center shadow-2xl transition-transform active:scale-94 cursor-pointer touch-none ${
                  isMirrored ? 'left-0' : 'right-0'
                }`}
                style={{
                  width: '90px',
                  height: '90px',
                  background: hud.gliding
                    ? 'radial-gradient(circle at 35% 30%, #164e63 0%, #082f49 70%, #04131f 100%)'
                    : 'radial-gradient(circle at 35% 30%, #102a42 0%, #0a1826 70%, #060d14 100%)',
                  boxShadow: hud.gliding
                    ? '0 8px 24px rgba(0,0,0,0.78), 0 0 18px rgba(56,189,248,0.55)'
                    : '0 8px 22px rgba(0,0,0,0.75)',
                }}
              >
                <svg
                  width={90}
                  height={90}
                  viewBox="0 0 90 90"
                  className="pointer-events-none absolute inset-0 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx={45}
                    cy={45}
                    r={41}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx={45}
                    cy={45}
                    r={41}
                    fill="none"
                    stroke={hud.gliding ? '#FDE047' : '#38BDF8'}
                    strokeWidth="4"
                    strokeDasharray={2 * Math.PI * 41}
                    strokeDashoffset={2 * Math.PI * 41 * (1 - jumpChargeFrac)}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="relative z-10 flex flex-col items-center">
                  {hud.gliding ? (
                    <Feather className="h-5 w-5 text-[#FDE047]" />
                  ) : (
                    <ArrowUp className="h-5 w-5 text-[#38BDF8]" />
                  )}
                  <span className="font-display text-xs font-bold text-[#FAF5EE] leading-tight">
                    {hud.gliding ? 'Glide' : hud.wallSliding ? 'Kick' : 'Jump'}
                  </span>
                  <span className="font-mono-num text-[9px] font-semibold text-[#7DD3FC]">
                    {hud.jumpsRemaining}/{hud.maxJumps} · Hold
                  </span>
                </div>
              </button>

              {/* 2. SMART MOBILITY ORB (Dash / Snap, auto-switches to Tether when Dash is recharging) */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '8px',
                  ...(isMirrored ? { left: '104px' } : { right: '104px' }),
                }}
              >
                <RadialActionOrb
                  label={
                    smartMobilityIsTether
                      ? hud.tetherTargetKind === 'enemy'
                        ? 'Strike'
                        : 'Vault'
                      : dashReady && hud.lockOnActive
                        ? 'Snap'
                        : 'Dash'
                  }
                  hotkey={
                    smartMobilityIsTether
                      ? 'G'
                      : dashReady
                        ? 'Shift'
                        : `${hud.dashCooldown.toFixed(1)}s`
                  }
                  pct={smartMobilityIsTether ? tetherPct : dashPct}
                  accent={
                    smartMobilityIsTether
                      ? '#22D3EE'
                      : hud.lockOnActive
                        ? '#FDE047'
                        : '#FF8C42'
                  }
                  ready={smartMobilityReady}
                  highlighted={smartMobilityIsTether || (dashReady && hud.lockOnActive)}
                  size={66}
                  bgHex={smartMobilityIsTether ? 'rgba(8,29,38,0.94)' : undefined}
                  onClick={onTriggerSmartMobility}
                  title="Smart Mobility: Solar Dash (auto-snaps to enemies) or Kinetic Tether when Dash is recharging"
                >
                  {smartMobilityIsTether ? (
                    <Anchor className="h-4 w-4 text-[#22D3EE]" />
                  ) : (
                    <Wind
                      className="h-4 w-4"
                      style={{ color: dashReady && hud.lockOnActive ? '#FDE047' : '#FF8C42' }}
                    />
                  )}
                </RadialActionOrb>
              </div>

              {/* 3. CONTEXT PARRY / SLAM ORB */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '104px',
                  ...(isMirrored ? { left: '14px' } : { right: '14px' }),
                }}
              >
                <RadialActionOrb
                  label={isParryMode ? 'Parry' : 'Slam'}
                  hotkey={
                    slamOrParryReady
                      ? 'S'
                      : `${(isParryMode ? hud.parryCooldown : hud.slamCooldown).toFixed(1)}s`
                  }
                  pct={slamOrParryPct}
                  accent={isParryMode ? '#FDE047' : '#FB7185'}
                  ready={slamOrParryReady}
                  highlighted={hud.parryActive || hud.slamActive}
                  size={64}
                  bgHex={isParryMode ? 'rgba(30,22,8,0.92)' : 'rgba(28,10,14,0.92)'}
                  onClick={onTriggerParryOrSlam}
                  title={
                    isParryMode
                      ? 'Solar Parry (S): Reflect enemy shots'
                      : 'Meteor Slam (S): High-speed diving shockwave'
                  }
                >
                  {isParryMode ? (
                    <Shield className="h-4 w-4 text-[#FDE047]" />
                  ) : (
                    <ArrowDown className="h-4 w-4 text-[#FB7185]" />
                  )}
                </RadialActionOrb>
              </div>

              {/* 4. SMART ULTIMATE ORB (Ember Nova when charged, else Chrono Slow) */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '92px',
                  ...(isMirrored ? { left: '96px' } : { right: '96px' }),
                }}
              >
                <RadialActionOrb
                  label={smartUltimateIsNova ? 'Nova' : 'Chrono'}
                  hotkey={
                    novaReady
                      ? 'Q'
                      : hud.chronoActive
                        ? 'ON'
                        : chronoReady
                          ? 'C'
                          : `${Math.round(hud.fury)}%`
                  }
                  pct={smartUltimateIsNova ? novaChargePct : chronoPct}
                  accent={smartUltimateIsNova ? '#FDE047' : '#38BDF8'}
                  ready={smartUltimateReady}
                  highlighted={novaReady || hud.chronoActive}
                  size={58}
                  bgHex={
                    novaReady
                      ? 'rgba(38,20,9,0.95)'
                      : hud.chronoActive || chronoReady
                        ? 'rgba(10,28,41,0.94)'
                        : 'rgba(13,8,6,0.88)'
                  }
                  onClick={onTriggerSmartUltimate}
                  title="Smart Ultimate: Unleashes Ember Nova when Fury is charged, or Chrono Slow when ready"
                >
                  {smartUltimateIsNova ? (
                    <Flame
                      className="h-4 w-4"
                      style={{ color: novaReady ? '#FDE047' : '#A1A1AA' }}
                    />
                  ) : (
                    <Clock className="h-4 w-4 text-[#38BDF8]" />
                  )}
                </RadialActionOrb>
              </div>
            </div>
          ) : controlSettings.layout === 'radial' ? (
            <div
              className={`pointer-events-none fixed bottom-3.5 sm:bottom-5 h-[204px] w-[220px] ${
                isMirrored
                  ? 'left-3.5 sm:left-5 origin-bottom-left'
                  : 'right-3.5 sm:right-5 origin-bottom-right'
              }`}
              style={{
                opacity: controlSettings.opacity,
                transform: `scale(${controlSettings.scale})`,
              }}
            >
              {/* 1. PRIMARY ANCHOR: Circular JUMP / WALL-KICK / HOLD-GLIDE ORB */}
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
                title="Tap to Jump / Double Jump / Wall-Kick · Hold in midair to Solar Glide (Space)"
                className={`pointer-events-auto absolute bottom-0 flex flex-col items-center justify-center rounded-full text-center shadow-2xl transition-transform active:scale-94 cursor-pointer touch-none ${
                  isMirrored ? 'left-0' : 'right-0'
                }`}
                style={{
                  width: `${jumpOrbSize}px`,
                  height: `${jumpOrbSize}px`,
                  background: hud.gliding
                    ? 'radial-gradient(circle at 35% 30%, #164e63 0%, #082f49 70%, #04131f 100%)'
                    : 'radial-gradient(circle at 35% 30%, #102a42 0%, #0a1826 70%, #060d14 100%)',
                  boxShadow: hud.gliding
                    ? '0 8px 24px rgba(0,0,0,0.78), 0 0 18px rgba(56,189,248,0.55)'
                    : '0 8px 22px rgba(0,0,0,0.75)',
                }}
              >
                <svg
                  width={jumpOrbSize}
                  height={jumpOrbSize}
                  viewBox={`0 0 ${jumpOrbSize} ${jumpOrbSize}`}
                  className="pointer-events-none absolute inset-0 -rotate-90"
                  aria-hidden="true"
                >
                  <circle
                    cx={jumpOrbSize / 2}
                    cy={jumpOrbSize / 2}
                    r={jumpOrbR}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx={jumpOrbSize / 2}
                    cy={jumpOrbSize / 2}
                    r={jumpOrbR}
                    fill="none"
                    stroke={hud.gliding ? '#FDE047' : '#38BDF8'}
                    strokeWidth="3.8"
                    strokeDasharray={jumpOrbCirc}
                    strokeDashoffset={jumpOrbCirc * (1 - jumpChargeFrac)}
                    strokeLinecap="round"
                  />
                </svg>

                <div className="relative z-10 flex flex-col items-center">
                  {hud.gliding ? (
                    <Feather className="h-5 w-5 text-[#FDE047]" />
                  ) : (
                    <ArrowUp className="h-5 w-5 text-[#38BDF8]" />
                  )}
                  <span className="font-display text-xs font-bold text-[#FAF5EE] leading-tight">
                    {hud.gliding ? 'Glide' : hud.wallSliding ? 'Kick' : 'Jump'}
                  </span>
                  <span className="font-mono-num text-[9px] font-semibold text-[#7DD3FC]">
                    {hud.jumpsRemaining}/{hud.maxJumps} · Hold
                  </span>
                </div>
              </button>

              {/* 2. INNER ARC BOTTOM: Context-Aware SOLAR PARRY (grounded) / METEOR SLAM (airborne) */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '6px',
                  ...(isMirrored ? { left: '98px' } : { right: '98px' }),
                }}
              >
                <RadialActionOrb
                  label={isParryMode ? 'Parry' : 'Slam'}
                  hotkey={
                    slamOrParryReady
                      ? 'S'
                      : `${(isParryMode ? hud.parryCooldown : hud.slamCooldown).toFixed(1)}s`
                  }
                  pct={slamOrParryPct}
                  accent={isParryMode ? '#FDE047' : '#FB7185'}
                  ready={slamOrParryReady}
                  highlighted={hud.parryActive || hud.slamActive}
                  size={58}
                  bgHex={isParryMode ? 'rgba(30,22,8,0.92)' : 'rgba(28,10,14,0.92)'}
                  onClick={onTriggerParryOrSlam}
                  title={
                    isParryMode
                      ? 'Solar Parry Pulse (S): Reflect projectiles & shock close foes'
                      : 'Meteor Slam (S): High-speed diving shockwave strike'
                  }
                >
                  {isParryMode ? (
                    <Shield className="h-4 w-4 text-[#FDE047]" />
                  ) : (
                    <ArrowDown className="h-4 w-4 text-[#FB7185]" />
                  )}
                </RadialActionOrb>
              </div>

              {/* 3. INNER ARC DIAGONAL: KINETIC TETHER (Grapple / Zip-Strike) */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '72px',
                  ...(isMirrored ? { left: '84px' } : { right: '84px' }),
                }}
              >
                <RadialActionOrb
                  label={
                    hud.tetherTargetKind === 'enemy'
                      ? 'Strike'
                      : hud.tetherTargetKind === 'ledge'
                        ? 'Vault'
                        : 'Tether'
                  }
                  hotkey={
                    tetherCooldownReady
                      ? 'G'
                      : `${hud.tetherCooldown.toFixed(1)}s`
                  }
                  pct={tetherPct}
                  accent={hud.tetherTargetKind === 'ledge' ? '#34D399' : '#22D3EE'}
                  ready={tetherReady}
                  highlighted={tetherReady}
                  size={60}
                  bgHex={tetherReady ? 'rgba(8,29,38,0.94)' : 'rgba(13,8,6,0.9)'}
                  onClick={onTriggerTether}
                  title="Kinetic Tether (G or Right-Click): Zip-strike targeted enemy or vault onto upper ledge"
                >
                  <Anchor
                    className="h-4 w-4"
                    style={{
                      color:
                        hud.tetherTargetKind === 'ledge'
                          ? '#34D399'
                          : tetherReady
                            ? '#22D3EE'
                            : '#94A3B8',
                    }}
                  />
                </RadialActionOrb>
              </div>

              {/* 4. INNER ARC TOP: SOLAR DASH / SNAP LOCK-ON */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '100px',
                  ...(isMirrored ? { left: '14px' } : { right: '14px' }),
                }}
              >
                <RadialActionOrb
                  label={dashReady && hud.lockOnActive ? 'SNAP' : 'Dash'}
                  hotkey={dashReady ? 'Shift' : `${hud.dashCooldown.toFixed(1)}s`}
                  pct={dashPct}
                  accent={hud.lockOnActive ? '#FDE047' : '#FF8C42'}
                  ready={dashReady}
                  highlighted={dashReady && hud.lockOnActive}
                  size={60}
                  onClick={onTriggerDash}
                  title="360° Solar Dash (Shift / E): Invulnerable burst with automatic Solar-Snap lock-on"
                >
                  <Wind
                    className="h-4 w-4"
                    style={{ color: dashReady && hud.lockOnActive ? '#FDE047' : '#FF8C42' }}
                  />
                </RadialActionOrb>
              </div>

              {/* 5. OUTER ARC UPPER: EMBER NOVA */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '140px',
                  ...(isMirrored ? { left: '84px' } : { right: '84px' }),
                }}
              >
                <RadialActionOrb
                  label="Nova"
                  hotkey={novaReady ? 'Q' : `${Math.round(hud.fury)}/${novaCost}`}
                  pct={novaChargePct}
                  accent="#FDE047"
                  ready={novaReady}
                  highlighted={novaReady}
                  size={54}
                  bgHex={novaReady ? 'rgba(38,20,9,0.94)' : 'rgba(13,8,6,0.88)'}
                  onClick={onTriggerNova}
                  title={`Ember Nova (Q · ${novaCost} Fury): Unleash molten radial detonation & magnetic ember pull`}
                >
                  <Flame
                    className="h-3.5 w-3.5"
                    style={{ color: novaReady ? '#FDE047' : '#A1A1AA' }}
                  />
                </RadialActionOrb>
              </div>

              {/* 6. OUTER ARC SIDE: CHRONO SLOW */}
              <div
                className="pointer-events-auto absolute"
                style={{
                  bottom: '56px',
                  ...(isMirrored ? { left: '152px' } : { right: '152px' }),
                }}
              >
                <RadialActionOrb
                  label="Chrono"
                  hotkey={
                    hud.chronoActive
                      ? 'ON'
                      : chronoReady
                        ? 'C'
                        : `${Math.ceil(hud.chronoCooldown)}s`
                  }
                  pct={chronoPct}
                  accent="#38BDF8"
                  ready={chronoReady}
                  highlighted={hud.chronoActive}
                  size={54}
                  bgHex={hud.chronoActive ? 'rgba(10,28,41,0.95)' : 'rgba(13,8,6,0.88)'}
                  onClick={onTriggerChrono}
                  title="Chrono Slow (C): Dilate world time to weave through projectiles & Wardens"
                >
                  <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                </RadialActionOrb>
              </div>
            </div>
          ) : (
            /* ACTION CLUSTER: TACTICAL DOCK MODE (Compact 3x2 + Tall Jump/Glide Trigger) */
            <div
              className={`pointer-events-auto fixed bottom-3.5 sm:bottom-5 flex items-end gap-2 ${
                isMirrored
                  ? 'left-3.5 sm:left-5 flex-row-reverse origin-bottom-left'
                  : 'right-3.5 sm:right-5 origin-bottom-right'
              }`}
              style={{
                opacity: controlSettings.opacity,
                transform: `scale(${controlSettings.scale})`,
              }}
            >
              <div className="grid grid-cols-3 gap-1.5">
                {/* Chrono */}
                <button
                  type="button"
                  onClick={onTriggerChrono}
                  disabled={!chronoReady}
                  className="flex h-12 w-[64px] sm:w-[70px] flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                  style={{
                    borderColor: hud.chronoActive
                      ? 'rgba(56,189,248,0.85)'
                      : 'rgba(255,255,255,0.14)',
                    backgroundColor: hud.chronoActive ? '#0a1c29' : 'rgba(13,8,6,0.88)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                    <span className="font-mono-num text-[10px] text-[#FAF5EE]/65">
                      {hud.chronoActive ? 'ON' : chronoReady ? 'C' : `${Math.ceil(hud.chronoCooldown)}s`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-medium text-[#FAF5EE]/85">Chrono</span>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-[#38BDF8]" style={{ width: `${chronoPct}%` }} />
                    </div>
                  </div>
                </button>

                {/* Nova */}
                <button
                  type="button"
                  onClick={onTriggerNova}
                  disabled={!novaReady}
                  className="flex h-12 w-[64px] sm:w-[70px] flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                  style={{
                    borderColor: novaReady ? 'rgba(253,224,71,0.72)' : 'rgba(255,255,255,0.14)',
                    backgroundColor: novaReady ? '#261409' : 'rgba(13,8,6,0.88)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <Flame className="h-3.5 w-3.5" style={{ color: novaReady ? '#FDE047' : '#A1A1AA' }} />
                    <span className="font-mono-num text-[10px] text-[#FDE047]">
                      {novaReady ? 'Q' : `${Math.round(hud.fury)}/${novaCost}`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-medium text-[#FAF5EE]/85">Nova</span>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full"
                        style={{
                          width: `${novaChargePct}%`,
                          background: novaReady
                            ? 'linear-gradient(90deg, #FF6B1A, #FDE047)'
                            : '#9A5B25',
                        }}
                      />
                    </div>
                  </div>
                </button>

                {/* Kinetic Tether */}
                <button
                  type="button"
                  onClick={onTriggerTether}
                  disabled={!tetherReady}
                  className="flex h-12 w-[64px] sm:w-[70px] flex-col justify-between rounded-xl border px-2 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                  style={{
                    borderColor: tetherReady ? 'rgba(34,211,238,0.8)' : 'rgba(255,255,255,0.14)',
                    backgroundColor: tetherReady ? '#08202b' : 'rgba(13,8,6,0.88)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <Anchor className="h-3.5 w-3.5 text-[#22D3EE]" />
                    <span className="font-mono-num text-[10px] text-[#7DD3FC]">
                      {tetherCooldownReady ? 'G' : `${hud.tetherCooldown.toFixed(1)}s`}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10px] font-medium text-[#FAF5EE]/85 truncate">
                      {hud.tetherTargetKind === 'enemy'
                        ? 'Strike'
                        : hud.tetherTargetKind === 'ledge'
                          ? 'Vault'
                          : 'Tether'}
                    </span>
                    <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div className="h-full bg-[#22D3EE]" style={{ width: `${tetherPct}%` }} />
                    </div>
                  </div>
                </button>

                {/* Context Parry / Slam */}
                <button
                  type="button"
                  onClick={onTriggerParryOrSlam}
                  disabled={!slamOrParryReady}
                  className="flex h-12 w-[64px] sm:w-[70px] flex-col justify-between rounded-xl border border-white/14 bg-[#0d0806]/88 px-2 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    {isParryMode ? (
                      <Shield className="h-3.5 w-3.5 text-[#FDE047]" />
                    ) : (
                      <ArrowDown className="h-3.5 w-3.5 text-[#FB7185]" />
                    )}
                    <span className="font-mono-num text-[10px] text-[#FAF5EE]/65">
                      {slamOrParryReady
                        ? 'S'
                        : `${(isParryMode ? hud.parryCooldown : hud.slamCooldown).toFixed(1)}s`}
                    </span>
                  </div>
                  <span className="text-[10px] font-medium text-[#FAF5EE]/85">
                    {isParryMode ? 'Parry' : 'Slam'}
                  </span>
                </button>

                {/* Solar Dash */}
                <button
                  type="button"
                  onClick={onTriggerDash}
                  disabled={!dashReady}
                  className="col-span-2 flex h-12 flex-col justify-between rounded-xl border px-2.5 py-1.5 text-left transition-colors disabled:opacity-50 cursor-pointer active:scale-95"
                  style={{
                    borderColor:
                      dashReady && hud.lockOnActive
                        ? 'rgba(253,224,71,0.85)'
                        : 'rgba(255,255,255,0.14)',
                    backgroundColor:
                      dashReady && hud.lockOnActive ? '#26180a' : 'rgba(13,8,6,0.88)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Wind
                        className="h-3.5 w-3.5"
                        style={{ color: dashReady && hud.lockOnActive ? '#FDE047' : '#FF8C42' }}
                      />
                      <span>{dashReady && hud.lockOnActive ? 'Solar Snap' : 'Solar Dash'}</span>
                    </span>
                    <span className="font-mono-num text-[10px] text-[#FDE047]">
                      {dashReady ? 'Shift' : `${hud.dashCooldown.toFixed(1)}s`}
                    </span>
                  </div>
                  <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full"
                      style={{
                        width: `${dashPct}%`,
                        backgroundColor: hud.lockOnActive ? '#FDE047' : '#FF6B1A',
                      }}
                    />
                  </div>
                </button>
              </div>

              {/* Tall Jump / Glide Trigger */}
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
                className="flex h-[102px] w-[72px] sm:h-[104px] sm:w-[78px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-[#38BDF8]/65 bg-[#0c1e2e]/92 text-center shadow-xl transition-transform hover:border-[#7DD3FC] active:scale-95 cursor-pointer touch-none"
              >
                {hud.gliding ? (
                  <Feather className="h-6 w-6 text-[#FDE047]" />
                ) : (
                  <ArrowUp className="h-6 w-6 text-[#38BDF8]" />
                )}
                <span className="font-display text-xs sm:text-sm font-bold text-[#FAF5EE] whitespace-nowrap">
                  {hud.gliding ? 'Glide' : hud.wallSliding ? 'Kick' : 'Jump'}
                </span>
                <span className="font-mono-num text-[10px] font-semibold text-[#7DD3FC]">
                  {hud.jumpsRemaining}/{hud.maxJumps} · Hold
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
