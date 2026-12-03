import * as THREE from 'three';
import { getSkinById, SkinId } from './progression';
import { ProceduralRivalProfile } from './rivalCourier';
import { PowerUpKind } from './simulation';
import { ProceduralTextureSet } from './textures';

export interface RiderArmRig {
  side: -1 | 1;
  shoulderLocal: THREE.Vector3;
  gripBodyPos: THREE.Vector3;
  upperLen: number;
  lowerLen: number;
  upperArm: THREE.Mesh;
  elbowJoint: THREE.Mesh;
  forearm: THREE.Mesh;
}

export interface HoverVespaRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  riderGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  armRigs: RiderArmRig[];
  scarfSegments: THREE.Group[];
  nanoShieldBubble: THREE.Group;
  skyWingsGroup: THREE.Group;
  pizzaBoxMat: THREE.MeshStandardMaterial;
  pizzaVentMat: THREE.MeshStandardMaterial;
  pizzaLight: THREE.PointLight;
  thrusterCones: THREE.Mesh[];
  bossTrophyGroup: THREE.Group;
  bossCrownMesh: THREE.Mesh;
  underglowMesh: THREE.Mesh;
  contactShadow: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  chassisPaintMat: THREE.MeshPhysicalMaterial;
  chassisTrimMat: THREE.MeshPhysicalMaterial;
  accentGlowMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshPhysicalMaterial;
  scarfMat: THREE.MeshStandardMaterial;
  scarfEdgeMat: THREE.MeshStandardMaterial;
  riderPrimaryGlowMat: THREE.MeshStandardMaterial;
  riderSecondaryGlowMat: THREE.MeshStandardMaterial;
  hudGlowMat: THREE.MeshStandardMaterial;
  thrusterFlameMat: THREE.MeshBasicMaterial;
  underglowMat: THREE.MeshBasicMaterial;
  plasmaDiscMat: THREE.MeshBasicMaterial;
}

// Reusable scratch vectors for zero-allocation per-frame rider arm IK
const _ikShoulder = new THREE.Vector3();
const _ikToGrip = new THREE.Vector3();
const _ikDir = new THREE.Vector3();
const _ikPole = new THREE.Vector3();
const _ikBendDir = new THREE.Vector3();
const _ikElbow = new THREE.Vector3();
const _ikMid = new THREE.Vector3();
const _ikSegVec = new THREE.Vector3();
const _ikUp = new THREE.Vector3(0, 1, 0);

function orientUnitCylinderBetween(
  mesh: THREE.Mesh,
  a: THREE.Vector3,
  b: THREE.Vector3,
): void {
  _ikMid.addVectors(a, b).multiplyScalar(0.5);
  _ikSegVec.subVectors(b, a);
  const len = _ikSegVec.length();
  mesh.position.copy(_ikMid);
  if (len > 0.0001) {
    _ikSegVec.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(_ikUp, _ikSegVec);
    mesh.scale.set(1, len, 1);
  }
}

/**
 * Keeps the rider's articulated upper arms, elbows, and forearms anatomically
 * anchored between the leaning/ducking torso shoulders and the handlebar grips.
 */
