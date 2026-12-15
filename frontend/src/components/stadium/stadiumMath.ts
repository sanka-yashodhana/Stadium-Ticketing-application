import * as THREE from 'three';
import { SectionGeometry } from '@/types';

// R. Premadasa Stadium Oval aspect ratio (matches aerial proportions)
export const OVAL_SCALE_X = 1.08;
export const OVAL_SCALE_Z = 0.96;

/**
 * Convert polar stadium coordinates (radius, angle in radians, y elevation)
 * into world-space 3D Vector3 around the cricket oval center (0, 0, 0).
 */
export function ovalPoint(radius: number, angle: number, y = 0): THREE.Vector3 {
  return new THREE.Vector3(
    Math.cos(angle) * radius * OVAL_SCALE_X,
    y,
    Math.sin(angle) * radius * OVAL_SCALE_Z
  );
}

/**
 * Compute exact 3D world position for a specific seat inside a stadium section,
 * including realistic radial stair-aisle gaps between alternating seat blocks (baysCount).
 */
export function getSeatWorldPosition(
  geom: SectionGeometry,
  rowIndex: number,
  seatNumber: number,
  baysCount = 6
): { position: THREE.Vector3; lookAt: THREE.Vector3; angle: number; bayNumber: number } {
  const rowFrac = geom.rowsCount > 1 ? rowIndex / (geom.rowsCount - 1) : 0.5;

  const totalSpan = geom.angleEnd - geom.angleStart;
  const edgePad = totalSpan * 0.022;
  const usableSpan = totalSpan - edgePad * 2;

  const seatsPerBay = Math.ceil(geom.seatsPerRow / Math.max(1, baysCount));
  const bayIdx = Math.min(baysCount - 1, Math.floor((seatNumber - 1) / seatsPerBay));
  const seatInBay = (seatNumber - 1) % seatsPerBay;
  const actualSeatsInThisBay = Math.min(
    seatsPerBay,
    geom.seatsPerRow - bayIdx * seatsPerBay
  );

  // Leave crisp radial concrete stair gaps between adjacent blocks (matches Image 4!)
  const aisleGap = baysCount > 1 ? (usableSpan / baysCount) * 0.075 : 0;
  const baySpan = usableSpan / Math.max(1, baysCount);
  const bayStart = geom.angleStart + edgePad + bayIdx * baySpan + aisleGap * 0.5;
  const bayEnd = bayStart + baySpan - aisleGap;

  const withinBayFrac =
    actualSeatsInThisBay > 1 ? seatInBay / (actualSeatsInThisBay - 1) : 0.5;
  const angle = THREE.MathUtils.lerp(bayStart, bayEnd, withinBayFrac);

  const radius = THREE.MathUtils.lerp(
    geom.radiusInner + 0.35,
    geom.radiusOuter - 0.35,
    rowFrac
  );
  const y = THREE.MathUtils.lerp(geom.elevationBase + 0.25, geom.elevationTop - 0.12, rowFrac);

  const position = ovalPoint(radius, angle, y);
  const lookAt = new THREE.Vector3(0, 1.1, 0);

  return { position, lookAt, angle, bayNumber: bayIdx + 1 };
}

/**
 * Compute center point & optimal unobstructed camera placement for viewing a section
 * (cleanly below cantilevered space-frame roofs — especially Grand Stand Top Level & Lower!).
 */
export function getSectionCameraPose(
  geom: SectionGeometry,
  focusedBayNumber?: number | null,
  baysCount = 6
): {
  position: THREE.Vector3;
  target: THREE.Vector3;
  badgePos: THREE.Vector3;
} {
  let midAngle = (geom.angleStart + geom.angleEnd) / 2;
  const isHighGrandStand = geom.elevationTop > 17.5;
  const isUnderOverhang = geom.elevationTop < 7.5 && geom.elevationBase >= 1.5;

  let camOffset = isHighGrandStand ? 27 : 22;
  let heightBoost = isHighGrandStand ? 1.8 : isUnderOverhang ? 2.4 : 6.0;

  if (focusedBayNumber && baysCount > 1) {
    const bayIdx = THREE.MathUtils.clamp(focusedBayNumber - 1, 0, baysCount - 1);
    const baySpan = (geom.angleEnd - geom.angleStart) / baysCount;
    midAngle = geom.angleStart + (bayIdx + 0.5) * baySpan;
    camOffset = baysCount >= 12 ? 8.5 : isHighGrandStand ? 15.0 : 12.0;
    heightBoost = baysCount >= 12 ? 1.6 : isHighGrandStand ? 1.4 : 3.4;
  }

  const midRadius = (geom.radiusInner + geom.radiusOuter) / 2;
  const midElev = (geom.elevationBase + geom.elevationTop) / 2;

  const target = ovalPoint(midRadius, midAngle, midElev + 0.25);
  const camRadius = Math.max(8, geom.radiusInner - camOffset);
  // Keep camera comfortably below any cantilevered roof deck so nothing clips the frame!
  const camY = Math.min(21.2, midElev + heightBoost);
  const position = ovalPoint(camRadius, midAngle, camY);
  const badgePos = ovalPoint(
    midRadius,
    (geom.angleStart + geom.angleEnd) / 2,
    geom.elevationTop + 3.6
  );

  return { position, target, badgePos };
}

