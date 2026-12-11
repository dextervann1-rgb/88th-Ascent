import * as THREE from 'three';
import { BlessingKind, PlatformKind, RealmTheme } from './types';

export interface MaterialPalette {
  stoneTex: THREE.CanvasTexture;
  bumpTex: THREE.CanvasTexture;
  stoneMat: THREE.MeshStandardMaterial;
  pillarMat: THREE.MeshStandardMaterial;
  trimMat: THREE.MeshStandardMaterial;
  movingBodyMat: THREE.MeshStandardMaterial;
  movingGlowMat: THREE.MeshStandardMaterial;
  crumbleMat: THREE.MeshStandardMaterial;
  bounceBodyMat: THREE.MeshStandardMaterial;
  bounceGlowMat: THREE.MeshStandardMaterial;
  spikeBodyMat: THREE.MeshStandardMaterial;
  spikeCrystalMat: THREE.MeshStandardMaterial;
  shrineBodyMat: THREE.MeshStandardMaterial;
  shrineRuneMat: THREE.MeshStandardMaterial;
  emberOuterMat: THREE.MeshStandardMaterial;
  emberCoreMat: THREE.MeshBasicMaterial;
  blessingShieldMat: THREE.MeshStandardMaterial;
  blessingDoubleMat: THREE.MeshStandardMaterial;
  blessingSurgeMat: THREE.MeshStandardMaterial;
  enemyWispMat: THREE.MeshStandardMaterial;
  enemySentinelMat: THREE.MeshStandardMaterial;
  enemyStalkerMat: THREE.MeshStandardMaterial;
  enemyEyeMat: THREE.MeshBasicMaterial;
  projectileMat: THREE.MeshStandardMaterial;
  metalGoldMat: THREE.MeshStandardMaterial;
  obsidianArmorMat: THREE.MeshStandardMaterial;
}

export function createProceduralStoneTextures(
  theme: RealmTheme,
  maxAnisotropy: number
): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;

  // Albedo canvas
  const cCanvas = document.createElement('canvas');
  cCanvas.width = size;
  cCanvas.height = size;
  const ctx = cCanvas.getContext('2d')!;

  ctx.fillStyle = theme.stoneMortar;
  ctx.fillRect(0, 0, size, size);

  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      const pad = 3;
      const grad = ctx.createLinearGradient(bx, by, bx, by + rowH);
      grad.addColorStop(0, theme.stoneAccent);
      grad.addColorStop(0.45, theme.stoneBase);
      grad.addColorStop(1, theme.stoneMortar);
      ctx.fillStyle = grad;
      ctx.fillRect(bx + pad, by + pad, colW - pad * 2, rowH - pad * 2);

      // Subtle mineral chisel speckles
      for (let s = 0; s < 14; s++) {
        ctx.fillStyle = s % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(
          bx + pad + Math.random() * (colW - pad * 2 - 4),
          by + pad + Math.random() * (rowH - pad * 2 - 4),
          4 + Math.random() * 10,
          2 + Math.random() * 4
        );
      }
    }
  }

  // Bump canvas (linear data)
  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);
  for (let r = 0; r < rows; r++) {
    const cols = 3;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset;
      const by = r * rowH;
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(bx + 4, by + 4, colW - 8, rowH - 8);
      bCtx.strokeStyle = '#ffffff';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(bx + 5, by + 5, colW - 10, rowH - 10);
    }
  }

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap };
}