export function updateRiderArmIK(rig: HoverVespaRig): void {
  const riderPos = rig.riderGroup.position;
  const torsoPos = rig.torsoGroup.position;
  const torsoQuat = rig.torsoGroup.quaternion;

  for (let i = 0; i < rig.armRigs.length; i++) {
    const arm = rig.armRigs[i];
    // Transform shoulder from torsoGroup local space -> bodyGroup space
    _ikShoulder.copy(arm.shoulderLocal).applyQuaternion(torsoQuat).add(torsoPos).add(riderPos);

    _ikToGrip.subVectors(arm.gripBodyPos, _ikShoulder);
    const rawDist = _ikToGrip.length();
    const minDist = Math.abs(arm.upperLen - arm.lowerLen) + 0.04;
    const maxDist = arm.upperLen + arm.lowerLen - 0.015;
    const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

    _ikDir.copy(_ikToGrip).divideScalar(Math.max(0.0001, rawDist));

    // Pole vector pushes elbows naturally downward and slightly outward
    _ikPole.set(arm.side * 0.55, -0.78, 0.28).normalize();
    _ikBendDir
      .copy(_ikPole)
      .addScaledVector(_ikDir, -_ikPole.dot(_ikDir));
    if (_ikBendDir.lengthSq() < 0.0001) {
      _ikBendDir.set(arm.side, -1, 0);
    }
    _ikBendDir.normalize();

    const aLen = arm.upperLen;
    const bLen = arm.lowerLen;
    const along = (aLen * aLen - bLen * bLen + dist * dist) / (2 * dist);
    const perp = Math.sqrt(Math.max(0.0001, aLen * aLen - along * along));

    _ikElbow
      .copy(_ikShoulder)
      .addScaledVector(_ikDir, along)
      .addScaledVector(_ikBendDir, perp);

    orientUnitCylinderBetween(arm.upperArm, _ikShoulder, _ikElbow);
    arm.elbowJoint.position.copy(_ikElbow);
    orientUnitCylinderBetween(arm.forearm, _ikElbow, arm.gripBodyPos);
  }
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  const cr = Math.min(r, hw, hh);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createStaticLimb(
  a: THREE.Vector3,
  b: THREE.Vector3,
  rTop: number,
  rBottom: number,
  mat: THREE.Material,
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(rTop, rBottom, len, 12);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.addVectors(a, b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

function createDashTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#040a16';
  ctx.fillRect(0, 0, 128, 64);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(0, 229, 255, 0.08)';
  for (let y = 0; y < 64; y += 4) {
    ctx.fillRect(0, y, 128, 1);
  }

  // Cyan arc speed gauge
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(44, 42, 24, Math.PI * 0.9, Math.PI * 1.85);
  ctx.stroke();

  // Warm magenta/amber thermal arc
  ctx.strokeStyle = '#ff3b7f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(44, 42, 24, Math.PI * 1.88, Math.PI * 2.1);
  ctx.stroke();

  // Digital speed bars
  ctx.fillStyle = '#aefcff';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('209', 26, 46);

  // Right-side mini telemetry bars
  const barColors = ['#00f5ff', '#00f5ff', '#38bdf8', '#ff9f1c', '#ff2a85'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = barColors[i];
    ctx.fillRect(82, 14 + i * 9, 32 - i * 3, 5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHoverVespa(textures: ProceduralTextureSet): HoverVespaRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  // Hover height offset above ground
  bodyGroup.position.y = 0.42;
  root.add(bodyGroup);

  // =========================================================================
  // REALISTIC PBR MATERIALS (MeshPhysicalMaterial clearcoat + roughness contrast)
  // =========================================================================
  const chassisPaintMat = new THREE.MeshPhysicalMaterial({
    color: 0xd92344, // Deep retro Italian cyber-crimson metallic
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const chassisTrimCreamMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6ddd0, // Vintage ivory-champagne accent stripe/piping
    metalness: 0.25,
    roughness: 0.28,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x161a26, // Matte carbon / vulcanized rubber trim
    roughness: 0.82,
    metalness: 0.16,
  });
  const brushedGunmetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x2c3448, // Machined hover-turbine housings & rack brackets
    metalness: 0.84,
    roughness: 0.34,
    clearcoat: 0.25,
    clearcoatRoughness: 0.3,
  });
  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: 0xe4eeff,
    metalness: 0.96,
    roughness: 0.11,
    clearcoat: 0.8,
    clearcoatRoughness: 0.08,
  });
  const rubberGripMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.92,
    metalness: 0.04,
  });
  const seatDarkLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x1e171e, // Matte dark charcoal saddle bolster
    roughness: 0.82,
    metalness: 0.04,
  });
  const seatOxbloodLeatherMat = new THREE.MeshStandardMaterial({
    color: 0x5c242b, // Rich vintage oxblood leather saddle top
    roughness: 0.72,
    metalness: 0.06,
  });
  const cyanEmissiveMat = new THREE.MeshStandardMaterial({
    color: 0x2ef7ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 2.6,
    roughness: 0.18,
    metalness: 0.1,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2848,
    emissive: 0xff1133,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.1,
  });
  const headlightEmitterMat = new THREE.MeshStandardMaterial({
    color: 0xfff8e2,
    emissive: 0xffefc0,
    emissiveIntensity: 3.6,
    roughness: 0.08,
    metalness: 0.1,
  });
  // Clear glossy glass lens (no transmission pass so software WebGL stays fast)
  const glassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    metalness: 0.15,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.36,
  });
  const mirrorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cc8ff,
    metalness: 0.95,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
  });

  // =========================================================================
  // 1. ICONIC CURVED VESPA BODYWORK (Monocoque, Legshield, Floorboard, Cowls, Seat)
  // =========================================================================
  // Side-profile coordinate mapping: translate(0, 0, -depth/2) then rotateY(PI/2)
  // maps 2D shape (sx, sy) -> 3D (x = width, y = sy, z = -sx). So +sx is FRONT (-Z)!
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.82, 0.25); // Rear tail tip (z = +0.82)
  hullShape.bezierCurveTo(-0.90, 0.40, -0.78, 0.56, -0.50, 0.56); // Classic rounded rear deck
  hullShape.lineTo(-0.08, 0.53); // Under-seat line
  hullShape.bezierCurveTo(0.06, 0.50, 0.09, 0.23, 0.24, 0.21); // Graceful step-through curve
  hullShape.lineTo(0.52, 0.22); // Floorboard inner deck
  hullShape.bezierCurveTo(0.65, 0.28, 0.65, 0.68, 0.55, 0.94); // Inner legshield rising to headset
  hullShape.lineTo(0.64, 0.95); // Legshield crown
  hullShape.bezierCurveTo(0.82, 0.70, 0.85, 0.34, 0.72, 0.15); // Outer curved front apron
  hullShape.bezierCurveTo(0.56, 0.08, 0.14, 0.08, -0.22, 0.09); // Underbelly keel
  hullShape.bezierCurveTo(-0.56, 0.10, -0.74, 0.14, -0.82, 0.25);

  const hullDepth = 0.34;
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: hullDepth,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.055,
    bevelSegments: 4,
    curveSegments: 22,
  });
  hullGeo.translate(0, 0, -hullDepth * 0.5);
  hullGeo.rotateY(Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, chassisPaintMat);
  hullMesh.castShadow = true;
  bodyGroup.add(hullMesh);

  // Flared curved front legshield / apron wings (iconic wide protective Vespa shield)
  const apronWingShape = new THREE.Shape();
  apronWingShape.moveTo(0, 0.19);
  apronWingShape.bezierCurveTo(0.28, 0.20, 0.34, 0.46, 0.31, 0.78);
  apronWingShape.bezierCurveTo(0.28, 0.92, 0.14, 0.96, 0, 0.96);
  apronWingShape.bezierCurveTo(-0.14, 0.96, -0.28, 0.92, -0.31, 0.78);
  apronWingShape.bezierCurveTo(-0.34, 0.46, -0.28, 0.20, 0, 0.19);

  const apronGeo = new THREE.ExtrudeGeometry(apronWingShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
    curveSegments: 18,
  });
  apronGeo.translate(0, 0, -0.0225);
  const apronMesh = new THREE.Mesh(apronGeo, chassisPaintMat);
  apronMesh.position.set(0, 0.0, -0.68);
  apronMesh.rotation.x = -0.22;
  apronMesh.castShadow = true;
  bodyGroup.add(apronMesh);

  // Chrome legshield outer edge beading (TubeGeometry framing the curved front shield)
  const shieldTrimPts = [
    new THREE.Vector3(-0.27, 0.21, -0.58),
    new THREE.Vector3(-0.33, 0.46, -0.64),
    new THREE.Vector3(-0.31, 0.78, -0.69),
    new THREE.Vector3(-0.18, 0.95, -0.65),
    new THREE.Vector3(0.0, 0.98, -0.64),
    new THREE.Vector3(0.18, 0.95, -0.65),
    new THREE.Vector3(0.31, 0.78, -0.69),
    new THREE.Vector3(0.33, 0.46, -0.64),
    new THREE.Vector3(0.27, 0.21, -0.58),
  ];
  const shieldTrimCurve = new THREE.CatmullRomCurve3(shieldTrimPts);
  const shieldTrimMesh = new THREE.Mesh(
    new THREE.TubeGeometry(shieldTrimCurve, 28, 0.014, 8, false),
    chromeMat,
  );
  bodyGroup.add(shieldTrimMesh);

  // Iconic Vespa central nose "tie" crest + chrome horn louver grille
  const noseTieGeo = new THREE.CylinderGeometry(0.045, 0.068, 0.56, 12);
  noseTieGeo.scale(1.0, 1.0, 0.55);
  const noseTie = new THREE.Mesh(noseTieGeo, chassisTrimCreamMat);
  noseTie.position.set(0, 0.66, -0.74);
  noseTie.rotation.x = -0.22;
  bodyGroup.add(noseTie);

  for (let i = 0; i < 3; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.07 - i * 0.008, 0.014, 0.025), chromeMat);
    slot.position.set(0, 0.48 + i * 0.042, -0.785 + i * 0.009);
    slot.rotation.x = -0.22;
    bodyGroup.add(slot);
  }

  // Sculpted curved front mudguard / fender hood overarching the front hover-turbine
  const fenderProfile: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const rad = Math.sin(t * Math.PI) * 0.16 + 0.02;
    const y = (t - 0.5) * 0.54;
    fenderProfile.push(new THREE.Vector2(rad, y));
  }
  const fenderGeo = new THREE.LatheGeometry(fenderProfile, 16, 0, Math.PI);
  fenderGeo.rotateZ(Math.PI / 2);
  fenderGeo.rotateY(Math.PI / 2);
  fenderGeo.scale(0.95, 0.78, 1.0);
  const frontFender = new THREE.Mesh(fenderGeo, chassisPaintMat);
  frontFender.position.set(0, 0.22, -0.72);
  frontFender.rotation.x = 0.24;
  frontFender.castShadow = true;
  bodyGroup.add(frontFender);

  // Chrome front fender crest fin
  const fenderCrest = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.04, 0.14), chromeMat);
  fenderCrest.position.set(0, 0.34, -0.84);
  fenderCrest.rotation.x = 0.35;
  bodyGroup.add(fenderCrest);

  // Step-through floorboard deck + central frame spine + ribbed rubber grip strips
  const floorDeckShape = createRoundedRectShape(0.58, 0.62, 0.12);
  const floorDeckGeo = new THREE.ExtrudeGeometry(floorDeckShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 2,
  });
  floorDeckGeo.rotateX(Math.PI / 2);
  const floorDeck = new THREE.Mesh(floorDeckGeo, chassisDarkMat);
  floorDeck.position.set(0, 0.205, -0.25);
  bodyGroup.add(floorDeck);

  // Central spine tunnel down floorboard
  const spineTunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.085, 0.56, 12, 1, false, 0, Math.PI),
    chassisPaintMat,
  );
  spineTunnel.rotation.z = -Math.PI / 2;
  spineTunnel.rotation.y = Math.PI / 2;
  spineTunnel.position.set(0, 0.205, -0.26);
  bodyGroup.add(spineTunnel);

  // Ribbed chrome-edged floorboard traction runners
  [-0.22, -0.15, 0.15, 0.22].forEach((rx) => {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.48), chromeMat);
    runner.position.set(rx, 0.218, -0.24);
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.015, 0.46), rubberGripMat);
    rubber.position.set(rx, 0.221, -0.24);
    bodyGroup.add(runner, rubber);
  });

  // Rounded teardrop rear side cowls / fenders ("Vespa cheeks" via LatheGeometry)
  const cowlPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    // Asymmetric aerodynamic teardrop: fuller near front-mid, tapering smoothly to rear
    const r = Math.sin(Math.pow(t, 0.78) * Math.PI) * 0.24 + 0.008;
    const z = (t - 0.5) * 0.92;
    cowlPts.push(new THREE.Vector2(r, z));
  }
  const cowlGeo = new THREE.LatheGeometry(cowlPts, 20);
  cowlGeo.rotateX(Math.PI / 2);
  cowlGeo.scale(0.68, 0.96, 1.0);

  [-1, 1].forEach((side) => {
    const cowl = new THREE.Mesh(cowlGeo, chassisPaintMat);
    cowl.position.set(side * 0.245, 0.35, 0.36);
    cowl.rotation.y = side * -0.06;
    cowl.castShadow = true;
    bodyGroup.add(cowl);

    // Racing accent stripe + molding along each rear cowl (tracks skin trimHex clearly from chase camera)
    const trimCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.35, 0.39, 0.05),
      new THREE.Vector3(side * 0.398, 0.415, 0.34),
      new THREE.Vector3(side * 0.325, 0.395, 0.68),
      new THREE.Vector3(side * 0.23, 0.365, 0.80),
    ]);
    const cowlTrimStrip = new THREE.Mesh(
      new THREE.TubeGeometry(trimCurve, 18, 0.015, 8, false),
      chassisTrimCreamMat,
    );
    bodyGroup.add(cowlTrimStrip);

    // Side cooling louver vents on rear cowl
    for (let v = 0; v < 4; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 0.095), brushedGunmetalMat);
      vent.position.set(side * 0.382, 0.30 + v * 0.026, 0.44 - v * 0.015);
      vent.rotation.y = side * -0.14;
      bodyGroup.add(vent);
    }
  });

  // Sculpted retro taillight housing + glowing ruby LED lens
  const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.09), chromeMat);
  tailHousing.position.set(0, 0.44, 0.84);
  const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.062, 0.03), tailLightMat);
  tailLens.position.set(0, 0.44, 0.885);
  bodyGroup.add(tailHousing, tailLens);

  // Contoured Two-Tone Leather Saddle Seat (ExtrudeGeometry side profile)
  const seatShape = new THREE.Shape();
  seatShape.moveTo(-0.58, 0.54); // Rear of saddle (z = +0.58)
  seatShape.bezierCurveTo(-0.62, 0.65, -0.52, 0.70, -0.34, 0.69); // Pillion bolster rise
  seatShape.bezierCurveTo(-0.22, 0.68, -0.12, 0.63, -0.02, 0.64); // Contoured rider bucket dip
  seatShape.bezierCurveTo(0.08, 0.65, 0.14, 0.60, 0.12, 0.54); // Tapered front nose
  seatShape.lineTo(-0.58, 0.54);

  const seatBaseGeo = new THREE.ExtrudeGeometry(seatShape, {
    depth: 0.30,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.035,
    bevelSegments: 3,
    curveSegments: 16,
  });
  seatBaseGeo.translate(0, 0, -0.15);
  seatBaseGeo.rotateY(Math.PI / 2);
  const seatBase = new THREE.Mesh(seatBaseGeo, seatDarkLeatherMat);
  seatBase.castShadow = true;
  bodyGroup.add(seatBase);

  // Two-tone oxblood leather top cushion pad + saddle ribs
  const seatTopShape = new THREE.Shape();
  seatTopShape.moveTo(-0.54, 0.62);
  seatTopShape.bezierCurveTo(-0.55, 0.69, -0.46, 0.72, -0.32, 0.71);
  seatTopShape.bezierCurveTo(-0.20, 0.70, -0.12, 0.65, -0.01, 0.66);
  seatTopShape.bezierCurveTo(0.06, 0.66, 0.10, 0.63, 0.08, 0.60);
  seatTopShape.lineTo(-0.54, 0.62);

  const seatTopGeo = new THREE.ExtrudeGeometry(seatTopShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 14,
  });
  seatTopGeo.translate(0, 0, -0.12);
  seatTopGeo.rotateY(Math.PI / 2);
  const seatTop = new THREE.Mesh(seatTopGeo, seatOxbloodLeatherMat);
  bodyGroup.add(seatTop);

  // Leather passenger grab strap across seat waist
  const seatStrap = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.02, 0.045), seatDarkLeatherMat);
  seatStrap.position.set(0, 0.695, 0.31);
  bodyGroup.add(seatStrap);

  // =========================================================================
  // 2. HANDLEBARS, COCKPIT, SIDE MIRRORS, DIGITAL DASH & RETRO GLASS HEADLIGHT
  // =========================================================================
  // Chrome steering stem collar connecting legshield to sculpted headset
  const stemCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.075, 0.14, 14),
    chromeMat,
  );
  stemCollar.position.set(0, 0.96, -0.60);
  stemCollar.rotation.x = 0.22;
  bodyGroup.add(stemCollar);

  // Sculpted painted Vespa handlebar cowling (aerodynamic swept headset nacelle)
  const headsetGeo = new THREE.SphereGeometry(0.16, 18, 14);
  headsetGeo.scale(1.65, 0.58, 0.88);
  const headset = new THREE.Mesh(headsetGeo, chassisPaintMat);
  headset.position.set(0, 1.03, -0.59);
  headset.castShadow = true;
  bodyGroup.add(headset);

  // Recessed glowing digital dash screen embedded into top of headset
  const dashBezel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.12), brushedGunmetalMat);
  dashBezel.position.set(0, 1.115, -0.56);
  dashBezel.rotation.x = 0.38;
  bodyGroup.add(dashBezel);

  const dashTex = createDashTexture();
  const dashScreenMat = new THREE.MeshStandardMaterial({
    color: 0x102838,
    map: dashTex ?? undefined,
    emissive: 0x00e5ff,
    emissiveMap: dashTex ?? undefined,
    emissiveIntensity: 1.85,
    roughness: 0.14,
    metalness: 0.1,
  });
  const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.095), dashScreenMat);
  dashScreen.position.set(0, 1.135, -0.552);
  dashScreen.rotation.x = -Math.PI / 2 + 0.38;
  bodyGroup.add(dashScreen);

  // Exact handlebar grip coordinates (shared with articulated rider arm IK!)
  const leftGripPos = new THREE.Vector3(-0.355, 1.015, -0.495);
  const rightGripPos = new THREE.Vector3(0.355, 1.015, -0.495);

  [-1, 1].forEach((side) => {
    const gripPos = side < 0 ? leftGripPos : rightGripPos;

    // Swept chrome handlebar tube from headset to grip
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 1.03, -0.57),
      new THREE.Vector3(side * 0.25, 1.025, -0.535),
      new THREE.Vector3(side * 0.43, 1.01, -0.475),
    ]);
    const barMesh = new THREE.Mesh(
      new THREE.TubeGeometry(barCurve, 12, 0.022, 10, false),
      chromeMat,
    );
    bodyGroup.add(barMesh);

    // Textured dark matte grip + chrome bar-end weight
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.145, 12), rubberGripMat);
    grip.position.copy(gripPos);
    grip.rotation.z = Math.PI / 2;
    grip.rotation.y = side * -0.22;
    bodyGroup.add(grip);

    const barEnd = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.024, 0.032, 10), chromeMat);
    barEnd.position.set(side * 0.435, 1.01, -0.475);
    barEnd.rotation.z = Math.PI / 2;
    barEnd.rotation.y = side * -0.22;
    bodyGroup.add(barEnd);

    // Curved chrome brake lever forward of grip
    const leverCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.26, 1.015, -0.545),
      new THREE.Vector3(side * 0.33, 1.005, -0.585),
      new THREE.Vector3(side * 0.405, 0.995, -0.555),
    ]);
    const lever = new THREE.Mesh(
      new THREE.TubeGeometry(leverCurve, 10, 0.0085, 6, false),
      chromeMat,
    );
    bodyGroup.add(lever);

    // Angled side rearview mirror on thin curved chrome stalk
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.20, 1.06, -0.58),
      new THREE.Vector3(side * 0.27, 1.18, -0.58),
      new THREE.Vector3(side * 0.39, 1.24, -0.54),
    ]);
    const stalk = new THREE.Mesh(
      new THREE.TubeGeometry(stalkCurve, 14, 0.009, 8, false),
      chromeMat,
    );
    bodyGroup.add(stalk);

    // Aerodynamic chrome-backed oval mirror housing + glossy glass face
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.415, 1.245, -0.535);
    mirrorGroup.rotation.y = side * 0.26;
    mirrorGroup.rotation.z = side * -0.08;

    const mirrorShellGeo = new THREE.SphereGeometry(0.068, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    mirrorShellGeo.rotateX(-Math.PI / 2);
    mirrorShellGeo.scale(1.25, 0.72, 0.55);
    const mirrorShell = new THREE.Mesh(mirrorShellGeo, chromeMat);

    const mirrorFaceGeo = new THREE.CircleGeometry(0.064, 14);
    mirrorFaceGeo.scale(1.22, 0.7, 1);
    const mirrorFace = new THREE.Mesh(mirrorFaceGeo, mirrorGlassMat);
    mirrorFace.position.z = 0.003;

    mirrorGroup.add(mirrorShell, mirrorFace);
    bodyGroup.add(mirrorGroup);
  });

  // Round Retro Headlight with Chrome Bezel, Inner Reflector, Emitter & Domed Glass Lens
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 1.03, -0.71);
  bodyGroup.add(lampGroup);

  const bezelPts = [
    new THREE.Vector2(0.075, 0.08),
    new THREE.Vector2(0.118, 0.03),
    new THREE.Vector2(0.125, -0.05),
    new THREE.Vector2(0.116, -0.08),
    new THREE.Vector2(0.102, -0.075),
    new THREE.Vector2(0.095, -0.02),
  ];
  const lampBezelGeo = new THREE.LatheGeometry(bezelPts, 20);
  lampBezelGeo.rotateX(Math.PI / 2);
  const lampBezel = new THREE.Mesh(lampBezelGeo, chromeMat);
  lampGroup.add(lampBezel);

  // Inner bright parabolic reflector + LED core
  const reflector = new THREE.Mesh(new THREE.CircleGeometry(0.102, 18), headlightEmitterMat);
  reflector.rotation.y = Math.PI;
  reflector.position.z = -0.04;
  lampGroup.add(reflector);

  // Domed glossy glass headlight lens
  const glassDomeGeo = new THREE.SphereGeometry(0.108, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  glassDomeGeo.rotateX(-Math.PI / 2);
  const glassDome = new THREE.Mesh(glassDomeGeo, glassLensMat);
  glassDome.position.z = -0.03;
  lampGroup.add(glassDome);

  // Volumetric headlight cone projecting forward (-Z) onto the rainy highway
  const coneGeo = new THREE.ConeGeometry(1.15, 6.8, 16, 1, true);
  coneGeo.translate(0, -3.4, 0);
  coneGeo.rotateX(Math.PI / 2 - 0.09);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xbef6ff,
    transparent: true,
    opacity: 0.085,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const headlightCone = new THREE.Mesh(coneGeo, coneMat);
  headlightCone.position.set(0, 1.01, -0.82);
  bodyGroup.add(headlightCone);

  // =========================================================================
  // 3. HOVER CONVERSION: ANGLED REPULSOR TURBINE PODS & DUAL REAR THRUSTERS
  // =========================================================================
  // Single-sided classic Vespa trailing-link front fork connecting headset to front turbine pod
  const forkStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.025, 0.46, 10), chromeMat);
  forkStrut.position.set(0.09, 0.24, -0.64);
  forkStrut.rotation.x = 0.22;
  const forkShock = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), chassisPaintMat);
  forkShock.position.set(-0.08, 0.18, -0.66);
  forkShock.rotation.x = 0.24;
  bodyGroup.add(forkStrut, forkShock);

  // Sculpted Hover-Turbine Shroud profile (LatheGeometry)
  const turbinePts = [
    new THREE.Vector2(0.14, 0.11),
    new THREE.Vector2(0.22, 0.09),
    new THREE.Vector2(0.26, 0.02),
    new THREE.Vector2(0.275, -0.055),
    new THREE.Vector2(0.245, -0.075),
    new THREE.Vector2(0.20, -0.06),
    new THREE.Vector2(0.18, 0.02),
  ];
  const turbineShroudGeo = new THREE.LatheGeometry(turbinePts, 20);
  const plasmaRingGeo = new THREE.TorusGeometry(0.205, 0.024, 10, 22);
  plasmaRingGeo.rotateX(Math.PI / 2);
  const innerPlasmaDiscGeo = new THREE.CircleGeometry(0.18, 16);
  innerPlasmaDiscGeo.rotateX(Math.PI / 2);
  const plasmaDiscMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });

  const podConfigs = [
    { z: -0.63, y: 0.04, tiltX: 0.18, scale: 0.94 }, // Front fork hover-turbine
    { z: 0.44, y: 0.03, tiltX: -0.14, scale: 1.06 }, // Rear wheel-well hover-turbine
  ];

  podConfigs.forEach((cfg) => {
    const podGroup = new THREE.Group();
    podGroup.position.set(0, cfg.y, cfg.z);
    podGroup.rotation.x = cfg.tiltX;
    podGroup.scale.setScalar(cfg.scale);

    const shroud = new THREE.Mesh(turbineShroudGeo, brushedGunmetalMat);
    const chromeRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.258, 0.012, 8, 22).rotateX(Math.PI / 2),
      chromeMat,
    );
    chromeRim.position.y = -0.04;

    // Metallic radial intake/exhaust louvers inside turbine core
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.11, 12), chromeMat);
    hub.position.y = -0.01;
    podGroup.add(shroud, chromeRim, hub);

    for (let v = 0; v < 6; v++) {
      const vane = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.032), chromeMat);
      const ang = (v / 6) * Math.PI * 2;
      vane.position.set(Math.cos(ang) * 0.11, -0.015, Math.sin(ang) * 0.11);
      vane.rotation.y = -ang;
      vane.rotation.x = 0.35;
      podGroup.add(vane);
    }

    // Recessed glowing cyan plasma ring + inner glow disc
    const glowRing = new THREE.Mesh(plasmaRingGeo, cyanEmissiveMat);
    glowRing.position.y = -0.062;
    const glowDisc = new THREE.Mesh(innerPlasmaDiscGeo, plasmaDiscMat);
    glowDisc.position.y = -0.045;
    podGroup.add(glowRing, glowDisc);

    bodyGroup.add(podGroup);
  });

  // Dual Angled Rear Thruster Nozzles (LatheGeometry bell nozzles)
  const thrusterCones: THREE.Mesh[] = [];
  const nozzlePts = [
    new THREE.Vector2(0.068, -0.14),
    new THREE.Vector2(0.092, -0.02),
    new THREE.Vector2(0.076, 0.11),
    new THREE.Vector2(0.062, 0.12),
    new THREE.Vector2(0.055, 0.02),
  ];
  const nozzleGeo = new THREE.LatheGeometry(nozzlePts, 16);
  nozzleGeo.rotateX(Math.PI / 2);

  const flameGeo = new THREE.ConeGeometry(0.048, 0.36, 12);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00c8ff,
    transparent: true,
    opacity: 0.56,
    blending: THREE.NormalBlending,
    depthWrite: false,
  });

  [-1, 1].forEach((side) => {
    const thrusterGroup = new THREE.Group();
    thrusterGroup.position.set(side * 0.195, 0.24, 0.89);
    thrusterGroup.rotation.y = side * 0.08;
    thrusterGroup.rotation.x = 0.06;

    const nozzle = new THREE.Mesh(nozzleGeo, brushedGunmetalMat);
    const nozzleRim = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.009, 8, 16), chromeMat);
    nozzleRim.position.z = 0.105;
    const nozzleCore = new THREE.Mesh(new THREE.CircleGeometry(0.054, 12), cyanEmissiveMat);
    nozzleCore.position.z = 0.04;

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.z = 0.28;

    thrusterGroup.add(nozzle, nozzleRim, nozzleCore, flame);
    bodyGroup.add(thrusterGroup);
    thrusterCones.push(flame);
  });

  // =========================================================================
  // 4. TUBULAR METAL REAR RACK & DETAILED THERMAL PIZZA DELIVERY BOX
  // =========================================================================
  // Tubular chrome luggage rack perimeter + diagonal support struts
  const rackLoopPts = [
    new THREE.Vector3(-0.27, 0.56, 0.59),
    new THREE.Vector3(-0.27, 0.56, 1.13),
    new THREE.Vector3(0.27, 0.56, 1.13),
    new THREE.Vector3(0.27, 0.56, 0.59),
  ];
  const rackLoopCurve = new THREE.CatmullRomCurve3(rackLoopPts, true, 'catmullrom', 0.18);
  const rackPerimeter = new THREE.Mesh(
    new THREE.TubeGeometry(rackLoopCurve, 28, 0.015, 8, true),
    chromeMat,
  );
  bodyGroup.add(rackPerimeter);

  // Rack cross-bars & diagonal mounting struts to rear chassis
  [0.72, 0.90, 1.04].forEach((rz) => {
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.54, 8), chromeMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 0.56, rz);
    bodyGroup.add(crossBar);
  });

  [-1, 1].forEach((side) => {
    const strut = createStaticLimb(
      new THREE.Vector3(side * 0.24, 0.39, 0.66),
      new THREE.Vector3(side * 0.27, 0.56, 1.06),
      0.013,
      0.013,
      chromeMat,
    );
    const frontMount = createStaticLimb(
      new THREE.Vector3(side * 0.22, 0.51, 0.54),
      new THREE.Vector3(side * 0.27, 0.56, 0.63),
      0.013,
      0.013,
      chromeMat,
    );
    bodyGroup.add(strut, frontMount);
  });

  // Thermal Pizza Box Materials (animated by Pizza Heat in SceneController)
  const pizzaBoxMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d1726,
    emissive: 0xff3b00,
    emissiveIntensity: 0.45,
    roughness: 0.34,
    metalness: 0.35,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  });
  const pizzaVentMat = new THREE.MeshStandardMaterial({
    color: 0xff6a00,
    emissive: 0xff2a5f,
    emissiveIntensity: 3.2,
    roughness: 0.18,
    metalness: 0.1,
  });

  const boxGroup = new THREE.Group();
  boxGroup.position.set(0, 0.79, 0.86);
  bodyGroup.add(boxGroup);

  // Beveled insulated main shell (rounded-rect ExtrudeGeometry)
  const boxBodyShape = createRoundedRectShape(0.54, 0.52, 0.065);
  const boxBodyGeo = new THREE.ExtrudeGeometry(boxBodyShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.022,
    bevelSegments: 3,
  });
  boxBodyGeo.rotateX(Math.PI / 2);
  boxBodyGeo.translate(0, 0.17, 0);
  const boxShell = new THREE.Mesh(boxBodyGeo, pizzaBoxMat);
  boxShell.castShadow = true;
  boxGroup.add(boxShell);

  // Hinged overlapping insulated lid with recessed gasket seam
  const lidShape = createRoundedRectShape(0.565, 0.545, 0.07);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
    depth: 0.065,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.018,
    bevelSegments: 3,
  });
  lidGeo.rotateX(Math.PI / 2);
  const boxLid = new THREE.Mesh(lidGeo, chassisDarkMat);
  boxLid.position.y = 0.23;
  boxGroup.add(boxLid);

  // Top thermal badge, painted aero lid fairing, & trim rails (displays skin livery from rear chase cam)
  const topLedBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.045), pizzaVentMat);
  topLedBar.position.set(0, 0.256, 0.14);
  const topHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.028), chromeMat);
  topHandle.position.set(0, 0.265, -0.02);
  const lidCenterCap = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.022, 0.28), chassisPaintMat);
  lidCenterCap.position.set(0, 0.254, -0.06);
  boxGroup.add(topLedBar, topHandle, lidCenterCap);

  [-1, 1].forEach((side) => {
    const lidSideRail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.022, 0.46), chassisTrimCreamMat);
    lidSideRail.position.set(side * 0.235, 0.256, 0.0);
    boxGroup.add(lidSideRail);
  });

  // 8 protective rubber corner bumpers
  const bumperGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
  [-0.265, 0.265].forEach((bx) => {
    [-0.185, 0.185].forEach((by) => {
      [-0.255, 0.255].forEach((bz) => {
        const bumper = new THREE.Mesh(bumperGeo, rubberGripMat);
        bumper.position.set(bx, by, bz);
        boxGroup.add(bumper);
      });
    });
  });

  // Sleek wrap-around glowing LED temperature strip (rear + left/right sides)
  const rearLedBezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.082, 0.028), brushedGunmetalMat);
  rearLedBezel.position.set(0, 0.02, 0.282);
  const rearLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.048, 0.032), pizzaVentMat);
  rearLedStrip.position.set(0, 0.02, 0.286);
  boxGroup.add(rearLedBezel, rearLedStrip);

  [-1, 1].forEach((side) => {
    const sideLedBezel = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.072, 0.36),
      brushedGunmetalMat,
    );
    sideLedBezel.position.set(side * 0.292, 0.02, 0.02);
    const sideLedStrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.04, 0.33), pizzaVentMat);
    sideLedStrip.position.set(side * 0.296, 0.02, 0.02);
    boxGroup.add(sideLedBezel, sideLedStrip);
  });

  // Metallic rear lid toggle latches (2x)
  [-0.15, 0.15].forEach((lx) => {
    const latchBase = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.085, 0.026), chromeMat);
    latchBase.position.set(lx, 0.155, 0.285);
    const latchClasp = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.042, 0.036), brushedGunmetalMat);
    latchClasp.position.set(lx, 0.155, 0.292);
    boxGroup.add(latchBase, latchClasp);
  });

  // Twin heavy-duty cargo tie-down straps + metallic buckles securing box to rack
  [-0.14, 0.14].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.48, 0.61), rubberGripMat);
    strap.position.set(sx, 0.02, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.055, 0.028), chromeMat);
    buckle.position.set(sx, -0.09, 0.298);
    boxGroup.add(strap, buckle);
  });

  // Dynamic point light radiating from thermal pizza box onto wet road & rider
  const pizzaLight = new THREE.PointLight(0xff4500, 4.5, 9.5, 1.6);
  pizzaLight.position.set(0, 0.95, 1.3);
  bodyGroup.add(pizzaLight);

  // =========================================================================
  // 5. ARTICULATED, REALISTIC CYBERPUNK COURIER RIDER
  // =========================================================================
  const riderGroup = new THREE.Group();
  // Pelvis anchored naturally atop contoured oxblood saddle seat
  riderGroup.position.set(0, 0.65, 0.17);
  bodyGroup.add(riderGroup);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x181c2c, // Sculpted dark matte-leather armored jacket
    roughness: 0.76,
    metalness: 0.14,
  });
  const armorPlateMat = new THREE.MeshPhysicalMaterial({
    color: 0x252c40, // Satin carbon-kevlar shoulder & spine armor
    roughness: 0.42,
    metalness: 0.35,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x151824,
    roughness: 0.85,
    metalness: 0.08,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.68,
    metalness: 0.18,
  });
  const pipingMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xff3b8d,
    emissive: 0xff1f78,
    emissiveIntensity: 1.65,
    roughness: 0.3,
    metalness: 0.2,
  });
  const pipingCyanMat = new THREE.MeshStandardMaterial({
    color: 0x3bf7ff,
    emissive: 0x00d9ff,
    emissiveIntensity: 1.55,
    roughness: 0.3,
    metalness: 0.2,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbe5f8, // Pearl-titanium metallic full-face helmet
    metalness: 0.52,
    roughness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const visorGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x050916, // Dark glossy reflective tinted shield
    metalness: 0.35,
    roughness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.82,
  });

  // Pelvis / seated hips block + utility belt
  const pelvisGeo = new THREE.SphereGeometry(0.16, 14, 10);
  pelvisGeo.scale(1.18, 0.72, 0.92);
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.position.set(0, 0.03, 0.0);
  riderGroup.add(pelvis);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.055, 14), armorPlateMat);
  belt.scale.set(1.12, 1, 0.82);
  belt.position.set(0, 0.08, -0.01);
  riderGroup.add(belt);

  // Articulated Legs: Thighs -> Armored Knees -> Shins -> Riding Boots planted on floorboard
  [-1, 1].forEach((side) => {
    const hip = new THREE.Vector3(side * 0.135, 0.02, -0.02);
    const knee = new THREE.Vector3(side * 0.205, -0.11, -0.32);
    const ankle = new THREE.Vector3(side * 0.205, -0.38, -0.37);

    const thigh = createStaticLimb(hip, knee, 0.072, 0.058, pantsMat);
    const shin = createStaticLimb(knee, ankle, 0.056, 0.046, pantsMat);
    riderGroup.add(thigh, shin);

    // Sculpted armored knee pad
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), armorPlateMat);
    kneePad.scale.set(0.95, 1.15, 1.05);
    kneePad.position.copy(knee).add(new THREE.Vector3(0, 0.01, -0.02));
    riderGroup.add(kneePad);

    // Sculpted motorcycle boot resting solidly on step-through floorboard (bodyGroup y ≈ 0.22)
    const bootGroup = new THREE.Group();
    bootGroup.position.set(side * 0.205, -0.40, -0.40);

    const bootCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.10, 10), bootMat);
    bootCuff.position.set(0, 0.04, 0.02);
    const bootVamp = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.068, 0.20), bootMat);
    bootVamp.position.set(0, -0.005, -0.03);
    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.024, 0.215), rubberGripMat);
    bootSole.position.set(0, -0.036, -0.03);
    const heelGlow = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.015), pipingCyanMat);
    heelGlow.position.set(0, -0.005, 0.072);

    bootGroup.add(bootCuff, bootVamp, bootSole, heelGlow);
    riderGroup.add(bootGroup);
  });

  // Articulated Torso Group (pivoted at waist so rider leans naturally into turns & ducks)
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.07, -0.01);
  torsoGroup.rotation.x = -0.36; // Natural aerodynamic forward crouch
  riderGroup.add(torsoGroup);

  // Sculpted athletic V-tapered jacket torso (beveled ExtrudeGeometry)
  const torsoShape = new THREE.Shape();
  torsoShape.moveTo(-0.145, 0.0);
  torsoShape.bezierCurveTo(-0.18, 0.16, -0.23, 0.34, -0.21, 0.45);
  torsoShape.quadraticCurveTo(-0.12, 0.50, 0.0, 0.50);
  torsoShape.quadraticCurveTo(0.12, 0.50, 0.21, 0.45);
  torsoShape.bezierCurveTo(0.23, 0.34, 0.18, 0.16, 0.145, 0.0);
  torsoShape.closePath();

  const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.028,
    bevelSegments: 3,
    curveSegments: 14,
  });
  torsoGeo.translate(0, 0, -0.075);
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Sculpted armored back carapace & spine plates (prominent from chase camera)
  const backArmorGeo = new THREE.BoxGeometry(0.24, 0.30, 0.05);
  const backArmor = new THREE.Mesh(backArmorGeo, armorPlateMat);
  backArmor.position.set(0, 0.28, 0.115);
  torsoGroup.add(backArmor);

  for (let s = 0; s < 4; s++) {
    const segPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.12 - s * 0.008, 0.058, 0.026),
      armorPlateMat,
    );
    segPlate.position.set(0, 0.16 + s * 0.076, 0.142);
    torsoGroup.add(segPlate);
  }

  // Subtle reflective neon piping seams along back shoulders & spine
  [-1, 1].forEach((side) => {
    const backPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.19, 0.43, 0.06),
      new THREE.Vector3(side * 0.135, 0.30, 0.142),
      new THREE.Vector3(side * 0.105, 0.10, 0.135),
    ]);
    const backPipe = new THREE.Mesh(
      new THREE.TubeGeometry(backPipeCurve, 12, 0.0075, 6, false),
      pipingCyanMat,
    );
    torsoGroup.add(backPipe);
  });
  const spineNeon = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.30, 0.016), pipingMagentaMat);
  spineNeon.position.set(0, 0.28, 0.156);
  torsoGroup.add(spineNeon);

  // High armored tech-collar around neck
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.115, 0.09, 14, 1, true),
    armorPlateMat,
  );
  collar.position.set(0, 0.49, 0.0);
  torsoGroup.add(collar);

  // Padded Armored Shoulders
  const leftShoulderLocal = new THREE.Vector3(-0.215, 0.415, 0.005);
  const rightShoulderLocal = new THREE.Vector3(0.215, 0.415, 0.005);

  [-1, 1].forEach((side) => {
    const sPos = side < 0 ? leftShoulderLocal : rightShoulderLocal;
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.092, 14, 10), armorPlateMat);
    pauldron.scale.set(1.05, 0.88, 1.15);
    pauldron.position.copy(sPos);
    const shoulderStripe = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.13), pipingMagentaMat);
    shoulderStripe.position.set(sPos.x + side * 0.045, sPos.y + 0.045, sPos.z);
    torsoGroup.add(pauldron, shoulderStripe);
  });

  // Articulated 2-Bone IK Arms (upper arm, armored elbow, forearm) + Gloved Hands gripping bars
  const armRigs: RiderArmRig[] = [];
  const unitUpperGeo = new THREE.CylinderGeometry(0.056, 0.048, 1.0, 12);
  const unitForearmGeo = new THREE.CylinderGeometry(0.047, 0.038, 1.0, 12);
  const elbowGeo = new THREE.SphereGeometry(0.052, 10, 8);

  [-1, 1].forEach((side) => {
    const sSide = side as -1 | 1;
    const gripPos = sSide < 0 ? leftGripPos : rightGripPos;
    const shoulderLocal = sSide < 0 ? leftShoulderLocal.clone() : rightShoulderLocal.clone();

    const upperArm = new THREE.Mesh(unitUpperGeo, jacketMat);
    upperArm.castShadow = true;
    const elbowJoint = new THREE.Mesh(elbowGeo, armorPlateMat);
    const forearm = new THREE.Mesh(unitForearmGeo, jacketMat);
    forearm.castShadow = true;

    bodyGroup.add(upperArm, elbowJoint, forearm);

    // Armored motorcycle glove wrapped cleanly around the exact handlebar grip
    const gloveGroup = new THREE.Group();
    gloveGroup.position.copy(gripPos);
    gloveGroup.rotation.y = sSide * -0.22;

    const gloveFist = new THREE.Mesh(
      new THREE.CylinderGeometry(0.043, 0.043, 0.092, 12),
      armorPlateMat,
    );
    gloveFist.rotation.z = Math.PI / 2;
    const knuckleGuard = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.025, 0.042), rubberGripMat);
    knuckleGuard.position.set(0, 0.034, -0.02);
    const glovePiping = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.01, 0.012), pipingCyanMat);
    glovePiping.position.set(0, 0.044, -0.015);
    gloveGroup.add(gloveFist, knuckleGuard, glovePiping);
    bodyGroup.add(gloveGroup);

    armRigs.push({
      side: sSide,
      shoulderLocal,
      gripBodyPos: gripPos.clone(),
      upperLen: 0.31,
      lowerLen: 0.30,
      upperArm,
      elbowJoint,
      forearm,
    });
  });

  // =========================================================================
  // 6. FULL-FACE MOTORCYCLE HELMET & DARK GLOSSY TINTED VISOR + HUD GLOW
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.51, -0.01);
  // Counter-pitch neck so rider gazes straight ahead down the neon highway
  headGroup.rotation.x = 0.30;
  torsoGroup.add(headGroup);

  // Neck cylinder
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.09, 10), rubberGripMat);
  neck.position.set(0, 0.03, 0);
  headGroup.add(neck);

  // Smooth contoured full-face helmet crown shell
  const helmetShellGeo = new THREE.SphereGeometry(0.175, 22, 18);
  helmetShellGeo.scale(0.93, 0.99, 1.16);
  const helmetShell = new THREE.Mesh(helmetShellGeo, helmetMat);
  helmetShell.position.set(0, 0.165, -0.01);
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  // Aerodynamic crimson racing crown stripe down center of helmet
  const stripeGeo = new THREE.TorusGeometry(0.176, 0.016, 8, 22, Math.PI * 1.05);
  stripeGeo.rotateY(Math.PI / 2);
  stripeGeo.rotateX(-0.35);
  stripeGeo.scale(1.0, 0.99, 1.15);
  const crownStripe = new THREE.Mesh(stripeGeo, chassisPaintMat);
  crownStripe.position.set(0, 0.168, -0.01);
  headGroup.add(crownStripe);

  // Sculpted aerodynamic chin bar protruding forward
  const chinShape = new THREE.Shape();
  chinShape.moveTo(-0.125, 0.0);
  chinShape.quadraticCurveTo(-0.145, -0.05, -0.08, -0.105);
  chinShape.quadraticCurveTo(0.0, -0.13, 0.08, -0.105);
  chinShape.quadraticCurveTo(0.145, -0.05, 0.125, 0.0);
  chinShape.quadraticCurveTo(0.0, -0.04, -0.125, 0.0);

  const chinGeo = new THREE.ExtrudeGeometry(chinShape, {
    depth: 0.085,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 3,
  });
  chinGeo.rotateX(Math.PI / 2);
  const chinBar = new THREE.Mesh(chinGeo, helmetMat);
  chinBar.position.set(0, 0.115, -0.12);
  headGroup.add(chinBar);

  // Subtle chin intake vent + brow intake vents + ear visor pivot pods
  const chinVent = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.024, 0.025), brushedGunmetalMat);
  chinVent.position.set(0, 0.075, -0.228);
  headGroup.add(chinVent);

  [-0.06, 0.06].forEach((vx) => {
    const browVent = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.048), brushedGunmetalMat);
    browVent.position.set(vx, 0.295, -0.11);
    browVent.rotation.x = 0.45;
    headGroup.add(browVent);
  });

  [-1, 1].forEach((side) => {
    const earPod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.038, 0.026, 12),
      brushedGunmetalMat,
    );
    earPod.rotation.z = Math.PI / 2;
    earPod.position.set(side * 0.16, 0.155, -0.035);
    headGroup.add(earPod);
  });

  // Sculpted rear aerodynamic helmet spoiler lip (looks sharp from chase camera)
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.075), armorPlateMat);
  spoiler.position.set(0, 0.215, 0.185);
  spoiler.rotation.x = 0.28;
  const spoilerTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.009, 0.012), pipingCyanMat);
  spoilerTrim.position.set(0, 0.224, 0.222);
  headGroup.add(spoiler, spoilerTrim);

  // Recessed inner eye-port + faint cyan HUD glow underneath visor
  const innerEyePort = new THREE.Mesh(
    new THREE.CylinderGeometry(0.156, 0.154, 0.095, 16, 1, true, Math.PI * 0.66, Math.PI * 0.68),
    rubberGripMat,
  );
  innerEyePort.scale.set(0.95, 1.0, 1.15);
  innerEyePort.position.set(0, 0.168, -0.015);
  headGroup.add(innerEyePort);

  const hudGlowMat = new THREE.MeshStandardMaterial({
    color: 0x00f5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 1.55,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });
  const hudInnerStrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.161, 0.161, 0.024, 16, 1, true, Math.PI * 0.74, Math.PI * 0.52),
    hudGlowMat,
  );
  hudInnerStrip.scale.set(0.95, 1.0, 1.16);
  hudInnerStrip.position.set(0, 0.172, -0.018);
  headGroup.add(hudInnerStrip);

  // Dark glossy tinted outer visor shield (MeshPhysicalMaterial clearcoat, zero transmission pass)
  const outerVisor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.176, 0.172, 0.106, 20, 1, true, Math.PI * 0.64, Math.PI * 0.72),
    visorGlassMat,
  );
  outerVisor.scale.set(0.95, 1.0, 1.17);
  outerVisor.position.set(0, 0.168, -0.015);
  headGroup.add(outerVisor);

  // =========================================================================
  // 7. MULTI-SEGMENT TRAILING SCARF (6 Chained Tapered Wind-Animated Segments)
  // =========================================================================
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xe61e6e,
    emissive: 0xc9145c,
    emissiveIntensity: 0.85,
    roughness: 0.62,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const scarfEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x4df8ff,
    emissive: 0x00d9ff,
    emissiveIntensity: 1.25,
    roughness: 0.35,
    metalness: 0.1,
  });

  // Neck wrap collar of the scarf
  const scarfWrap = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.026, 8, 16),
    scarfMat,
  );
  scarfWrap.rotation.x = Math.PI / 2 + 0.15;
  scarfWrap.position.set(0, 0.475, 0.01);
  torsoGroup.add(scarfWrap);

  const scarfSegments: THREE.Group[] = [];
  const segCount = 6;
  const segLen = 0.19;
  let parentScarfObj: THREE.Object3D = torsoGroup;

  for (let i = 0; i < segCount; i++) {
    const pivot = new THREE.Group();
    if (i === 0) {
      pivot.position.set(0.055, 0.465, 0.10);
    } else {
      pivot.position.set(0, 0, segLen);
    }

    const wStart = 0.14 - i * 0.015;
    const segGeo = new THREE.BoxGeometry(wStart, 0.018, segLen + 0.018);
    segGeo.translate(0, 0, segLen * 0.5);
    const segMesh = new THREE.Mesh(segGeo, scarfMat);
    pivot.add(segMesh);

    // Subtle reflective cyan stitch trim on trailing edge of alternating segments
    if (i >= 2) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(wStart * 0.88, 0.021, 0.022),
        scarfEdgeMat,
      );
      trim.position.set(0, 0, segLen * 0.78);
      pivot.add(trim);
    }

    parentScarfObj.add(pivot);
    scarfSegments.push(pivot);
    parentScarfObj = pivot;
  }

  // =========================================================================
  // 8. NANO-SHIELD ENERGY BUBBLE & SKY OVERDRIVE PLASMA WINGS
  // =========================================================================
  const nanoShieldBubble = new THREE.Group();
  nanoShieldBubble.position.set(0, 0.78, 0.08);
  nanoShieldBubble.visible = false;

  const shieldShellGeo = new THREE.IcosahedronGeometry(1.12, 2);
  shieldShellGeo.scale(1.06, 0.96, 1.48);
  const shieldShellMat = new THREE.MeshBasicMaterial({
    color: 0x00ffaa,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shieldShell = new THREE.Mesh(shieldShellGeo, shieldShellMat);

  const shieldWireGeo = new THREE.IcosahedronGeometry(1.14, 1);
  shieldWireGeo.scale(1.06, 0.96, 1.48);
  const shieldWireMat = new THREE.MeshBasicMaterial({
    color: 0x2effd8,
    wireframe: true,
    transparent: true,
    opacity: 0.56,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shieldWire = new THREE.Mesh(shieldWireGeo, shieldWireMat);

  const shieldHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.024, 8, 28).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shieldHalo.position.y = -0.15;
  nanoShieldBubble.add(shieldShell, shieldWire, shieldHalo);
  bodyGroup.add(nanoShieldBubble);

  // Fiery magenta-orange plasma jetpack wings deployed during Sky Overdrive
  const skyWingsGroup = new THREE.Group();
  skyWingsGroup.position.set(0, 0.52, 0.66);
  skyWingsGroup.visible = false;

  const wingCoreMat = new THREE.MeshStandardMaterial({
    color: 0xff5500,
    emissive: 0xff2266,
    emissiveIntensity: 3.4,
    roughness: 0.18,
    metalness: 0.3,
  });
  const wingPlasmaMat = new THREE.MeshBasicMaterial({
    color: 0xff6a00,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.06);
  wingShape.lineTo(0.86, 0.34);
  wingShape.lineTo(0.72, -0.04);
  wingShape.lineTo(0.18, -0.16);
  wingShape.lineTo(0, -0.06);
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  wingGeo.translate(0, 0, -0.015);

  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(wingGeo, wingCoreMat);
    wing.scale.x = side;
    wing.position.set(side * 0.28, 0.08, 0);
    wing.rotation.y = side * -0.35;
    const plasmaTrail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.95, 10).rotateX(Math.PI / 2), wingPlasmaMat);
    plasmaTrail.position.set(side * 0.52, 0.05, 0.52);
    skyWingsGroup.add(wing, plasmaTrail);
  });
  bodyGroup.add(skyWingsGroup);

  // =========================================================================
  // 8b. CHAMPIONSHIP BOSS TROPHY ARMOR & HALO CROWN (Active on Boss Trophy Skins)
  // =========================================================================
  const bossTrophyGroup = new THREE.Group();
  bossTrophyGroup.visible = false;

  [-1, 1].forEach((side) => {
    // Armored interceptor flank cowl hugging each rear Vespa cheek
    const bossCowl = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.22, 0.88),
      chassisPaintMat,
    );
    bossCowl.position.set(side * 0.43, 0.36, 0.34);
    bossCowl.rotation.z = side * -0.2;

    // Glowing dorsal energy edge along armor cowl
    const bossEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.08, 0.92),
      cyanEmissiveMat,
    );
    bossEdge.position.set(side * 0.50, 0.43, 0.34);

    // Swept rear Boss winglet spoiler
    const bossSpoiler = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.045, 0.34),
      chassisTrimCreamMat,
    );
    bossSpoiler.position.set(side * 0.52, 0.57, 0.68);
    bossSpoiler.rotation.z = side * -0.44;
    bossSpoiler.rotation.y = side * -0.14;

    const bossSpoilerTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.052, 0.36),
      cyanEmissiveMat,
    );
    bossSpoilerTip.position.set(side * 0.63, 0.63, 0.69);
    bossSpoilerTip.rotation.z = side * -0.44;
    bossSpoilerTip.rotation.y = side * -0.14;

    bossTrophyGroup.add(bossCowl, bossEdge, bossSpoiler, bossSpoilerTip);
  });

  // 3rd Center Boss Afterburner Nozzle + Flame tucked beneath luggage rack
  const bossCenterNozzle = new THREE.Mesh(nozzleGeo, brushedGunmetalMat);
  bossCenterNozzle.position.set(0, 0.44, 0.89);
  const bossCenterRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.074, 0.009, 8, 16),
    chassisTrimCreamMat,
  );
  bossCenterRim.position.set(0, 0.44, 0.995);
  const bossCenterFlame = new THREE.Mesh(flameGeo, flameMat);
  bossCenterFlame.position.set(0, 0.44, 1.18);
  bossTrophyGroup.add(bossCenterNozzle, bossCenterRim, bossCenterFlame);
  thrusterCones.push(bossCenterFlame);

  // Rotating Dorsal Boss Energy Halo Crown framing the courier from behind
  const bossCrownMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.31, 0.028, 8, 24),
    cyanEmissiveMat,
  );
  bossCrownMesh.position.set(0, 1.46, 0.52);
  bossCrownMesh.rotation.x = 0.38;
  bossTrophyGroup.add(bossCrownMesh);

  bodyGroup.add(bossTrophyGroup);

  // =========================================================================
  // 9. GROUND CONTACT SHADOW + CYAN HOVER UNDERGLOW
  // =========================================================================
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 2.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.025;
  root.add(contactShadow);

  const underglowMat = new THREE.MeshBasicMaterial({
    map: textures.cyanUnderglow,
    color: 0xffffff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const underglowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.8),
    underglowMat,
  );
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.035;
  root.add(underglowMesh);

  const rig: HoverVespaRig = {
    root,
    bodyGroup,
    riderGroup,
    torsoGroup,
    headGroup,
    armRigs,
    scarfSegments,
    nanoShieldBubble,
    skyWingsGroup,
    pizzaBoxMat,
    pizzaVentMat,
    pizzaLight,
    thrusterCones,
    bossTrophyGroup,
    bossCrownMesh,
    underglowMesh,
    contactShadow,
    hitFlashMaterials: [chassisPaintMat, helmetMat],
    chassisPaintMat,
    chassisTrimMat: chassisTrimCreamMat,
    accentGlowMat: cyanEmissiveMat,
    helmetMat,
    scarfMat,
    scarfEdgeMat,
    riderPrimaryGlowMat: pipingMagentaMat,
    riderSecondaryGlowMat: pipingCyanMat,
    hudGlowMat,
    thrusterFlameMat: flameMat,
    underglowMat,
    plasmaDiscMat,
  };

  // Initialize articulated arm positions immediately on spawn
  updateRiderArmIK(rig);

  return rig;
}

