'use client';

import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { CameraViewMode, SeatInfo, StadiumSection } from '@/types';
import {
  createCurvedTierGeometry,
  getSeatWorldPosition,
  getSectionCameraPose,
} from './stadiumMath';
import { createCementStepsTexture, createConcreteDeckTexture } from './pbrTextures';

// Official R. Premadasa open concrete cement step terraces (NO plastic bucket seats!)
const CEMENT_STEP_SECTIONS = new Set(['C-LOWER', 'D-LOWER']);

interface InteractiveSectionsAndSeatsProps {
  sections: StadiumSection[];
  viewMode: CameraViewMode;
  hoveredSectionCode: string | null;
  activeSection: StadiumSection | null;
  focusedBay: number | null;
  sectionSeats: SeatInfo[];
  selectedSeatIds: number[];
  previewSeat: SeatInfo | null;
  hoveredSeat: SeatInfo | null;
  onHoverSection: (code: string | null) => void;
  onSelectSection: (section: StadiumSection) => void;
  onHoverSeat: (seat: SeatInfo | null) => void;
  onClickSeat: (seat: SeatInfo) => void;
  onDoubleClickSeat: (seat: SeatInfo) => void;
}

/**
 * Compact contoured L-shaped 3D stadium bucket seat geometry (24 triangles)
 * for seated stands (Grand Stand, Block A, Corporate Boxes, North A/C, South, Block B, C Upper, D Upper).
 */
function createContouredBucketSeatGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];

  const addBox = (
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number
  ) => {
    const x0 = cx - sx / 2;
    const x1 = cx + sx / 2;
    const y0 = cy - sy / 2;
    const y1 = cy + sy / 2;
    const z0 = cz - sz / 2;
    const z1 = cz + sz / 2;

    const faces: Array<{ n: [number, number, number]; v: number[][] }> = [
      { n: [0, 1, 0], v: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]] },
      { n: [0, -1, 0], v: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] },
      { n: [0, 0, 1], v: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]] },
      { n: [0, 0, -1], v: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]] },
      { n: [1, 0, 0], v: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]] },
      { n: [-1, 0, 0], v: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] },
    ];

    for (const f of faces) {
      const [a, b, c, d] = f.v;
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let k = 0; k < 6; k++) normals.push(...f.n);
    }
  };

  addBox(0, 0.14, 0.04, 0.23, 0.06, 0.24);
  addBox(0, 0.30, -0.07, 0.23, 0.28, 0.05);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geo;
}

/**
 * Flush flat cement-step booking spot pad (no chair / no backrest) for C Lower & D Lower concrete steps.
 */
function createCementStepSpotGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.22, 0.032, 0.25);
  geo.translate(0, 0.04, 0);
  return geo;
}

const GOLD_SEAT = new THREE.Color('#f59e0b');
const BLUE_SEAT = new THREE.Color('#1d4ed8');
const VIP_TEAL = new THREE.Color('#0d9488');
const HOVER_STAND_TINT = new THREE.Color('#eaff3b');

const AVAIL_COLOR = new THREE.Color('#2dd4bf');
const AVAIL_DIM_COLOR = new THREE.Color('#14b8a6');
const SOLD_COLOR = new THREE.Color('#475569');
const SOLD_CEMENT_COLOR = new THREE.Color('#78808a');
const SELECTED_COLOR = new THREE.Color('#eaff3b');
const HOVER_SEAT_COLOR = new THREE.Color('#fef08a');