export function createMaterialPalette(
  theme: RealmTheme,
  maxAnisotropy: number
): MaterialPalette {
  const { colorMap: stoneTex, bumpMap: bumpTex } = createProceduralStoneTextures(
    theme,
    maxAnisotropy
  );

  return {
    stoneTex,
    bumpTex,
    stoneMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: stoneTex,
      bumpMap: bumpTex,
      bumpScale: 0.08,
      roughness: 0.78,
      metalness: 0.14,
    }),
    pillarMat: new THREE.MeshStandardMaterial({
      color: theme.pillarColor,
      map: stoneTex,
      bumpMap: bumpTex,
      bumpScale: 0.1,
      roughness: 0.82,
      metalness: 0.18,
    }),
    trimMat: new THREE.MeshStandardMaterial({
      color: theme.trimEmissive,
      emissive: theme.trimEmissive,
      emissiveIntensity: 1.5,
      roughness: 0.22,
      metalness: 0.82,
    }),
    movingBodyMat: new THREE.MeshStandardMaterial({
      color: 0x162a3d,
      roughness: 0.35,
      metalness: 0.72,
    }),
    movingGlowMat: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.9,
      roughness: 0.18,
      metalness: 0.6,
    }),
    crumbleMat: new THREE.MeshStandardMaterial({
      color: 0x5c3c24,
      bumpMap: bumpTex,
      bumpScale: 0.14,
      roughness: 0.92,
      metalness: 0.06,
    }),
    bounceBodyMat: new THREE.MeshStandardMaterial({
      color: 0x153629,
      roughness: 0.32,
      metalness: 0.78,
    }),
    bounceGlowMat: new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 2.1,
      roughness: 0.18,
      metalness: 0.5,
    }),
    spikeBodyMat: new THREE.MeshStandardMaterial({
      color: 0x291012,
      roughness: 0.72,
      metalness: 0.28,
    }),
    spikeCrystalMat: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.85,
      roughness: 0.2,
      metalness: 0.45,
    }),
    shrineBodyMat: new THREE.MeshStandardMaterial({
      color: 0x2d2218,
      roughness: 0.42,
      metalness: 0.65,
    }),
    shrineRuneMat: new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.4,
      roughness: 0.15,
      metalness: 0.85,
    }),
    emberOuterMat: new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff7b1a,
      emissiveIntensity: 2.2,
      roughness: 0.14,
      metalness: 0.7,
    }),
    emberCoreMat: new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
    }),
    blessingShieldMat: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.6,
    }),
    blessingDoubleMat: new THREE.MeshStandardMaterial({
      color: 0xa855f7,
      emissive: 0x9333ea,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.6,
    }),
    blessingSurgeMat: new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.4,
      roughness: 0.15,
      metalness: 0.7,
    }),
    enemyWispMat: new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.35,
      metalness: 0.3,
    }),
    enemySentinelMat: new THREE.MeshStandardMaterial({
      color: 0x312e81,
      emissive: 0x6366f1,
      emissiveIntensity: 1.5,
      roughness: 0.25,
      metalness: 0.82,
    }),
    enemyStalkerMat: new THREE.MeshStandardMaterial({
      color: 0x3b0764,
      emissive: 0xd946ef,
      emissiveIntensity: 1.6,
      roughness: 0.28,
      metalness: 0.72,
    }),
    enemyEyeMat: new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    projectileMat: new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xfb7185,
      emissiveIntensity: 2.6,
      roughness: 0.12,
      metalness: 0.3,
    }),
    metalGoldMat: new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xd97706,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.92,
    }),
    obsidianArmorMat: new THREE.MeshStandardMaterial({
      color: 0x1a1412,
      roughness: 0.38,
      metalness: 0.84,
    }),
  };
}

export function updateMaterialPaletteForRealm(
  palette: MaterialPalette,
  theme: RealmTheme,
  maxAnisotropy: number
): void {
  const { colorMap, bumpMap } = createProceduralStoneTextures(theme, maxAnisotropy);
  palette.stoneTex.dispose();
  palette.bumpTex.dispose();
  palette.stoneTex = colorMap;
  palette.bumpTex = bumpMap;

  palette.stoneMat.map = colorMap;
  palette.stoneMat.bumpMap = bumpMap;
  palette.stoneMat.needsUpdate = true;

  palette.pillarMat.color.setHex(theme.pillarColor);
  palette.pillarMat.map = colorMap;
  palette.pillarMat.bumpMap = bumpMap;
  palette.pillarMat.needsUpdate = true;

  palette.trimMat.color.setHex(theme.trimEmissive);
  palette.trimMat.emissive.setHex(theme.trimEmissive);
}

