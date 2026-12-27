import React, { useMemo, useRef, useState, useEffect, Component } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Text, Html, Line, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import {
  Camera,
  Box,
  Layers,
  Pause,
  Play,
  Maximize2,
  RotateCcw,
  Radio,
  User,
  HeartHandshake,
  X,
  AlertOctagon,
} from 'lucide-react';
import { useSimulation } from '../context/SimulationContext';
import type { GraphicsQuality, RoomNode, SensorInfo } from '../types/api';

class WebGLErrorBoundary extends Component<{ fallback: React.ReactNode; children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

type InspectTarget =
  | { kind: 'room'; id: string }
  | { kind: 'sensor'; id: string }
  | { kind: 'resident'; id: string }
  | { kind: 'caregiver'; id: string }
  | null;

// Warm residential material palette inside the cutaway digital twin
const ROOM_PALETTES: Record<string, { floor: string; trim: string; wall: string; accent: string }> = {
  living_room: { floor: '#6d533c', trim: '#8a6b4f', wall: '#d6d2c9', accent: '#2DD4BF' }, // Warm oak
  bedroom: { floor: '#7c624b', trim: '#96795d', wall: '#cfd5de', accent: '#A78BFA' },     // Honey walnut
  kitchen: { floor: '#8f9396', trim: '#b0b5b9', wall: '#dde1e4', accent: '#7DD3FC' },     // Warm stone tile
  bathroom: { floor: '#75939c', trim: '#98b4bd', wall: '#d7e6ea', accent: '#7DD3FC' },    // Spa ceramic
  hallway: { floor: '#5f6770', trim: '#78828c', wall: '#cfd4da', accent: '#2DD4BF' },     // Slate runner
};

// Reusable cutaway wall segments with real doorway gap facing the hallway
const RoomWalls: React.FC<{ room: RoomNode; wallColor: string; isSelected: boolean }> = ({
  room,
  wallColor,
  isSelected,
}) => {
  const h = 1.48;
  const t = 0.14;
  const w = room.width;
  const d = room.depth;
  const y = h / 2;
  const wallMat = isSelected ? '#e8f5f3' : wallColor;
  const capColor = '#334155';

  // Doorway on the side facing the central hallway
  const hasRightDoor = room.room_id === 'living_room' || room.room_id === 'bedroom';
  const hasLeftDoor = room.room_id === 'kitchen' || room.room_id === 'bathroom';
  const doorW = 1.45;
  const sideSeg = (d - doorW) / 2;

  return (
    <group>
      {/* Back wall (North, -Z) */}
      <mesh position={[0, y, -d / 2 + t / 2]} castShadow receiveShadow>
        <boxGeometry args={[w, h, t]} />
        <meshStandardMaterial color={wallMat} roughness={0.78} />
      </mesh>
      <mesh position={[0, h + 0.025, -d / 2 + t / 2]}>
        <boxGeometry args={[w + 0.02, 0.05, t + 0.03]} />
        <meshStandardMaterial color={capColor} roughness={0.5} />
      </mesh>

      {/* Window accent on back wall for private/living rooms */}
      {room.room_id !== 'hallway' && (
        <mesh position={[0, y + 0.12, -d / 2 + t + 0.01]}>
          <boxGeometry args={[Math.min(2.2, w * 0.42), 0.72, 0.04]} />
          <meshStandardMaterial color="#93c5fd" emissive="#7DD3FC" emissiveIntensity={0.28} roughness={0.15} />
        </mesh>
      )}

      {/* Left wall (-X) */}
      {hasLeftDoor ? (
        <group>
          <mesh position={[-w / 2 + t / 2, y, -d / 2 + sideSeg / 2]} castShadow receiveShadow>
            <boxGeometry args={[t, h, sideSeg]} />
            <meshStandardMaterial color={wallMat} roughness={0.78} />
          </mesh>
          <mesh position={[-w / 2 + t / 2, y, d / 2 - sideSeg / 2]} castShadow receiveShadow>
            <boxGeometry args={[t, h, sideSeg]} />
            <meshStandardMaterial color={wallMat} roughness={0.78} />
          </mesh>
          {/* Wooden door threshold */}
          <mesh position={[-w / 2 + t / 2, 0.04, 0]}>
            <boxGeometry args={[0.22, 0.06, doorW]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
        </group>
      ) : (
        room.room_id !== 'hallway' && (
          <>
            <mesh position={[-w / 2 + t / 2, y, 0]} castShadow receiveShadow>
              <boxGeometry args={[t, h, d]} />
              <meshStandardMaterial color={wallMat} roughness={0.78} />
            </mesh>
            <mesh position={[-w / 2 + t / 2, h + 0.025, 0]}>
              <boxGeometry args={[t + 0.03, 0.05, d + 0.02]} />
              <meshStandardMaterial color={capColor} roughness={0.5} />
            </mesh>
          </>
        )
      )}

      {/* Right wall (+X) with doorway gap */}
      {hasRightDoor && (
        <group>
          <mesh position={[w / 2 - t / 2, y, -d / 2 + sideSeg / 2]} castShadow receiveShadow>
            <boxGeometry args={[t, h, sideSeg]} />
            <meshStandardMaterial color={wallMat} roughness={0.78} />
          </mesh>
          <mesh position={[w / 2 - t / 2, y, d / 2 - sideSeg / 2]} castShadow receiveShadow>
            <boxGeometry args={[t, h, sideSeg]} />
            <meshStandardMaterial color={wallMat} roughness={0.78} />
          </mesh>
          <mesh position={[w / 2 - t / 2, 0.04, 0]}>
            <boxGeometry args={[0.22, 0.06, doorW]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
        </group>
      )}
    </group>
  );
};

// Detailed procedural residential furniture
const RoomFurniture: React.FC<{ room: RoomNode; onSelectRoom: () => void }> = ({ room, onSelectRoom }) => {
  switch (room.room_id) {
    case 'living_room':
      return (
        <group onClick={(e) => { e.stopPropagation(); onSelectRoom(); }}>
          {/* Woven area rug */}
          <mesh position={[-0.2, 0.04, 0.2]} receiveShadow>
            <boxGeometry args={[3.8, 0.035, 2.5]} />
            <meshStandardMaterial color="#3c4c5c" roughness={0.95} />
          </mesh>
          <mesh position={[-0.2, 0.058, 0.2]} receiveShadow>
            <boxGeometry args={[3.2, 0.01, 1.9]} />
            <meshStandardMaterial color="#516679" roughness={0.95} />
          </mesh>
          {/* Plush Sofa */}
          <RoundedBox args={[2.5, 0.42, 0.92]} radius={0.08} position={[-0.4, 0.28, -1.25]} castShadow receiveShadow>
            <meshStandardMaterial color="#385a7c" roughness={0.82} />
          </RoundedBox>
          <RoundedBox args={[2.5, 0.62, 0.24]} radius={0.07} position={[-0.4, 0.66, -1.62]} castShadow>
            <meshStandardMaterial color="#2f4d6b" roughness={0.85} />
          </RoundedBox>
          <RoundedBox args={[0.24, 0.5, 0.92]} radius={0.06} position={[-1.58, 0.45, -1.25]} castShadow>
            <meshStandardMaterial color="#2f4d6b" roughness={0.85} />
          </RoundedBox>
          <RoundedBox args={[0.24, 0.5, 0.92]} radius={0.06} position={[0.78, 0.45, -1.25]} castShadow>
            <meshStandardMaterial color="#2f4d6b" roughness={0.85} />
          </RoundedBox>
          {/* Accent throw pillows */}
          <RoundedBox args={[0.38, 0.34, 0.14]} radius={0.05} position={[-1.2, 0.62, -1.42]} rotation={[0.2, 0.15, 0]}>
            <meshStandardMaterial color="#2DD4BF" roughness={0.9} />
          </RoundedBox>
          <RoundedBox args={[0.38, 0.34, 0.14]} radius={0.05} position={[0.38, 0.62, -1.42]} rotation={[0.2, -0.15, 0]}>
            <meshStandardMaterial color="#cbd5e1" roughness={0.9} />
          </RoundedBox>
          {/* Armchair */}
          <RoundedBox args={[0.92, 0.44, 0.88]} radius={0.08} position={[1.55, 0.28, 0.15]} rotation={[0, -0.4, 0]} castShadow>
            <meshStandardMaterial color="#4a6c8a" roughness={0.82} />
          </RoundedBox>
          <RoundedBox args={[0.92, 0.56, 0.22]} radius={0.06} position={[1.76, 0.62, -0.18]} rotation={[0, -0.4, 0]} castShadow>
            <meshStandardMaterial color="#3c5b78" roughness={0.85} />
          </RoundedBox>
          {/* Wooden Coffee Table + tray */}
          <RoundedBox args={[1.4, 0.09, 0.72]} radius={0.03} position={[-0.35, 0.32, 0.2]} castShadow>
            <meshStandardMaterial color="#8c6239" roughness={0.5} />
          </RoundedBox>
          {[[-0.95, -0.08], [0.25, -0.08], [-0.95, 0.48], [0.25, 0.48]].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, 0.16, lz]}>
              <cylinderGeometry args={[0.04, 0.035, 0.3, 8]} />
              <meshStandardMaterial color="#4a3520" roughness={0.6} />
            </mesh>
          ))}
          <mesh position={[-0.35, 0.38, 0.2]}>
            <boxGeometry args={[0.45, 0.04, 0.3]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </mesh>
          {/* TV Console & Screen */}
          <RoundedBox args={[1.95, 0.46, 0.48]} radius={0.03} position={[-0.35, 0.26, 1.88]} castShadow>
            <meshStandardMaterial color="#473322" roughness={0.55} />
          </RoundedBox>
          <mesh position={[-0.35, 0.9, 1.94]} castShadow>
            <boxGeometry args={[1.65, 0.85, 0.07]} />
            <meshStandardMaterial color="#0b1322" emissive="#1e4963" emissiveIntensity={0.38} roughness={0.2} />
          </mesh>
          {/* Floor lamp with warm glow */}
          <mesh position={[-2.25, 0.85, -1.65]}>
            <cylinderGeometry args={[0.03, 0.03, 1.65, 8]} />
            <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[-2.25, 1.68, -1.65]}>
            <cylinderGeometry args={[0.2, 0.28, 0.32, 16]} />
            <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.65} />
          </mesh>
          {/* Potted plant */}
          <mesh position={[2.15, 0.22, -1.8]}>
            <cylinderGeometry args={[0.22, 0.16, 0.4, 12]} />
            <meshStandardMaterial color="#b45309" roughness={0.75} />
          </mesh>
          <mesh position={[2.15, 0.62, -1.8]}>
            <dodecahedronGeometry args={[0.32, 1]} />
            <meshStandardMaterial color="#2f7d57" roughness={0.85} />
          </mesh>
        </group>
      );
    case 'bedroom':
      return (
        <group onClick={(e) => { e.stopPropagation(); onSelectRoom(); }}>
          {/* Bedside rug */}
          <mesh position={[-0.55, 0.035, 0.05]} receiveShadow>
            <boxGeometry args={[3.1, 0.03, 2.7]} />
            <meshStandardMaterial color="#4c4a63" roughness={0.95} />
          </mesh>
          {/* Bed headboard & wood frame */}
          <RoundedBox args={[2.22, 0.92, 0.16]} radius={0.05} position={[-0.55, 0.52, -1.82]} castShadow>
            <meshStandardMaterial color="#5c4028" roughness={0.6} />
          </RoundedBox>
          <RoundedBox args={[2.18, 0.32, 2.48]} radius={0.05} position={[-0.55, 0.2, -0.58]} castShadow receiveShadow>
            <meshStandardMaterial color="#6e4d32" roughness={0.65} />
          </RoundedBox>
          {/* Mattress */}
          <RoundedBox args={[2.04, 0.24, 2.34]} radius={0.06} position={[-0.55, 0.44, -0.58]} castShadow>
            <meshStandardMaterial color="#f1f5f9" roughness={0.9} />
          </RoundedBox>
          {/* Comforter / Duvet */}
          <RoundedBox args={[2.08, 0.19, 1.56]} radius={0.06} position={[-0.55, 0.56, -0.18]} castShadow>
            <meshStandardMaterial color="#4b6b8a" roughness={0.88} />
          </RoundedBox>
          {/* Folded accent blanket */}
          <RoundedBox args={[2.09, 0.08, 0.38]} radius={0.03} position={[-0.55, 0.65, 0.35]}>
            <meshStandardMaterial color="#7DD3FC" roughness={0.85} />
          </RoundedBox>
          {/* Pillows */}
          <RoundedBox args={[0.78, 0.16, 0.42]} radius={0.07} position={[-1.05, 0.62, -1.45]}>
            <meshStandardMaterial color="#e2e8f0" roughness={0.92} />
          </RoundedBox>
          <RoundedBox args={[0.78, 0.16, 0.42]} radius={0.07} position={[-0.05, 0.62, -1.45]}>
            <meshStandardMaterial color="#e2e8f0" roughness={0.92} />
          </RoundedBox>
          {/* Nightstands & Warm Lamps */}
          {[-1.95, 0.85].map((nx, i) => (
            <group key={i} position={[nx, 0, -1.52]}>
              <RoundedBox args={[0.52, 0.52, 0.48]} radius={0.03} position={[0, 0.27, 0]} castShadow>
                <meshStandardMaterial color="#5c4028" roughness={0.6} />
              </RoundedBox>
              <mesh position={[0, 0.68, 0]}>
                <cylinderGeometry args={[0.13, 0.18, 0.26, 12]} />
                <meshStandardMaterial color="#fef3c7" emissive="#fde68a" emissiveIntensity={0.65} />
              </mesh>
            </group>
          ))}
          {/* Wardrobe */}
          <RoundedBox args={[0.72, 1.65, 1.8]} radius={0.03} position={[2.0, 0.85, 0.85]} castShadow>
            <meshStandardMaterial color="#4b5a69" roughness={0.55} />
          </RoundedBox>
        </group>
      );
    case 'kitchen':
      return (
        <group onClick={(e) => { e.stopPropagation(); onSelectRoom(); }}>
          {/* Base Cabinets */}
          <RoundedBox args={[4.4, 0.88, 0.82]} radius={0.03} position={[0.1, 0.45, -1.8]} castShadow receiveShadow>
            <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
          </RoundedBox>
          {/* Dark Quartz Countertop */}
          <mesh position={[0.1, 0.91, -1.8]} castShadow>
            <boxGeometry args={[4.48, 0.08, 0.88]} />
            <meshStandardMaterial color="#334155" roughness={0.3} />
          </mesh>
          {/* Sink */}
          <mesh position={[-1.05, 0.96, -1.8]}>
            <boxGeometry args={[0.75, 0.03, 0.5]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.6} roughness={0.25} />
          </mesh>
          {/* Induction Stove + Burner */}
          <mesh position={[0.65, 0.96, -1.8]}>
            <boxGeometry args={[1.0, 0.03, 0.62]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.25} />
          </mesh>
          <mesh position={[0.42, 0.985, -1.72]}>
            <cylinderGeometry args={[0.14, 0.14, 0.015, 16]} />
            <meshStandardMaterial color="#FB7185" emissive="#FB7185" emissiveIntensity={0.45} />
          </mesh>
          {/* Stainless Refrigerator */}
          <RoundedBox args={[0.92, 1.72, 0.86]} radius={0.05} position={[2.05, 0.88, 0.7]} castShadow>
            <meshStandardMaterial color="#cbd5e1" metalness={0.45} roughness={0.3} />
          </RoundedBox>
          {/* Kitchen Island */}
          <RoundedBox args={[2.1, 0.82, 0.96]} radius={0.04} position={[-0.35, 0.43, 0.55]} castShadow>
            <meshStandardMaterial color="#475569" roughness={0.45} />
          </RoundedBox>
          <mesh position={[-0.35, 0.86, 0.55]}>
            <boxGeometry args={[2.22, 0.07, 1.06]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
          </mesh>
          {/* Hydration Pitcher */}
          <mesh position={[-0.35, 1.04, 0.55]}>
            <cylinderGeometry args={[0.12, 0.1, 0.3, 12]} />
            <meshStandardMaterial color="#2DD4BF" transparent opacity={0.85} roughness={0.2} />
          </mesh>
          {/* Barstools */}
          {[-0.85, 0.15].map((sx, i) => (
            <group key={i} position={[sx, 0, 1.38]}>
              <mesh position={[0, 0.32, 0]}>
                <cylinderGeometry args={[0.04, 0.04, 0.58, 8]} />
                <meshStandardMaterial color="#334155" metalness={0.5} />
              </mesh>
              <mesh position={[0, 0.62, 0]}>
                <cylinderGeometry args={[0.2, 0.2, 0.07, 16]} />
                <meshStandardMaterial color="#8c6239" roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      );
    case 'bathroom':
      return (
        <group onClick={(e) => { e.stopPropagation(); onSelectRoom(); }}>
          {/* Bathtub / Walk-in shower */}
          <RoundedBox args={[1.7, 0.48, 2.55]} radius={0.08} position={[1.45, 0.26, -0.7]} castShadow receiveShadow>
            <meshStandardMaterial color="#f1f5f9" roughness={0.2} />
          </RoundedBox>
          <mesh position={[1.45, 0.51, -0.7]}>
            <boxGeometry args={[1.4, 0.04, 2.2]} />
            <meshStandardMaterial color="#7DD3FC" transparent opacity={0.48} roughness={0.1} />
          </mesh>
          {/* Vanity sink & mirror */}
          <RoundedBox args={[1.48, 0.8, 0.72]} radius={0.03} position={[-1.15, 0.42, -1.72]} castShadow>
            <meshStandardMaterial color="#e2e8f0" roughness={0.4} />
          </RoundedBox>
          <mesh position={[-1.15, 0.84, -1.72]}>
            <boxGeometry args={[1.52, 0.06, 0.76]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.25} />
          </mesh>
          {/* Bath mat */}
          <mesh position={[0.15, 0.04, -0.55]} receiveShadow>
            <boxGeometry args={[0.8, 0.03, 1.35]} />
            <meshStandardMaterial color="#99f6e4" roughness={0.95} />
          </mesh>
          {/* Accessible Toilet */}
          <RoundedBox args={[0.62, 0.48, 0.72]} radius={0.09} position={[-1.35, 0.28, 0.95]} castShadow>
            <meshStandardMaterial color="#f8fafc" roughness={0.2} />
          </RoundedBox>
          <RoundedBox args={[0.6, 0.68, 0.24]} radius={0.05} position={[-1.35, 0.65, 1.24]} castShadow>
            <meshStandardMaterial color="#f8fafc" roughness={0.2} />
          </RoundedBox>
        </group>
      );
    default: // hallway
      return (
        <group onClick={(e) => { e.stopPropagation(); onSelectRoom(); }}>
          {/* Warm woven runner */}
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <boxGeometry args={[1.45, 0.03, 6.4]} />
            <meshStandardMaterial color="#36495c" roughness={0.94} />
          </mesh>
          {/* Subtle LED night guidance strip */}
          <mesh position={[0.82, 0.05, 0]}>
            <boxGeometry args={[0.06, 0.025, 6.2]} />
            <meshStandardMaterial color="#2DD4BF" emissive="#2DD4BF" emissiveIntensity={0.65} />
          </mesh>
          <mesh position={[-0.82, 0.05, 0]}>
            <boxGeometry args={[0.06, 0.025, 6.2]} />
            <meshStandardMaterial color="#2DD4BF" emissive="#2DD4BF" emissiveIntensity={0.65} />
          </mesh>
        </group>
      );
  }
};

// Smooth articulated stylized 3D Human Figure
const StylizedHuman: React.FC<{
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  ringColor: string;
  walking: boolean;
  paused: boolean;
  label: string;
  badgeTone: string;
  onClick: () => void;
  groupRef?: React.RefObject<THREE.Group>;
  staticPos?: [number, number, number];
}> = ({
  shirtColor,
  pantsColor,
  skinColor,
  hairColor,
  ringColor,
  walking,
  paused,
  label,
  badgeTone,
  onClick,
  groupRef,
  staticPos,
}) => {
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const amp = walking && !paused ? 0.52 : 0.04;
    const freq = walking ? 8.5 : 1.8;
    const swing = paused ? 0 : Math.sin(t * freq) * amp;
    if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
    if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
    if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.85;
    if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.85;
  });

  return (
    <group
      ref={groupRef}
      position={staticPos}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Floor selection halo */}
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.38, 0.5, 28]} />
        <meshBasicMaterial color={ringColor} transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* Left & Right Legs */}
      <mesh ref={leftLegRef} position={[-0.1, 0.34, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.42, 6, 8]} />
        <meshStandardMaterial color={pantsColor} roughness={0.75} />
      </mesh>
      <mesh ref={rightLegRef} position={[0.1, 0.34, 0]} castShadow>
        <capsuleGeometry args={[0.075, 0.42, 6, 8]} />
        <meshStandardMaterial color={pantsColor} roughness={0.75} />
      </mesh>
      {/* Torso */}
      <RoundedBox args={[0.42, 0.56, 0.24]} radius={0.07} position={[0, 0.86, 0]} castShadow>
        <meshStandardMaterial color={shirtColor} roughness={0.55} />
      </RoundedBox>
      {/* Left & Right Arms */}
      <mesh ref={leftArmRef} position={[-0.27, 0.84, 0]} castShadow>
        <capsuleGeometry args={[0.06, 0.38, 6, 8]} />
        <meshStandardMaterial color={shirtColor} roughness={0.55} />
      </mesh>
      <mesh ref={rightArmRef} position={[0.27, 0.84, 0]} castShadow>
        <capsuleGeometry args={[0.06, 0.38, 6, 8]} />
        <meshStandardMaterial color={shirtColor} roughness={0.55} />
      </mesh>
      {/* Head & Hair cap */}
      <mesh position={[0, 1.32, 0]} castShadow>
        <sphereGeometry args={[0.19, 16, 16]} />
        <meshStandardMaterial color={skinColor} roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.39, -0.02]}>
        <sphereGeometry args={[0.185, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58]} />
        <meshStandardMaterial color={hairColor} roughness={0.85} />
      </mesh>
      {/* Compact floating name pill */}
      <Html position={[0, 1.78, 0]} center distanceFactor={13}>
        <div className={`pointer-events-none whitespace-nowrap rounded-full border bg-[#070D18]/88 px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur ${badgeTone}`}>
          {label}
        </div>
      </Html>
    </group>
  );
};

