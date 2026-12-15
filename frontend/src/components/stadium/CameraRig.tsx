'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CameraViewMode, SeatInfo, StadiumSection } from '@/types';
import { getFirstPersonSeatPose, getSectionCameraPose } from './stadiumMath';

interface CameraRigProps {
  viewMode: CameraViewMode;
  activeSection: StadiumSection | null;
  focusedBay: number | null;
  previewSeat: SeatInfo | null;
  resetCounter: number;
}

// Focused sky-aerial viewpoint showing the entire 35,000-seat R. Premadasa Stadium cleanly
const AERIAL_CAMERA_POS = new THREE.Vector3(22, 66, 110);
const AERIAL_TARGET = new THREE.Vector3(0, 4, -4);

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function CameraRig({
  viewMode,
  activeSection,
  focusedBay,
  previewSeat,
  resetCounter,
}: CameraRigProps) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  const startPos = useRef(AERIAL_CAMERA_POS.clone());
  const startTarget = useRef(AERIAL_TARGET.clone());
  const desiredPos = useRef(AERIAL_CAMERA_POS.clone());
  const desiredTarget = useRef(AERIAL_TARGET.clone());
  const progress = useRef(1);
  const duration = useRef(0.95);
  const arcLift = useRef(0);
  const isTransitioning = useRef(false);

  useEffect(() => {
    const controls = controlsRef.current;
    startPos.current.copy(camera.position);
    if (controls) {
      startTarget.current.copy(controls.target);
    }

    if (viewMode === 'aerial') {
      desiredPos.current.copy(AERIAL_CAMERA_POS);
      desiredTarget.current.copy(AERIAL_TARGET);
      duration.current = 0.95;
      arcLift.current = 12;
    } else if (viewMode === 'section' && activeSection) {
      const { position, target } = getSectionCameraPose(
        activeSection.geometry,
        focusedBay,
        activeSection.baysCount || 6
      );
      desiredPos.current.copy(position);
      desiredTarget.current.copy(target);
      // Smoothly lift midpoint over stadium bowl when flying from outside/far side so camera never clips roofs!
      const travelDist = startPos.current.distanceTo(position);
      duration.current = travelDist > 45 ? 1.05 : 0.72;
      arcLift.current = travelDist > 45 ? 10 : 1.5;
    } else if (viewMode === 'seat' && activeSection && previewSeat) {
      const { position, target } = getFirstPersonSeatPose(
        activeSection.geometry,
        previewSeat.rowIndex,
        previewSeat.seatNumber,
        activeSection.baysCount || 6
      );
      const lookDir = target.clone().sub(position).normalize();
      const fpTarget = position.clone().addScaledVector(lookDir, 0.45);
      desiredPos.current.copy(position);
      desiredTarget.current.copy(fpTarget);
      duration.current = 0.85;
      arcLift.current = 0;
    }

    progress.current = 0;
    isTransitioning.current = true;
  }, [viewMode, activeSection, focusedBay, previewSeat, resetCounter, camera]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (isTransitioning.current) {
      progress.current = Math.min(1, progress.current + Math.min(delta, 0.05) / duration.current);
      const t = easeInOutCubic(progress.current);

      camera.position.lerpVectors(startPos.current, desiredPos.current, t);
      // Smooth parabolic arc lift at midpoint so transitions across stands (like Grand Stand) never clip roofs
      if (arcLift.current > 0) {
        camera.position.y += Math.sin(t * Math.PI) * arcLift.current;
      }

      controls.target.lerpVectors(startTarget.current, desiredTarget.current, t);

      if (progress.current >= 1) {
        camera.position.copy(desiredPos.current);
        controls.target.copy(desiredTarget.current);
        isTransitioning.current = false;
      }
    }

    controls.update();
  });

  const handleControlStart = () => {
    isTransitioning.current = false;
  };

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      onStart={handleControlStart}
      rotateSpeed={viewMode === 'seat' ? -0.45 : 0.65}
      enableZoom={viewMode !== 'seat'}
      enablePan={viewMode !== 'seat'}
      minDistance={viewMode === 'seat' ? 0.25 : viewMode === 'section' ? 3.5 : 48}
      maxDistance={viewMode === 'seat' ? 0.65 : viewMode === 'section' ? 52 : 195}
      minPolarAngle={viewMode === 'seat' ? 0.55 : 0.18}
      maxPolarAngle={viewMode === 'seat' ? Math.PI * 0.62 : Math.PI * 0.46}
    />
  );
}
