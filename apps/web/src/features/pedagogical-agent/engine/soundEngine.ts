/**
 * ADHD-Friendly Psychoacoustic Sound Engine (Task 4 — Shared Unlocked AudioContext)
 *
 * Uses a single shared unlocked Web Audio `AudioContext` (shared with `voiceEngine.ts`)
 * so user clicks synchronously unlock BOTH musical chimes and live Sinhala voice playback.
 *
 * Synthesizes warm, clearly audible musical instruments (zero harsh square waves or static):
 *  - Wooden Marimba / Kalimba notes (fundamental sine + warm triangle octave overtone)
 *  - Soft Celesta Bell Chimes (harmonized C-major / F-major pentatonic intervals)
 *  - Non-Punitive Gentle Retry Cue (warm upward interval — never a harsh descending error buzzer)
 *  - Ascending Pentatonic Bubble-Pops for concrete 1..20 dot counting
 */

import type { AgentConfig } from '../types/agent.types';

export type UiSoundType =
  | 'dot_pop'
  | 'card_tap'
  | 'hint_open'
  | 'calm_breath'
  | 'focus_chime'
  | 'session_win';

const AudioCtxCtor =
  typeof window !== 'undefined'
    ? window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    : null;

let sharedCtx: AudioContext | null = null;
let masterFilter: BiquadFilterNode | null = null;
let unlockListenersAttached = false;

export const initAudio = (): AudioContext | null => {
  if (!AudioCtxCtor) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtxCtor();
    // Warmth filter at 4800 Hz: keeps notes bright & clearly audible on laptop speakers without harshness
    masterFilter = sharedCtx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 4800;
    masterFilter.Q.value = 0.7;
    masterFilter.connect(sharedCtx.destination);
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
};

// Attach global one-time gesture unlockers so the first click anywhere unlocks Web Audio
if (typeof window !== 'undefined' && !unlockListenersAttached) {
  unlockListenersAttached = true;
  const unlock = () => {
    const c = initAudio();
    if (c && c.state === 'running') {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
}

function getOutputNode(audioCtx: AudioContext): AudioNode {
  return masterFilter || audioCtx.destination;
}

/**
 * Plays a warm, clearly audible wooden Marimba / Kalimba note on laptop & desktop speakers.
 */
function playMarimbaNote(
  freq: number,
  startTime: number,
  duration = 0.34,
  volume = 0.22
): void {
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const out = getOutputNode(audioCtx);

  // Warm triangle + sine body so laptop speakers reproduce lower notes clearly
  const fundOsc = audioCtx.createOscillator();
  const fundGain = audioCtx.createGain();
  fundOsc.type = 'triangle';
  fundOsc.frequency.setValueAtTime(freq, startTime);

  fundGain.gain.setValueAtTime(0.0001, startTime);
  fundGain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
  fundGain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  fundOsc.connect(fundGain);
  fundGain.connect(out);

  // Octave wooden mallet harmonic
  const harmOsc = audioCtx.createOscillator();
  const harmGain = audioCtx.createGain();
  harmOsc.type = 'sine';
  harmOsc.frequency.setValueAtTime(freq * 2, startTime);

  const harmDur = Math.min(0.14, duration * 0.5);
  harmGain.gain.setValueAtTime(0.0001, startTime);
  harmGain.gain.linearRampToValueAtTime(volume * 0.35, startTime + 0.008);
  harmGain.gain.exponentialRampToValueAtTime(0.0008, startTime + harmDur);

  harmOsc.connect(harmGain);
  harmGain.connect(out);

  fundOsc.start(startTime);
  fundOsc.stop(startTime + duration + 0.03);
  harmOsc.start(startTime);
  harmOsc.stop(startTime + harmDur + 0.03);
}

/**
 * Plays a gentle, resonant Celesta Bell / Pad note.
 */
function playSoftBell(
  freq: number,
  startTime: number,
  duration = 0.55,
  volume = 0.18
): void {
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const out = getOutputNode(audioCtx);

  const osc1 = audioCtx.createOscillator();
  const osc2 = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startTime);
  osc2.frequency.setValueAtTime(freq * 1.003, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(out);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.03);
  osc2.stop(startTime + duration + 0.03);
}

const PENTATONIC_FREQS = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66,// D6
  1318.51 // E6
];

function playPentatonicPop(stepIndex = 1, volume = 0.24): void {
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const out = getOutputNode(audioCtx);
  const t = audioCtx.currentTime;

  const baseFreq = PENTATONIC_FREQS[(Math.max(1, stepIndex) - 1) % PENTATONIC_FREQS.length];
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(baseFreq * 0.8, t);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, t + 0.06);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

  osc.connect(gain);
  gain.connect(out);

  osc.start(t);
  osc.stop(t + 0.18);
}

/**
 * Synchronized 3D Agent Action Musical Cues.
 */