export function InteractiveSectionsAndSeats({
  sections,
  viewMode,
  hoveredSectionCode,
  activeSection,
  focusedBay,
  sectionSeats,
  selectedSeatIds,
  previewSeat,
  hoveredSeat,
  onHoverSection,
  onSelectSection,
  onHoverSeat,
  onClickSeat,
  onDoubleClickSeat,
}: InteractiveSectionsAndSeatsProps) {
  const concreteDeckTex = useMemo(() => createConcreteDeckTexture(), []);
  const cementStepsTex = useMemo(() => createCementStepsTexture(), []);
  const seatGeo = useMemo(() => createContouredBucketSeatGeometry(), []);
  const cementSpotGeo = useMemo(() => createCementStepSpotGeometry(), []);

  const allSeatsMeshRef = useRef<THREE.InstancedMesh>(null);
  const activeSeatsMeshRef = useRef<THREE.InstancedMesh>(null);

  // 1. Concrete bowls + Real 3D Physical Poured Concrete Cement Steps for C-LOWER & D-LOWER!
  const sectionBowls = useMemo(() => {
    return sections.map((sec) => {
      const g = sec.geometry;
      const isCementSteps = CEMENT_STEP_SECTIONS.has(sec.code);

      const bowlGeo = createCurvedTierGeometry(
        g.angleStart,
        g.angleEnd,
        g.radiusInner,
        g.radiusOuter,
        g.elevationBase,
        g.elevationTop,
        1.35,
        28
      );

      // Build crisp individual 3D poured-cement horizontal steps & vertical risers for C Lower & D Lower!
      const cementStepGeos: THREE.BufferGeometry[] = [];
      const crushRailGeos: THREE.BufferGeometry[] = [];
      if (isCementSteps) {
        const totalDepth = g.radiusOuter - g.radiusInner;
        const stepDepth = totalDepth / g.rowsCount;
        const totalRise = g.elevationTop - g.elevationBase;
        const stepRise = totalRise / g.rowsCount;

        for (let r = 0; r < g.rowsCount; r++) {
          const rIn = g.radiusInner + r * stepDepth;
          const rOut = rIn + stepDepth + 0.04;
          const yTop = g.elevationBase + (r + 1) * stepRise;
          cementStepGeos.push(
            createCurvedTierGeometry(
              g.angleStart,
              g.angleEnd,
              rIn,
              rOut,
              yTop,
              yTop,
              stepRise + 0.14,
              28
            )
          );
        }

        // Authentic galvanized steel crowd-barrier crush rails along front, middle & upper cement walkways
        [0, Math.floor(g.rowsCount * 0.45), Math.floor(g.rowsCount * 0.85)].forEach((rowIdx) => {
          const rBar = g.radiusInner + rowIdx * stepDepth + 0.08;
          const yBar = g.elevationBase + (rowIdx + 1) * stepRise + 0.72;
          crushRailGeos.push(
            createCurvedTierGeometry(
              g.angleStart + 0.015,
              g.angleEnd - 0.015,
              rBar,
              rBar + 0.09,
              yBar,
              yBar,
              0.09,
              26
            )
          );
        });
      }

      const pose = getSectionCameraPose(g, null, sec.baysCount || 6);
      return { sec, isCementSteps, bowlGeo, cementStepGeos, crushRailGeos, badgePos: pose.badgePos };
    });
  }, [sections]);

  // 2. Precompute 3D bucket seat matrices for ALL seated stands (EXCLUDING C-LOWER & D-LOWER cement steps!)
  const stadiumSeatsData = useMemo(() => {
    if (sections.length === 0) return null;

    const seatedSections = sections.filter((s) => !CEMENT_STEP_SECTIONS.has(s.code));
    const totalCount = seatedSections.reduce(
      (sum, s) => sum + s.geometry.rowsCount * s.geometry.seatsPerRow,
      0
    );

    const matrices = new Float32Array(totalCount * 16);
    const baseColors = new Float32Array(totalCount * 3);
    const sectionRanges: Record<string, { start: number; count: number }> = {};

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    let idx = 0;

    for (const sec of seatedSections) {
      const g = sec.geometry;
      const bays = sec.baysCount || 6;
      const isCorp = sec.code === 'CORP-BOX';
      const start = idx;

      for (let r = 0; r < g.rowsCount; r++) {
        for (let sNum = 1; sNum <= g.seatsPerRow; sNum++) {
          const { position, angle, bayNumber } = getSeatWorldPosition(g, r, sNum, bays);
          dummy.position.copy(position);
          dummy.rotation.set(0, -angle - Math.PI / 2, 0);
          dummy.updateMatrix();
          dummy.matrix.toArray(matrices, idx * 16);

          if (isCorp) {
            tmpColor.copy(r === 0 ? GOLD_SEAT : VIP_TEAL);
          } else {
            const isGoldBlock = (bayNumber + (sec.tier === 'UPPER' ? 1 : 0)) % 2 === 0;
            tmpColor.copy(isGoldBlock ? GOLD_SEAT : BLUE_SEAT);
          }
          tmpColor.offsetHSL(0, 0, ((r % 3) - 1) * 0.02);

          baseColors[idx * 3] = tmpColor.r;
          baseColors[idx * 3 + 1] = tmpColor.g;
          baseColors[idx * 3 + 2] = tmpColor.b;
          idx++;
        }
      }

      sectionRanges[sec.code] = { start, count: idx - start };
    }

    return { totalCount, matrices, baseColors, sectionRanges };
  }, [sections]);

  useLayoutEffect(() => {
    const mesh = allSeatsMeshRef.current;
    if (!mesh || !stadiumSeatsData) return;

    const mat = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let i = 0; i < stadiumSeatsData.totalCount; i++) {
      mat.fromArray(stadiumSeatsData.matrices, i * 16);
      mesh.setMatrixAt(i, mat);
      col.setRGB(
        stadiumSeatsData.baseColors[i * 3],
        stadiumSeatsData.baseColors[i * 3 + 1],
        stadiumSeatsData.baseColors[i * 3 + 2]
      );
      mesh.setColorAt(i, col);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (mesh.material && !Array.isArray(mesh.material)) {
      mesh.material.needsUpdate = true;
    }
  }, [stadiumSeatsData]);

  useLayoutEffect(() => {
    const mesh = allSeatsMeshRef.current;
    if (!mesh || !stadiumSeatsData) return;

    const col = new THREE.Color();
    const mat = new THREE.Matrix4();
    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);

    for (const sec of sections) {
      const range = stadiumSeatsData.sectionRanges[sec.code];
      if (!range) continue;
      const isHoveredAerial = viewMode === 'aerial' && hoveredSectionCode === sec.code;
      const isActiveZoomed =
        (viewMode === 'section' || viewMode === 'seat') && activeSection?.code === sec.code;

      for (let i = range.start; i < range.start + range.count; i++) {
        if (isActiveZoomed) {
          mesh.setMatrixAt(i, zeroMat);
        } else {
          mat.fromArray(stadiumSeatsData.matrices, i * 16);
          mesh.setMatrixAt(i, mat);
        }

        col.setRGB(
          stadiumSeatsData.baseColors[i * 3],
          stadiumSeatsData.baseColors[i * 3 + 1],
          stadiumSeatsData.baseColors[i * 3 + 2]
        );
        if (isHoveredAerial) {
          col.lerp(HOVER_STAND_TINT, 0.58);
        }
        mesh.setColorAt(i, col);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (mesh.material && !Array.isArray(mesh.material)) {
      mesh.material.needsUpdate = true;
    }
  }, [sections, stadiumSeatsData, viewMode, hoveredSectionCode, activeSection]);

  // 3. Dedicated Interactive InstancedMesh for Active Section (Bucket seats for seated stands, flat step pads for C/D Lower cement steps!)
  const activeIsCementSteps = activeSection ? CEMENT_STEP_SECTIONS.has(activeSection.code) : false;

  const activeSeatPositions = useMemo(() => {
    if (!activeSection || sectionSeats.length === 0) return [];
    const bays = activeSection.baysCount || 6;
    const isCement = CEMENT_STEP_SECTIONS.has(activeSection.code);
    const g = activeSection.geometry;
    const stepRise = (g.elevationTop - g.elevationBase) / g.rowsCount;

    return sectionSeats.map((seat) => {
      const { position, angle } = getSeatWorldPosition(
        g,
        seat.rowIndex,
        seat.seatNumber,
        bays
      );
      if (isCement) {
        // Sit flush on top of the physical concrete cement step tread
        position.y = g.elevationBase + (seat.rowIndex + 1) * stepRise + 0.01;
      }
      return { seat, position, rotY: -angle - Math.PI / 2 };
    });
  }, [activeSection, sectionSeats]);

  const selectedSet = useMemo(() => new Set(selectedSeatIds), [selectedSeatIds]);

  useLayoutEffect(() => {
    const mesh = activeSeatsMeshRef.current;
    if (!mesh || activeSeatPositions.length === 0) return;

    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    activeSeatPositions.forEach(({ seat, position, rotY }, idx) => {
      const isSittingHere = viewMode === 'seat' && previewSeat?.id === seat.id;
      if (isSittingHere) {
        dummy.scale.set(0, 0, 0);
      } else {
        dummy.position.copy(position);
        dummy.rotation.set(0, rotY, 0);
        const pop =
          selectedSet.has(seat.id) || hoveredSeat?.id === seat.id ? 1.18 : 1.04;
        dummy.scale.set(pop, pop, pop);
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);

      const isSold = seat.status === 'SOLD' || seat.status === 'HELD';
      const inFocusedBay = !focusedBay || seat.bayNumber === focusedBay;

      if (isSold) {
        col.copy(activeIsCementSteps ? SOLD_CEMENT_COLOR : SOLD_COLOR);
      } else if (selectedSet.has(seat.id)) {
        col.copy(SELECTED_COLOR);
      } else if (hoveredSeat?.id === seat.id || previewSeat?.id === seat.id) {
        col.copy(HOVER_SEAT_COLOR);
      } else {
        col.copy(inFocusedBay ? AVAIL_COLOR : AVAIL_DIM_COLOR);
      }
      mesh.setColorAt(idx, col);
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (mesh.material && !Array.isArray(mesh.material)) {
      mesh.material.needsUpdate = true;
    }
  }, [
    activeSeatPositions,
    activeIsCementSteps,
    selectedSet,
    hoveredSeat,
    previewSeat,
    viewMode,
    focusedBay,
  ]);

  const hoveredSeatPos = useMemo(() => {
    if (!hoveredSeat || !activeSection) return null;
    const found = activeSeatPositions.find((p) => p.seat.id === hoveredSeat.id);
    return found ? found.position : null;
  }, [hoveredSeat, activeSection, activeSeatPositions]);

  return (
    <group>
      {/* ===================== 15 OFFICIAL CONCRETE BOWLS & REAL CEMENT STEPS (C LOWER / D LOWER) ===================== */}
      {sectionBowls.map(
        ({ sec, isCementSteps, bowlGeo, cementStepGeos, crushRailGeos, badgePos }) => {
          const isHovered = hoveredSectionCode === sec.code;
          const handleHover = (e: { stopPropagation: () => void }) => {
            if (viewMode !== 'aerial') return;
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
            onHoverSection(sec.code);
          };
          const handleOut = (e: { stopPropagation: () => void }) => {
            if (viewMode !== 'aerial') return;
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            onHoverSection(null);
          };
          const handleClick = (e: { stopPropagation: () => void }) => {
            if (viewMode !== 'aerial') return;
            e.stopPropagation();
            document.body.style.cursor = 'auto';
            onSelectSection(sec);
          };

          return (
            <group key={sec.code}>
              {isCementSteps ? (
                /* C Lower & D Lower: Solid Concrete Backing Ramp + Physical Poured Cement Steps (Zero Transparency!) */
                <group>
                  {/* Solid continuous concrete structural ramp slab underneath all steps so zero gaps/transparency ever show */}
                  <mesh
                    geometry={bowlGeo}
                    receiveShadow
                    castShadow
                    onPointerOver={handleHover}
                    onPointerOut={handleOut}
                    onClick={handleClick}
                  >
                    <meshStandardMaterial
                      map={cementStepsTex}
                      color={isHovered && viewMode === 'aerial' ? '#dce4b5' : '#8d959e'}
                      emissive={isHovered && viewMode === 'aerial' ? '#eaff3b' : '#000000'}
                      emissiveIntensity={isHovered && viewMode === 'aerial' ? 0.22 : 0}
                      roughness={0.94}
                      metalness={0.02}
                      side={THREE.DoubleSide}
                    />
                  </mesh>

                  {cementStepGeos.map((stepGeo, rIdx) => (
                    <mesh
                      key={`${sec.code}-cstep-${rIdx}`}
                      geometry={stepGeo}
                      receiveShadow
                      castShadow
                      onPointerOver={handleHover}
                      onPointerOut={handleOut}
                      onClick={handleClick}
                    >
                      <meshStandardMaterial
                        map={cementStepsTex}
                        color={
                          isHovered && viewMode === 'aerial'
                            ? '#e5ecbc'
                            : rIdx % 2 === 0
                            ? '#b4bbc2'
                            : '#a1a8b0'
                        }
                        emissive={isHovered && viewMode === 'aerial' ? '#eaff3b' : '#000000'}
                        emissiveIntensity={isHovered && viewMode === 'aerial' ? 0.25 : 0}
                        roughness={0.93}
                        metalness={0.02}
                        side={THREE.DoubleSide}
                      />
                    </mesh>
                  ))}
                  {/* Galvanized Steel Crowd Crush-Barrier Rails on Concrete Terrace */}
                  {crushRailGeos.map((railGeo, railIdx) => (
                    <mesh key={`${sec.code}-rail-${railIdx}`} geometry={railGeo}>
                      <meshStandardMaterial
                        color="#cbd5e1"
                        metalness={0.72}
                        roughness={0.34}
                        side={THREE.DoubleSide}
                      />
                    </mesh>
                  ))}
                </group>
              ) : (
                /* Standard Seated Stands: Stepped Concrete Terrace Base */
                <mesh
                  geometry={bowlGeo}
                  receiveShadow
                  castShadow
                  onPointerOver={handleHover}
                  onPointerOut={handleOut}
                  onClick={handleClick}
                >
                  <meshStandardMaterial
                    map={concreteDeckTex}
                    color={isHovered && viewMode === 'aerial' ? '#94a3b8' : '#68707a'}
                    emissive={isHovered && viewMode === 'aerial' ? '#eaff3b' : '#000000'}
                    emissiveIntensity={isHovered && viewMode === 'aerial' ? 0.22 : 0}
                    roughness={0.9}
                    side={THREE.DoubleSide}
                  />
                </mesh>
              )}

              {/* Floating Aerial Callout Pin */}
              {viewMode === 'aerial' && isHovered && (
                <Html
                  position={[badgePos.x, badgePos.y, badgePos.z]}
                  center
                  distanceFactor={125}
                  style={{ pointerEvents: 'none' }}
                >
                  <div className="flex flex-col items-center select-none">
                    <div className="px-3 py-1 rounded-full bg-slate-950/92 border border-[#eaff3b]/85 shadow-[0_0_20px_rgba(234,255,59,0.35)] flex items-center gap-2 whitespace-nowrap">
                      <span className="font-display font-bold text-sm text-[#eaff3b]">
                        {sec.displayNumber}
                      </span>
                      <span className="text-[11px] font-semibold text-white">
                        {sec.name}
                      </span>
                      <span className="text-[10px] text-emerald-400 font-semibold">
                        {sec.availableSeats.toLocaleString()} open
                      </span>
                    </div>
                    <div className="w-[1.5px] h-5 bg-gradient-to-b from-[#eaff3b] to-transparent" />
                  </div>
                </Html>
              )}
            </group>
          );
        }
      )}

      {/* ===================== INSTANCED 3D BUCKET SEATS FOR ALL SEATED STANDS (EXCLUDING C/D LOWER CEMENT STEPS) ===================== */}
      {stadiumSeatsData && (
        <instancedMesh
          ref={allSeatsMeshRef}
          args={[seatGeo, undefined, stadiumSeatsData.totalCount]}
          frustumCulled={false}
          raycast={() => null}
        >
          <meshStandardMaterial color="#ffffff" roughness={0.52} metalness={0.05} />
        </instancedMesh>
      )}

      {/* ===================== INTERACTIVE ACTIVE SECTION (CHAIRS FOR SEATED STANDS / FLAT STEP PADS FOR C/D LOWER) ===================== */}
      {activeSection &&
        (viewMode === 'section' || viewMode === 'seat') &&
        activeSeatPositions.length > 0 && (
          <instancedMesh
            key={`${activeSection.code}-${activeSeatPositions.length}-${activeIsCementSteps ? 'cement' : 'chair'}`}
            ref={activeSeatsMeshRef}
            args={[
              activeIsCementSteps ? cementSpotGeo : seatGeo,
              undefined,
              activeSeatPositions.length,
            ]}
            frustumCulled={false}
            onPointerMove={(e) => {
              if (viewMode !== 'section') return;
              e.stopPropagation();
              if (e.instanceId === undefined) return;
              const item = activeSeatPositions[e.instanceId];
              if (!item) return;
              const isSold =
                item.seat.status === 'SOLD' || item.seat.status === 'HELD';
              document.body.style.cursor = isSold ? 'not-allowed' : 'pointer';
              if (hoveredSeat?.id !== item.seat.id) {
                onHoverSeat(item.seat);
              }
            }}
            onPointerOut={(e) => {
              if (viewMode !== 'section') return;
              e.stopPropagation();
              document.body.style.cursor = 'auto';
              onHoverSeat(null);
            }}
            onClick={(e) => {
              if (viewMode !== 'section') return;
              e.stopPropagation();
              if (e.instanceId === undefined) return;
              const item = activeSeatPositions[e.instanceId];
              if (item && item.seat.status !== 'SOLD' && item.seat.status !== 'HELD') {
                onClickSeat(item.seat);
              }
            }}
            onDoubleClick={(e) => {
              if (viewMode !== 'section') return;
              e.stopPropagation();
              if (e.instanceId === undefined) return;
              const item = activeSeatPositions[e.instanceId];
              if (item && item.seat.status !== 'SOLD' && item.seat.status !== 'HELD') {
                onDoubleClickSeat(item.seat);
              }
            }}
          >
            <meshStandardMaterial
              color="#ffffff"
              roughness={activeIsCementSteps ? 0.78 : 0.48}
              metalness={activeIsCementSteps ? 0.04 : 0.06}
            />
          </instancedMesh>
        )}

      {/* Floating Individual Seat / Cement Step Tooltip */}
      {viewMode === 'section' && hoveredSeat && hoveredSeatPos && (
        <Html
          position={[hoveredSeatPos.x, hoveredSeatPos.y + 0.85, hoveredSeatPos.z]}
          center
          style={{ pointerEvents: 'none' }}
        >
          <div className="px-2.5 py-1 rounded-lg bg-slate-950/95 border border-white/25 text-[11px] whitespace-nowrap shadow-2xl">
            {hoveredSeat.bayLabel && (
              <span className="text-slate-300 font-semibold mr-1.5">
                {hoveredSeat.bayLabel} ·
              </span>
            )}
            <span className="font-bold text-[#eaff3b]">
              {activeIsCementSteps
                ? `Cement Step ${hoveredSeat.rowLabel} · Spot ${hoveredSeat.seatNumber}`
                : `Row ${hoveredSeat.rowLabel} · Seat ${hoveredSeat.seatNumber}`}
            </span>
            <span className="mx-1.5 text-slate-500">|</span>
            {hoveredSeat.status === 'SOLD' || hoveredSeat.status === 'HELD' ? (
              <span className="text-rose-400 font-medium">Sold</span>
            ) : (
              <span className="text-emerald-300 font-semibold">
                LKR {hoveredSeat.priceLkr.toLocaleString()}
              </span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
