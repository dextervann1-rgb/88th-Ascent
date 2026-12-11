import {
  AbilityTrackKey,
  ActiveSynergyCallout,
  BossStanceId,
  SynergyKind,
  TrialId,
} from './types';

export interface BossStanceMeta {
  id: BossStanceId;
  label: string;
  adaptationCallout: string;
  counterHint: string;
  auraHex: number;
  vulnerableTo: AbilityTrackKey[];
}

export const BOSS_STANCES: Record<BossStanceId, BossStanceMeta> = {
  hunter: {
    id: 'hunter',
    label: 'Sovereign Hunter',
    adaptationCallout: 'Tracking Predictive Intercept',
    counterHint: 'Any strike deals standard damage',
    auraHex: 0xff6b1a,
    vulnerableTo: [],
  },
  aegis_parry: {
    id: 'aegis_parry',
    label: 'Aegis Parry',
    adaptationCallout: 'Adapted to Solar Dash · Snare Active',
    counterHint: 'Counter with Meteor Slam or Stomp (2x)',
    auraHex: 0x38bdf8,
    vulnerableTo: ['slam', 'stomp'],
  },
  sky_repulsor: {
    id: 'sky_repulsor',
    label: 'Skyward Repulsor',
    adaptationCallout: 'Adapted to Aerial Slams · Updraft Guard',
    counterHint: 'Counter with Solar Dash or Nova (2x)',
    auraHex: 0xc084fc,
    vulnerableTo: ['dash', 'nova'],
  },
  temporal_anchor: {
    id: 'temporal_anchor',
    label: 'Temporal Anchor',
    adaptationCallout: 'Adapted to Nova/Chrono · Rapid Barrage',
    counterHint: 'Counter with Wall-Kick Stomp or Overdrive (2x)',
    auraHex: 0xfde047,
    vulnerableTo: ['stomp', 'wall_kick', 'dash'],
  },
};

export interface SynergyTriggerResult {
  callout: ActiveSynergyCallout;
  scoreBonus: number;
  furyBonus: number;
  healHeart: boolean;
  restoreAirJump: boolean;
  chronoRefundFraction: number;
  dashBoostMult: number;
  vortexRadius: number;
  bossDamageMultiplier: number;
}

/**
 * SpireDirector — Intelligent real-time gameplay director for Eighty 8th Ascent.
 * Manages:
 *  1. Real-time Flow Score (0-100) from climb velocity, combo momentum, damage avoidance, and kills.
 *  2. Smart Magma Rubber-Banding that keeps tension exhilarating without unfair spikes.
 *  3. Kinetic Synergies: Solar Overdrive, Thermal Siphon, and Chrono-Apex.
 *  4. Ability telemetry & Adaptive Boss Counter-Stance selection + Predictive Trajectory Aiming.
 */
export class SpireDirector {
  private flowScore = 36;
  private timeSinceHit = 12;
  private recentClimbVelocity = 0;
  private lastClimbedY = 0;

  // Kinetic synergy window timers
  private lastWallKickOrAirJumpTime = -10;
  private thermalSiphonCount = 0;
  private synergyCounter = 1;
  private activeSynergy: ActiveSynergyCallout | null = null;
  private synergyBannerTimer = 0;

  // Rolling ability usage telemetry for Warden/Boss adaptation
  private abilityCounts: Record<AbilityTrackKey, number> = {
    dash: 0,
    slam: 0,
    stomp: 0,
    nova: 0,
    wall_kick: 0,
  };

  public reset(): void {
    this.flowScore = 36;
    this.timeSinceHit = 12;
    this.recentClimbVelocity = 0;
    this.lastClimbedY = 0;
    this.lastWallKickOrAirJumpTime = -10;
    this.thermalSiphonCount = 0;
    this.activeSynergy = null;
    this.synergyBannerTimer = 0;
    this.abilityCounts = {
      dash: 0,
      slam: 0,
      stomp: 0,
      nova: 0,
      wall_kick: 0,
    };
  }

  public update(
    dt: number,
    climbedY: number,
    combo: number,
    feverActive: boolean
  ): void {
    this.timeSinceHit += dt;

    if (this.synergyBannerTimer > 0) {
      this.synergyBannerTimer -= dt;
      if (this.synergyBannerTimer <= 0) {
        this.activeSynergy = null;
      }
    }

    // Measure climb speed (world units/sec)
    const dy = Math.max(0, climbedY - this.lastClimbedY);
    this.lastClimbedY = Math.max(this.lastClimbedY, climbedY);
    const instantClimbRate = dy / Math.max(0.001, dt);
    this.recentClimbVelocity += (instantClimbRate - this.recentClimbVelocity) * Math.min(1, dt * 2.2);

    // Target Flow Score (0..100) from mastery signals
    const speedContrib = Math.min(34, this.recentClimbVelocity * 5.2);
    const comboContrib = Math.min(32, combo * 4.5 + (feverActive ? 8 : 0));
    const cleanPlayContrib = Math.min(24, this.timeSinceHit * 1.4);
    const baseline = 14;

    const targetFlow = Math.max(8, Math.min(100, baseline + speedContrib + comboContrib + cleanPlayContrib));
    this.flowScore += (targetFlow - this.flowScore) * Math.min(1, dt * 1.6);

    // Gently decay ability counts so adaptation stays responsive to current playstyle
    const decay = Math.pow(0.96, dt);
    this.abilityCounts.dash *= decay;
    this.abilityCounts.slam *= decay;
    this.abilityCounts.stomp *= decay;
    this.abilityCounts.nova *= decay;
    this.abilityCounts.wall_kick *= decay;
  }

