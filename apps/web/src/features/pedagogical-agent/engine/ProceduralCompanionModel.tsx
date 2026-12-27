import { useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useAgentStore } from '../store/useAgentStore';
import type { AgentActionName, AgentId } from '../types/agent.types';

interface ProceduralCompanionProps {
  agentId: Exclude<AgentId, 'greenbot'>;
}

interface JointTargets {
  bodyY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  headRotX: number;
  headRotY: number;
  headRotZ: number;
  leftArmX: number;
  leftArmY: number;
  leftArmZ: number;
  rightArmX: number;
  rightArmY: number;
  rightArmZ: number;
  earFlap: number;
  trunkLift: number;
}

function computeJointTargets(action: AgentActionName, t: number): JointTargets {
  // Gentle breathing baseline
  const breath = Math.sin(t * 2.4) * 0.03;
  const sway = Math.sin(t * 1.4) * 0.03;

  const base: JointTargets = {
    bodyY: breath,
    bodyRotX: 0,
    bodyRotY: sway,
    bodyRotZ: 0,
    headRotX: Math.sin(t * 1.8) * 0.03,
    headRotY: Math.sin(t * 1.1) * 0.05,
    headRotZ: 0,
    // Rest pose: arms resting gently down/outward (+Z is left arm out, -Z is right arm out)
    leftArmX: 0.08,
    leftArmY: 0,
    leftArmZ: 0.28 + Math.sin(t * 2.4) * 0.04,
    rightArmX: 0.08,
    rightArmY: 0,
    rightArmZ: -0.28 - Math.sin(t * 2.4) * 0.04,
    earFlap: Math.sin(t * 2.2) * 0.06,
    trunkLift: Math.sin(t * 2.0) * 0.06,
  };

  switch (action) {
    case 'wave': {
      const w = Math.sin(t * 9.0) * 0.35;
      base.rightArmZ = -2.25 + w;
      base.rightArmX = -0.25;
      base.headRotZ = 0.12;
      base.headRotY = -0.1;
      base.earFlap = Math.sin(t * 7.0) * 0.18;
      base.trunkLift = 0.35 + Math.sin(t * 6.0) * 0.12;
      break;
    }

    case 'correctCelebrate': {
      const hop = Math.abs(Math.sin(t * 7.5)) * 0.22;
      const cheer = Math.sin(t * 11.0) * 0.22;
      base.bodyY = hop;
      base.bodyRotY = Math.sin(t * 5.0) * 0.22;
      base.leftArmZ = 2.35 + cheer;
      base.rightArmZ = -2.35 - cheer;
      base.headRotX = -0.14;
      base.earFlap = 0.25 + Math.abs(Math.sin(t * 10.0)) * 0.25;
      base.trunkLift = 0.55 + Math.sin(t * 8.0) * 0.15;
      break;
    }

    case 'clap': {
      const clapIn = Math.abs(Math.sin(t * 10.5));
      base.leftArmX = -1.15;
      base.rightArmX = -1.15;
      base.leftArmY = -0.55 + clapIn * 0.42;
      base.rightArmY = 0.55 - clapIn * 0.42;
      base.leftArmZ = 0.35;
      base.rightArmZ = -0.35;
      base.bodyY = Math.abs(Math.sin(t * 5.25)) * 0.08;
      base.headRotX = -0.08 + clapIn * 0.1;
      base.earFlap = clapIn * 0.22;
      base.trunkLift = 0.3;
      break;
    }

    case 'tryAgain': {
      base.headRotY = Math.sin(t * 5.5) * 0.22;
      base.headRotZ = Math.sin(t * 2.75) * 0.08;
      base.leftArmZ = 0.65;
      base.rightArmZ = -0.65;
      base.leftArmX = -0.4;
      base.rightArmX = -0.4;
      break;
    }

    case 'encourage': {
      const nod = Math.sin(t * 6.0) * 0.12;
      base.headRotX = nod;
      base.leftArmZ = 1.65;
      base.rightArmZ = -1.65;
      base.leftArmX = -0.45;
      base.rightArmX = -0.45;
      base.bodyY = Math.abs(Math.sin(t * 3.5)) * 0.06;
      base.trunkLift = 0.28;
      break;
    }

    case 'thinking': {
      base.headRotZ = -0.18;
      base.headRotX = 0.1 + Math.sin(t * 3.0) * 0.05;
      base.rightArmX = -1.25;
      base.rightArmY = 0.35;
      base.rightArmZ = -0.45;
      base.leftArmZ = 0.35;
      break;
    }

    case 'smallHint': {
      // Friendly "idea!" gesture raising right hand
      base.rightArmZ = -1.95;
      base.rightArmX = -0.35;
      base.headRotZ = 0.12;
      base.bodyY = Math.abs(Math.sin(t * 4.0)) * 0.06;
      base.trunkLift = 0.25;
      break;
    }

    case 'guidedHint': {
      // Counting rhythm left-to-right for visual dots!
      const countBeat = Math.sin(t * 5.0);
      base.rightArmX = -1.05;
      base.rightArmZ = -0.85 + countBeat * 0.28;
      base.headRotY = countBeat * 0.18;
      base.headRotX = Math.abs(countBeat) * 0.08;
      break;
    }

    case 'stepByStep': {
      // Alternating left & right step-ladder gestures
      const alt = Math.sin(t * 4.5);
      base.leftArmX = -0.85 - Math.max(0, alt) * 0.45;
      base.rightArmX = -0.85 - Math.max(0, -alt) * 0.45;
      base.leftArmZ = 0.65;
      base.rightArmZ = -0.65;
      base.headRotZ = alt * 0.1;
      break;
    }

    case 'explain': {
      // Open-arms teacher explanation gesture
      const talkGesture = Math.sin(t * 4.8) * 0.18;
      base.leftArmX = -0.75;
      base.rightArmX = -0.75;
      base.leftArmZ = 0.95 + talkGesture;
      base.rightArmZ = -0.95 - talkGesture;
      base.headRotX = Math.sin(t * 3.6) * 0.08;
      base.headRotY = Math.sin(t * 2.2) * 0.12;
      break;
    }

    case 'pointLeft': {
      base.leftArmZ = 1.65;
      base.leftArmX = -0.2;
      base.headRotY = 0.35;
      break;
    }

    case 'pointRight': {
      base.rightArmZ = -1.65;
      base.rightArmX = -0.2;
      base.headRotY = -0.35;
      break;
    }

    case 'idle':
    default:
      break;
  }

  return base;
}