export function applyBikeSkinToVespa(rig: HoverVespaRig, skinId: SkinId): void {
  const skin = getSkinById(skinId);
  const isDefault = skinId === 'crimson';
  const isBossTrophy = Boolean(skin.bossUnlock);

  rig.chassisPaintMat.color.setHex(skin.chassisHex);
  rig.chassisTrimMat.color.setHex(skin.trimHex);
  rig.chassisTrimMat.emissive.setHex(isDefault ? 0x000000 : skin.trimHex);
  rig.chassisTrimMat.emissiveIntensity = isBossTrophy ? 0.52 : isDefault ? 0 : 0.24;

  rig.helmetMat.color.setHex(skin.helmetHex);
  rig.scarfMat.color.setHex(skin.scarfHex);
  rig.scarfMat.emissive.setHex(skin.scarfHex);

  rig.accentGlowMat.color.setHex(skin.glowHex);
  rig.accentGlowMat.emissive.setHex(skin.glowHex);
  rig.thrusterFlameMat.color.setHex(skin.glowHex);
  rig.plasmaDiscMat.color.setHex(skin.glowHex);
  rig.underglowMat.color.setHex(isDefault ? 0xffffff : skin.glowHex);

  rig.riderPrimaryGlowMat.color.setHex(isDefault ? 0xff3b8d : skin.trimHex);
  rig.riderPrimaryGlowMat.emissive.setHex(isDefault ? 0xff1f78 : skin.trimHex);
  rig.riderSecondaryGlowMat.color.setHex(isDefault ? 0x3bf7ff : skin.glowHex);
  rig.riderSecondaryGlowMat.emissive.setHex(isDefault ? 0x00d9ff : skin.glowHex);
  rig.scarfEdgeMat.color.setHex(isDefault ? 0x4df8ff : skin.glowHex);
  rig.scarfEdgeMat.emissive.setHex(isDefault ? 0x00d9ff : skin.glowHex);
  rig.hudGlowMat.color.setHex(isDefault ? 0x00f5ff : skin.glowHex);
  rig.hudGlowMat.emissive.setHex(isDefault ? 0x00e5ff : skin.glowHex);

  rig.bossTrophyGroup.visible = isBossTrophy;
}

