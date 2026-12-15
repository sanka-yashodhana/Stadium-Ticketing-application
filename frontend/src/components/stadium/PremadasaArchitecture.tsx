'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';
import { createCurvedTierGeometry, ovalPoint } from './stadiumMath';
import {
  createCorrugatedRoofMaps,
  createFloodlightGlowTexture,
  createPavilionFacadeMaps,
  createStadiumFacadeMaps,
} from './pbrTextures';
import { LightingTheme } from '@/types';

const DEG = Math.PI / 180;

/**
 * Exact Y-axis rotation so an object's local +Z axis points INWARD toward the cricket pitch (0, 0, 0).
 */
function faceInwardY(pos: THREE.Vector3): number {
  return Math.atan2(-pos.x, -pos.z);
}

interface PremadasaArchitectureProps {
  lighting: LightingTheme;
  matchTitle: string;
  matchSubtitle: string;
  homeCode: string;
  awayCode: string;
}

// 6 Iconic Slender Steel Floodlight Towers around R. Premadasa Stadium
const FLOODLIGHT_ANGLES = [
  40 * DEG,  // Block C / East-North-East
  99 * DEG,  // Block D / Foreground near Scoreboard
  154 * DEG, // South-West corner
  208 * DEG, // Block B / West
  248 * DEG, // Grand Stand / Block B junction
  342 * DEG, // Block A / North-East junction
];

// Curved Cantilevered Space-Frame Roofs matching Official Stand Blocks
const CURVED_ROOF_ARCS = [
  { start: 297 * DEG, end: 345 * DEG, rIn: 48.0, rOut: 64.6, yIn: 19.6, yOut: 17.2 }, // Block A + Corporate Boxes A1-A23
  { start: 347 * DEG, end: 389 * DEG, rIn: 49.0, rOut: 63.8, yIn: 18.8, yOut: 16.5 }, // North Stand (A/C)
  { start: 31 * DEG, end: 85 * DEG, rIn: 47.8, rOut: 64.8, yIn: 19.6, yOut: 16.8 },   // Block C (Gate 6 & 7)
  { start: 94 * DEG, end: 146 * DEG, rIn: 47.8, rOut: 64.8, yIn: 19.6, yOut: 16.8 },  // Block D (Gate 5)
  { start: 148 * DEG, end: 200 * DEG, rIn: 48.8, rOut: 63.8, yIn: 18.8, yOut: 16.5 }, // South Stand (Gate 4)
  { start: 202 * DEG, end: 247 * DEG, rIn: 47.8, rOut: 64.8, yIn: 19.6, yOut: 16.8 }, // Block B (Gate 3)
];

// Exterior Aqua-Blue Concrete Colonnade Arcs
const OUTER_SHELL_ARCS = [
  { start: 297 * DEG, end: 345 * DEG },
  { start: 347 * DEG, end: 389 * DEG },
  { start: 31 * DEG, end: 85 * DEG },
  { start: 94 * DEG, end: 146 * DEG },
  { start: 148 * DEG, end: 200 * DEG },
  { start: 202 * DEG, end: 247 * DEG },
];