/**
 * Compute first-person eye-level camera position & look-at target from a chosen seat.
 */
export function getFirstPersonSeatPose(
  geom: SectionGeometry,
  rowIndex: number,
  seatNumber: number,
  baysCount = 6
): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { position: seatPos, angle } = getSeatWorldPosition(
    geom,
    rowIndex,
    seatNumber,
    baysCount
  );

  const inwardDir = new THREE.Vector3(-Math.cos(angle), 0, -Math.sin(angle)).normalize();
  const eyePos = seatPos.clone().addScaledVector(inwardDir, 0.58);
  eyePos.y += 1.28;

  const pitchDir = new THREE.Vector3(0, 1.2, 0).sub(eyePos).normalize();
  const target = eyePos.clone().addScaledVector(pitchDir, 22);

  return { position: eyePos, target };
}

/**
 * Build a UV-mapped curved architectural stadium arc geometry between angleStart..angleEnd and rInner..rOuter.
 * Cleanly generates distinct UVs for top sloped surface (roof/seating) and vertical outer/inner facade walls.
 */
export function createCurvedTierGeometry(
  angleStart: number,
  angleEnd: number,
  rInner: number,
  rOuter: number,
  yInner: number,
  yOuter: number,
  thickness = 1.1,
  arcSegments = 28
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];

  const pushQuad = (
    p0: THREE.Vector3,
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    p3: THREE.Vector3,
    u0: number,
    u1: number
  ) => {
    // Triangle 1: p0, p1, p2
    positions.push(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
    uvs.push(u0, 0, u0, 1, u1, 1);
    // Triangle 2: p0, p2, p3
    positions.push(p0.x, p0.y, p0.z, p2.x, p2.y, p2.z, p3.x, p3.y, p3.z);
    uvs.push(u0, 0, u1, 1, u1, 0);
  };

  for (let i = 0; i < arcSegments; i++) {
    const t0 = i / arcSegments;
    const t1 = (i + 1) / arcSegments;
    const a0 = THREE.MathUtils.lerp(angleStart, angleEnd, t0);
    const a1 = THREE.MathUtils.lerp(angleStart, angleEnd, t1);

    const pIT0 = ovalPoint(rInner, a0, yInner);
    const pOT0 = ovalPoint(rOuter, a0, yOuter);
    const pOB0 = ovalPoint(rOuter, a0, Math.max(0, yOuter - thickness));
    const pIB0 = ovalPoint(rInner, a0, Math.max(0, yInner - thickness));

    const pIT1 = ovalPoint(rInner, a1, yInner);
    const pOT1 = ovalPoint(rOuter, a1, yOuter);
    const pOB1 = ovalPoint(rOuter, a1, Math.max(0, yOuter - thickness));
    const pIB1 = ovalPoint(rInner, a1, Math.max(0, yInner - thickness));

    // Top sloped seating / concrete step tread (+Y outward normal)
    pushQuad(pIT0, pIT1, pOT1, pOT0, t0, t1);
    // Outer vertical architectural facade wall (+radial outward normal)
    pushQuad(pOB0, pOT0, pOT1, pOB1, t0, t1);
    // Underside soffit (-Y downward normal)
    pushQuad(pIB0, pOB0, pOB1, pIB1, t0, t1);
    // Inner front vertical riser / fascia (-radial inward toward pitch normal)
    pushQuad(pIB1, pIT1, pIT0, pIB0, t0, t1);
  }

  // Start & end structural side caps (outward normals)
  const aS = angleStart;
  pushQuad(
    ovalPoint(rInner, aS, Math.max(0, yInner - thickness)),
    ovalPoint(rInner, aS, yInner),
    ovalPoint(rOuter, aS, yOuter),
    ovalPoint(rOuter, aS, Math.max(0, yOuter - thickness)),
    0,
    1
  );
  const aE = angleEnd;
  pushQuad(
    ovalPoint(rOuter, aE, Math.max(0, yOuter - thickness)),
    ovalPoint(rOuter, aE, yOuter),
    ovalPoint(rInner, aE, yInner),
    ovalPoint(rInner, aE, Math.max(0, yInner - thickness)),
    0,
    1
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}
