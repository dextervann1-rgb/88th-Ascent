import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Gamepad2 } from 'lucide-react';
import { SteeringProfileId } from '../game/types';

interface VirtualJoystickProps {
  onMoveVector: (x: number, y: number) => void;
  onOrbitDelta: (deltaAzimuthRad: number, deltaPitchRad: number) => void;
  onQuickDash?: () => void;
  accentHex: string;
  handedness?: 'right' | 'left';
  floating?: boolean;
  flickToDash?: boolean;
  deadzone?: number;
  steeringProfile?: SteeringProfileId;
  hapticsEnabled?: boolean;
}

type StickMode = 'move' | 'orbit';

function triggerMicroHaptic(ms = 6, enabled = true): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

/**
 * Calibrated non-linear arcade steering curve:
 * Uses Control Studio deadzone + steering profile exponent (Precision / Balanced / Pro).
 */
function applyResponseCurve(
  val: number,
  deadzone: number,
  profile: SteeringProfileId
): number {
  const abs = Math.abs(val);
  if (abs <= deadzone) return 0;
  const norm = (abs - deadzone) / Math.max(0.1, 1 - deadzone);
  const exp = profile === 'precision' ? 1.48 : profile === 'pro' ? 0.94 : 1.22;
  return Math.sign(val) * Math.pow(Math.min(1, norm), exp);
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onMoveVector,
  onOrbitDelta,
  onQuickDash,
  accentHex,
  handedness = 'right',
  floating = false,
  flickToDash = true,
  deadzone = 0.08,
  steeringProfile = 'balanced',
  hapticsEnabled = true,
}) => {
  const [mode, setMode] = useState<StickMode>('move');
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [floatOffset, setFloatOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [flickFlash, setFlickFlash] = useState(false);

  const baseRef = useRef<HTMLDivElement | null>(null);
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const anchorClientRef = useRef<{ x: number; y: number } | null>(null);
  const knobNormRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const orbitRafRef = useRef<number | null>(null);
  const lastTapTimeRef = useRef<number>(0);
  const dragStartTimeRef = useRef<number>(0);
  const flickArmedRef = useRef<boolean>(false);
  const lastZoneRef = useRef<'neutral' | 'jump' | 'slam'>('neutral');

  const maxRadius = 33;

  // Continuous smooth 360° gimbal orbit loop while held in 'orbit' mode
  useEffect(() => {
    if (mode !== 'orbit' || !dragging) {
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
      return;
    }

    let lastTime = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const { x, y } = knobNormRef.current;
      if (Math.hypot(x, y) > 0.08) {
        onOrbitDelta(-x * 2.5 * dt, y * 1.2 * dt);
      }
      orbitRafRef.current = requestAnimationFrame(tick);
    };
    orbitRafRef.current = requestAnimationFrame(tick);

    return () => {
      if (orbitRafRef.current !== null) {
        cancelAnimationFrame(orbitRafRef.current);
        orbitRafRef.current = null;
      }
    };
  }, [mode, dragging, onOrbitDelta]);

  const updateFromClient = useCallback(
    (clientX: number, clientY: number) => {
      let cx = 0;
      let cy = 0;
      if (anchorClientRef.current) {
        cx = anchorClientRef.current.x;
        cy = anchorClientRef.current.y;
      } else {
        const el = baseRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        cx = rect.left + rect.width / 2;
        cy = rect.top + rect.height / 2;
      }

      const rawDx = clientX - cx;
      const rawDy = clientY - cy;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = Math.atan2(rawDy, rawDx);

      const kx = Math.cos(angle) * clampedDist;
      const ky = Math.sin(angle) * clampedDist;
      const rawNormX = kx / maxRadius;
      const rawNormY = -ky / maxRadius; // Up is +1, Down is -1

      const curvedX = applyResponseCurve(rawNormX, deadzone, steeringProfile);
      const curvedY = applyResponseCurve(rawNormY, deadzone, steeringProfile);

      knobNormRef.current = { x: curvedX, y: -curvedY };
      setKnob({ x: kx, y: ky });

      if (mode === 'move') {
        onMoveVector(curvedX, rawNormY);
        const zone = rawNormY > 0.72 ? 'jump' : rawNormY < -0.76 ? 'slam' : 'neutral';
        if (zone !== 'neutral' && lastZoneRef.current !== zone) {
          triggerMicroHaptic(8, hapticsEnabled);
        }
        lastZoneRef.current = zone;

        // Quick Flick-to-Dash: crisp fast horizontal throw past outer rim
        if (
          flickToDash &&
          onQuickDash &&
          flickArmedRef.current &&
          dist >= maxRadius * 0.96 &&
          Math.abs(rawNormX) > 0.62 &&
          performance.now() - dragStartTimeRef.current < 135
        ) {
          flickArmedRef.current = false;
          onQuickDash();
          triggerMicroHaptic(10, hapticsEnabled);
          setFlickFlash(true);
          window.setTimeout(() => setFlickFlash(false), 190);
        }
      }
    },
    [deadzone, flickToDash, hapticsEnabled, mode, onMoveVector, onQuickDash, steeringProfile]
  );

  const startStickDrag = (e: React.PointerEvent<HTMLDivElement>, snapToTouch: boolean) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerIdRef.current = e.pointerId;
    setDragging(true);
    triggerMicroHaptic(5, hapticsEnabled);

    const now = performance.now();
    dragStartTimeRef.current = now;
    flickArmedRef.current = true;

    if (snapToTouch && baseRef.current) {
      const rect = baseRef.current.getBoundingClientRect();
      const baseCx = rect.left + rect.width / 2;
      const baseCy = rect.top + rect.height / 2;
      const dx = Math.max(-52, Math.min(52, e.clientX - baseCx));
      const dy = Math.max(-44, Math.min(36, e.clientY - baseCy));
      setFloatOffset({ x: dx, y: dy });
      anchorClientRef.current = { x: baseCx + dx, y: baseCy + dy };
    } else if (baseRef.current) {
      const rect = baseRef.current.getBoundingClientRect();
      anchorClientRef.current = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }

    if (mode === 'move' && onQuickDash && now - lastTapTimeRef.current < 260) {
      onQuickDash();
      flickArmedRef.current = false;
      lastTapTimeRef.current = 0;
    } else {
      lastTapTimeRef.current = now;
    }

    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClient(e.clientX, e.clientY);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    pointerIdRef.current = null;
    anchorClientRef.current = null;
    knobNormRef.current = { x: 0, y: 0 };
    lastZoneRef.current = 'neutral';
    flickArmedRef.current = false;
    setDragging(false);
    setKnob({ x: 0, y: 0 });
    setFloatOffset({ x: 0, y: 0 });
    if (mode === 'move') {
      onMoveVector(0, 0);
    }
  };

  const toggleMode = (nextMode: StickMode) => {
    setMode(nextMode);
    knobNormRef.current = { x: 0, y: 0 };
    lastZoneRef.current = 'neutral';
    setKnob({ x: 0, y: 0 });
    onMoveVector(0, 0);
    triggerMicroHaptic(5, hapticsEnabled);
  };

  const vectorMag = Math.hypot(knob.x, knob.y);
  const normY = -knob.y / maxRadius;
  const isJumpZone = mode === 'move' && normY > 0.72;
  const isSlamZone = mode === 'move' && normY < -0.76;
  const aimAngleDeg = (Math.atan2(knob.y, knob.x) * 180) / Math.PI + 90;

  const svgTipX = 60 + knob.x * 1.15;
  const svgTipY = 60 + knob.y * 1.15;
  const ringGlowColor = flickFlash
    ? '#FDE047'
    : mode === 'orbit'
      ? '#38BDF8'
      : isJumpZone
        ? '#38BDF8'
        : isSlamZone
          ? '#FB7185'
          : accentHex;

  const ballGradient =
    mode === 'orbit'
      ? 'radial-gradient(circle at 32% 28%, #E0F2FE 0%, #38BDF8 28%, #0284C7 66%, #082F49 100%)'
      : 'radial-gradient(circle at 32% 28%, #FFE4E6 0%, #FB7185 22%, #DC2626 60%, #450A0A 100%)';

  const modeButtons = (
    <div className="flex flex-col gap-1 pb-1">
      <button
        type="button"
        onClick={() => toggleMode('move')}
        className={`flex h-9 items-center gap-1 rounded-xl border px-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          mode === 'move'
            ? 'border-[#FB7185]/70 bg-[#2b1012]/92 text-[#FFE4E6]'
            : 'border-white/12 bg-[#0d0806]/86 text-[#FAF5EE]/65 hover:text-white'
        }`}
        title="Arcade Stick: 360° movement, push up to Jump, pull down to Slam/Parry, flick or double-tap to Dash"
      >
        <Gamepad2 className="h-3.5 w-3.5" />
        <span>Stick</span>
      </button>
      <button
        type="button"
        onClick={() => toggleMode('orbit')}
        className={`flex h-9 items-center gap-1 rounded-xl border px-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
          mode === 'orbit'
            ? 'border-[#38BDF8]/75 bg-[#0b1f2e]/92 text-[#7DD3FC]'
            : 'border-white/12 bg-[#0d0806]/86 text-[#FAF5EE]/65 hover:text-white'
        }`}
        title="360° Camera Gimbal: smoothly rotate camera around the spire"
      >
        <Compass className="h-3.5 w-3.5" />
        <span>360°</span>
      </button>
    </div>
  );

  const stickHousing = (
    <div
      ref={zoneRef}
      onPointerDown={(e) => startStickDrag(e, floating)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      role="application"
      aria-label={
        mode === 'move'
          ? '3D arcade joystick for 360-degree movement, jump, slam, and flick-to-dash'
          : '3D arcade joystick for continuous 360-degree camera orbit'
      }
      className={`relative flex items-center justify-center touch-none cursor-grab active:cursor-grabbing ${
        floating ? 'h-[146px] w-[146px] -m-3.5 rounded-3xl' : ''
      }`}
    >
      <div
        ref={baseRef}
        className="relative flex h-[112px] w-[112px] sm:h-[120px] sm:w-[120px] items-center justify-center rounded-full"
        style={{
          transform: `translate3d(${floatOffset.x}px, ${floatOffset.y}px, 0)`,
          transition: dragging ? 'none' : 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          background:
            'radial-gradient(circle at 50% 35%, #241914 0%, #120b08 62%, #070403 100%)',
          boxShadow: dragging || flickFlash
            ? `0 10px 24px rgba(0,0,0,0.72), inset 0 2px 6px rgba(255,255,255,0.12), 0 0 0 2px ${ringGlowColor}bb`
            : floating
              ? '0 10px 22px rgba(0,0,0,0.68), inset 0 2px 5px rgba(255,255,255,0.1), 0 0 0 1.5px rgba(56,189,248,0.34)'
              : '0 10px 22px rgba(0,0,0,0.68), inset 0 2px 5px rgba(255,255,255,0.1), 0 0 0 1.5px rgba(255,255,255,0.18)',
        }}
      >
        {/* Layered Arcade Gate Plate, Octagonal Notches, Rubber Dust Washer & Dynamic Chrome Shaft */}
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 120 120"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="joyShaftChrome" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="45%" stopColor="#94A3B8" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
          </defs>

          <circle
            cx="60"
            cy="60"
            r="54"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.5"
          />

          <polygon
            points="60,12 94,26 108,60 94,94 60,108 26,94 12,60 26,26"
            fill="none"
            stroke={dragging || flickFlash ? `${ringGlowColor}77` : 'rgba(255,255,255,0.13)'}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />

          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const r1 = deg % 90 === 0 ? 45 : 47;
            const r2 = 52;
            return (
              <line
                key={deg}
                x1={60 + Math.cos(rad) * r1}
                y1={60 + Math.sin(rad) * r1}
                x2={60 + Math.cos(rad) * r2}
                y2={60 + Math.sin(rad) * r2}
                stroke={deg % 90 === 0 ? 'rgba(253,224,71,0.42)' : 'rgba(255,255,255,0.16)'}
                strokeWidth={deg % 90 === 0 ? '1.8' : '1.1'}
                strokeLinecap="round"
              />
            );
          })}

          {mode === 'move' && (
            <>
              <path
                d="M 38 18 A 47 47 0 0 1 82 18"
                fill="none"
                stroke={isJumpZone ? '#38BDF8' : 'rgba(56,189,248,0.22)'}
                strokeWidth={isJumpZone ? '3.2' : '1.6'}
                strokeLinecap="round"
              />
              <path
                d="M 38 102 A 47 47 0 0 0 82 102"
                fill="none"
                stroke={isSlamZone ? '#FB7185' : 'rgba(251,113,133,0.2)'}
                strokeWidth={isSlamZone ? '3.2' : '1.6'}
                strokeLinecap="round"
              />
            </>
          )}

          <circle
            cx="60"
            cy="60"
            r="24"
            fill="#090605"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1.5"
          />
          <circle
            cx="60"
            cy="60"
            r="16"
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1.2"
          />
          <circle
            cx="60"
            cy="60"
            r="9"
            fill="#040302"
            stroke="rgba(255,255,255,0.18)"
            strokeWidth="1"
          />

          {vectorMag > 7 && (
            <g transform={`rotate(${aimAngleDeg.toFixed(1)} 60 60)`}>
              <polygon points="60,4 64.5,12 55.5,12" fill={ringGlowColor} />
            </g>
          )}

          {vectorMag > 1.5 && (
            <>
              <line
                x1="60"
                y1="62"
                x2={svgTipX + 2}
                y2={svgTipY + 4}
                stroke="rgba(0,0,0,0.68)"
                strokeWidth="9"
                strokeLinecap="round"
              />
              <line
                x1="60"
                y1="60"
                x2={svgTipX}
                y2={svgTipY}
                stroke="url(#joyShaftChrome)"
                strokeWidth="7.5"
                strokeLinecap="round"
              />
              <line
                x1="60"
                y1="60"
                x2={svgTipX}
                y2={svgTipY}
                stroke="rgba(255,255,255,0.55)"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </>
          )}
        </svg>

        <span
          className="pointer-events-none absolute top-2 text-[8px] font-mono-num font-bold tracking-wider"
          style={{ color: isJumpZone ? '#7DD3FC' : 'rgba(250,245,238,0.42)' }}
        >
          {mode === 'move' ? 'JUMP' : 'UP'}
        </span>
        <span
          className="pointer-events-none absolute bottom-2 text-[8px] font-mono-num font-bold tracking-wider"
          style={{ color: isSlamZone ? '#FDA4AF' : 'rgba(250,245,238,0.38)' }}
        >
          {mode === 'move' ? 'SLAM' : '360°'}
        </span>

        {/* Sculpted Glossy 3D Arcade Ball-Top Knob (🕹) */}
        <div
          className="pointer-events-none relative flex h-[44px] w-[44px] sm:h-[48px] sm:w-[48px] items-center justify-center rounded-full"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0) scale(${dragging ? 1.07 : 1})`,
            transition: dragging
              ? 'none'
              : 'transform 160ms cubic-bezier(0.22, 1.4, 0.36, 1)',
            background: ballGradient,
            boxShadow: dragging
              ? `0 10px 20px rgba(0,0,0,0.78), 0 0 16px ${ringGlowColor}88, inset 0 -4px 8px rgba(0,0,0,0.45)`
              : '0 7px 14px rgba(0,0,0,0.72), inset 0 -4px 8px rgba(0,0,0,0.42)',
            border: `1.5px solid ${mode === 'orbit' ? 'rgba(186,230,253,0.65)' : 'rgba(254,205,211,0.55)'}`,
          }}
        >
          <span
            className="pointer-events-none absolute top-1.5 left-2 h-2.5 w-4 -rotate-25 rounded-full bg-white/55"
            aria-hidden="true"
          />
          {mode === 'orbit' && <Compass className="h-4 w-4 text-white/90" />}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex items-end gap-2 select-none">
      {handedness === 'left' ? (
        <>
          {modeButtons}
          {stickHousing}
        </>
      ) : (
        <>
          {stickHousing}
          {modeButtons}
        </>
      )}
    </div>
  );
};