// ============================================================
// PROCEDURAL TRAFFIC & OBSTACLE MODELS (Composite 4-8+ Parts)
// ============================================================

const VEHICLE_BODY_COLORS = [0x1c2541, 0x2b1d3d, 0x162b36, 0x2c1b29];
const VEHICLE_ACCENT_COLORS = [0xff2a85, 0x00f0ff, 0xffaa00, 0xa855f7];

interface SharedEntityAssetBank {
  hoverCar: {
    baseGeo: THREE.BoxGeometry;
    cabinGeo: THREE.BoxGeometry;
    spoilerGeo: THREE.BoxGeometry;
    tailBarGeo: THREE.BoxGeometry;
    skidGeo: THREE.BoxGeometry;
    stripGeo: THREE.BoxGeometry;
    shadowGeo: THREE.PlaneGeometry;
    glassMat: THREE.MeshStandardMaterial;
    trimMat: THREE.MeshStandardMaterial;
    tailMat: THREE.MeshStandardMaterial;
    shadowMat: THREE.MeshBasicMaterial;
    hullMats: THREE.MeshStandardMaterial[];
    accentMats: THREE.MeshStandardMaterial[];
  };
  cyberVan: {
    bodyGeo: THREE.BoxGeometry;
    skirtGeo: THREE.BoxGeometry;
    roofUnitGeo: THREE.BoxGeometry;
    roofBeaconGeo: THREE.BoxGeometry;
    colGeo: THREE.BoxGeometry;
    sideStripeGeo: THREE.BoxGeometry;
    shadowGeo: THREE.PlaneGeometry;
    darkMat: THREE.MeshStandardMaterial;
    brakeMat: THREE.MeshStandardMaterial;
    shadowMat: THREE.MeshBasicMaterial;
    hullMats: THREE.MeshStandardMaterial[];
    accentMats: THREE.MeshStandardMaterial[];
  };
  roadblock: {
    postGeo: THREE.BoxGeometry;
    beaconGeo: THREE.CylinderGeometry;
    beamGeo: THREE.BoxGeometry;
    laserTopGeo: THREE.BoxGeometry;
    concreteMat: THREE.MeshStandardMaterial;
    stripeMat: THREE.MeshStandardMaterial;
    laserMat: THREE.MeshStandardMaterial;
  };
  overheadSign: {
    legGeo: THREE.BoxGeometry;
    footGeo: THREE.BoxGeometry;
    boardGeo: THREE.BoxGeometry;
    barGeo: THREE.BoxGeometry;
    curtainGeo: THREE.PlaneGeometry;
    steelMat: THREE.MeshStandardMaterial;
    signMat: THREE.MeshStandardMaterial;
    laserMat: THREE.MeshStandardMaterial;
    curtainMat: THREE.MeshBasicMaterial;
  };
  railBlocker: {
    clampGeo: THREE.BoxGeometry;
    plateGeo: THREE.BoxGeometry;
    postGeo: THREE.BoxGeometry;
    capGeo: THREE.BoxGeometry;
    topBarGeo: THREE.BoxGeometry;
    beamGeo: THREE.CylinderGeometry;
    fieldGeo: THREE.PlaneGeometry;
    steelMat: THREE.MeshStandardMaterial;
    hazardMat: THREE.MeshStandardMaterial;
    laserRedMat: THREE.MeshStandardMaterial;
    beaconMat: THREE.MeshStandardMaterial;
    fieldMat: THREE.MeshBasicMaterial;
  };
}