export function disposeMaterialPalette(palette: MaterialPalette): void {
  palette.stoneTex.dispose();
  palette.bumpTex.dispose();
  Object.values(palette).forEach((v) => {
    if (v && typeof (v as THREE.Material).dispose === 'function') {
      (v as THREE.Material).dispose();
    }
  });
}

export interface HeroRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  flameMain: THREE.Mesh;
  flameSideL: THREE.Mesh;
  flameSideR: THREE.Mesh;
  crownGroup: THREE.Group;
  shieldRingA: THREE.Mesh;
  shieldRingB: THREE.Mesh;
  feverRing: THREE.Mesh;
  dashOrbsGroup: THREE.Group;
  dashOrbMeshes: THREE.Mesh[];
  dashOrbMats: THREE.MeshStandardMaterial[];
  coreMat: THREE.MeshStandardMaterial;
  outerFlameMat: THREE.MeshStandardMaterial;
  eyesGroup: THREE.Group;
}

export function createHeroRig(palette: MaterialPalette): HeroRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const outerFlameMat = new THREE.MeshStandardMaterial({
    color: 0xff7b1a,
    emissive: 0xff6b1a,
    emissiveIntensity: 1.9,
    roughness: 0.25,
    metalness: 0.15,
  });

  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xfde047,
    emissiveIntensity: 2.2,
    roughness: 0.15,
    metalness: 0.1,
  });

  // 1. Grounded forged obsidian mantle / boots base (bottom-center pivot y=0)
  const baseMantle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 0.26, 8),
    palette.obsidianArmorMat
  );
  baseMantle.position.y = 0.13;
  baseMantle.castShadow = true;
  bodyGroup.add(baseMantle);

  // 2. Sculpted glowing torso
  const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 1), outerFlameMat);
  torso.position.y = 0.52;
  torso.scale.set(1, 1.15, 0.92);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // 3. Incandescent inner heart
  const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 12), coreMat);
  innerCore.position.set(0, 0.54, 0.08);
  bodyGroup.add(innerCore);

  // 4. Forged pauldrons (left & right metallic shoulder guards)
  const pauldronGeo = new THREE.BoxGeometry(0.22, 0.16, 0.34);
  const pauldronL = new THREE.Mesh(pauldronGeo, palette.obsidianArmorMat);
  pauldronL.position.set(-0.4, 0.44, 0);
  pauldronL.rotation.z = 0.35;
  const pauldronR = new THREE.Mesh(pauldronGeo, palette.obsidianArmorMat);
  pauldronR.position.set(0.4, 0.44, 0);
  pauldronR.rotation.z = -0.35;
  bodyGroup.add(pauldronL, pauldronR);

  // 5. Dynamic 3-plume flame crest
  const flameMain = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 7), outerFlameMat);
  flameMain.position.y = 1.05;
  bodyGroup.add(flameMain);

  const flameSideL = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), coreMat);
  flameSideL.position.set(-0.22, 0.88, -0.02);
  flameSideL.rotation.z = 0.28;
  bodyGroup.add(flameSideL);

  const flameSideR = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.45, 6), coreMat);
  flameSideR.position.set(0.22, 0.88, -0.02);
  flameSideR.rotation.z = -0.28;
  bodyGroup.add(flameSideR);

  // 6. Expressive eyes on visor faceplate
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.58, 0.37);
  const eyeGeo = new THREE.CapsuleGeometry(0.055, 0.07, 4, 6);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0b0705 });
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.13, 0, 0);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.13, 0, 0);
  eyesGroup.add(eyeL, eyeR);
  bodyGroup.add(eyesGroup);

  // 7. Hovering Royal Gold Crown (revealed on Floor 5 / Crowned)
  const crownGroup = new THREE.Group();
  crownGroup.position.y = 1.48;
  const crownBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.26, 0.045, 8, 16),
    palette.metalGoldMat
  );
  crownBand.rotation.x = Math.PI / 2;
  crownGroup.add(crownBand);
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.22, 4), palette.metalGoldMat);
    spire.position.set(Math.cos(angle) * 0.25, 0.12, Math.sin(angle) * 0.25);
    crownGroup.add(spire);
  }
  crownGroup.visible = false;
  bodyGroup.add(crownGroup);

  // 8. Orbital Aegis Shield rings & Fever aura ring
  const shieldMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.82,
    roughness: 0.1,
    metalness: 0.5,
  });
  const shieldRingA = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.032, 8, 28), shieldMat);
  shieldRingA.position.y = 0.62;
  shieldRingA.visible = false;
  root.add(shieldRingA);

  const shieldRingB = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.025, 8, 28), shieldMat);
  shieldRingB.position.y = 0.62;
  shieldRingB.rotation.x = Math.PI / 3;
  shieldRingB.visible = false;
  root.add(shieldRingB);

  const feverMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xff6b1a,
    emissiveIntensity: 2.5,
    transparent: true,
    opacity: 0.78,
  });
  const feverRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.03, 6, 24), feverMat);
  feverRing.position.y = 0.2;
  feverRing.rotation.x = Math.PI / 2;
  feverRing.visible = false;
  root.add(feverRing);

  // 9. Diegetic 360° Orbiting Dash Orbs (3 crystalline charge orbs orbiting the knight)
  const dashOrbsGroup = new THREE.Group();
  dashOrbsGroup.position.y = 0.64;
  const dashOrbMeshes: THREE.Mesh[] = [];
  const dashOrbMats: THREE.MeshStandardMaterial[] = [];
  const orbGeo = new THREE.OctahedronGeometry(0.115, 0);
  for (let i = 0; i < 3; i++) {
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xff8c2b,
      emissiveIntensity: 2.3,
      roughness: 0.14,
      metalness: 0.72,
      transparent: true,
      opacity: 0.96,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    const angle = (i / 3) * Math.PI * 2;
    orb.position.set(Math.cos(angle) * 0.95, Math.sin(angle) * 0.14, Math.sin(angle) * 0.95);
    dashOrbsGroup.add(orb);
    dashOrbMeshes.push(orb);
    dashOrbMats.push(orbMat);
  }
  root.add(dashOrbsGroup);

  return {
    root,
    bodyGroup,
    flameMain,
    flameSideL,
    flameSideR,
    crownGroup,
    shieldRingA,
    shieldRingB,
    feverRing,
    dashOrbsGroup,
    dashOrbMeshes,
    dashOrbMats,
    coreMat,
    outerFlameMat,
    eyesGroup,
  };
}