// Caregiver following exact Python-computed A*/UCS waypoints
const CaregiverActor: React.FC<{
  name: string;
  basePos: [number, number, number];
  waypoints: Array<{ x: number; z: number }>;
  isActiveRouteOwner: boolean;
  paused: boolean;
  onClick: () => void;
}> = ({ name, basePos, waypoints, isActiveRouteOwner, paused, onClick }) => {
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  const [arrived, setArrived] = useState(false);

  useEffect(() => {
    progressRef.current = 0;
    setArrived(false);
  }, [waypoints]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    if (isActiveRouteOwner && waypoints.length >= 2) {
      if (!paused) {
        progressRef.current = Math.min(1, progressRef.current + delta * 0.28);
      }
      if (progressRef.current >= 1 && !arrived) setArrived(true);
      const totalSegs = waypoints.length - 1;
      const scaled = progressRef.current * totalSegs;
      const segIdx = Math.min(Math.floor(scaled), totalSegs - 1);
      const localT = scaled - segIdx;
      const a = waypoints[segIdx];
      const b = waypoints[segIdx + 1];
      const x = a.x + (b.x - a.x) * localT;
      const z = a.z + (b.z - a.z) * localT;
      groupRef.current.position.set(x, 0.02, z);
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      if (Math.abs(dx) + Math.abs(dz) > 0.01) {
        groupRef.current.rotation.y = Math.atan2(dx, dz);
      }
    } else {
      groupRef.current.position.set(basePos[0], 0.02, basePos[2]);
    }
  });

  const statusText = isActiveRouteOwner ? (arrived ? ' • Arrived' : ' • En Route') : '';
  return (
    <StylizedHuman
      groupRef={groupRef}
      shirtColor={isActiveRouteOwner ? '#14b8a6' : '#38bdf8'}
      pantsColor="#1e293b"
      skinColor="#f1c27d"
      hairColor="#2b211a"
      ringColor={isActiveRouteOwner ? '#2DD4BF' : '#7DD3FC'}
      walking={isActiveRouteOwner && !arrived}
      paused={paused}
      label={`${name.split(' ')[0]}${statusText}`}
      badgeTone="border-[#2DD4BF]/55 text-[#2DD4BF]"
      onClick={onClick}
    />
  );
};