const entityAssetBankCache = new WeakMap<ProceduralTextureSet, SharedEntityAssetBank>();

function getEntityAssetBank(textures: ProceduralTextureSet): SharedEntityAssetBank {
  let bank = entityAssetBankCache.get(textures);
  if (bank) return bank;

  const hoverHullMats = VEHICLE_BODY_COLORS.map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.25,
        metalness: 0.72,
      }),
  );
  const vanHullMats = VEHICLE_BODY_COLORS.map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.45,
        metalness: 0.55,
      }),
  );
  const accentMats = VEHICLE_ACCENT_COLORS.map(
    (color) =>
      new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 2.2,
        roughness: 0.22,
      }),
  );
  const sharedHazardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.44,
    metalness: 0.22,
  });

  bank = {
    hoverCar: {
      baseGeo: new THREE.BoxGeometry(1.85, 0.5, 4.05),
      cabinGeo: new THREE.BoxGeometry(1.52, 0.42, 1.95),
      spoilerGeo: new THREE.BoxGeometry(1.82, 0.07, 0.34),
      tailBarGeo: new THREE.BoxGeometry(1.66, 0.14, 0.08),
      skidGeo: new THREE.BoxGeometry(0.08, 0.14, 3.4),
      stripGeo: new THREE.BoxGeometry(0.05, 0.06, 3.1),
      shadowGeo: new THREE.PlaneGeometry(2.35, 4.5),
      glassMat: new THREE.MeshStandardMaterial({
        color: 0x080c18,
        roughness: 0.08,
        metalness: 0.9,
      }),
      trimMat: new THREE.MeshStandardMaterial({
        color: 0x101320,
        roughness: 0.78,
        metalness: 0.2,
      }),
      tailMat: new THREE.MeshStandardMaterial({
        color: 0xff2a5f,
        emissive: 0xff1e56,
        emissiveIntensity: 3.2,
        roughness: 0.2,
      }),
      shadowMat: new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      }),
      hullMats: hoverHullMats,
      accentMats,
    },
    cyberVan: {
      bodyGeo: new THREE.BoxGeometry(2.05, 2.0, 5.6),
      skirtGeo: new THREE.BoxGeometry(2.14, 0.34, 5.75),
      roofUnitGeo: new THREE.BoxGeometry(1.5, 0.26, 2.6),
      roofBeaconGeo: new THREE.BoxGeometry(1.65, 0.08, 0.14),
      colGeo: new THREE.BoxGeometry(0.16, 1.25, 0.08),
      sideStripeGeo: new THREE.BoxGeometry(0.05, 0.14, 4.9),
      shadowGeo: new THREE.PlaneGeometry(2.6, 6.2),
      darkMat: new THREE.MeshStandardMaterial({
        color: 0x101322,
        roughness: 0.82,
        metalness: 0.15,
      }),
      brakeMat: new THREE.MeshStandardMaterial({
        color: 0xff2244,
        emissive: 0xff1e42,
        emissiveIntensity: 3.4,
        roughness: 0.2,
      }),
      shadowMat: new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
      hullMats: vanHullMats,
      accentMats,
    },
    roadblock: {
      postGeo: new THREE.BoxGeometry(0.32, 1.12, 0.75),
      beaconGeo: new THREE.CylinderGeometry(0.09, 0.09, 0.14, 10),
      beamGeo: new THREE.BoxGeometry(2.15, 0.46, 0.34),
      laserTopGeo: new THREE.BoxGeometry(2.05, 0.08, 0.08),
      concreteMat: new THREE.MeshStandardMaterial({
        color: 0x25283a,
        roughness: 0.84,
        metalness: 0.15,
      }),
      stripeMat: sharedHazardMat,
      laserMat: new THREE.MeshStandardMaterial({
        color: 0xff3b00,
        emissive: 0xff2a00,
        emissiveIntensity: 3.4,
        roughness: 0.2,
      }),
    },
    overheadSign: {
      legGeo: new THREE.BoxGeometry(0.2, 3.2, 0.24),
      footGeo: new THREE.BoxGeometry(0.36, 0.2, 0.55),
      boardGeo: new THREE.BoxGeometry(2.68, 1.05, 0.24),
      barGeo: new THREE.BoxGeometry(2.62, 0.1, 0.1),
      curtainGeo: new THREE.PlaneGeometry(2.58, 0.52),
      steelMat: new THREE.MeshStandardMaterial({
        color: 0x1b2036,
        roughness: 0.55,
        metalness: 0.65,
      }),
      signMat: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.overheadWarning,
        emissive: 0xff2a5f,
        emissiveMap: textures.overheadWarning,
        emissiveIntensity: 1.5,
        roughness: 0.3,
      }),
      laserMat: new THREE.MeshStandardMaterial({
        color: 0xff1e56,
        emissive: 0xff1e56,
        emissiveIntensity: 3.6,
        roughness: 0.15,
      }),
      curtainMat: new THREE.MeshBasicMaterial({
        color: 0xff1e56,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    },
    railBlocker: {
      clampGeo: new THREE.BoxGeometry(0.92, 0.42, 1.35),
      plateGeo: new THREE.BoxGeometry(1.18, 0.34, 0.22),
      postGeo: new THREE.BoxGeometry(0.2, 2.3, 0.3),
      capGeo: new THREE.BoxGeometry(0.26, 0.16, 0.36),
      topBarGeo: new THREE.BoxGeometry(1.36, 0.28, 0.28),
      beamGeo: new THREE.CylinderGeometry(0.055, 0.055, 1.12, 8),
      fieldGeo: new THREE.PlaneGeometry(1.12, 1.75),
      steelMat: new THREE.MeshStandardMaterial({
        color: 0x16192c,
        roughness: 0.42,
        metalness: 0.84,
      }),
      hazardMat: sharedHazardMat,
      laserRedMat: new THREE.MeshStandardMaterial({
        color: 0xff2244,
        emissive: 0xff1133,
        emissiveIntensity: 4.6,
        roughness: 0.14,
      }),
      beaconMat: new THREE.MeshStandardMaterial({
        color: 0xff9900,
        emissive: 0xff3b00,
        emissiveIntensity: 4.2,
        roughness: 0.15,
      }),
      fieldMat: new THREE.MeshBasicMaterial({
        color: 0xff1a3c,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    },
  };

  entityAssetBankCache.set(textures, bank);
  return bank;
}

export function createHoverCarModel(colorIdx: number, textures: ProceduralTextureSet): THREE.Group {
  const bank = getEntityAssetBank(textures).hoverCar;
  const group = new THREE.Group();
  const hullMat = bank.hullMats[colorIdx % bank.hullMats.length];
  const accentMat = bank.accentMats[colorIdx % bank.accentMats.length];

  // Lower wedge chassis
  const base = new THREE.Mesh(bank.baseGeo, hullMat);
  base.position.set(0, 0.56, 0);
  base.castShadow = true;
  group.add(base);

  // Sloped cyber cabin
  const cabin = new THREE.Mesh(bank.cabinGeo, bank.glassMat);
  cabin.position.set(0, 0.98, 0.15);
  group.add(cabin);

  // Rear spoiler wing
  const spoiler = new THREE.Mesh(bank.spoilerGeo, bank.trimMat);
  spoiler.position.set(0, 1.02, 1.82);
  group.add(spoiler);

  // Full-width glowing magenta rear tail light bar (super clear read from behind!)
  const tailBar = new THREE.Mesh(bank.tailBarGeo, bank.tailMat);
  tailBar.position.set(0, 0.66, 2.02);
  group.add(tailBar);

  // Side neon hover-skid trim
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -0.94 : 0.94;
    const skid = new THREE.Mesh(bank.skidGeo, bank.trimMat);
    skid.position.set(sx, 0.36, 0);
    const strip = new THREE.Mesh(bank.stripGeo, accentMat);
    strip.position.set(sx * 1.02, 0.35, 0);
    group.add(skid, strip);
  }

  // Ground contact shadow
  const shadow = new THREE.Mesh(bank.shadowGeo, bank.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  return group;
}

export function createCyberVanModel(colorIdx: number, textures: ProceduralTextureSet): THREE.Group {
  const bank = getEntityAssetBank(textures).cyberVan;
  const group = new THREE.Group();
  const hullMat = bank.hullMats[(colorIdx + 1) % bank.hullMats.length];
  const accentMat = bank.accentMats[(colorIdx + 2) % bank.accentMats.length];

  // Main boxy cargo hull
  const body = new THREE.Mesh(bank.bodyGeo, hullMat);
  body.position.set(0, 1.38, 0);
  body.castShadow = true;
  group.add(body);

  // Heavy lower bumper skirt
  const skirt = new THREE.Mesh(bank.skirtGeo, bank.darkMat);
  skirt.position.set(0, 0.42, 0);
  group.add(skirt);

  // Roof AC & holographic beacon unit
  const roofUnit = new THREE.Mesh(bank.roofUnitGeo, bank.darkMat);
  roofUnit.position.set(0, 2.5, 0.2);
  const roofBeacon = new THREE.Mesh(bank.roofBeaconGeo, accentMat);
  roofBeacon.position.set(0, 2.56, 2.72);
  group.add(roofUnit, roofBeacon);

  // Vertical glowing red rear brake columns + side trim
  for (let i = 0; i < 2; i++) {
    const bx = i === 0 ? -0.86 : 0.86;
    const col = new THREE.Mesh(bank.colGeo, bank.brakeMat);
    col.position.set(bx, 1.35, 2.81);
    group.add(col);
  }
  const sideStripeL = new THREE.Mesh(bank.sideStripeGeo, accentMat);
  sideStripeL.position.set(-1.04, 1.25, 0);
  const sideStripeR = new THREE.Mesh(bank.sideStripeGeo, accentMat);
  sideStripeR.position.set(1.04, 1.25, 0);
  group.add(sideStripeL, sideStripeR);

  // Ground contact shadow
  const shadow = new THREE.Mesh(bank.shadowGeo, bank.shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  group.add(shadow);

  return group;
}

export function createRoadblockModel(textures: ProceduralTextureSet): THREE.Group {
  const bank = getEntityAssetBank(textures).roadblock;
  const group = new THREE.Group();

  // Left & right armored jersey stanchions
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -1.08 : 1.08;
    const post = new THREE.Mesh(bank.postGeo, bank.concreteMat);
    post.position.set(sx, 0.56, 0);
    const beacon = new THREE.Mesh(bank.beaconGeo, bank.laserMat);
    beacon.position.set(sx, 1.18, 0);
    group.add(post, beacon);
  }

  // Striped lower barrier beam
  const beam = new THREE.Mesh(bank.beamGeo, bank.stripeMat);
  beam.position.set(0, 0.48, 0);
  group.add(beam);

  // Glowing holographic laser warning bars across top (clear JUMP OVER silhouette)
  const laserTop = new THREE.Mesh(bank.laserTopGeo, bank.laserMat);
  laserTop.position.set(0, 0.98, 0);
  group.add(laserTop);

  return group;
}

export function createOverheadSignModel(textures: ProceduralTextureSet): THREE.Group {
  const bank = getEntityAssetBank(textures).overheadSign;
  const group = new THREE.Group();

  // Flanking slender gantry legs outside lane path so ducking center feels clean and wide
  for (let i = 0; i < 2; i++) {
    const px = i === 0 ? -1.36 : 1.36;
    const leg = new THREE.Mesh(bank.legGeo, bank.steelMat);
    leg.position.set(px, 1.6, 0);
    const baseFoot = new THREE.Mesh(bank.footGeo, bank.steelMat);
    baseFoot.position.set(px, 0.1, 0);
    group.add(leg, baseFoot);
  }

  // Overhead illuminated sign panel hanging from y = 1.48 to 2.85
  const signBoard = new THREE.Mesh(bank.boardGeo, bank.signMat);
  signBoard.position.set(0, 2.35, 0);
  group.add(signBoard);

  // Bright red laser clearance bar at y = 1.24 (clearly signals DUCK underneath!)
  const clearanceBar = new THREE.Mesh(bank.barGeo, bank.laserMat);
  clearanceBar.position.set(0, 1.26, 0);
  const laserCurtain = new THREE.Mesh(bank.curtainGeo, bank.curtainMat);
  laserCurtain.position.set(0, 1.54, 0);
  group.add(clearanceBar, laserCurtain);

  return group;
}

export function createRailBlockerModel(textures: ProceduralTextureSet): THREE.Group {
  const bank = getEntityAssetBank(textures).railBlocker;
  const group = new THREE.Group();

  // Heavy armored clamp hugging the outer grind rail around y = 1.05
  const railClamp = new THREE.Mesh(bank.clampGeo, bank.steelMat);
  railClamp.position.set(0, 1.05, 0);
  const hazardPlate = new THREE.Mesh(bank.plateGeo, bank.hazardMat);
  hazardPlate.position.set(0, 1.24, 0.62);
  group.add(railClamp, hazardPlate);

  // Twin armored vertical stanchions rising from the rail clamp
  for (let i = 0; i < 2; i++) {
    const px = i === 0 ? -0.56 : 0.56;
    const post = new THREE.Mesh(bank.postGeo, bank.steelMat);
    post.position.set(px, 2.25, 0);
    const cap = new THREE.Mesh(bank.capGeo, bank.beaconMat);
    cap.position.set(px, 3.42, 0);
    group.add(post, cap);
  }

  // Top hazard crossbar with crimson warning core
  const topBar = new THREE.Mesh(bank.topBarGeo, bank.hazardMat);
  topBar.position.set(0, 3.22, 0);
  group.add(topBar);

  // Three horizontal high-voltage laser emitter beams across the rail path
  const laserHeights = [1.68, 2.22, 2.76];
  for (let i = 0; i < laserHeights.length; i++) {
    const beam = new THREE.Mesh(bank.beamGeo, bank.laserRedMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, laserHeights[i], 0);
    group.add(beam);
  }

  // Translucent red plasma barrier sheet so rail hazards read instantaneously at 220+ KM/H
  const barrierField = new THREE.Mesh(bank.fieldGeo, bank.fieldMat);
  barrierField.position.set(0, 2.22, 0);
  group.add(barrierField);

  return group;
}

let sharedRailCoreGeo: THREE.BoxGeometry | null = null;
let sharedRailSpineGeo: THREE.BoxGeometry | null = null;
let sharedRailAuraGeo: THREE.BoxGeometry | null = null;
let sharedRailFrameMat: THREE.MeshStandardMaterial | null = null;
let sharedRailMatCyan: THREE.MeshStandardMaterial | null = null;
let sharedRailMatPink: THREE.MeshStandardMaterial | null = null;
let sharedRailAuraMatCyan: THREE.MeshBasicMaterial | null = null;
let sharedRailAuraMatPink: THREE.MeshBasicMaterial | null = null;

export function createElevatedRailModel(colorIdx: number): THREE.Group {
  if (!sharedRailCoreGeo) {
    sharedRailCoreGeo = new THREE.BoxGeometry(0.28, 0.16, 1.0);
    sharedRailSpineGeo = new THREE.BoxGeometry(0.14, 0.22, 1.0);
    sharedRailAuraGeo = new THREE.BoxGeometry(0.46, 0.08, 1.0);
    sharedRailFrameMat = new THREE.MeshStandardMaterial({
      color: 0x161b30,
      roughness: 0.45,
      metalness: 0.8,
    });
    sharedRailMatCyan = new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x00f5ff,
      emissiveIntensity: 3.4,
      roughness: 0.18,
      metalness: 0.4,
    });
    sharedRailMatPink = new THREE.MeshStandardMaterial({
      color: 0xff2a9d,
      emissive: 0xff2a9d,
      emissiveIntensity: 3.4,
      roughness: 0.18,
      metalness: 0.4,
    });
    sharedRailAuraMatCyan = new THREE.MeshBasicMaterial({
      color: 0x00f5ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    sharedRailAuraMatPink = new THREE.MeshBasicMaterial({
      color: 0xff2a9d,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }

  const group = new THREE.Group();
  const isCyan = colorIdx % 2 === 0;

  // Unit length = 1.0 along Z (scaled dynamically to exact rail length)
  const coreBeam = new THREE.Mesh(
    sharedRailCoreGeo,
    isCyan ? sharedRailMatCyan! : sharedRailMatPink!,
  );
  const underSpine = new THREE.Mesh(sharedRailSpineGeo!, sharedRailFrameMat!);
  underSpine.position.y = -0.18;
  const glowAura = new THREE.Mesh(
    sharedRailAuraGeo!,
    isCyan ? sharedRailAuraMatCyan! : sharedRailAuraMatPink!,
  );
  glowAura.position.y = 0.04;
  group.add(coreBeam, underSpine, glowAura);
  return group;
}

let sharedRingOuterGeo: THREE.TorusGeometry | null = null;
let sharedRingInnerGeo: THREE.TorusGeometry | null = null;
let sharedRingFinGeo: THREE.BoxGeometry | null = null;
let sharedRingFieldGeo: THREE.CircleGeometry | null = null;
let sharedRingOuterMat: THREE.MeshStandardMaterial | null = null;
let sharedRingInnerMat: THREE.MeshStandardMaterial | null = null;
let sharedRingMagentaMat: THREE.MeshStandardMaterial | null = null;
let sharedRingFieldMat: THREE.MeshBasicMaterial | null = null;

export function createBoostRingModel(): THREE.Group {
  if (!sharedRingOuterGeo) {
    sharedRingOuterGeo = new THREE.TorusGeometry(1.62, 0.09, 10, 28);
    sharedRingInnerGeo = new THREE.TorusGeometry(1.42, 0.16, 10, 28);
    sharedRingFinGeo = new THREE.BoxGeometry(0.22, 0.44, 0.24);
    sharedRingFieldGeo = new THREE.CircleGeometry(1.36, 20);
    sharedRingOuterMat = new THREE.MeshStandardMaterial({
      color: 0x22182e,
      roughness: 0.3,
      metalness: 0.85,
    });
    sharedRingInnerMat = new THREE.MeshStandardMaterial({
      color: 0xffaa00,
      emissive: 0xff4500,
      emissiveIntensity: 4.5,
      roughness: 0.12,
      metalness: 0.1,
    });
    sharedRingMagentaMat = new THREE.MeshStandardMaterial({
      color: 0xff2a85,
      emissive: 0xff1a75,
      emissiveIntensity: 4.0,
      roughness: 0.18,
    });
    sharedRingFieldMat = new THREE.MeshBasicMaterial({
      color: 0xff5500,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }

  const group = new THREE.Group();

  // Outer armored torus frame
  const outer = new THREE.Mesh(sharedRingOuterGeo, sharedRingOuterMat!);
  group.add(outer);

  // Inner fiery thermal plasma ring (thick & vivid from afar)
  const inner = new THREE.Mesh(sharedRingInnerGeo!, sharedRingInnerMat!);
  group.add(inner);

  // 4 glowing magenta thermal fins around circumference
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const fin = new THREE.Mesh(sharedRingFinGeo!, sharedRingMagentaMat!);
    fin.position.set(Math.cos(a) * 1.68, Math.sin(a) * 1.68, 0);
    fin.rotation.z = a + Math.PI / 2;
    group.add(fin);
  }

  // Translucent warm thermal portal field inside ring
  const field = new THREE.Mesh(sharedRingFieldGeo!, sharedRingFieldMat!);
  group.add(field);

  return group;
}

// ============================================================
// COLLECTIBLE HOLOGRAPHIC TIP COINS & 4 FLOATING 3D POWER-UPS
// ============================================================

// Shared geometries/materials for ultra-lightweight pooled Tip Coins
let sharedCoinRimGeo: THREE.TorusGeometry | null = null;
let sharedCoinCoreGeo: THREE.CylinderGeometry | null = null;
let sharedCoinPrismGeo: THREE.OctahedronGeometry | null = null;
let sharedCoinGoldMat: THREE.MeshStandardMaterial | null = null;
let sharedCoinCyanMat: THREE.MeshStandardMaterial | null = null;

export interface TipCoinSharedParts {
  rimGeo: THREE.TorusGeometry;
  coreGeo: THREE.CylinderGeometry;
  prismGeo: THREE.OctahedronGeometry;
  goldMat: THREE.MeshStandardMaterial;
  cyanMat: THREE.MeshStandardMaterial;
}

function ensureTipCoinSharedParts(): TipCoinSharedParts {
  if (!sharedCoinRimGeo) {
    sharedCoinRimGeo = new THREE.TorusGeometry(0.42, 0.068, 8, 16);
    sharedCoinCoreGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.07, 8);
    sharedCoinCoreGeo.rotateX(Math.PI / 2);
    sharedCoinPrismGeo = new THREE.OctahedronGeometry(0.18, 0);
    sharedCoinGoldMat = new THREE.MeshStandardMaterial({
      color: 0xffd54a,
      emissive: 0xffa800,
      emissiveIntensity: 2.4,
      roughness: 0.18,
      metalness: 0.85,
    });
    sharedCoinCyanMat = new THREE.MeshStandardMaterial({
      color: 0x38f8ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 3.1,
      roughness: 0.15,
      metalness: 0.2,
    });
  }

  return {
    rimGeo: sharedCoinRimGeo,
    coreGeo: sharedCoinCoreGeo!,
    prismGeo: sharedCoinPrismGeo!,
    goldMat: sharedCoinGoldMat!,
    cyanMat: sharedCoinCyanMat!,
  };
}

export function getTipCoinSharedParts(): TipCoinSharedParts {
  return ensureTipCoinSharedParts();
}

export function createTipCoinModel(): THREE.Group {
  const parts = ensureTipCoinSharedParts();
  const group = new THREE.Group();
  const rim = new THREE.Mesh(parts.rimGeo, parts.cyanMat);
  const core = new THREE.Mesh(parts.coreGeo, parts.goldMat);
  const prism = new THREE.Mesh(parts.prismGeo, parts.cyanMat);
  prism.scale.set(0.8, 1.15, 0.45);
  group.add(rim, core, prism);
  return group;
}

export function createPowerUpModel(kind: PowerUpKind): THREE.Group {
  const group = new THREE.Group();

  // Outer floating holographic pedestal halo ring (distinct color per power-up)
  const haloColors: Record<PowerUpKind, number> = {
    magnet: 0x00f5ff,
    sky_overdrive: 0xff3b00,
    double_tips: 0xffd000,
    nano_shield: 0x10ffb0,
  };
  const haloHex = haloColors[kind];
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.92, 0.045, 8, 24),
    new THREE.MeshBasicMaterial({
      color: haloHex,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = -0.35;
  group.add(haloRing);

  const auraOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.98, 14, 12),
    new THREE.MeshBasicMaterial({
      color: haloHex,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  group.add(auraOrb);

  if (kind === 'magnet') {
    // 1. TIP MAGNET: Electric Cyan sculpted 3D U-shaped horseshoe magnet
    const cyanMat = new THREE.MeshPhysicalMaterial({
      color: 0x00e5ff,
      emissive: 0x00b8ff,
      emissiveIntensity: 2.3,
      metalness: 0.72,
      roughness: 0.16,
      clearcoat: 1.0,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x99f6ff,
      emissiveIntensity: 3.4,
      roughness: 0.12,
      metalness: 0.8,
    });

    const uCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.36, 0.42, 0),
      new THREE.Vector3(-0.36, -0.05, 0),
      new THREE.Vector3(-0.24, -0.38, 0),
      new THREE.Vector3(0.0, -0.46, 0),
      new THREE.Vector3(0.24, -0.38, 0),
      new THREE.Vector3(0.36, -0.05, 0),
      new THREE.Vector3(0.36, 0.42, 0),
    ]);
    const uBody = new THREE.Mesh(new THREE.TubeGeometry(uCurve, 24, 0.13, 12, false), cyanMat);
    const leftPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 12), tipMat);
    leftPole.position.set(-0.36, 0.48, 0);
    const rightPole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 12), tipMat);
    rightPole.position.set(0.36, 0.48, 0);

    // Electric spark arc jumping between the two magnet poles
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.36, 0.025, 6, 16, Math.PI),
      tipMat,
    );
    arc.position.set(0, 0.56, 0);
    group.add(uBody, leftPole, rightPole, arc);
  } else if (kind === 'sky_overdrive') {
    // 2. SKY OVERDRIVE / JETPACK: Fiery Magenta-Orange twin rocket pods + swept delta wings
    const podMat = new THREE.MeshPhysicalMaterial({
      color: 0xff2a6d,
      emissive: 0xff1f5a,
      emissiveIntensity: 1.9,
      metalness: 0.65,
      roughness: 0.2,
      clearcoat: 1.0,
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0xff8800,
      emissive: 0xff4d00,
      emissiveIntensity: 3.2,
      roughness: 0.18,
      metalness: 0.4,
    });
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffdd55,
      transparent: true,
      opacity: 0.85,
    });

    [-0.22, 0.22].forEach((xOff) => {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.68, 12), podMat);
      pod.position.set(xOff, 0.05, 0);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 12), wingMat);
      cap.position.set(xOff, 0.5, 0);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 10), flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(xOff, -0.45, 0);
      group.add(pod, cap, flame);
    });

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.18), podMat);
    bridge.position.y = 0.08;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.06), wingMat);
    wingL.position.set(-0.54, 0.12, 0);
    wingL.rotation.z = 0.36;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.18, 0.06), wingMat);
    wingR.position.set(0.54, 0.12, 0);
    wingR.rotation.z = -0.36;
    group.add(bridge, wingL, wingR);
  } else if (kind === 'double_tips') {
    // 3. 2X TIP MULTIPLIER: Neon Gold beveled diamond medallion + twin glowing X-chevrons
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd700,
      emissive: 0xffa600,
      emissiveIntensity: 2.5,
      metalness: 0.86,
      roughness: 0.14,
      clearcoat: 1.0,
    });
    const brightGoldMat = new THREE.MeshStandardMaterial({
      color: 0xfff5b8,
      emissive: 0xffd000,
      emissiveIntensity: 3.8,
      roughness: 0.12,
      metalness: 0.5,
    });

    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 10, 8), goldMat);
    const barA = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.13, 0.14), brightGoldMat);
    barA.rotation.z = Math.PI / 4;
    const barB = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.13, 0.14), brightGoldMat);
    barB.rotation.z = -Math.PI / 4;
    const topDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), brightGoldMat);
    topDiamond.position.y = 0.62;
    group.add(outerRing, barA, barB, topDiamond);
  } else {
    // 4. NANO-SHIELD: Translucent Emerald/Cyan faceted energy core + glowing hex wireframe cage
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x00ffaa,
      emissive: 0x00e899,
      emissiveIntensity: 2.6,
      metalness: 0.35,
      roughness: 0.12,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.72,
    });
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0x4dffdf,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    });

    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), coreMat);
    core.scale.set(1.0, 1.25, 0.65);
    const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 1), cageMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.04, 8, 6), coreMat);
    group.add(core, cage, rim);
  }

  return group;
}