export function createPlatformMesh(
  kind: PlatformKind,
  width: number,
  palette: MaterialPalette
): THREE.Group {
  const group = new THREE.Group();
  const h = 0.52;
  const depth = 1.65;

  if (kind === 'spike') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), palette.spikeBodyMat);
    body.position.y = -h / 2;
    body.receiveShadow = true;
    body.castShadow = true;
    group.add(body);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.04, 0.09, depth + 0.04),
      palette.spikeCrystalMat
    );
    trim.position.y = -0.045;
    group.add(trim);

    const spikeCount = Math.max(3, Math.floor(width / 0.5));
    const spacing = (width - 0.35) / Math.max(1, spikeCount - 1);
    const spikeGeo = new THREE.ConeGeometry(0.14, 0.48, 4);
    for (let i = 0; i < spikeCount; i++) {
      const sx = -width / 2 + 0.175 + i * spacing;
      const spike = new THREE.Mesh(spikeGeo, palette.spikeCrystalMat);
      spike.position.set(sx, 0.24, 0);
      group.add(spike);
    }
    return group;
  }

  if (kind === 'moving') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), palette.movingBodyMat);
    body.position.y = -h / 2;
    body.receiveShadow = true;
    body.castShadow = true;
    group.add(body);

    const topPlate = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.12, 0.09, depth - 0.12),
      palette.movingGlowMat
    );
    topPlate.position.y = -0.02;
    group.add(topPlate);

    // Underside glowing levitation thruster crystal
    const thruster = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      palette.movingGlowMat
    );
    thruster.position.y = -h - 0.12;
    thruster.scale.set(1.2, 0.7, 1.2);
    group.add(thruster);
    return group;
  }

  if (kind === 'bounce') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), palette.bounceBodyMat);
    body.position.y = -h / 2;
    body.receiveShadow = true;
    group.add(body);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.min(width * 0.38, 0.9), Math.min(width * 0.44, 1.05), 0.14, 12),
      palette.bounceGlowMat
    );
    pad.position.y = 0.07;
    group.add(pad);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(width * 0.32, 0.72), 0.04, 6, 18),
      palette.metalGoldMat
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.18;
    group.add(ring);
    return group;
  }

  if (kind === 'crumble') {
    // Three fractured stone segments
    const segW = width / 3 - 0.04;
    for (let i = -1; i <= 1; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(segW, h, depth - 0.08),
        palette.crumbleMat
      );
      seg.position.set(i * (segW + 0.04), -h / 2, 0);
      seg.rotation.z = i * 0.02;
      seg.receiveShadow = true;
      group.add(seg);
    }
    const crackGlow = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.16, 0.06, depth - 0.2),
      palette.trimMat
    );
    crackGlow.position.y = -0.05;
    group.add(crackGlow);
    return group;
  }

  if (kind === 'shrine') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, h + 0.1, depth + 0.2), palette.shrineBodyMat);
    body.position.y = -(h + 0.1) / 2;
    body.receiveShadow = true;
    group.add(body);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.06, 0.1, depth + 0.24),
      palette.shrineRuneMat
    );
    trim.position.y = -0.02;
    group.add(trim);

    // Ancient glowing monolith at rear of shrine platform
    const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.85, 0.35), palette.obsidianArmorMat);
    monolith.position.set(0, 0.92, -0.58);
    group.add(monolith);

    const runeCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), palette.shrineRuneMat);
    runeCrystal.position.set(0, 1.35, -0.35);
    runeCrystal.name = 'shrineCrystal';
    group.add(runeCrystal);

    return group;
  }

  // Normal carved stone bastion ledge (multi-part: main stone + metallic trim + underside corbels)
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, h, depth), palette.stoneMat);
  body.position.y = -h / 2;
  body.receiveShadow = true;
  body.castShadow = true;
  group.add(body);

  const topTrim = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.08, depth + 0.04),
    palette.trimMat
  );
  topTrim.position.y = -0.03;
  group.add(topTrim);

  // Underside architectural stone brackets
  const bracketGeo = new THREE.BoxGeometry(0.28, 0.24, depth * 0.72);
  const bL = new THREE.Mesh(bracketGeo, palette.pillarMat);
  bL.position.set(-width * 0.36, -h - 0.11, 0);
  const bR = new THREE.Mesh(bracketGeo, palette.pillarMat);
  bR.position.set(width * 0.36, -h - 0.11, 0);
  group.add(bL, bR);

  return group;
}