// Animated glowing pulse orb traveling along the active AI route
const RoutePulseOrb: React.FC<{ waypoints: Array<{ x: number; z: number }>; paused: boolean }> = ({
  waypoints,
  paused,
}) => {
  const ref = useRef<THREE.Mesh>(null);
  const tRef = useRef(0);
  useFrame((_, delta) => {
    if (!ref.current || waypoints.length < 2) return;
    if (!paused) tRef.current = (tRef.current + delta * 0.55) % 1;
    const totalSegs = waypoints.length - 1;
    const s = tRef.current * totalSegs;
    const i = Math.min(Math.floor(s), totalSegs - 1);
    const localT = s - i;
    const a = waypoints[i];
    const b = waypoints[i + 1];
    ref.current.position.set(a.x + (b.x - a.x) * localT, 0.32, a.z + (b.z - a.z) * localT);
  });
  return (
    <mesh ref={ref}>
      <sphereGeometry args={[0.16, 16, 16]} />
      <meshStandardMaterial color="#fef08a" emissive="#2DD4BF" emissiveIntensity={1.6} />
    </mesh>
  );
};

// Camera controller for crisp isometric framing & smooth room focus
const CameraRig: React.FC<{
  resetToken: number;
  fitToken: number;
  focusRoom: RoomNode | null;
}> = ({ resetToken, fitToken, focusRoom }) => {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const targetPos = useRef<THREE.Vector3 | null>(null);
  const targetLook = useRef<THREE.Vector3 | null>(null);

  useEffect(() => {
    if (resetToken > 0) {
      targetPos.current = new THREE.Vector3(0.4, 12.2, 13.8);
      targetLook.current = new THREE.Vector3(0.4, 0, -0.2);
    }
  }, [resetToken]);

  useEffect(() => {
    if (fitToken > 0) {
      targetPos.current = new THREE.Vector3(-8.5, 13.5, 12.5);
      targetLook.current = new THREE.Vector3(0.4, 0, -0.2);
    }
  }, [fitToken]);

  useEffect(() => {
    if (focusRoom) {
      targetLook.current = new THREE.Vector3(focusRoom.x, 0.3, focusRoom.z);
      targetPos.current = new THREE.Vector3(focusRoom.x + 2.8, 9.5, focusRoom.z + 8.5);
    }
  }, [focusRoom]);

  useFrame((_, delta) => {
    if (targetPos.current && targetLook.current && controlsRef.current) {
      const amt = Math.min(1, delta * 4.2);
      camera.position.lerp(targetPos.current, amt);
      controlsRef.current.target.lerp(targetLook.current, amt);
      controlsRef.current.update();
      if (camera.position.distanceTo(targetPos.current) < 0.08) {
        targetPos.current = null;
        targetLook.current = null;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.08}
      minDistance={5.5}
      maxDistance={28}
      target={[0.4, 0, -0.2]}
    />
  );
};

// Sensor pulsing node
const SensorNode: React.FC<{
  sensor: SensorInfo;
  position: [number, number, number];
  paused: boolean;
  onClick: () => void;
}> = ({ sensor, position, paused, onClick }) => {
  const pulseRef = useRef<THREE.Mesh>(null);
  const color = sensor.status === 'active' ? '#2DD4BF' : sensor.type === 'thermal' ? '#FB7185' : '#7DD3FC';
  useFrame((state) => {
    if (!pulseRef.current || paused) return;
    const s = 1 + Math.sin(state.clock.elapsedTime * 3.5 + position[0]) * 0.32;
    pulseRef.current.scale.set(s, s, s);
  });
  return (
    <group position={position} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      <mesh>
        <octahedronGeometry args={[0.16, 0]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.1} />
      </mesh>
      <mesh ref={pulseRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.21, 0.27, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.65} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

const SceneContent: React.FC<{
  quality: GraphicsQuality;
  paused: boolean;
  resetToken: number;
  fitToken: number;
  focusRoom: RoomNode | null;
  onInspect: (target: InspectTarget) => void;
  onFocusRoom: (room: RoomNode) => void;
}> = ({ quality, paused, resetToken, fitToken, focusRoom, onInspect, onFocusRoom }) => {
  const { simState, selectedRoomId, setSelectedRoomId } = useSimulation();
  const kb = simState?.kb_snapshot;
  const activeRoute = simState?.active_route;

  const rooms = useMemo(() => (kb ? Object.values(kb.rooms) : []), [kb]);
  const sensors = useMemo(() => (kb ? Object.values(kb.sensors) : []), [kb]);
  const residents = useMemo(() => (kb ? Object.values(kb.residents) : []), [kb]);
  const caregivers = useMemo(() => (kb ? Object.values(kb.caregivers) : []), [kb]);

  const blockedEdges = useMemo(() => {
    if (!kb) return [];
    const seen = new Set<string>();
    const out: Array<{ key: string; mid: [number, number, number] }> = [];
    for (const e of kb.edges) {
      if (!e.has_obstacle) continue;
      const key = [e.from_room, e.to_room].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const a = kb.rooms[e.from_room];
      const b = kb.rooms[e.to_room];
      if (!a || !b) continue;
      out.push({ key, mid: [(a.x + b.x) / 2, 0.6, (a.z + b.z) / 2] });
    }
    return out;
  }, [kb]);

  const routePoints = useMemo(() => {
    if (!activeRoute?.waypoints || activeRoute.waypoints.length < 2) return [];
    return activeRoute.waypoints.map((w) => [w.x, 0.28, w.z] as [number, number, number]);
  }, [activeRoute]);

  const sensorOffsets: Record<number, [number, number]> = {
    0: [-1.85, -1.75],
    1: [1.85, -1.65],
    2: [0.25, 1.85],
  };

  return (
    <>
      <color attach="background" args={['#070D18']} />
      <fog attach="fog" args={['#070D18', 24, 48]} />

      {/* Warm interior + cool ambient exterior lighting */}
      <ambientLight intensity={quality === 'LOW' ? 0.95 : 0.72} color="#e2e8f0" />
      <hemisphereLight args={['#f8fafc', '#1e293b', 0.65]} />
      <directionalLight
        position={[11, 20, 14]}
        intensity={quality === 'LOW' ? 1.0 : 1.5}
        color="#fff7ed"
        castShadow={quality !== 'LOW'}
        shadow-mapSize={quality === 'HIGH' ? [2048, 2048] : [1024, 1024]}
      />
      {quality !== 'LOW' && (
        <>
          <pointLight position={[-4.5, 4.5, 2.2]} intensity={1.3} distance={14} color="#fde68a" />
          <pointLight position={[5.0, 4.5, -1.0]} intensity={1.0} distance={14} color="#e0f2fe" />
        </>
      )}

      {/* Architectural plinth / foundation base */}
      <RoundedBox args={[16.8, 0.34, 12.2]} radius={0.18} position={[0.5, -0.32, -0.2]} receiveShadow>
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </RoundedBox>
      <gridHelper args={[44, 44, '#1e3a5f', '#0d192b']} position={[0.4, -0.49, -0.2]} />

      {/* Rooms from Python Knowledge Base */}
      {rooms.map((room) => {
        const isSelected = selectedRoomId === room.room_id;
        const pal = ROOM_PALETTES[room.room_id] || ROOM_PALETTES.hallway;
        return (
          <group
            key={room.room_id}
            position={[room.x, 0, room.z]}
            onClick={(e) => {
              e.stopPropagation();
              setSelectedRoomId(room.room_id);
              onInspect({ kind: 'room', id: room.room_id });
              onFocusRoom(room);
            }}
          >
            {/* Distinct warm floor slab */}
            <RoundedBox args={[room.width - 0.08, 0.16, room.depth - 0.08]} radius={0.04} position={[0, -0.06, 0]} receiveShadow>
              <meshStandardMaterial
                color={pal.floor}
                emissive={isSelected ? pal.accent : '#000000'}
                emissiveIntensity={isSelected ? 0.18 : 0}
                roughness={room.room_id === 'bathroom' || room.room_id === 'kitchen' ? 0.45 : 0.78}
              />
            </RoundedBox>

            <RoomWalls room={room} wallColor={pal.wall} isSelected={isSelected} />

            <RoomFurniture
              room={room}
              onSelectRoom={() => {
                setSelectedRoomId(room.room_id);
                onInspect({ kind: 'room', id: room.room_id });
                onFocusRoom(room);
              }}
            />

            {/* Readable floor room label */}
            <Text
              position={[0, 0.08, room.depth / 2 - 0.32]}
              rotation={[-Math.PI / 2, 0, 0]}
              fontSize={0.32}
              color={isSelected ? '#2DD4BF' : '#f1f5f9'}
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.02}
              outlineColor="#070D18"
            >
              {room.name.toUpperCase()}
            </Text>
          </group>
        );
      })}

      {/* Interactive Sensors */}
      {kb &&
        sensors.map((s) => {
          const room = kb.rooms[s.room_id];
          if (!room) return null;
          const idx = Math.max(0, room.sensors.indexOf(s.sensor_id));
          const off = sensorOffsets[idx % 3] || [0, 0];
          return (
            <SensorNode
              key={s.sensor_id}
              sensor={s}
              position={[room.x + off[0], 1.28, room.z + off[1]]}
              paused={paused}
              onClick={() => onInspect({ kind: 'sensor', id: s.sensor_id })}
            />
          );
        })}

      {/* Dynamic Corridor Obstacles */}
      {blockedEdges.map((obs) => (
        <group key={obs.key} position={obs.mid}>
          <RoundedBox args={[0.95, 0.85, 0.45]} radius={0.06} castShadow>
            <meshStandardMaterial color="#FB7185" emissive="#FB7185" emissiveIntensity={0.55} />
          </RoundedBox>
          <Html position={[0, 0.85, 0]} center>
            <div className="rounded bg-[#FB7185] px-1.5 py-0.5 text-[9px] font-bold text-[#070D18] shadow">BLOCKED</div>
          </Html>
        </group>
      ))}

      {/* Active AI-Generated Directional Route */}
      {routePoints.length >= 2 && (
        <group>
          <Line points={routePoints} color="#2DD4BF" lineWidth={5} />
          {activeRoute && <RoutePulseOrb waypoints={activeRoute.waypoints} paused={paused} />}
          {/* Start Marker */}
          <mesh position={routePoints[0]}>
            <sphereGeometry args={[0.24, 16, 16]} />
            <meshStandardMaterial color="#7DD3FC" emissive="#7DD3FC" emissiveIntensity={0.95} />
          </mesh>
          {/* Destination Target Marker */}
          <mesh position={routePoints[routePoints.length - 1]}>
            <cylinderGeometry args={[0.42, 0.42, 0.12, 28]} />
            <meshStandardMaterial color="#2DD4BF" emissive="#2DD4BF" emissiveIntensity={1.1} />
          </mesh>
        </group>
      )}

      {/* Residents (Stylized Humans) */}
      {kb &&
        residents.map((res, i) => {
          const room = kb.rooms[res.current_room];
          if (!room) return null;
          return (
            <StylizedHuman
              key={res.resident_id}
              staticPos={[room.x - 1.1 + i * 0.65, 0.02, room.z + 0.85]}
              shirtColor="#a78bfa"
              pantsColor="#334155"
              skinColor="#f1c27d"
              hairColor="#cbd5e1"
              ringColor="#A78BFA"
              walking={false}
              paused={paused}
              label={res.name.split(' ')[0]}
              badgeTone="border-[#A78BFA]/55 text-[#e9d5ff]"
              onClick={() => onInspect({ kind: 'resident', id: res.resident_id })}
            />
          );
        })}

      {/* Caregivers (Stylized Humans animating on actual Python routes) */}
      {kb &&
        caregivers.map((cg, i) => {
          const room = kb.rooms[cg.current_room];
          if (!room) return null;
          const isOwner = activeRoute?.caregiver_id === cg.caregiver_id;
          return (
            <CaregiverActor
              key={cg.caregiver_id}
              name={cg.name}
              basePos={[room.x + 1.05 - i * 0.35, 0, room.z + 0.95]}
              waypoints={isOwner ? activeRoute.waypoints : []}
              isActiveRouteOwner={isOwner}
              paused={paused}
              onClick={() => onInspect({ kind: 'caregiver', id: cg.caregiver_id })}
            />
          );
        })}

      <CameraRig resetToken={resetToken} fitToken={fitToken} focusRoom={focusRoom} />
    </>
  );
};

// Lightweight 2D Interactive SVG Floorplan Fallback
const Floorplan2D: React.FC<{ onInspect: (target: InspectTarget) => void }> = ({ onInspect }) => {
  const { simState, selectedRoomId, setSelectedRoomId } = useSimulation();
  const kb = simState?.kb_snapshot;
  const activeRoute = simState?.active_route;

  if (!kb) return null;
  const rooms = Object.values(kb.rooms);
  const toX = (wx: number) => (wx + 8.5) * 42;
  const toY = (wz: number) => (wz + 6.5) * 38;

  return (
    <div className="flex h-full w-full items-center justify-center bg-[#070D18]/90 p-4">
      <svg viewBox="0 0 740 500" className="h-full w-full max-w-4xl rounded-xl border border-white/10 bg-[#0b1525]">
        {kb.edges.map((e, i) => {
          const a = kb.rooms[e.from_room];
          const b = kb.rooms[e.to_room];
          if (!a || !b) return null;
          return (
            <line
              key={i}
              x1={toX(a.x)}
              y1={toY(a.z)}
              x2={toX(b.x)}
              y2={toY(b.z)}
              stroke={e.has_obstacle ? '#FB7185' : 'rgba(125,211,252,0.2)'}
              strokeWidth={e.has_obstacle ? 3 : 2}
              strokeDasharray={e.has_obstacle ? '6 4' : undefined}
            />
          );
        })}

        {rooms.map((r) => {
          const w = r.width * 38;
          const h = r.depth * 34;
          const cx = toX(r.x);
          const cy = toY(r.z);
          const isSel = selectedRoomId === r.room_id;
          return (
            <g
              key={r.room_id}
              className="cursor-pointer"
              onClick={() => {
                setSelectedRoomId(r.room_id);
                onInspect({ kind: 'room', id: r.room_id });
              }}
            >
              <rect
                x={cx - w / 2}
                y={cy - h / 2}
                width={w}
                height={h}
                rx={12}
                fill={isSel ? '#1d3a4f' : '#142336'}
                stroke={isSel ? '#2DD4BF' : 'rgba(125,211,252,0.28)'}
                strokeWidth={isSel ? 2.5 : 1.5}
              />
              <text x={cx} y={cy - h / 2 + 22} textAnchor="middle" fill="#F1F5F9" fontSize="13" fontWeight="600">
                {r.name}
              </text>
              <text x={cx} y={cy - h / 2 + 38} textAnchor="middle" fill="#7DD3FC" fontSize="10">
                {r.sensors.length} sensors
              </text>
            </g>
          );
        })}

        {activeRoute && activeRoute.waypoints.length >= 2 && (
          <polyline
            fill="none"
            stroke="#2DD4BF"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={activeRoute.waypoints.map((w) => `${toX(w.x)},${toY(w.z)}`).join(' ')}
          />
        )}

        {Object.values(kb.residents).map((res, idx) => {
          const r = kb.rooms[res.current_room];
          if (!r) return null;
          return (
            <g
              key={res.resident_id}
              className="cursor-pointer"
              onClick={() => onInspect({ kind: 'resident', id: res.resident_id })}
            >
              <circle cx={toX(r.x) - 42 + idx * 14} cy={toY(r.z) + 18} r={10} fill="#A78BFA" stroke="#F1F5F9" strokeWidth={1.5} />
              <text x={toX(r.x) - 42 + idx * 14} y={toY(r.z) + 40} textAnchor="middle" fill="#d8b4fe" fontSize="10">
                {res.name.split(' ')[0]}
              </text>
            </g>
          );
        })}

        {Object.values(kb.caregivers).map((cg, idx) => {
          const r = kb.rooms[cg.current_room];
          if (!r) return null;
          return (
            <g
              key={cg.caregiver_id}
              className="cursor-pointer"
              onClick={() => onInspect({ kind: 'caregiver', id: cg.caregiver_id })}
            >
              <circle cx={toX(r.x) + 42 - idx * 10} cy={toY(r.z) + 18} r={9} fill="#2DD4BF" stroke="#070D18" strokeWidth={1.5} />
              <text x={toX(r.x) + 42 - idx * 10} y={toY(r.z) + 40} textAnchor="middle" fill="#2DD4BF" fontSize="10">
                {cg.name.split(' ')[0]}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const SmartHome3D: React.FC<{ heightClass?: string; showControls?: boolean }> = ({
  heightClass = 'h-[480px]',
  showControls = true,
}) => {
  const {
    simState,
    graphicsQuality,
    setGraphicsQuality,
    pauseAnimation,
    setPauseAnimation,
    toggleObstacle,
  } = useSimulation();
  const [viewMode, setViewMode] = useState<'3D' | '2D'>('3D');
  const [resetToken, setResetToken] = useState(0);
  const [fitToken, setFitToken] = useState(0);
  const [focusRoom, setFocusRoom] = useState<RoomNode | null>(null);
  const [inspectTarget, setInspectTarget] = useState<InspectTarget>(null);

  const kb = simState?.kb_snapshot;
  const activeRoute = simState?.active_route;

  const hallwayBlocked = useMemo(() => {
    if (!kb) return false;
    return kb.edges.some(
      (e) =>
        e.has_obstacle &&
        ((e.from_room === 'hallway' && e.to_room === 'kitchen') ||
          (e.from_room === 'kitchen' && e.to_room === 'hallway'))
    );
  }, [kb]);

  const inspectContent = () => {
    if (!inspectTarget || !kb) return null;
    if (inspectTarget.kind === 'room') {
      const r = kb.rooms[inspectTarget.id];
      if (!r) return null;
      return (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[#2DD4BF]">
            <Box className="h-4 w-4" />
            <span className="font-semibold">{r.name}</span>
          </div>
          <p className="text-xs text-slate-300">{r.description}</p>
          <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
            <div className="rounded-lg bg-white/5 p-2">
              <div className="text-slate-400">Coordinates</div>
              <div className="font-mono text-[#7DD3FC]">x:{r.x} z:{r.z}</div>
            </div>
            <div className="rounded-lg bg-white/5 p-2">
              <div className="text-slate-400">Sensors</div>
              <div className="font-mono text-[#2DD4BF]">{r.sensors.length} online</div>
            </div>
          </div>
        </div>
      );
    }
    if (inspectTarget.kind === 'sensor') {
      const s = kb.sensors[inspectTarget.id];
      if (!s) return null;
      return (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[#7DD3FC]">
            <Radio className="h-4 w-4" />
            <span className="font-semibold">{s.name}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-lg bg-white/5 p-2">
              <div className="text-slate-400">Type</div>
              <div className="capitalize text-slate-100">{s.type}</div>
            </div>
            <div className="rounded-lg bg-white/5 p-2">
              <div className="text-slate-400">Last Value</div>
              <div className="font-mono text-[#2DD4BF]">{s.last_value}</div>
            </div>
            <div className="rounded-lg bg-white/5 p-2">
              <div className="text-slate-400">Battery</div>
              <div className="font-mono text-slate-100">{s.battery}%</div>
            </div>
            <div className="rounded-lg bg-white/5 p-2">
              <div className="text-slate-400">Reliability</div>
              <div className="font-mono text-[#A78BFA]">{Math.round(s.reliability * 100)}%</div>
            </div>
          </div>
        </div>
      );
    }
    if (inspectTarget.kind === 'resident') {
      const res = kb.residents[inspectTarget.id];
      if (!res) return null;
      return (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[#A78BFA]">
            <User className="h-4 w-4" />
            <span className="font-semibold">{res.name} (Synthetic)</span>
          </div>
          <p className="text-xs text-slate-300">Room: <span className="text-[#2DD4BF]">{res.current_room.replace('_', ' ')}</span></p>
          <p className="text-xs text-slate-400">Mobility: {res.mobility_profile.replace(/_/g, ' ')}</p>
        </div>
      );
    }
    const cg = kb.caregivers[inspectTarget.id];
    if (!cg) return null;
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-[#2DD4BF]">
          <HeartHandshake className="h-4 w-4" />
          <span className="font-semibold">{cg.name}</span>
        </div>
        <p className="text-xs text-slate-300">{cg.role}</p>
        <div className="flex flex-wrap gap-1 pt-1">
          {cg.skills.map((sk) => (
            <span key={sk} className="rounded-full bg-[#2DD4BF]/15 px-2 py-0.5 text-[10px] text-[#2DD4BF]">
              {sk}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-white/10 bg-[#070D18] ${heightClass}`}>
      {showControls && (
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#070D18]/80 p-1 backdrop-blur-md">
            <button
              onClick={() => setViewMode('3D')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                viewMode === '3D' ? 'bg-[#2DD4BF] text-[#070D18]' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Camera className="h-3.5 w-3.5" /> 3D View
            </button>
            <button
              onClick={() => setViewMode('2D')}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                viewMode === '2D' ? 'bg-[#2DD4BF] text-[#070D18]' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" /> 2D View
            </button>
          </div>

          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-[#070D18]/80 p-1 backdrop-blur-md">
            <button
              onClick={() => {
                setFocusRoom(null);
                setResetToken((t) => t + 1);
              }}
              className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
              title="Reset Camera"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => {
                setFocusRoom(null);
                setFitToken((t) => t + 1);
              }}
              className="rounded-lg px-2 py-1 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
              title="Fit Home"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setPauseAnimation(!pauseAnimation)}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs transition ${
                pauseAnimation ? 'bg-[#A78BFA]/25 text-[#d8b4fe]' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {pauseAnimation ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
            <select
              value={graphicsQuality}
              onChange={(e) => setGraphicsQuality(e.target.value as GraphicsQuality)}
              className="rounded-lg bg-white/5 px-2 py-1 text-[11px] font-medium text-slate-200 outline-none"
              aria-label="Graphics quality"
            >
              <option value="LOW" className="bg-[#070D18]">LOW</option>
              <option value="MEDIUM" className="bg-[#070D18]">MEDIUM</option>
              <option value="HIGH" className="bg-[#070D18]">HIGH</option>
            </select>
            <button
              onClick={() => toggleObstacle('hallway', 'kitchen', !hallwayBlocked)}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                hallwayBlocked ? 'bg-[#FB7185]/25 text-[#FB7185]' : 'text-slate-300 hover:bg-white/10'
              }`}
              title="Toggle dynamic corridor obstacle"
            >
              <AlertOctagon className="h-3.5 w-3.5" />
              {hallwayBlocked ? 'Unblock' : 'Obstacle'}
            </button>
          </div>
        </div>
      )}

      {activeRoute && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-xl border border-[#2DD4BF]/35 bg-[#070D18]/88 px-3 py-2 backdrop-blur-md">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#2DD4BF]">
            Active AI Route • Cost {activeRoute.total_cost}
          </div>
          <div className="mt-0.5 font-mono text-xs text-slate-100">
            {activeRoute.caregiver_name}: {activeRoute.path.join(' → ')}
          </div>
        </div>
      )}

      {inspectTarget && (
        <div className="absolute bottom-3 right-3 z-20 w-64 rounded-2xl border border-white/15 bg-[#0b1525]/92 p-3.5 shadow-2xl backdrop-blur-xl">
          <button
            onClick={() => setInspectTarget(null)}
            className="absolute right-2.5 top-2.5 rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close inspector"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          {inspectContent()}
        </div>
      )}

      {viewMode === '2D' ? (
        <Floorplan2D onInspect={setInspectTarget} />
      ) : (
        <WebGLErrorBoundary fallback={<Floorplan2D onInspect={setInspectTarget} />}>
          <Canvas
            shadows={graphicsQuality !== 'LOW'}
            dpr={graphicsQuality === 'HIGH' ? [1, 2] : graphicsQuality === 'MEDIUM' ? [1, 1.5] : 1}
            camera={{ position: [0.4, 12.2, 13.8], fov: 35 }}
            onPointerMissed={() => setInspectTarget(null)}
          >
            <SceneContent
              quality={graphicsQuality}
              paused={pauseAnimation}
              resetToken={resetToken}
              fitToken={fitToken}
              focusRoom={focusRoom}
              onInspect={setInspectTarget}
              onFocusRoom={(room) => setFocusRoom(room)}
            />
          </Canvas>
        </WebGLErrorBoundary>
      )}
    </div>
  );
};
