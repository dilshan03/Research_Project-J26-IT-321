/**
 * ADHD-Friendly Psychoacoustic Sound Engine (Task 4 — Research Panel Audio Upgrade)
 *
 * Replaces harsh raw square-wave oscillators and static white-noise bursts with
 * soothing, low-arousal musical instruments synthesized cleanly via Web Audio API:
 *  - Wooden Marimba / Kalimba notes (pure sine fundamental + soft octave harmonic + lowpass warmth)
 *  - Soft Celesta Bell Chimes (harmonized C-major / F-major pentatonic intervals, zero dissonance)
 *  - Non-Punitive Gentle Retry Cue (warm upward interval — never a harsh descending error buzzer)
 *  - Ascending Pentatonic Bubble-Pops for concrete 1..20 dot counting
 *  - Kept at gentle, balanced gain so chimes lead smoothly into spoken Sinhala TTS without masking speech.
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

let ctx: AudioContext | null = null;
let masterFilter: BiquadFilterNode | null = null;

export const initAudio = (): AudioContext | null => {
  if (!AudioCtxCtor) return null;
  if (!ctx) {
    ctx = new AudioCtxCtor();
    // Global warmth low-pass filter (eliminates shrill high-frequency piercing harmonics)
    masterFilter = ctx.createBiquadFilter();
    masterFilter.type = 'lowpass';
    masterFilter.frequency.value = 3200;
    masterFilter.Q.value = 0.7;
    masterFilter.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
};

function getOutputNode(audioCtx: AudioContext): AudioNode {
  return masterFilter || audioCtx.destination;
}

/**
 * Plays a warm wooden Marimba / Kalimba note (fundamental sine + soft 2nd harmonic)
 * with click-free soft attack and natural acoustic decay.
 */
function playMarimbaNote(
  freq: number,
  startTime: number,
  duration = 0.32,
  volume = 0.085
): void {
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const out = getOutputNode(audioCtx);

  // Fundamental body tone
  const fundOsc = audioCtx.createOscillator();
  const fundGain = audioCtx.createGain();
  fundOsc.type = 'sine';
  fundOsc.frequency.setValueAtTime(freq, startTime);

  fundGain.gain.setValueAtTime(0.0001, startTime);
  fundGain.gain.linearRampToValueAtTime(volume, startTime + 0.012);
  fundGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  fundOsc.connect(fundGain);
  fundGain.connect(out);

  // Soft wooden mallet octave harmonic (decays quickly for warm hollow timber)
  const harmOsc = audioCtx.createOscillator();
  const harmGain = audioCtx.createGain();
  harmOsc.type = 'triangle';
  harmOsc.frequency.setValueAtTime(freq * 2, startTime);

  const harmDur = Math.min(0.11, duration * 0.45);
  harmGain.gain.setValueAtTime(0.0001, startTime);
  harmGain.gain.linearRampToValueAtTime(volume * 0.22, startTime + 0.008);
  harmGain.gain.exponentialRampToValueAtTime(0.0005, startTime + harmDur);

  harmOsc.connect(harmGain);
  harmGain.connect(out);

  fundOsc.start(startTime);
  fundOsc.stop(startTime + duration + 0.02);
  harmOsc.start(startTime);
  harmOsc.stop(startTime + harmDur + 0.02);
}

/**
 * Plays a gentle, airy bell / pad note for calming co-regulation and soft chimes.
 */
function playSoftBell(
  freq: number,
  startTime: number,
  duration = 0.55,
  volume = 0.065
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
  osc2.frequency.setValueAtTime(freq * 1.003, startTime); // subtle warm shimmer

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  osc1.connect(gain);
  osc2.connect(gain);
  gain.connect(out);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.03);
  osc2.stop(startTime + duration + 0.03);
}

/**
 * Plays a tactile bubble-pop pitch-scaled along a soothing C-major pentatonic scale
 * when the child taps numbered counting dots (1..20) or option cards.
 */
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

function playPentatonicPop(stepIndex = 1, volume = 0.08): void {
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const out = getOutputNode(audioCtx);
  const t = audioCtx.currentTime;

  const baseFreq = PENTATONIC_FREQS[(Math.max(1, stepIndex) - 1) % PENTATONIC_FREQS.length];
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(baseFreq * 0.82, t);
  osc.frequency.exponentialRampToValueAtTime(baseFreq, t + 0.055);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.14);

  osc.connect(gain);
  gain.connect(out);

  osc.start(t);
  osc.stop(t + 0.16);
}

/**
 * Synchronized 3D Agent Action Musical Cues.
 * Tuned toconcert pitch (C-major / F-major pentatonic) with subtle agent pitch offset.
 */