export function createEmberMesh(palette: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), palette.emberOuterMat);
  crystal.scale.set(0.85, 1.25, 0.85);
  group.add(crystal);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), palette.emberCoreMat);
  core.scale.set(0.85, 1.25, 0.85);
  group.add(core);

  return group;
}

export function createBlessingMesh(kind: BlessingKind, palette: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  const mat =
    kind === 'shield'
      ? palette.blessingShieldMat
      : kind === 'double'
        ? palette.blessingDoubleMat
        : palette.blessingSurgeMat;

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 0), mat);
  group.add(core);

  const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 6, 20), palette.metalGoldMat);
  ringA.name = 'ringA';
  group.add(ringA);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.03, 6, 20), mat);
  ringB.rotation.x = Math.PI / 2;
  ringB.name = 'ringB';
  group.add(ringB);

  return group;
}

export function createAbyssMagmaPlane(palette: MaterialPalette): THREE.Group {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.1, 7.6, 32),
    new THREE.MeshBasicMaterial({
      color: 0xff4500,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  group.add(ring);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(6.3, 0.14, 8, 36),
    palette.trimMat
  );
  rim.rotation.x = Math.PI / 2;
  group.add(rim);
  return group;
}

export function createEnemyMesh(
  archetype: 'wisp' | 'sentinel' | 'stalker' | 'warden' | 'sovereign_boss',
  palette: MaterialPalette
): THREE.Group {
  const group = new THREE.Group();

  if (archetype === 'sovereign_boss') {
    // Floor 88 Final Boss: The 88th Apex Sovereign — monumental 11-part composite crown engine
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.18, 0),
      palette.obsidianArmorMat
    );
    group.add(core);

    const solarHeart = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.78, 0),
      palette.metalGoldMat
    );
    solarHeart.position.z = 0.34;
    solarHeart.name = 'bossHeart';
    group.add(solarHeart);

    const stanceMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xff6b1a,
      emissiveIntensity: 2.3,
      roughness: 0.16,
      metalness: 0.8,
    });
    const stanceRing = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.1, 8, 32), stanceMat);
    stanceRing.name = 'stanceRing';
    group.add(stanceRing);

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(1.48, 0.08, 8, 28),
      palette.metalGoldMat
    );
    ringInner.rotation.x = Math.PI / 2.5;
    ringInner.name = 'spinRingB';
    group.add(ringInner);

    const gyroRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.055, 8, 24),
      palette.projectileMat
    );
    gyroRing.rotation.y = Math.PI / 2;
    gyroRing.name = 'spinRing';
    group.add(gyroRing);

    // 6 Floating Sovereign Obsidian Wing Blades
    const bladeGeo = new THREE.ConeGeometry(0.22, 1.05, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, palette.obsidianArmorMat);
      blade.position.set(Math.cos(a) * 1.45, Math.sin(a) * 1.05, -0.18);
      blade.rotation.z = a - Math.PI / 2;
      group.add(blade);
    }

    // Apex Crown Spires on top
    const crestGeo = new THREE.ConeGeometry(0.18, 0.72, 5);
    for (let i = -1; i <= 1; i++) {
      const crest = new THREE.Mesh(crestGeo, palette.metalGoldMat);
      crest.position.set(i * 0.45, 1.32 - Math.abs(i) * 0.16, 0.1);
      crest.rotation.z = -i * 0.24;
      group.add(crest);
    }

    return group;
  }

  if (archetype === 'warden') {
    // Spire Warden Miniboss: armored obsidian sovereign core with stance-reactive orbital rune ring
    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.82, 0),
      palette.obsidianArmorMat
    );
    group.add(core);

    const innerGlow = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      palette.projectileMat
    );
    innerGlow.position.z = 0.28;
    group.add(innerGlow);

    const stanceMat = new THREE.MeshStandardMaterial({
      color: 0xff6b1a,
      emissive: 0xff6b1a,
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.75,
    });
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.085, 8, 24), stanceMat);
    ringOuter.name = 'stanceRing';
    group.add(ringOuter);

    const ringInner = new THREE.Mesh(
      new THREE.TorusGeometry(0.98, 0.06, 8, 20),
      palette.enemySentinelMat
    );
    ringInner.rotation.x = Math.PI / 2.4;
    ringInner.name = 'spinRingB';
    group.add(ringInner);

    const crownSpikeGeo = new THREE.ConeGeometry(0.16, 0.56, 5);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const spike = new THREE.Mesh(crownSpikeGeo, palette.obsidianArmorMat);
      spike.position.set(Math.cos(a) * 0.68, 0.65, Math.sin(a) * 0.68);
      spike.rotation.z = -Math.cos(a) * 0.35;
      spike.rotation.x = Math.sin(a) * 0.35;
      group.add(spike);
    }

    return group;
  }

  if (archetype === 'sentinel') {
    // Armored floating crystal turret
    const hull = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      palette.enemySentinelMat
    );
    group.add(hull);

    const armorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.08, 6, 16),
      palette.obsidianArmorMat
    );
    armorRing.name = 'spinRing';
    group.add(armorRing);

    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), palette.projectileMat);
    lens.position.z = 0.36;
    group.add(lens);
    return group;
  }

  if (archetype === 'stalker') {
    // Jagged void predator with twin scythe wings
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 5), palette.enemyStalkerMat);
    body.rotation.x = Math.PI;
    group.add(body);

    const wingGeo = new THREE.BoxGeometry(0.65, 0.14, 0.18);
    const wingL = new THREE.Mesh(wingGeo, palette.obsidianArmorMat);
    wingL.position.set(-0.46, 0.12, 0);
    wingL.rotation.z = 0.45;
    const wingR = new THREE.Mesh(wingGeo, palette.obsidianArmorMat);
    wingR.position.set(0.46, 0.12, 0);
    wingR.rotation.z = -0.45;
    group.add(wingL, wingR);

    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), palette.enemyEyeMat);
    eye.position.set(0, 0.05, 0.36);
    group.add(eye);
    return group;
  }

  // Cinder Wisp: horned volcanic orb
  const body = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), palette.enemyWispMat);
  group.add(body);

  const hornGeo = new THREE.ConeGeometry(0.12, 0.42, 5);
  const hornL = new THREE.Mesh(hornGeo, palette.obsidianArmorMat);
  hornL.position.set(-0.28, 0.38, 0);
  hornL.rotation.z = 0.42;
  const hornR = new THREE.Mesh(hornGeo, palette.obsidianArmorMat);
  hornR.position.set(0.28, 0.38, 0);
  hornR.rotation.z = -0.42;
  group.add(hornL, hornR);

  const eyeGeo = new THREE.SphereGeometry(0.09, 6, 6);
  const eyeL = new THREE.Mesh(eyeGeo, palette.enemyEyeMat);
  eyeL.position.set(-0.14, 0.06, 0.38);
  const eyeR = new THREE.Mesh(eyeGeo, palette.enemyEyeMat);
  eyeR.position.set(0.14, 0.06, 0.38);
  group.add(eyeL, eyeR);

  return group;
}