// ============================================================
// NEW HAZARDS, INTERACTIVE SET-PIECES & RIVAL KURO-9 RIG
// ============================================================

let sharedDroneParts: {
  hullGeo: THREE.CylinderGeometry;
  wingGeo: THREE.BoxGeometry;
  rotorGeo: THREE.TorusGeometry;
  eyeGeo: THREE.SphereGeometry;
  beaconGeo: THREE.RingGeometry;
  hullMat: THREE.MeshStandardMaterial;
  crimsonMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshBasicMaterial;
} | null = null;

export function createSweeperDroneModel(): THREE.Group {
  if (!sharedDroneParts) {
    sharedDroneParts = {
      hullGeo: new THREE.CylinderGeometry(0.55, 0.42, 0.34, 6),
      wingGeo: new THREE.BoxGeometry(1.52, 0.1, 0.38),
      rotorGeo: new THREE.TorusGeometry(0.28, 0.045, 6, 14),
      eyeGeo: new THREE.SphereGeometry(0.16, 10, 8),
      beaconGeo: new THREE.RingGeometry(0.62, 0.78, 20),
      hullMat: new THREE.MeshStandardMaterial({
        color: 0x1a1f36,
        roughness: 0.35,
        metalness: 0.78,
      }),
      crimsonMat: new THREE.MeshStandardMaterial({
        color: 0xff2a5f,
        emissive: 0xff1e56,
        emissiveIntensity: 3.8,
        roughness: 0.2,
      }),
      amberMat: new THREE.MeshStandardMaterial({
        color: 0xffa600,
        emissive: 0xff7b00,
        emissiveIntensity: 3.4,
        roughness: 0.2,
      }),
      beaconMat: new THREE.MeshBasicMaterial({
        color: 0xff3b7f,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    };
  }
  const p = sharedDroneParts;
  const group = new THREE.Group();

  const body = new THREE.Mesh(p.hullGeo, p.hullMat);
  body.position.set(0, 0.74, 0);
  body.castShadow = true;

  const crossbar = new THREE.Mesh(p.wingGeo, p.hullMat);
  crossbar.position.set(0, 0.76, 0);

  const eye = new THREE.Mesh(p.eyeGeo, p.crimsonMat);
  eye.position.set(0, 0.74, 0.44);

  group.add(body, crossbar, eye);

  [-0.72, 0.72].forEach((rx) => {
    const rotor = new THREE.Mesh(p.rotorGeo, p.amberMat);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(rx, 0.82, 0);
    group.add(rotor);
  });

  // Ground sweep warning ring so player reads lateral drone path early
  const groundRing = new THREE.Mesh(p.beaconGeo, p.beaconMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.set(0, 0.035, 0);
  group.add(groundRing);

  return group;
}

let sharedLaserGateParts: {
  lowPostGeo: THREE.BoxGeometry;
  highPostGeo: THREE.BoxGeometry;
  beamGeo: THREE.CylinderGeometry;
  lowFieldGeo: THREE.PlaneGeometry;
  highFieldGeo: THREE.PlaneGeometry;
  topBarGeo: THREE.BoxGeometry;
  steelMat: THREE.MeshStandardMaterial;
  lowLaserMat: THREE.MeshStandardMaterial;
  lowFieldMat: THREE.MeshBasicMaterial;
  highLaserMat: THREE.MeshStandardMaterial;
  highFieldMat: THREE.MeshBasicMaterial;
} | null = null;

function ensureLaserGateParts() {
  if (!sharedLaserGateParts) {
    sharedLaserGateParts = {
      lowPostGeo: new THREE.BoxGeometry(0.24, 1.12, 0.34),
      highPostGeo: new THREE.BoxGeometry(0.24, 3.1, 0.36),
      beamGeo: new THREE.CylinderGeometry(0.055, 0.055, 2.38, 8),
      lowFieldGeo: new THREE.PlaneGeometry(2.32, 0.78),
      highFieldGeo: new THREE.PlaneGeometry(2.38, 1.35),
      topBarGeo: new THREE.BoxGeometry(2.68, 0.24, 0.34),
      steelMat: new THREE.MeshStandardMaterial({
        color: 0x171b30,
        roughness: 0.46,
        metalness: 0.76,
      }),
      lowLaserMat: new THREE.MeshStandardMaterial({
        color: 0xff5500,
        emissive: 0xff3b00,
        emissiveIntensity: 4.2,
        roughness: 0.15,
      }),
      lowFieldMat: new THREE.MeshBasicMaterial({
        color: 0xff4500,
        transparent: true,
        opacity: 0.26,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
      highLaserMat: new THREE.MeshStandardMaterial({
        color: 0xff1e78,
        emissive: 0xff1166,
        emissiveIntensity: 4.4,
        roughness: 0.15,
      }),
      highFieldMat: new THREE.MeshBasicMaterial({
        color: 0xff1a75,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    };
  }
  return sharedLaserGateParts;
}

export function createLaserGateLowModel(): THREE.Group {
  const b = ensureLaserGateParts();
  const group = new THREE.Group();
  [-1.24, 1.24].forEach((px) => {
    const post = new THREE.Mesh(b.lowPostGeo, b.steelMat);
    post.position.set(px, 0.56, 0);
    group.add(post);
  });
  [0.36, 0.86].forEach((ly) => {
    const beam = new THREE.Mesh(b.beamGeo, b.lowLaserMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, ly, 0);
    group.add(beam);
  });
  const curtain = new THREE.Mesh(b.lowFieldGeo, b.lowFieldMat);
  curtain.position.set(0, 0.6, 0);
  group.add(curtain);
  return group;
}

export function createLaserGateHighModel(): THREE.Group {
  const b = ensureLaserGateParts();
  const group = new THREE.Group();
  [-1.3, 1.3].forEach((px) => {
    const post = new THREE.Mesh(b.highPostGeo, b.steelMat);
    post.position.set(px, 1.55, 0);
    group.add(post);
  });
  const header = new THREE.Mesh(b.topBarGeo, b.steelMat);
  header.position.set(0, 2.95, 0);
  group.add(header);
  [1.26, 1.88, 2.48].forEach((ly) => {
    const beam = new THREE.Mesh(b.beamGeo, b.highLaserMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, ly, 0);
    group.add(beam);
  });
  const curtain = new THREE.Mesh(b.highFieldGeo, b.highFieldMat);
  curtain.position.set(0, 1.92, 0);
  group.add(curtain);
  return group;
}

let sharedTurboPadParts: {
  baseGeo: THREE.BoxGeometry;
  railGeo: THREE.BoxGeometry;
  chevWingGeo: THREE.BoxGeometry;
  baseMat: THREE.MeshStandardMaterial;
  cyanMat: THREE.MeshStandardMaterial;
} | null = null;

export function createTurboPadModel(): THREE.Group {
  if (!sharedTurboPadParts) {
    sharedTurboPadParts = {
      baseGeo: new THREE.BoxGeometry(2.15, 0.05, 4.75),
      railGeo: new THREE.BoxGeometry(0.14, 0.1, 4.75),
      chevWingGeo: new THREE.BoxGeometry(0.82, 0.04, 0.22),
      baseMat: new THREE.MeshStandardMaterial({
        color: 0x0b1628,
        roughness: 0.45,
        metalness: 0.7,
      }),
      cyanMat: new THREE.MeshStandardMaterial({
        color: 0x00f5ff,
        emissive: 0x00e5ff,
        emissiveIntensity: 3.8,
        roughness: 0.15,
      }),
    };
  }
  const p = sharedTurboPadParts;
  const group = new THREE.Group();

  const deck = new THREE.Mesh(p.baseGeo, p.baseMat);
  deck.position.set(0, 0.025, 0);
  group.add(deck);

  [-1.02, 1.02].forEach((rx) => {
    const rail = new THREE.Mesh(p.railGeo, p.cyanMat);
    rail.position.set(rx, 0.05, 0);
    group.add(rail);
  });

  // 3 glowing forward-pointing speed chevrons (-Z direction)
  [-1.35, 0, 1.35].forEach((cz) => {
    const left = new THREE.Mesh(p.chevWingGeo, p.cyanMat);
    left.position.set(-0.32, 0.065, cz);
    left.rotation.y = 0.52;
    const right = new THREE.Mesh(p.chevWingGeo, p.cyanMat);
    right.position.set(0.32, 0.065, cz);
    right.rotation.y = -0.52;
    group.add(left, right);
  });

  return group;
}

let sharedRampParts: {
  wedgeGeo: THREE.ExtrudeGeometry;
  railGeo: THREE.BoxGeometry;
  lipGeo: THREE.BoxGeometry;
  bodyMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
} | null = null;

export function createLaunchRampModel(): THREE.Group {
  if (!sharedRampParts) {
    // Wedge profile in YZ plane: +2.2 (entry at player side) -> -2.2 (high launch lip ahead)
    const shape = new THREE.Shape();
    shape.moveTo(-2.2, 0);
    shape.lineTo(2.2, 0);
    shape.lineTo(2.2, 0.88);
    shape.lineTo(-2.2, 0.04);
    shape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 2.08,
      bevelEnabled: false,
    });
    wedgeGeo.translate(0, 0, -1.04);
    wedgeGeo.rotateY(Math.PI / 2);

    sharedRampParts = {
      wedgeGeo,
      railGeo: new THREE.BoxGeometry(0.12, 0.1, 4.46),
      lipGeo: new THREE.BoxGeometry(2.14, 0.12, 0.18),
      bodyMat: new THREE.MeshStandardMaterial({
        color: 0x161a30,
        roughness: 0.48,
        metalness: 0.65,
      }),
      amberMat: new THREE.MeshStandardMaterial({
        color: 0xffaa00,
        emissive: 0xff6a00,
        emissiveIntensity: 3.9,
        roughness: 0.18,
      }),
    };
  }
  const p = sharedRampParts;
  const group = new THREE.Group();

  const wedge = new THREE.Mesh(p.wedgeGeo, p.bodyMat);
  wedge.castShadow = true;
  group.add(wedge);

  [-1.02, 1.02].forEach((rx) => {
    const rail = new THREE.Mesh(p.railGeo, p.amberMat);
    rail.position.set(rx, 0.48, 0);
    rail.rotation.x = 0.19;
    group.add(rail);
  });

  const lip = new THREE.Mesh(p.lipGeo, p.amberMat);
  lip.position.set(0, 0.88, -2.14);
  group.add(lip);

  return group;
}

export interface RivalInterceptorRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  thrusterFlames: THREE.Mesh[];
  centerThrusterFlame: THREE.Mesh;
  slipstreamMesh: THREE.Mesh;
  slipstreamMat: THREE.MeshBasicMaterial;
  hullMat: THREE.MeshPhysicalMaterial;
  trimMat: THREE.MeshStandardMaterial;
  flameMat: THREE.MeshBasicMaterial;
  overtakeBeaconMesh: THREE.Mesh;
  overtakeBeaconMat: THREE.MeshBasicMaterial;
  bossArmorGroup: THREE.Group;
  bossCrownMesh: THREE.Mesh;
  bossAuraMesh: THREE.Mesh;
  bossAuraMat: THREE.MeshBasicMaterial;
  finVariants: {
    twin_delta: THREE.Group;
    dorsal_blade: THREE.Group;
    split_canard: THREE.Group;
  };
}

export function createRivalInterceptorRig(): RivalInterceptorRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = 0.42;
  root.add(bodyGroup);

  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x18102b,
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0xc026d3,
    emissiveIntensity: 3.2,
    roughness: 0.18,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    transparent: true,
    opacity: 0.82,
  });

  // Sleek aggressive cyber-interceptor chassis
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.42, 1.95), hullMat);
  hull.position.set(0, 0.34, 0);
  hull.castShadow = true;

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 6), hullMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.34, -1.32);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.78), trimMat);
  canopy.position.set(0, 0.56, -0.2);

  // Rival rider silhouette crouched low in obsidian armor + glowing visor
  const rider = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.52), hullMat);
  rider.position.set(0, 0.82, 0.12);
  rider.rotation.x = -0.38;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), hullMat);
  helmet.position.set(0, 1.12, -0.05);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.12), trimMat);
  visor.position.set(0, 1.12, -0.18);

  bodyGroup.add(hull, nose, canopy, rider, helmet, visor);

  // Procedural wing/fin variant groups (pre-built once, toggled cleanly per encounter)
  const twinDeltaGroup = new THREE.Group();
  [-0.44, 0.44].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 1.1), trimMat);
    fin.position.set(fx, 0.38, 0.25);
    fin.rotation.z = fx < 0 ? 0.32 : -0.32;
    twinDeltaGroup.add(fin);
  });

  const dorsalBladeGroup = new THREE.Group();
  const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.92), trimMat);
  dorsal.position.set(0, 0.82, 0.65);
  dorsal.rotation.x = 0.28;
  dorsalBladeGroup.add(dorsal);
  [-0.38, 0.38].forEach((fx) => {
    const stub = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.78), hullMat);
    stub.position.set(fx, 0.36, 0.28);
    dorsalBladeGroup.add(stub);
  });
  dorsalBladeGroup.visible = false;

  const splitCanardGroup = new THREE.Group();
  [-0.46, 0.46].forEach((fx) => {
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.65), trimMat);
    upperWing.position.set(fx, 0.52, 0.45);
    upperWing.rotation.z = fx < 0 ? 0.48 : -0.48;
    const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.72), hullMat);
    lowerWing.position.set(fx * 0.92, 0.26, -0.35);
    lowerWing.rotation.z = fx < 0 ? -0.25 : 0.25;
    splitCanardGroup.add(upperWing, lowerWing);
  });
  splitCanardGroup.visible = false;

  bodyGroup.add(twinDeltaGroup, dorsalBladeGroup, splitCanardGroup);

  // Championship Boss composite attachments: armored shoulder cowls, dorsal energy halo crown, & ability telegraph aura
  const bossArmorGroup = new THREE.Group();
  [-0.58, 0.58].forEach((sx) => {
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 1.38), hullMat);
    cowl.position.set(sx, 0.44, -0.05);
    cowl.rotation.z = sx < 0 ? 0.22 : -0.22;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 1.46), trimMat);
    edge.position.set(sx + (sx < 0 ? -0.14 : 0.14), 0.52, -0.06);
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.58), trimMat);
    spoiler.position.set(sx * 1.18, 0.68, 0.55);
    spoiler.rotation.z = sx < 0 ? 0.5 : -0.5;
    bossArmorGroup.add(cowl, edge, spoiler);
  });
  const bossCrownMesh = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.048, 8, 20), trimMat);
  bossCrownMesh.position.set(0, 1.34, 0.36);
  bossCrownMesh.rotation.x = 0.42;
  bossArmorGroup.add(bossCrownMesh);
  bossArmorGroup.visible = false;
  bodyGroup.add(bossArmorGroup);

  const bossAuraMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.0,
    wireframe: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const bossAuraMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), bossAuraMat);
  bossAuraMesh.position.set(0, 0.68, 0.0);
  bossAuraMesh.visible = false;
  bodyGroup.add(bossAuraMesh);

  // Twin side thruster flames + optional 3rd center afterburner
  const thrusterFlames: THREE.Mesh[] = [];
  const flameGeo = new THREE.ConeGeometry(0.085, 0.65, 10);
  flameGeo.rotateX(Math.PI / 2);
  [-0.18, 0.18].forEach((tx) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(tx, 0.32, 1.25);
    bodyGroup.add(flame);
    thrusterFlames.push(flame);
  });
  const centerThrusterFlame = new THREE.Mesh(flameGeo, flameMat);
  centerThrusterFlame.position.set(0, 0.46, 1.28);
  centerThrusterFlame.scale.set(1.15, 1.15, 1.25);
  centerThrusterFlame.visible = false;
  bodyGroup.add(centerThrusterFlame);
  thrusterFlames.push(centerThrusterFlame);

  // Rear overtake hazard / lock-on beacon bar (pulses brightly during overtake_ready window)
  const overtakeBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xffae00,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const overtakeBeaconMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.16, 0.14),
    overtakeBeaconMat,
  );
  overtakeBeaconMesh.position.set(0, 0.68, 1.02);
  overtakeBeaconMesh.visible = false;
  bodyGroup.add(overtakeBeaconMesh);

  // Glowing slipstream draft lane ribbon trailing behind rival toward the player
  const slipstreamMat = new THREE.MeshBasicMaterial({
    color: 0xd946ef,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slipstreamGeo = new THREE.PlaneGeometry(1.75, 15.5);
  slipstreamGeo.rotateX(-Math.PI / 2);
  const slipstreamMesh = new THREE.Mesh(slipstreamGeo, slipstreamMat);
  slipstreamMesh.position.set(0, 0.05, 8.6);
  root.add(slipstreamMesh);

  return {
    root,
    bodyGroup,
    thrusterFlames,
    centerThrusterFlame,
    slipstreamMesh,
    slipstreamMat,
    hullMat,
    trimMat,
    flameMat,
    overtakeBeaconMesh,
    overtakeBeaconMat,
    bossArmorGroup,
    bossCrownMesh,
    bossAuraMesh,
    bossAuraMat,
    finVariants: {
      twin_delta: twinDeltaGroup,
      dorsal_blade: dorsalBladeGroup,
      split_canard: splitCanardGroup,
    },
  };
}

export function applyProceduralRivalProfile(
  rig: RivalInterceptorRig,
  profile: ProceduralRivalProfile,
): void {
  rig.hullMat.color.setHex(profile.hullHex);
  rig.trimMat.color.setHex(profile.trimHex);
  rig.trimMat.emissive.setHex(profile.trimHex);
  rig.flameMat.color.setHex(profile.flameHex);
  rig.slipstreamMat.color.setHex(profile.slipstreamHex);

  rig.finVariants.twin_delta.visible = profile.finVariant === 'twin_delta';
  rig.finVariants.dorsal_blade.visible = profile.finVariant === 'dorsal_blade';
  rig.finVariants.split_canard.visible = profile.finVariant === 'split_canard';
  rig.centerThrusterFlame.visible = profile.exhaustCount === 3;
}

export function applyBossVisualMode(
  rig: RivalInterceptorRig,
  isBoss: boolean,
  auraHex = 0xfde047,
): void {
  rig.bossArmorGroup.visible = isBoss;
  rig.bossAuraMat.color.setHex(auraHex);
  rig.bossAuraMesh.visible = false;
  rig.bossAuraMat.opacity = 0;
  rig.bodyGroup.scale.setScalar(isBoss ? 1.12 : 1.0);
}

export function createRaceFinishGateModel(): THREE.Group {
  const group = new THREE.Group();

  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x10172c,
    roughness: 0.38,
    metalness: 0.72,
  });
  const finishCyanMat = new THREE.MeshStandardMaterial({
    color: 0x00f5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: 3.4,
    roughness: 0.16,
  });
  const finishEmeraldMat = new THREE.MeshStandardMaterial({
    color: 0x34f5c5,
    emissive: 0x10b981,
    emissiveIntensity: 3.6,
    roughness: 0.16,
  });
  const bannerGlowMat = new THREE.MeshBasicMaterial({
    color: 0x34f5c5,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Twin side gantry towers flanking all 3 lanes
  const pylonGeo = new THREE.BoxGeometry(0.62, 7.6, 0.72);
  const pylonStripeGeo = new THREE.BoxGeometry(0.18, 7.2, 0.78);
  [-5.75, 5.75].forEach((px) => {
    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(px, 3.8, 0);
    const stripe = new THREE.Mesh(pylonStripeGeo, finishCyanMat);
    stripe.position.set(px > 0 ? px - 0.26 : px + 0.26, 3.8, 0);
    group.add(pylon, stripe);
  });

  // Overhead delivery drop-zone arch + checkered neon segments
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.85, 0.75), pylonMat);
  topBeam.position.set(0, 7.25, 0);
  group.add(topBeam);

  const checkGeo = new THREE.BoxGeometry(1.15, 0.36, 0.82);
  for (let i = -4; i <= 4; i++) {
    const tile = new THREE.Mesh(
      checkGeo,
      (i + 4) % 2 === 0 ? finishEmeraldMat : finishCyanMat,
    );
    tile.position.set(i * 1.24, 7.25, 0);
    group.add(tile);
  }

  // Translucent laser curtain + glowing asphalt finish strip
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 5.4), bannerGlowMat);
  curtain.position.set(0, 4.1, 0);
  group.add(curtain);

  const stripGeo = new THREE.BoxGeometry(10.8, 0.06, 0.85);
  const strip = new THREE.Mesh(stripGeo, finishEmeraldMat);
  strip.position.set(0, 0.03, 0);
  group.add(strip);

  return group;
}

