'use client';

import React, { Suspense } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { Sky, Stars } from '@react-three/drei';
import {
  CameraViewMode,
  LightingTheme,
  MatchInfo,
  SeatInfo,
  StadiumSection,
} from '@/types';
import { CricketGround } from './CricketGround';
import { PremadasaArchitecture } from './PremadasaArchitecture';
import { ColomboEnvironment } from './ColomboEnvironment';
import { InteractiveSectionsAndSeats } from './InteractiveSectionsAndSeats';
import { CameraRig } from './CameraRig';

interface StadiumCanvasProps {
  match: MatchInfo | null;
  sections: StadiumSection[];
  lighting: LightingTheme;
  viewMode: CameraViewMode;
  hoveredSectionCode: string | null;
  activeSection: StadiumSection | null;
  focusedBay: number | null;
  sectionSeats: SeatInfo[];
  selectedSeatIds: number[];
  previewSeat: SeatInfo | null;
  hoveredSeat: SeatInfo | null;
  resetCounter: number;
  onHoverSection: (code: string | null) => void;
  onSelectSection: (section: StadiumSection) => void;
  onHoverSeat: (seat: SeatInfo | null) => void;
  onClickSeat: (seat: SeatInfo) => void;
  onDoubleClickSeat: (seat: SeatInfo) => void;
}

export function StadiumCanvas({
  match,
  sections,
  lighting,
  viewMode,
  hoveredSectionCode,
  activeSection,
  focusedBay,
  sectionSeats,
  selectedSeatIds,
  previewSeat,
  hoveredSeat,
  resetCounter,
  onHoverSection,
  onSelectSection,
  onHoverSeat,
  onClickSeat,
  onDoubleClickSeat,
}: StadiumCanvasProps) {
  const isNight = lighting === 'night';
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;

  return (
    <div className="fixed inset-0 w-full h-[100dvh] bg-[#060911] touch-none">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{
          position: isMobile ? [28, 82, 134] : [22, 66, 110],
          fov: isMobile ? 52 : 45,
          near: 0.25,
          far: 900,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isNight ? 1.05 : 1.06,
        }}
      >
        <color attach="background" args={[isNight ? '#060a14' : '#d8b796']} />
        <fog attach="fog" args={[isNight ? '#060a14' : '#deb892', 195, 420]} />

        {/* Golden Sunset Sky (matching Image 2!) vs Deep Colombo Night Match Sky (Image 3!) */}
        {isNight ? (
          <Stars radius={260} depth={70} count={1200} factor={2.8} saturation={0.15} fade speed={0.4} />
        ) : (
          <Sky
            distance={450000}
            sunPosition={[-35, 14, -220]}
            inclination={0.49}
            azimuth={0.25}
            rayleigh={2.8}
            turbidity={8.8}
          />
        )}

        {/* Balanced Photographic Sunlight / Night Floodlight Atmosphere (with clean under-roof seat bounce light) */}
        <ambientLight
          intensity={isNight ? 0.58 : 0.82}
          color={isNight ? '#a3b8d6' : '#fff1df'}
        />
        <hemisphereLight
          args={[
            isNight ? '#425b85' : '#ffefd9',
            isNight ? '#243248' : '#7a7568',
            isNight ? 0.65 : 0.86,
          ]}
        />

        {/* Primary Golden-Hour Sun / Moonlight Directional Key Light */}
        <directionalLight
          position={isNight ? [-70, 125, 65] : [135, 62, -145]}
          intensity={isNight ? 0.78 : 2.3}
          color={isNight ? '#c8daf5' : '#ffd8a4'}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.0004}
          shadow-camera-far={380}
          shadow-camera-left={-115}
          shadow-camera-right={115}
          shadow-camera-top={115}
          shadow-camera-bottom={-115}
        />

        {/* Soft Cool Sky Fill */}
        <directionalLight
          position={[-110, 65, 110]}
          intensity={isNight ? 0.25 : 0.52}
          color={isNight ? '#4f6d9a' : '#bdd7f2'}
        />

        {/* Overhead Bowl Fill Light */}
        <pointLight
          position={[0, 62, 0]}
          color={isNight ? '#fff8e7' : '#fff7ed'}
          intensity={isNight ? 240 : 40}
          distance={185}
          decay={1.4}
        />

        <Suspense fallback={null}>
          {/* 1. Photorealistic Cricket Outfield, East-West Pitch, Stumps & Boundary Fence */}
          <CricketGround
            lighting={lighting}
            matchTitle={match?.title || 'SRI LANKA VS INDIA'}
          />

          {/* 2. R. Premadasa Architecture: Inward-Facing Grand Stand, Scoreboard, 6 Inward Floodlights & Space-Frame Roofs */}
          <PremadasaArchitecture
            lighting={lighting}
            matchTitle={match?.title || 'Sri Lanka vs India'}
            matchSubtitle={match?.subtitle || '2nd ODI · Day-Night International'}
            homeCode={match?.homeCode || 'SL'}
            awayCode={match?.awayCode || 'IND'}
          />

          {/* 3. Clean Focused Close-Range Exterior Area Only (Gates 1-8, Ring Road, Practice Nets, Canal Edge, Palms) */}
          <ColomboEnvironment lighting={lighting} />

          {/* 4. Official 35,000 Capacity: Seated Stands + Real Concrete Cement Steps on C Lower & D Lower */}
          <InteractiveSectionsAndSeats
            sections={sections}
            viewMode={viewMode}
            hoveredSectionCode={hoveredSectionCode}
            activeSection={activeSection}
            focusedBay={focusedBay}
            sectionSeats={sectionSeats}
            selectedSeatIds={selectedSeatIds}
            previewSeat={previewSeat}
            hoveredSeat={hoveredSeat}
            onHoverSection={onHoverSection}
            onSelectSection={onSelectSection}
            onHoverSeat={onHoverSeat}
            onClickSeat={onClickSeat}
            onDoubleClickSeat={onDoubleClickSeat}
          />

          {/* 5. Smooth Cubic-Eased Arc Camera Rig */}
          <CameraRig
            viewMode={viewMode}
            activeSection={activeSection}
            focusedBay={focusedBay}
            previewSeat={previewSeat}
            resetCounter={resetCounter}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