export function createTowerRingSegment(
  palette: MaterialPalette,
  shaftHalfW: number
): THREE.Group {
  const seg = new THREE.Group();
  const segH = 12;

  // Massive carved stone flanking columns
  const colGeo = new THREE.BoxGeometry(2.4, segH, 3.6);
  const colL = new THREE.Mesh(colGeo, palette.pillarMat);
  colL.position.set(-shaftHalfW - 1.35, 0, -0.6);
  colL.receiveShadow = true;

  const colR = new THREE.Mesh(colGeo, palette.pillarMat);
  colR.position.set(shaftHalfW + 1.35, 0, -0.6);
  colR.receiveShadow = true;
  seg.add(colL, colR);

  // Glowing inlaid vertical trim seams on inner shaft walls
  const seamGeo = new THREE.BoxGeometry(0.12, segH, 0.2);
  const seamL = new THREE.Mesh(seamGeo, palette.trimMat);
  seamL.position.set(-shaftHalfW - 0.14, 0, 0.6);
  const seamR = new THREE.Mesh(seamGeo, palette.trimMat);
  seamR.position.set(shaftHalfW + 0.14, 0, 0.6);
  seg.add(seamL, seamR);

  // Recessed rear cathedral stone wall + arched alcoves
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(shaftHalfW * 2 + 4, segH, 0.8),
    palette.pillarMat
  );
  backWall.position.set(0, 0, -4.6);
  backWall.receiveShadow = true;
  seg.add(backWall);

  // Architectural buttress ribs along back wall
  const ribGeo = new THREE.BoxGeometry(0.7, segH, 1.2);
  for (const rx of [-shaftHalfW * 0.55, 0, shaftHalfW * 0.55]) {
    const rib = new THREE.Mesh(ribGeo, palette.stoneMat);
    rib.position.set(rx, 0, -3.9);
    seg.add(rib);
  }

  // Horizontal gothic cornice ring beam across rear
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(shaftHalfW * 2 + 5.2, 0.75, 1.8),
    palette.stoneMat
  );
  cornice.position.set(0, segH / 2 - 0.35, -3.4);
  seg.add(cornice);

  // Glowing side brazier lanterns mounted on pillars
  const brazierGeo = new THREE.OctahedronGeometry(0.34, 0);
  for (const side of [-1, 1]) {
    const bracket = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.22, 0.4),
      palette.obsidianArmorMat
    );
    bracket.position.set(side * (shaftHalfW + 0.25), 0.5, 0.8);
    seg.add(bracket);

    const flame = new THREE.Mesh(brazierGeo, palette.trimMat);
    flame.position.set(side * (shaftHalfW - 0.08), 0.95, 0.8);
    flame.name = 'sconceFlame';
    seg.add(flame);
  }

  // Outer flying buttress spires extending into atmospheric distance
  const buttressGeo = new THREE.BoxGeometry(1.5, segH * 0.85, 2.2);
  for (const side of [-1, 1]) {
    const outer = new THREE.Mesh(buttressGeo, palette.pillarMat);
    outer.position.set(side * (shaftHalfW + 5.2), 0, -3.2);
    seg.add(outer);

    const archBridge = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.55, 1.1),
      palette.stoneMat
    );
    archBridge.position.set(side * (shaftHalfW + 3.4), 2.4, -2.2);
    archBridge.rotation.z = side * -0.28;
    seg.add(archBridge);
  }

  return seg;
}