export function createRaceCheckpointGateModel(): THREE.Group {
  const group = new THREE.Group();

  const pylonMat = new THREE.MeshStandardMaterial({
    color: 0x11172d,
    roughness: 0.4,
    metalness: 0.72,
  });
  const sectorAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffb800,
    emissive: 0xff9500,
    emissiveIntensity: 3.2,
    roughness: 0.18,
  });
  const sectorCyanMat = new THREE.MeshStandardMaterial({
    color: 0x00f5ff,
    emissive: 0x00d4ff,
    emissiveIntensity: 2.8,
    roughness: 0.18,
  });
  const beamGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffaa00,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const pylonGeo = new THREE.BoxGeometry(0.46, 6.2, 0.52);
  const stripeGeo = new THREE.BoxGeometry(0.14, 5.8, 0.56);
  [-5.65, 5.65].forEach((px) => {
    const pylon = new THREE.Mesh(pylonGeo, pylonMat);
    pylon.position.set(px, 3.1, 0);
    const stripe = new THREE.Mesh(stripeGeo, sectorAmberMat);
    stripe.position.set(px > 0 ? px - 0.2 : px + 0.2, 3.1, 0);
    group.add(pylon, stripe);
  });

  const overheadBeam = new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.52, 0.55), pylonMat);
  overheadBeam.position.set(0, 6.05, 0);
  group.add(overheadBeam);

  const segmentGeo = new THREE.BoxGeometry(1.1, 0.24, 0.6);
  for (let i = -4; i <= 4; i++) {
    const seg = new THREE.Mesh(segmentGeo, (i + 4) % 2 === 0 ? sectorAmberMat : sectorCyanMat);
    seg.position.set(i * 1.2, 6.05, 0);
    group.add(seg);
  }

  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.3), beamGlowMat);
  curtain.position.set(0, 5.2, 0);
  group.add(curtain);

  const strip = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.045, 0.45), sectorAmberMat);
  strip.position.set(0, 0.025, 0);
  group.add(strip);

  return group;
}