export function ProceduralCompanionModel({ agentId }: ProceduralCompanionProps) {
  const currentAction = useAgentStore((state) => state.currentAction);
  const actionOptions = useAgentStore((state) => state.actionOptions);
  const actionInstanceId = useAgentStore((state) => state.actionInstanceId);
  const finishAnimationToIdle = useAgentStore((state) => state.finishAnimationToIdle);
  const isSpeaking = useAgentStore((state) => state.isSpeaking);

  const rootRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Group>(null);
  const leftEarRef = useRef<THREE.Group>(null);
  const rightEarRef = useRef<THREE.Group>(null);
  const trunkRef = useRef<THREE.Group>(null);
  const hoverRingRef = useRef<THREE.Mesh>(null);

  const actionStartRef = useRef<number>(0);

  useEffect(() => {
    actionStartRef.current = 0;
  }, [currentAction, actionInstanceId]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (actionStartRef.current === 0) actionStartRef.current = t;

    if (actionOptions.duration && currentAction !== 'idle') {
      const elapsed = t - actionStartRef.current;
      if (elapsed > actionOptions.duration && (!isSpeaking || elapsed > 12)) {
        finishAnimationToIdle();
        return;
      }
    }

    const targets = computeJointTargets(currentAction, t);
    const k = Math.min(1, 9 * delta);

    if (rootRef.current) {
      const hoverOffset = agentId === 'blinkybot' ? Math.sin(t * 2.8) * 0.06 + 0.05 : 0;
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        targets.bodyY + hoverOffset,
        k
      );
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, targets.bodyRotX, k);
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, targets.bodyRotY, k);
      rootRef.current.rotation.z = THREE.MathUtils.lerp(rootRef.current.rotation.z, targets.bodyRotZ, k);
    }

    if (headRef.current) {
      headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, targets.headRotX, k);
      headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, targets.headRotY, k);
      headRef.current.rotation.z = THREE.MathUtils.lerp(headRef.current.rotation.z, targets.headRotZ, k);
    }

    if (leftArmRef.current) {
      leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, targets.leftArmX, k);
      leftArmRef.current.rotation.y = THREE.MathUtils.lerp(leftArmRef.current.rotation.y, targets.leftArmY, k);
      leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, targets.leftArmZ, k);
    }

    if (rightArmRef.current) {
      rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, targets.rightArmX, k);
      rightArmRef.current.rotation.y = THREE.MathUtils.lerp(rightArmRef.current.rotation.y, targets.rightArmY, k);
      rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, targets.rightArmZ, k);
    }

    // Natural eye blink every ~3.8 seconds
    const blinkPhase = t % 3.8;
    const isBlinking = blinkPhase < 0.11;
    const eyeScaleY = isBlinking ? 0.12 : 1.0;
    if (leftEyeRef.current) {
      leftEyeRef.current.scale.y = THREE.MathUtils.lerp(leftEyeRef.current.scale.y, eyeScaleY, 25 * delta);
    }
    if (rightEyeRef.current) {
      rightEyeRef.current.scale.y = THREE.MathUtils.lerp(rightEyeRef.current.scale.y, eyeScaleY, 25 * delta);
    }

    // Live Sinhala Speech Lip-Sync / Beak-Sync / LED Voice Pulse
    if (mouthRef.current) {
      const talkScale = isSpeaking ? 0.85 + Math.abs(Math.sin(t * 18.0)) * 0.85 : 1.0;
      mouthRef.current.scale.y = THREE.MathUtils.lerp(mouthRef.current.scale.y, talkScale, 20 * delta);
    }

    // Character-specific secondary motion (elephant ears & trunk / space hover ring)
    if (leftEarRef.current && rightEarRef.current) {
      leftEarRef.current.rotation.y = THREE.MathUtils.lerp(
        leftEarRef.current.rotation.y,
        0.32 + targets.earFlap,
        k
      );
      rightEarRef.current.rotation.y = THREE.MathUtils.lerp(
        rightEarRef.current.rotation.y,
        -0.32 - targets.earFlap,
        k
      );
    }

    if (trunkRef.current) {
      const speakTrunk = isSpeaking ? Math.sin(t * 14.0) * 0.08 : 0;
      trunkRef.current.rotation.x = THREE.MathUtils.lerp(
        trunkRef.current.rotation.x,
        -0.25 - targets.trunkLift + speakTrunk,
        k
      );
    }

    if (hoverRingRef.current) {
      const ringPulse = 1.0 + Math.sin(t * 4.0) * 0.08;
      hoverRingRef.current.scale.set(ringPulse, ringPulse, 1);
    }
  });

  // =========================================================================
  // 1. PUNCHI GAJA (පුංචි ගජා) — Friendly 3D Sri Lankan Baby Elephant
  // =========================================================================
  if (agentId === 'punchi_gaja') {
    return (
      <group position={[0, -0.08, 0]}>
        <group ref={rootRef}>
          {/* Chubby Body */}
          <mesh position={[0, -0.28, 0]} castShadow>
            <sphereGeometry args={[0.46, 32, 32]} />
            <meshStandardMaterial color="#60A5FA" roughness={0.45} metalness={0.05} />
          </mesh>
          {/* Soft Cream Belly Patch */}
          <mesh position={[0, -0.28, 0.34]} scale={[0.72, 0.82, 0.42]}>
            <sphereGeometry args={[0.42, 24, 24]} />
            <meshStandardMaterial color="#EFF6FF" roughness={0.6} />
          </mesh>

          {/* Chubby Feet + Ivory Toenails */}
          {[-0.22, 0.22].map((fx, idx) => (
            <group key={idx} position={[fx, -0.74, 0.06]}>
              <mesh castShadow>
                <cylinderGeometry args={[0.15, 0.17, 0.24, 24]} />
                <meshStandardMaterial color="#3B82F6" roughness={0.5} />
              </mesh>
              {[-0.06, 0, 0.06].map((nx, nIdx) => (
                <mesh key={nIdx} position={[nx, -0.09, 0.15]}>
                  <sphereGeometry args={[0.032, 12, 12]} />
                  <meshStandardMaterial color="#F8FAFC" roughness={0.3} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Articulated Left Arm (Character's Left = +X) */}
          <group ref={leftArmRef} position={[0.42, -0.08, 0.02]}>
            <mesh position={[0.08, -0.18, 0]} rotation={[0, 0, 0.22]} castShadow>
              <capsuleGeometry args={[0.105, 0.24, 12, 20]} />
              <meshStandardMaterial color="#60A5FA" roughness={0.45} />
            </mesh>
            <mesh position={[0.13, -0.34, 0.02]}>
              <sphereGeometry args={[0.115, 18, 18]} />
              <meshStandardMaterial color="#93C5FD" roughness={0.45} />
            </mesh>
          </group>

          {/* Articulated Right Arm (Character's Right = -X) */}
          <group ref={rightArmRef} position={[-0.42, -0.08, 0.02]}>
            <mesh position={[-0.08, -0.18, 0]} rotation={[0, 0, -0.22]} castShadow>
              <capsuleGeometry args={[0.105, 0.24, 12, 20]} />
              <meshStandardMaterial color="#60A5FA" roughness={0.45} />
            </mesh>
            <mesh position={[-0.13, -0.34, 0.02]}>
              <sphereGeometry args={[0.115, 18, 18]} />
              <meshStandardMaterial color="#93C5FD" roughness={0.45} />
            </mesh>
          </group>

          {/* Expressive Elephant Head */}
          <group ref={headRef} position={[0, 0.34, 0.04]}>
            <mesh castShadow>
              <sphereGeometry args={[0.42, 32, 32]} />
              <meshStandardMaterial color="#60A5FA" roughness={0.42} />
            </mesh>

            {/* Golden Sri Lankan Perahera Headband Crown Gem */}
            <mesh position={[0, 0.32, 0.25]} rotation={[0.35, 0, 0]}>
              <octahedronGeometry args={[0.075, 0]} />
              <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.35} metalness={0.6} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0.39, 0.06]}>
              <sphereGeometry args={[0.055, 16, 16]} />
              <meshStandardMaterial color="#FBBF24" metalness={0.5} roughness={0.25} />
            </mesh>

            {/* Big Floppy Left Ear (+X) */}
            <group ref={leftEarRef} position={[0.36, 0.04, -0.04]} rotation={[0, 0.32, -0.12]}>
              <mesh position={[0.16, 0, 0]} scale={[1.05, 1.32, 0.24]} castShadow>
                <sphereGeometry args={[0.24, 24, 24]} />
                <meshStandardMaterial color="#3B82F6" roughness={0.48} />
              </mesh>
              <mesh position={[0.15, -0.01, 0.04]} scale={[0.78, 1.02, 0.16]}>
                <sphereGeometry args={[0.22, 20, 20]} />
                <meshStandardMaterial color="#F9A8D4" roughness={0.55} />
              </mesh>
            </group>

            {/* Big Floppy Right Ear (-X) */}
            <group ref={rightEarRef} position={[-0.36, 0.04, -0.04]} rotation={[0, -0.32, 0.12]}>
              <mesh position={[-0.16, 0, 0]} scale={[1.05, 1.32, 0.24]} castShadow>
                <sphereGeometry args={[0.24, 24, 24]} />
                <meshStandardMaterial color="#3B82F6" roughness={0.48} />
              </mesh>
              <mesh position={[-0.15, -0.01, 0.04]} scale={[0.78, 1.02, 0.16]}>
                <sphereGeometry args={[0.22, 20, 20]} />
                <meshStandardMaterial color="#F9A8D4" roughness={0.55} />
              </mesh>
            </group>

            {/* Glossy Blinking Eyes + Rosy Cheeks */}
            <group position={[-0.15, 0.08, 0.36]}>
              <mesh ref={rightEyeRef}>
                <sphereGeometry args={[0.062, 18, 18]} />
                <meshStandardMaterial color="#0F172A" roughness={0.15} />
              </mesh>
              <mesh position={[0.02, 0.022, 0.05]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
            </group>
            <group position={[0.15, 0.08, 0.36]}>
              <mesh ref={leftEyeRef}>
                <sphereGeometry args={[0.062, 18, 18]} />
                <meshStandardMaterial color="#0F172A" roughness={0.15} />
              </mesh>
              <mesh position={[0.02, 0.022, 0.05]}>
                <sphereGeometry args={[0.018, 10, 10]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
            </group>

            {/* Rosy Cheeks */}
            <mesh position={[-0.23, -0.03, 0.33]} scale={[1, 0.65, 0.4]}>
              <sphereGeometry args={[0.055, 14, 14]} />
              <meshStandardMaterial color="#F472B6" roughness={0.6} />
            </mesh>
            <mesh position={[0.23, -0.03, 0.33]} scale={[1, 0.65, 0.4]}>
              <sphereGeometry args={[0.055, 14, 14]} />
              <meshStandardMaterial color="#F472B6" roughness={0.6} />
            </mesh>

            {/* Cute Mini Ivory Tusks */}
            <mesh position={[-0.11, -0.11, 0.37]} rotation={[0.75, 0, -0.15]}>
              <coneGeometry args={[0.032, 0.11, 14]} />
              <meshStandardMaterial color="#FFFBEB" roughness={0.25} />
            </mesh>
            <mesh position={[0.11, -0.11, 0.37]} rotation={[0.75, 0, 0.15]}>
              <coneGeometry args={[0.032, 0.11, 14]} />
              <meshStandardMaterial color="#FFFBEB" roughness={0.25} />
            </mesh>

            {/* Speaking Smile Mouth (under trunk base) */}
            <group ref={mouthRef} position={[0, -0.16, 0.36]}>
              <mesh scale={[1.2, 0.65, 0.5]}>
                <sphereGeometry args={[0.048, 14, 14]} />
                <meshStandardMaterial color="#FB7185" roughness={0.4} />
              </mesh>
            </group>

            {/* Articulated Cute Curved Trunk */}
            <group ref={trunkRef} position={[0, -0.05, 0.38]} rotation={[-0.25, 0, 0]}>
              <mesh position={[0, -0.1, 0.06]} rotation={[0.35, 0, 0]} castShadow>
                <capsuleGeometry args={[0.075, 0.18, 12, 18]} />
                <meshStandardMaterial color="#60A5FA" roughness={0.42} />
              </mesh>
              <mesh position={[0, -0.21, 0.16]} rotation={[1.05, 0, 0]}>
                <capsuleGeometry args={[0.058, 0.11, 10, 16]} />
                <meshStandardMaterial color="#93C5FD" roughness={0.42} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    );
  }

  // =========================================================================
  // 2. TIKIRI OWL (ටිකිරි බකමූණා) — Wise 3D Forest Owl Teacher
  // =========================================================================
  if (agentId === 'tikiri_owl') {
    return (
      <group position={[0, -0.06, 0]}>
        <group ref={rootRef}>
          {/* Plump Feathered Owl Body */}
          <mesh position={[0, -0.24, 0]} scale={[1, 1.12, 0.92]} castShadow>
            <sphereGeometry args={[0.45, 32, 32]} />
            <meshStandardMaterial color="#D97706" roughness={0.5} />
          </mesh>
          {/* Cream Feather Belly Shield */}
          <mesh position={[0, -0.26, 0.28]} scale={[0.76, 0.88, 0.45]}>
            <sphereGeometry args={[0.43, 28, 28]} />
            <meshStandardMaterial color="#FEF3C7" roughness={0.58} />
          </mesh>
          {/* Cute Belly Feather Chevrons */}
          {[-0.14, 0, 0.14].map((fx, i) => (
            <mesh key={i} position={[fx, -0.22 - Math.abs(fx) * 0.2, 0.46]} rotation={[0, 0, Math.PI]}>
              <coneGeometry args={[0.038, 0.07, 3]} />
              <meshStandardMaterial color="#B45309" roughness={0.5} />
            </mesh>
          ))}

          {/* Orange Owl Talons */}
          {[-0.17, 0.17].map((tx, idx) => (
            <group key={idx} position={[tx, -0.76, 0.08]}>
              {[-0.045, 0, 0.045].map((cx, cIdx) => (
                <mesh key={cIdx} position={[cx, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
                  <capsuleGeometry args={[0.028, 0.09, 8, 12]} />
                  <meshStandardMaterial color="#F97316" roughness={0.4} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Articulated Left Feathered Wing (+X) */}
          <group ref={leftArmRef} position={[0.42, -0.05, 0]}>
            <mesh position={[0.09, -0.2, 0]} rotation={[0, 0, 0.18]} scale={[0.52, 1.15, 0.82]} castShadow>
              <sphereGeometry args={[0.24, 22, 22]} />
              <meshStandardMaterial color="#B45309" roughness={0.48} />
            </mesh>
          </group>

          {/* Articulated Right Feathered Wing (-X) */}
          <group ref={rightArmRef} position={[-0.42, -0.05, 0]}>
            <mesh position={[-0.09, -0.2, 0]} rotation={[0, 0, -0.18]} scale={[0.52, 1.15, 0.82]} castShadow>
              <sphereGeometry args={[0.24, 22, 22]} />
              <meshStandardMaterial color="#B45309" roughness={0.48} />
            </mesh>
          </group>

          {/* Wise Owl Head */}
          <group ref={headRef} position={[0, 0.34, 0.03]}>
            <mesh scale={[1.08, 0.96, 0.96]} castShadow>
              <sphereGeometry args={[0.41, 32, 32]} />
              <meshStandardMaterial color="#D97706" roughness={0.46} />
            </mesh>

            {/* Cute Owl Ear Tufts */}
            <mesh position={[-0.29, 0.34, 0.04]} rotation={[0, 0, 0.42]}>
              <coneGeometry args={[0.11, 0.24, 16]} />
              <meshStandardMaterial color="#92400E" roughness={0.5} />
            </mesh>
            <mesh position={[0.29, 0.34, 0.04]} rotation={[0, 0, -0.42]}>
              <coneGeometry args={[0.11, 0.24, 16]} />
              <meshStandardMaterial color="#92400E" roughness={0.5} />
            </mesh>

            {/* Mini Scholar Mortarboard Cap on Top */}
            <group position={[0, 0.4, 0]}>
              <mesh position={[0, 0.03, 0]} rotation={[0.08, Math.PI / 4, 0]}>
                <boxGeometry args={[0.34, 0.028, 0.34]} />
                <meshStandardMaterial color="#1E293B" roughness={0.4} />
              </mesh>
              <mesh position={[0, -0.01, 0]}>
                <cylinderGeometry args={[0.13, 0.15, 0.07, 20]} />
                <meshStandardMaterial color="#334155" roughness={0.45} />
              </mesh>
              <mesh position={[0.16, 0.02, 0.12]}>
                <sphereGeometry args={[0.028, 10, 10]} />
                <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.3} />
              </mesh>
            </group>

            {/* Big Owl Facial Discs & Expressive Blinking Eyes */}
            {[-0.165, 0.165].map((ex, idx) => (
              <group key={idx} position={[ex, 0.05, 0.31]}>
                {/* Cream Eye Disc */}
                <mesh scale={[1, 1, 0.35]}>
                  <sphereGeometry args={[0.155, 24, 24]} />
                  <meshStandardMaterial color="#FFFBEB" roughness={0.5} />
                </mesh>
                {/* Golden Iris Ring */}
                <mesh position={[0, 0, 0.04]} scale={[1, 1, 0.4]}>
                  <sphereGeometry args={[0.105, 20, 20]} />
                  <meshStandardMaterial color="#F59E0B" roughness={0.25} />
                </mesh>
                {/* Glossy Pupil (Blinks!) */}
                <mesh ref={idx === 0 ? rightEyeRef : leftEyeRef} position={[0, 0, 0.065]}>
                  <sphereGeometry args={[0.068, 18, 18]} />
                  <meshStandardMaterial color="#0F172A" roughness={0.12} />
                </mesh>
                {/* Eye Sparkle */}
                <mesh position={[0.024, 0.026, 0.12]}>
                  <sphereGeometry args={[0.02, 10, 10]} />
                  <meshBasicMaterial color="#FFFFFF" />
                </mesh>
              </group>
            ))}

            {/* Animated Speaking Golden Beak (Synced to Sinhala Voice!) */}
            <group ref={mouthRef} position={[0, -0.07, 0.39]}>
              <mesh rotation={[Math.PI * 0.65, 0, 0]}>
                <coneGeometry args={[0.075, 0.15, 16]} />
                <meshStandardMaterial color="#FBBF24" roughness={0.3} metalness={0.15} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    );
  }

  // =========================================================================
  // 3. THARU BOT / BLINKYBOT (තරු බොට්) — Cosmic Hover-Astro 3D Companion
  // =========================================================================
  const isHappy = currentAction === 'correctCelebrate' || currentAction === 'clap';
  const ledColor = isHappy ? '#34D399' : '#38BDF8';

  return (
    <group position={[0, -0.04, 0]}>
      {/* Anti-Gravity Glowing Cyan Hover Ring on Floor */}
      <mesh ref={hoverRingRef} position={[0, -0.78, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.32, 0.026, 14, 36]} />
        <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.2} />
      </mesh>

      <group ref={rootRef}>
        {/* Sleek Pearlescent Hover-Pod Torso */}
        <mesh position={[0, -0.24, 0]} scale={[0.95, 1.08, 0.88]} castShadow>
          <capsuleGeometry args={[0.28, 0.24, 18, 28]} />
          <meshStandardMaterial color="#F8FAFC" roughness={0.22} metalness={0.25} />
        </mesh>

        {/* Royal Indigo Chest Core & Glowing Star Emblem */}
        <mesh position={[0, -0.22, 0.23]} scale={[0.85, 0.75, 0.3]}>
          <sphereGeometry args={[0.2, 22, 22]} />
          <meshStandardMaterial color="#312E81" roughness={0.3} metalness={0.4} />
        </mesh>
        <mesh position={[0, -0.22, 0.29]} rotation={[0, 0, Math.PI / 4]}>
          <octahedronGeometry args={[0.065, 0]} />
          <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.1} />
        </mesh>

        {/* Twin Mini Jetpack Thrusters on Back */}
        {[-0.14, 0.14].map((jx, i) => (
          <mesh key={i} position={[jx, -0.22, -0.24]}>
            <cylinderGeometry args={[0.065, 0.08, 0.24, 16]} />
            <meshStandardMaterial color="#6366F1" roughness={0.3} metalness={0.5} />
          </mesh>
        ))}

        {/* Articulated Left Space-Glove Arm (+X) */}
        <group ref={leftArmRef} position={[0.35, -0.06, 0]}>
          <mesh position={[0.08, -0.17, 0]} rotation={[0, 0, 0.2]} castShadow>
            <capsuleGeometry args={[0.075, 0.22, 12, 18]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.25} metalness={0.3} />
          </mesh>
          <mesh position={[0.12, -0.32, 0]}>
            <sphereGeometry args={[0.095, 18, 18]} />
            <meshStandardMaterial color="#6366F1" roughness={0.3} metalness={0.35} />
          </mesh>
        </group>

        {/* Articulated Right Space-Glove Arm (-X) */}
        <group ref={rightArmRef} position={[-0.35, -0.06, 0]}>
          <mesh position={[-0.08, -0.17, 0]} rotation={[0, 0, -0.2]} castShadow>
            <capsuleGeometry args={[0.075, 0.22, 12, 18]} />
            <meshStandardMaterial color="#E2E8F0" roughness={0.25} metalness={0.3} />
          </mesh>
          <mesh position={[-0.12, -0.32, 0]}>
            <sphereGeometry args={[0.095, 18, 18]} />
            <meshStandardMaterial color="#6366F1" roughness={0.3} metalness={0.35} />
          </mesh>
        </group>

        {/* Futuristic Space Helmet Head + Panoramic LED Visor */}
        <group ref={headRef} position={[0, 0.32, 0]}>
          <mesh scale={[1.12, 0.96, 1.0]} castShadow>
            <sphereGeometry args={[0.38, 32, 32]} />
            <meshStandardMaterial color="#F8FAFC" roughness={0.18} metalness={0.28} />
          </mesh>

          {/* Indigo Side Ear Pods */}
          {[-0.41, 0.41].map((px, i) => (
            <mesh key={i} position={[px, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.11, 0.11, 0.08, 20]} />
              <meshStandardMaterial color="#4F46E5" roughness={0.3} metalness={0.45} />
            </mesh>
          ))}

          {/* Glowing Golden Star Antenna on Helmet Top */}
          <mesh position={[0, 0.41, 0]}>
            <cylinderGeometry args={[0.02, 0.025, 0.14, 12]} />
            <meshStandardMaterial color="#94A3B8" metalness={0.6} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.5, 0]}>
            <sphereGeometry args={[0.058, 16, 16]} />
            <meshStandardMaterial color="#FBBF24" emissive="#F59E0B" emissiveIntensity={0.95} />
          </mesh>

          {/* Dark Glass Panoramic Visor */}
          <mesh position={[0, 0.01, 0.18]} scale={[0.96, 0.72, 0.68]}>
            <sphereGeometry args={[0.34, 28, 28]} />
            <meshStandardMaterial color="#0F172A" roughness={0.1} metalness={0.7} />
          </mesh>

          {/* Glowing Digital LED Eyes inside Visor */}
          <mesh ref={rightEyeRef} position={[-0.13, 0.04, 0.39]} scale={[1, 1.25, 0.35]}>
            <sphereGeometry args={[0.058, 18, 18]} />
            <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.4} />
          </mesh>
          <mesh ref={leftEyeRef} position={[0.13, 0.04, 0.39]} scale={[1, 1.25, 0.35]}>
            <sphereGeometry args={[0.058, 18, 18]} />
            <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.4} />
          </mesh>

          {/* Digital Voice Equalizer Mouth Bar (Pulses when speaking Sinhala!) */}
          <group ref={mouthRef} position={[0, -0.09, 0.39]}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.022, 0.09, 8, 12]} />
              <meshStandardMaterial color={ledColor} emissive={ledColor} emissiveIntensity={1.3} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