  public recordPlayerHit(): void {
    this.timeSinceHit = 0;
    this.flowScore = Math.max(10, this.flowScore - 24);
  }

  public recordEnemyCrushed(isBoss: boolean): void {
    this.flowScore = Math.min(100, this.flowScore + (isBoss ? 22 : 9));
  }

  public recordAbilityUse(ability: AbilityTrackKey, currentTime: number): void {
    this.abilityCounts[ability] += ability === 'nova' ? 1.5 : 1.0;
    if (ability === 'wall_kick') {
      this.lastWallKickOrAirJumpTime = currentTime;
    }
  }

  public markAirJump(currentTime: number): void {
    this.lastWallKickOrAirJumpTime = currentTime;
  }

  public getFlowScore(): number {
    return Math.round(this.flowScore);
  }

  public getFlowBand(): 'Calm' | 'Flow' | 'Apex' {
    if (this.flowScore >= 72) return 'Apex';
    if (this.flowScore >= 40) return 'Flow';
    return 'Calm';
  }

  public getActiveSynergy(): ActiveSynergyCallout | null {
    return this.activeSynergy;
  }

  /**
   * Smart Magma Rubber-Banding:
   * - Pauses/eases during Final Boss Arena on Floor 88.
   * - Eases during Spire Warden clashes or right after taking damage (low Flow).
   * - Smoothly accelerates when player is in Apex Flow or far ahead of the magma floor.
   */
  public computeMagmaRiseRate(params: {
    floor: number;
    threatLevel: number;
    trial: TrialId;
    heroY: number;
    magmaY: number;
    hasActiveWarden: boolean;
    hasFinalBoss: boolean;
  }): number {
    const { floor, threatLevel, trial, heroY, magmaY, hasActiveWarden, hasFinalBoss } = params;

    // Floor 88 Summit Arena freezes the abyss so the Final Boss fight stays pure & tactical
    if (hasFinalBoss) return 0;

    // Gentle grace period on very first floors in Standard trial
    const minFloor = trial === 'standard' ? 4 : 2;
    if (floor < minFloor && threatLevel < 2) return 0;

    const baseRate = 0.55 + Math.min(2.2, (floor / 88) * 1.45 + (threatLevel - 1) * 0.14);
    const trialMult = trial === 'solar_blitz' ? 1.28 : trial === 'iron_sovereign' ? 1.18 : 1.0;

    // Distance between hero and rising magma plane
    const gap = heroY - magmaY; // Typical safe gap ~ 8..11m, danger < 3.5m

    // Rubber-banding multiplier
    let rubberMult = 1.0;
    if (gap > 11.5) {
      // Player climbed way ahead -> magma surges smoothly to keep pace thrilling
      rubberMult = 1.38 + Math.min(0.85, (gap - 11.5) * 0.14);
    } else if (gap < 4.4) {
      // Hero is in immediate danger -> ease slightly if Flow is low (fair comeback window)
      rubberMult = this.flowScore < 42 ? 0.52 : 0.78;
    }

    // Flow-score pacing modulation
    const flowMult = this.flowScore >= 75 ? 1.15 : this.flowScore < 30 ? 0.72 : 1.0;
    const wardenMult = hasActiveWarden ? 0.22 : 1.0;

    return Math.min(3.4, baseRate * trialMult * rubberMult * flowMult * wardenMult);
  }