export const playAgentSound = (actionName: string, config?: AgentConfig): void => {
  const audioCtx = initAudio();
  if (!audioCtx) return;

  const t = audioCtx.currentTime;
  // Clamp agent pitch offset gently around 1.0 so musical intervals remain in tune and never shrill
  const rawPitch = config?.voice?.pitch ?? 1.0;
  const p = Math.max(0.9, Math.min(1.08, rawPitch === 1.2 ? 1.0 : rawPitch));

  switch (actionName) {
    case 'wave':
      // Friendly welcoming 3-note kalimba chime (C5 -> E5 -> G5)
      playMarimbaNote(523.25 * p, t, 0.24, 0.075);
      playMarimbaNote(659.25 * p, t + 0.1, 0.26, 0.08);
      playSoftBell(783.99 * p, t + 0.2, 0.42, 0.07);
      break;

    case 'correctCelebrate':
      // Joyful uplifting C-major marimba fanfare + warm octave bloom
      playMarimbaNote(523.25 * p, t, 0.22, 0.09);        // C5
      playMarimbaNote(659.25 * p, t + 0.09, 0.24, 0.09); // E5
      playMarimbaNote(783.99 * p, t + 0.18, 0.28, 0.095);// G5
      playMarimbaNote(1046.5 * p, t + 0.28, 0.52, 0.105);// C6
      playSoftBell(523.25 * p, t + 0.28, 0.55, 0.055);   // Warm root harmony
      break;

    case 'clap':
      // Sparkling 4-note pentatonic victory arpeggio (D5 -> E5 -> G5 -> A5 -> C6)
      playMarimbaNote(587.33 * p, t, 0.2, 0.08);
      playMarimbaNote(659.25 * p, t + 0.08, 0.2, 0.085);
      playMarimbaNote(783.99 * p, t + 0.16, 0.24, 0.09);
      playSoftBell(1046.5 * p, t + 0.25, 0.48, 0.085);
      break;

    case 'tryAgain':
      // Non-punitive, warm encouraging two-note gentle lift (G4 -> C5, NO sad downward buzzer!)
      playSoftBell(392.0 * p, t, 0.3, 0.07);
      playMarimbaNote(440.0 * p, t + 0.14, 0.36, 0.075);
      break;

    case 'encourage':
      // Soothing co-regulation warm Fmaj7 interval (F4 + A4 -> C5) for impulse braking & calm breathing
      playSoftBell(349.23 * p, t, 0.55, 0.06);
      playSoftBell(440.0 * p, t + 0.05, 0.55, 0.06);
      playMarimbaNote(523.25 * p, t + 0.18, 0.45, 0.075);
      break;

    case 'thinking':
      // Two delicate water-drop kalimba notes (E5 -> G5) — zero harsh square waves
      playMarimbaNote(659.25 * p, t, 0.24, 0.06);
      playSoftBell(783.99 * p, t + 0.16, 0.36, 0.055);
      break;

    case 'smallHint':
      // Tier 1 Discovery Chime (C5 -> G5)
      playMarimbaNote(523.25 * p, t, 0.22, 0.07);
      playSoftBell(783.99 * p, t + 0.11, 0.35, 0.07);
      break;

    case 'guidedHint':
      // Tier 2 Dot-Counting Chime (D5 -> A5)
      playMarimbaNote(587.33 * p, t, 0.22, 0.075);
      playSoftBell(880.0 * p, t + 0.11, 0.36, 0.075);
      break;

    case 'stepByStep':
      // Tier 3 Step Ladder Chime (E5 -> G5 -> C6)
      playMarimbaNote(659.25 * p, t, 0.2, 0.07);
      playMarimbaNote(783.99 * p, t + 0.09, 0.22, 0.075);
      playSoftBell(1046.5 * p, t + 0.18, 0.38, 0.075);
      break;

    case 'explain':
      // Tier 4 Guided Resolution Chime (F5 -> A5 -> C6)
      playMarimbaNote(698.46 * p, t, 0.2, 0.075);
      playMarimbaNote(880.0 * p, t + 0.1, 0.24, 0.08);
      playSoftBell(1046.5 * p, t + 0.2, 0.42, 0.08);
      break;

    case 'pointLeft':
    case 'pointRight':
      // Crisp wooden orienting tap (G5)
      playMarimbaNote(783.99 * p, t, 0.18, 0.07);
      break;
  }
};

/**
 * Pleasant tactile & milestone UI micro-sounds for ADHD engagement.
 */
export const playUiSound = (type: UiSoundType, stepIndex = 1, muted = false): void => {
  if (muted) return;
  const audioCtx = initAudio();
  if (!audioCtx) return;
  const t = audioCtx.currentTime;

  switch (type) {
    case 'dot_pop':
      playPentatonicPop(stepIndex, 0.085);
      break;

    case 'card_tap':
      playMarimbaNote(493.88, t, 0.1, 0.05);
      break;

    case 'hint_open':
      playMarimbaNote(587.33, t, 0.18, 0.065);
      playSoftBell(880.0, t + 0.09, 0.3, 0.065);
      break;

    case 'calm_breath':
      playSoftBell(349.23, t, 0.7, 0.06);
      playSoftBell(440.0, t + 0.12, 0.7, 0.06);
      playSoftBell(523.25, t + 0.24, 0.75, 0.065);
      break;

    case 'focus_chime':
      playSoftBell(659.25, t, 0.35, 0.07);
      playMarimbaNote(987.77, t + 0.14, 0.42, 0.075);
      break;

    case 'session_win':
      // Full warm 5-note marimba celebration cascade + Cmaj9 bloom on 10/10 completion
      playMarimbaNote(523.25, t, 0.24, 0.09);        // C5
      playMarimbaNote(587.33, t + 0.09, 0.24, 0.09); // D5
      playMarimbaNote(659.25, t + 0.18, 0.26, 0.095);// E5
      playMarimbaNote(783.99, t + 0.27, 0.3, 0.1);   // G5
      playMarimbaNote(1046.5, t + 0.38, 0.65, 0.11); // C6
      playSoftBell(523.25, t + 0.38, 0.7, 0.06);
      playSoftBell(659.25, t + 0.38, 0.7, 0.055);
      break;
  }
};