export function PremadasaArchitecture({
  lighting,
  matchTitle,
  matchSubtitle,
  homeCode,
  awayCode,
}: PremadasaArchitectureProps) {
  const isNight = lighting === 'night';

  const roofMaps = useMemo(() => createCorrugatedRoofMaps(), []);
  const facadeMaps = useMemo(() => createStadiumFacadeMaps(), []);
  const pavilionMaps = useMemo(() => createPavilionFacadeMaps(), []);
  const glowTex = useMemo(() => createFloodlightGlowTexture(), []);

  // Curved corrugated outer roofs
  const roofGeos = useMemo(
    () =>
      CURVED_ROOF_ARCS.map((arc) =>
        createCurvedTierGeometry(
          arc.start,
          arc.end,
          arc.rIn,
          arc.rOut,
          arc.yIn,
          arc.yOut,
          0.36,
          30
        )
      ),
    []
  );

  // Underside 3D White Tubular Steel Space-Frame Truss Webs
  const spaceFrameGeos = useMemo(
    () =>
      CURVED_ROOF_ARCS.map((arc) =>
        createCurvedTierGeometry(
          arc.start + 0.005,
          arc.end - 0.005,
          arc.rIn + 0.2,
          arc.rOut - 0.5,
          arc.yIn - 0.2,
          arc.yOut - 0.2,
          1.25,
          22
        )
      ),
    []
  );

  // Outer multi-story R. Premadasa Aqua-Blue Concrete Colonnade Shells
  const shellGeos = useMemo(
    () =>
      OUTER_SHELL_ARCS.map((arc) =>
        createCurvedTierGeometry(
          arc.start,
          arc.end,
          60.6,
          63.4,
          15.6,
          15.6,
          15.6,
          28
        )
      ),
    []
  );

  // Mid-Tier Cantilevered Advertising Fascia Balconies between Lower & Upper Tiers
  const midFasciaGeos = useMemo(
    () =>
      OUTER_SHELL_ARCS.map((arc) =>
        createCurvedTierGeometry(
          arc.start + 0.01,
          arc.end - 0.01,
          49.8,
          50.7,
          8.3,
          8.3,
          1.15,
          26
        )
      ),
    []
  );

  // Block A A/C Corporate Boxes A1-A23 Glass Enclosure (Gate 1, 298..344 deg)
  const corpBoxGlassGeo = useMemo(
    () =>
      createCurvedTierGeometry(
        298 * DEG,
        344 * DEG,
        59.4,
        62.4,
        17.3,
        17.3,
        2.6,
        23
      ),
    []
  );

  // North Stand (A/C) Enclosed Glass Lounge Band (Gate 8, 348..388 deg)
  const northAcGlassGeo = useMemo(
    () =>
      createCurvedTierGeometry(
        348 * DEG,
        388 * DEG,
        50.6,
        52.4,
        8.6,
        8.6,
        2.0,
        18
      ),
    []
  );

  // Mid-Tier Sponsor Ribbon Texture
  const fasciaRibbonTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 1024, 96);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 1024, 14);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 82, 1024, 14);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('R. PREMADASA STADIUM  •  COLOMBO  •  SRI LANKA CRICKET  •  35,000', 22, 48);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Grand Stand Front Roof Fascia Signage
  const grandStandBannerTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 1024, 0);
    g.addColorStop(0, '#1e1b4b');
    g.addColorStop(0.5, '#1d4ed8');
    g.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 96);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 1024, 7);
    ctx.fillRect(0, 89, 1024, 7);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('R. PREMADASA INTERNATIONAL CRICKET STADIUM  ·  GRAND STAND', 512, 48);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Giant Digital LED Scoreboard Texture
  const scoreboardTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 420;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createLinearGradient(0, 0, 768, 420);
    grad.addColorStop(0, '#07112b');
    grad.addColorStop(0.5, '#0f2557');
    grad.addColorStop(1, '#081228');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 768, 420);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 0, 768, 52);
    ctx.fillStyle = '#07112b';
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('R. PREMADASA INTERNATIONAL STADIUM · 35,000 CAPACITY', 384, 34);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText(`${homeCode}   vs   ${awayCode}`, 384, 185);

    ctx.fillStyle = '#eaff3b';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText(matchTitle.toUpperCase(), 384, 255);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(matchSubtitle, 384, 305);

    ctx.fillStyle = '#10b981';
    ctx.fillRect(224, 342, 320, 46);
    ctx.fillStyle = '#052e16';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('● GATE 1–8 TICKETING LIVE', 384, 372);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [matchTitle, matchSubtitle, homeCode, awayCode]);

  // Floodlight Lamp Grid Texture (10x7 LED Reflector Array)
  const lampBankTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, 512, 384);

    const cols = 10;
    const rows = 7;
    const cw = 512 / cols;
    const rh = 384 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, r * rh, 512, 6);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(c * cw + 6, r * rh + 10, cw - 12, rh - 16);
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(c * cw + 10, r * rh + 14, cw - 20, rh - 24);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  // Grand Stand Pavilion anchored at outer back edge (r=62.2, 272 deg) facing INWARD (+Z toward pitch!)
  const gsAngle = 272 * DEG;
  const gsPos = ovalPoint(62.2, gsAngle, 0);
  const gsRotY = faceInwardY(gsPos);

  // Giant Digital LED Scoreboard in official gap between Block D & Block C (89.5 deg) facing INWARD (+Z toward pitch!)
  const sbAngle = 89.5 * DEG;
  const sbPos = ovalPoint(56.5, sbAngle, 0);
  const sbRotY = faceInwardY(sbPos);

  return (
    <group>
      {/* ===================== GRAND STAND PAVILION & TOP LEVEL (Gate 2 — FACING INWARD TOWARD PITCH!) ===================== */}
      <group position={[gsPos.x, 0, gsPos.z]} rotation={[0, gsRotY, 0]}>
        {/* Rear architectural concrete backing core (cleanly BEHIND GS-TOP seats at z = -2.2) */}
        <mesh position={[0, 11.4, -2.2]} castShadow receiveShadow>
          <boxGeometry args={[46.5, 22.8, 4.4]} />
          <meshStandardMaterial
            map={facadeMaps.map}
            bumpMap={facadeMaps.bumpMap}
            bumpScale={0.22}
            color="#d8dce2"
            roughness={0.78}
          />
        </mesh>

        {/* Flanking Vertical Grey-White Concrete Stair/Lift Core Towers framing Left & Right of Grand Stand */}
        {[-23.6, 23.6].map((dx, idx) => (
          <group key={idx} position={[dx, 12.6, 4.8]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[3.2, 25.2, 16.4]} />
              <meshStandardMaterial color="#cfd5dc" roughness={0.74} />
            </mesh>
            {/* Open architectural stairwell ventilation slots on inner/front face */}
            {[4.5, 9.2, 13.9, 18.6].map((sy, sIdx) => (
              <mesh key={sIdx} position={[0, sy - 12.6, 8.22]}>
                <boxGeometry args={[2.0, 2.5, 0.25]} />
                <meshStandardMaterial color="#1f2937" roughness={0.85} />
              </mesh>
            ))}
          </group>
        ))}

        {/* 2 Horizontal Floors of Green-Tinted A/C VIP, Players & Media Glass Boxes (y=7.1..13.1, cleanly between GS-LOWER & GS-TOP!) */}
        {[7.1, 10.1, 13.1].map((slabY, idx) => (
          <mesh key={`slab-${idx}`} position={[0, slabY, 6.2]} castShadow receiveShadow>
            <boxGeometry args={[44.4, 0.52, 11.2]} />
            <meshStandardMaterial color="#eef2f6" roughness={0.55} />
          </mesh>
        ))}
        {/* Reflective Tinted VIP / Hospitality Glass Curtain Wall facing inward into the ground */}
        <mesh position={[0, 10.1, 11.45]}>
          <boxGeometry args={[43.6, 5.65, 0.35]} />
          <meshStandardMaterial
            map={pavilionMaps.map}
            emissiveMap={pavilionMaps.emissiveMap}
            color="#115e59"
            emissive="#fbbf24"
            emissiveIntensity={isNight ? 0.6 : 0.1}
            roughness={0.14}
            metalness={0.82}
          />
        </mesh>
        {/* Front glass balcony safety parapet along GS-TOP leading lip */}
        <mesh position={[0, 13.75, 11.4]}>
          <boxGeometry args={[43.8, 0.78, 0.18]} />
          <meshStandardMaterial
            color="#38bdf8"
            transparent
            opacity={0.45}
            roughness={0.2}
            metalness={0.7}
          />
        </mesh>

        {/* Rear Open Structural Columns Rising Behind Grand Stand Top Level up to Roof */}
        {[-19, -12.6, -6.3, 0, 6.3, 12.6, 19].map((cx, cIdx) => (
          <mesh key={cIdx} position={[cx, 23.0, -0.3]} castShadow>
            <boxGeometry args={[0.85, 4.6, 0.95]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.62} />
          </mesh>
        ))}

        {/* Cantilevered 3D White Steel Space-Frame Truss Roof Over Grand Stand Top Level (Tilts upward cleanly toward pitch!) */}
        <group position={[0, 25.4, 5.8]} rotation={[-0.075, 0, 0]}>
          {/* Top corrugated metal roof deck */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[50.4, 0.36, 17.8]} />
            <meshStandardMaterial
              map={roofMaps.map}
              bumpMap={roofMaps.bumpMap}
              bumpScale={0.25}
              color="#dce2e9"
              roughness={0.38}
              metalness={0.48}
            />
          </mesh>
          {/* Underside 3D White Steel Space-Frame Truss Grid */}
          <mesh position={[0, -0.72, 0]}>
            <boxGeometry args={[49.4, 1.1, 17.0, 18, 1, 7]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.55} roughness={0.35} wireframe />
          </mesh>
          {/* Glowing Front Roof Fascia Signboard facing inward into the cricket oval */}
          <mesh position={[0, -0.35, 8.98]}>
            <boxGeometry args={[50.4, 1.15, 0.22]} />
            <meshStandardMaterial
              map={grandStandBannerTex}
              emissiveMap={grandStandBannerTex}
              emissive="#ffffff"
              emissiveIntensity={isNight ? 0.72 : 0.16}
            />
          </mesh>
        </group>
      </group>

      {/* ===================== BLOCK A A/C CORPORATE BOXES A1–A23 GLASS SUITES (Gate 1) ===================== */}
      <mesh geometry={corpBoxGlassGeo}>
        <meshStandardMaterial
          map={pavilionMaps.map}
          emissiveMap={pavilionMaps.emissiveMap}
          color="#0f766e"
          emissive="#fde68a"
          emissiveIntensity={isNight ? 0.65 : 0.12}
          roughness={0.16}
          metalness={0.78}
        />
      </mesh>

      {/* ===================== NORTH STAND (A/C) GLASS LOUNGE ENCLOSURE (Gate 8) ===================== */}
      <mesh geometry={northAcGlassGeo}>
        <meshStandardMaterial
          map={pavilionMaps.map}
          emissiveMap={pavilionMaps.emissiveMap}
          color="#1e293b"
          emissive="#fbbf24"
          emissiveIntensity={isNight ? 0.5 : 0.08}
          roughness={0.18}
          metalness={0.75}
        />
      </mesh>

      {/* ===================== CURVED CORRUGATED ROOFS + 3D WHITE STEEL SPACE-FRAME TRUSSES ===================== */}
      {roofGeos.map((geo, idx) => (
        <mesh key={`roof-${idx}`} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial
            map={roofMaps.map}
            bumpMap={roofMaps.bumpMap}
            bumpScale={0.28}
            color={isNight ? '#9aa5b4' : '#aeb6c0'}
            roughness={0.42}
            metalness={0.46}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      {spaceFrameGeos.map((geo, idx) => (
        <mesh key={`truss-${idx}`} geometry={geo}>
          <meshStandardMaterial
            color={isNight ? '#cbd5e1' : '#f1f5f9'}
            metalness={0.5}
            roughness={0.35}
            wireframe
          />
        </mesh>
      ))}

      {/* Rear Upper-Tier Roof Support Columns + Sky-Blue Lower-Tier Concrete Pillars */}
      {Array.from({ length: 54 }).map((_, i) => {
        const deg = (i * 360) / 54;
        if ((deg > 247 && deg < 297) || (deg > 84.5 && deg < 94.5)) {
          return null;
        }
        const a = deg * DEG;
        const pRear = ovalPoint(61.8, a, 16.4);
        const pBlueCol = ovalPoint(50.6, a, 4.4);
        return (
          <group key={`pillars-${i}`}>
            <mesh position={[pRear.x, pRear.y, pRear.z]} rotation={[0, faceInwardY(pRear), 0]}>
              <boxGeometry args={[0.55, 3.2, 0.75]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.65} />
            </mesh>
            <mesh position={[pBlueCol.x, pBlueCol.y, pBlueCol.z]}>
              <cylinderGeometry args={[0.32, 0.34, 7.6, 10]} />
              <meshStandardMaterial color="#3898d4" roughness={0.55} />
            </mesh>
          </group>
        );
      })}

      {/* ===================== MID-TIER ADVERTISING FASCIA BALCONY RIBBON ===================== */}
      {midFasciaGeos.map((geo, idx) => (
        <mesh key={`fascia-${idx}`} geometry={geo}>
          <meshStandardMaterial
            map={fasciaRibbonTex}
            emissiveMap={fasciaRibbonTex}
            emissive="#ffffff"
            emissiveIntensity={isNight ? 0.45 : 0.08}
            roughness={0.45}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* ===================== AQUA-BLUE & CONCRETE MULTI-STORY EXTERIOR COLONNADE ===================== */}
      {shellGeos.map((geo, idx) => (
        <mesh key={`shell-${idx}`} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial
            map={facadeMaps.map}
            bumpMap={facadeMaps.bumpMap}
            bumpScale={0.35}
            emissiveMap={facadeMaps.emissiveMap}
            emissive="#fbbf24"
            emissiveIntensity={isNight ? 0.52 : 0.02}
            roughness={0.82}
            metalness={0.06}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}

      {/* ===================== GIANT DIGITAL LED SCOREBOARD (Between Block D & Block C — FACING INWARD!) ===================== */}
      <group position={[sbPos.x, 0, sbPos.z]} rotation={[0, sbRotY, 0]}>
        {[-5.4, 5.4].map((dx, idx) => (
          <mesh key={idx} position={[dx, 7.5, 0]} castShadow>
            <boxGeometry args={[1.2, 15.0, 1.4]} />
            <meshStandardMaterial color="#374151" metalness={0.55} roughness={0.45} />
          </mesh>
        ))}
        <mesh position={[0, 14.8, 0]} castShadow>
          <boxGeometry args={[16.8, 9.8, 1.7]} />
          <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.4} />
        </mesh>
        {/* LED Display Face cleanly on +Z facing INWARD into the oval! */}
        <mesh position={[0, 14.8, 0.9]}>
          <planeGeometry args={[15.6, 8.6]} />
          <meshStandardMaterial
            map={scoreboardTex}
            emissiveMap={scoreboardTex}
            emissive="#ffffff"
            emissiveIntensity={isNight ? 0.98 : 0.48}
            roughness={0.22}
          />
        </mesh>
      </group>

      {/* ===================== 6 SLENDER STEEL FLOODLIGHT TOWERS — ALL FACING INWARD INTO THE GROUND! ===================== */}
      {FLOODLIGHT_ANGLES.map((angle, idx) => {
        const basePos = ovalPoint(65.8, angle, 0);
        // Exact inward facing rotation: local +Z aims directly at (0, 0, 0) center of cricket pitch!
        const rotY = faceInwardY(basePos);
        return (
          <group key={`tower-${idx}`} position={[basePos.x, 0, basePos.z]} rotation={[0, rotY, 0]}>
            {/* Concrete foundation pier */}
            <mesh position={[0, 2.2, 0]} castShadow>
              <boxGeometry args={[2.4, 4.4, 2.4]} />
              <meshStandardMaterial color="#6598b3" roughness={0.8} />
            </mesh>
            {/* Slender pale-blue/silver steel pylon mast */}
            <mesh position={[0, 25.0, 0]} castShadow>
              <cylinderGeometry args={[0.42, 0.88, 44, 10]} />
              <meshStandardMaterial color="#9cc0d6" metalness={0.58} roughness={0.36} />
            </mesh>
            {/* Floodlight Head tilted DOWN (+0.38 rad around X) and facing INWARD (+Z) onto the cricket pitch! */}
            <group position={[0, 47.6, 0.9]} rotation={[0.38, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[7.4, 6.4, 0.95]} />
                <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.35} />
              </mesh>
              {/* Rear metal shroud cap */}
              <mesh position={[0, 0, -0.52]}>
                <boxGeometry args={[7.2, 6.2, 0.14]} />
                <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.45} />
              </mesh>
              {/* Luminous 10x7 LED Floodlight Array facing INTO the ground */}
              <mesh position={[0, 0, 0.52]}>
                <planeGeometry args={[6.8, 5.8]} />
                <meshStandardMaterial
                  map={lampBankTex}
                  emissiveMap={lampBankTex}
                  emissive="#fff7dc"
                  emissiveIntensity={isNight ? 2.6 : 0.65}
                  roughness={0.25}
                />
              </mesh>
              {/* Soft Optical Glow Halo + Volumetric Night Beam Cone aimed inside stadium */}
              {isNight && (
                <>
                  <sprite position={[0, 0, 2.2]} scale={[22, 19, 1]}>
                    <spriteMaterial
                      map={glowTex}
                      color="#fff4d2"
                      transparent
                      opacity={0.62}
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </sprite>
                  <mesh position={[0, 0, 22]} rotation={[Math.PI / 2, 0, 0]}>
                    <coneGeometry args={[14, 42, 16, 1, true]} />
                    <meshBasicMaterial
                      color="#fff8d6"
                      transparent
                      opacity={0.055}
                      side={THREE.DoubleSide}
                      depthWrite={false}
                      blending={THREE.AdditiveBlending}
                    />
                  </mesh>
                </>
              )}
              {/* Stadium Illumination shining into the oval */}
              <pointLight
                position={[0, -3, 8]}
                color={isNight ? '#fff8e1' : '#ffe4b5'}
                intensity={isNight ? 380 : 60}
                distance={185}
                decay={1.45}
              />
            </group>
          </group>
        );
      })}
    </group>
  );
}