  /**
   * Detect and fire Kinetic Synergies:
   *  - Chrono-Apex: Dash / Slam / Nova triggered while Chrono Slow is active
   *  - Solar Overdrive: Solar Dash chained within 0.72s of a Wall-Kick or Double Jump
   *  - Thermal Siphon: Meteor Slam impact at Combo >= 4 or smashing enemies/projectiles
   */
  public evaluateSynergy(
    trigger: 'dash' | 'slam_impact' | 'nova',
    ctx: {
      currentTime: number;
      chronoActive: boolean;
      combo: number;
      hitCount: number;
    }
  ): SynergyTriggerResult | null {
    // 1. Chrono-Apex (Highest priority: time-fracture synergy)
    if (ctx.chronoActive && (trigger === 'dash' || trigger === 'slam_impact' || trigger === 'nova')) {
      const callout = this.pushSynergy(
        'chrono_apex',
        'Chrono-Apex',
        '2x Boss Shatter · 40% Chrono Refund · +200 pts',
        '#38BDF8'
      );
      this.flowScore = Math.min(100, this.flowScore + 14);
      return {
        callout,
        scoreBonus: 200,
        furyBonus: 18,
        healHeart: false,
        restoreAirJump: true,
        chronoRefundFraction: 0.4,
        dashBoostMult: 1.28,
        vortexRadius: 0,
        bossDamageMultiplier: 2,
      };
    }

    // 2. Solar Overdrive (Wall-Kick / Double-Jump -> instant Solar Dash)
    if (trigger === 'dash' && ctx.currentTime - this.lastWallKickOrAirJumpTime <= 0.75) {
      this.lastWallKickOrAirJumpTime = -10;
      const callout = this.pushSynergy(
        'solar_overdrive',
        'Solar Overdrive',
        'Blazing Surge · +1 Air Jump · +120 pts',
        '#FDE047'
      );
      this.flowScore = Math.min(100, this.flowScore + 12);
      return {
        callout,
        scoreBonus: 120,
        furyBonus: 18,
        healHeart: false,
        restoreAirJump: true,
        chronoRefundFraction: 0,
        dashBoostMult: 1.38,
        vortexRadius: 0,
        bossDamageMultiplier: 1.5,
      };
    }

    // 3. Thermal Siphon (Meteor Slam impact with high combo or multi-hit)
    if (trigger === 'slam_impact' && (ctx.combo >= 4 || ctx.hitCount >= 1)) {
      this.thermalSiphonCount += 1;
      const healHeart = this.thermalSiphonCount % 2 === 0;
      const callout = this.pushSynergy(
        'thermal_siphon',
        'Thermal Siphon',
        healHeart
          ? '9.5m Ember Vortex · +1 Heart Restored'
          : '9.5m Ember Vortex · +22% Fury · +150 pts',
        '#FF6B1A'
      );
      this.flowScore = Math.min(100, this.flowScore + 12);
      return {
        callout,
        scoreBonus: 150,
        furyBonus: 22,
        healHeart,
        restoreAirJump: false,
        chronoRefundFraction: 0,
        dashBoostMult: 1.0,
        vortexRadius: 9.5,
        bossDamageMultiplier: 1.5,
      };
    }

    return null;
  }

  private pushSynergy(
    kind: SynergyKind,
    title: string,
    detail: string,
    accentHex: string
  ): ActiveSynergyCallout {
    const callout: ActiveSynergyCallout = {
      id: this.synergyCounter++,
      kind,
      title,
      detail,
      accentHex,
    };
    this.activeSynergy = callout;
    this.synergyBannerTimer = 2.6;
    return callout;
  }

  /**
   * Choose an intelligent Adaptive Counter-Stance for a Spire Warden or Floor 88 Sovereign
   * based on the player's currently most-used combat ability.
   */
  public selectAdaptiveBossStance(currentStance: BossStanceId): BossStanceMeta {
    const entries: Array<[AbilityTrackKey, number]> = [
      ['dash', this.abilityCounts.dash],
      ['slam', this.abilityCounts.slam + this.abilityCounts.stomp * 0.7],
      ['nova', this.abilityCounts.nova],
    ];
    entries.sort((a, b) => b[1] - a[1]);
    const [topAbility, topVal] = entries[0];

    let chosen: BossStanceId = 'hunter';
    if (topVal >= 1.2) {
      if (topAbility === 'dash') chosen = 'aegis_parry';
      else if (topAbility === 'slam') chosen = 'sky_repulsor';
      else chosen = 'temporal_anchor';
    } else {
      // Rotate organically if player is balanced
      const cycle: BossStanceId[] = ['aegis_parry', 'sky_repulsor', 'temporal_anchor'];
      const idx = cycle.indexOf(currentStance);
      chosen = cycle[(idx + 1) % cycle.length];
    }

    return BOSS_STANCES[chosen];
  }

  /**
   * Predictive Trajectory Aiming:
   * Solves first-order lead intercept for a projectile fired from (sx, sy) at speed `projSpeed`
   * toward a hero moving at (vx, vy). Returns aimed angle in radians & intercept point.
   */
  public computePredictiveAim(
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    tvx: number,
    tvy: number,
    projSpeed: number,
    leadFactor = 0.85
  ): { angle: number; leadX: number; leadY: number } {
    const dx = tx - sx;
    const dy = ty - sy;
    const dist = Math.hypot(dx, dy);
    const flightTime = Math.max(0.08, Math.min(0.62, dist / Math.max(1, projSpeed))) * leadFactor;
    const leadX = tx + tvx * flightTime;
    const leadY = ty + tvy * flightTime * 0.45;
    return {
      angle: Math.atan2(leadY - sy, leadX - sx),
      leadX,
      leadY,
    };
  }
}