export interface LandingGuideRig {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

/**
 * Diegetic 3D Ground Projection Ring directly below the hero onto the nearest landing ledge.
 * Makes 3D spatial depth effortless from any Auto-View or 360° rotated angle.
 */
export function createLandingGuide(): LandingGuideRig {
  const group = new THREE.Group();

  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.52, 24), mat);
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.position.y = 0.03; // Offset above platform top to prevent Z-fighting
  group.add(outerRing);

  const discMat = mat.clone();
  discMat.opacity = 0.24;
  const innerDisc = new THREE.Mesh(new THREE.CircleGeometry(0.34, 20), discMat);
  innerDisc.rotation.x = -Math.PI / 2;
  innerDisc.position.y = 0.025;
  group.add(innerDisc);

  group.visible = false;
  return { group, outerRing, innerDisc, mat };
}

export interface LockOnReticleRig {
  group: THREE.Group;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

/**
 * Crisp 3D Solar-Snap Lock-On Reticle that brackets the nearest dash-homing enemy or boss.
 */
export function createLockOnReticle(): LockOnReticleRig {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.042, 6, 4), mat);
  ringOuter.rotation.z = Math.PI / 4;
  group.add(ringOuter);

  const innerMat = mat.clone();
  innerMat.color.setHex(0x38bdf8);
  const ringInner = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.028, 6, 4), innerMat);
  group.add(ringInner);

  group.visible = false;
  return { group, ringOuter, ringInner, mat };
}