export const playAgentSound = (actionName: string, config?: AgentConfig): void => {
  const audioCtx = initAudio();
  if (!audioCtx) return;

  const t = audioCtx.currentTime;
  const rawPitch = config?.voice?.pitch ?? 1.0;
  const p = Math.max(0.9, Math.min(1.08, rawPitch === 1.2 ? 1.0 : rawPitch));

  switch (actionName) {
    case 'wave':
      playMarimbaNote(523.25 * p, t, 0.24, 0.20);
      playMarimbaNote(659.25 * p, t + 0.09, 0.26, 0.21);
      playSoftBell(783.99 * p, t + 0.18, 0.4, 0.19);
      break;

    case 'correctCelebrate':
      playMarimbaNote(523.25 * p, t, 0.22, 0.23);
      playMarimbaNote(659.25 * p, t + 0.08, 0.24, 0.24);
      playMarimbaNote(783.99 * p, t + 0.16, 0.28, 0.25);
      playMarimbaNote(1046.5 * p, t + 0.25, 0.5, 0.26);
      playSoftBell(523.25 * p, t + 0.25, 0.52, 0.15);
      break;

    case 'clap':
      playMarimbaNote(587.33 * p, t, 0.2, 0.21);
      playMarimbaNote(659.25 * p, t + 0.08, 0.2, 0.22);
      playMarimbaNote(783.99 * p, t + 0.16, 0.24, 0.23);
      playSoftBell(1046.5 * p, t + 0.24, 0.46, 0.22);
      break;

    case 'tryAgain':
      // Warm encouraging upward fourth (G4 -> C5, zero harsh buzzer)
      playSoftBell(392.0 * p, t, 0.28, 0.20);
      playMarimbaNote(523.25 * p, t + 0.12, 0.34, 0.21);
      break;

    case 'encourage':
      playSoftBell(349.23 * p, t, 0.5, 0.17);
      playSoftBell(440.0 * p, t + 0.05, 0.5, 0.17);
      playMarimbaNote(523.25 * p, t + 0.15, 0.42, 0.20);
      break;

    case 'thinking':
      playMarimbaNote(659.25 * p, t, 0.22, 0.18);
      playSoftBell(783.99 * p, t + 0.14, 0.34, 0.17);
      break;

    case 'smallHint':
      // Hint 1 Discovery Chime (C5 -> G5)
      playMarimbaNote(523.25 * p, t, 0.22, 0.21);
      playSoftBell(783.99 * p, t + 0.1, 0.34, 0.20);
      break;

    case 'guidedHint':
      // Hint 2 Dot-Counting Chime (D5 -> A5)
      playMarimbaNote(587.33 * p, t, 0.22, 0.22);
      playSoftBell(880.0 * p, t + 0.1, 0.35, 0.21);
      break;

    case 'stepByStep':
      // Hint 3 Step Ladder Chime (E5 -> G5 -> C6)
      playMarimbaNote(659.25 * p, t, 0.2, 0.21);
      playMarimbaNote(783.99 * p, t + 0.08, 0.22, 0.22);
      playSoftBell(1046.5 * p, t + 0.16, 0.36, 0.22);
      break;

    case 'explain':
      // Hint 4 Guided Resolution Chime (F5 -> A5 -> C6)
      playMarimbaNote(698.46 * p, t, 0.2, 0.22);
      playMarimbaNote(880.0 * p, t + 0.09, 0.24, 0.23);
      playSoftBell(1046.5 * p, t + 0.18, 0.4, 0.23);
      break;

    case 'pointLeft':
    case 'pointRight':
      playMarimbaNote(783.99 * p, t, 0.18, 0.20);
      break;
  }
};

export const playUiSound = (type: UiSoundType, stepIndex = 1, muted = false): void => {
  if (muted) return;
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const t = audioCtx.currentTime;

  switch (type) {
    case 'dot_pop':
      playPentatonicPop(stepIndex, 0.24);
      break;

    case 'card_tap':
      playMarimbaNote(523.25, t, 0.12, 0.16);
      break;

    case 'hint_open':
      playMarimbaNote(587.33, t, 0.18, 0.20);
      playSoftBell(880.0, t + 0.09, 0.3, 0.19);
      break;

    case 'calm_breath':
      playSoftBell(349.23, t, 0.65, 0.18);
      playSoftBell(440.0, t + 0.12, 0.65, 0.18);
      playSoftBell(523.25, t + 0.24, 0.7, 0.20);
      break;

    case 'focus_chime':
      playSoftBell(659.25, t, 0.34, 0.21);
      playMarimbaNote(987.77, t + 0.13, 0.4, 0.22);
      break;

    case 'session_win':
      playMarimbaNote(523.25, t, 0.24, 0.23);
      playMarimbaNote(587.33, t + 0.09, 0.24, 0.23);
      playMarimbaNote(659.25, t + 0.18, 0.26, 0.24);
      playMarimbaNote(783.99, t + 0.27, 0.3, 0.25);
      playMarimbaNote(1046.5, t + 0.38, 0.62, 0.27);
      playSoftBell(523.25, t + 0.38, 0.68, 0.16);
      playSoftBell(659.25, t + 0.38, 0.68, 0.15);
      break;
  }
};
