/**
 * Live Dynamic Sinhala TTS & Real-Time Web Audio Voice Character Engine (Task 3 v2)
 *
 * Replaces static pre-baked MP3 files with 100% live on-the-fly Sinhala speech synthesis:
 *  1. Reads ANY dynamic Sinhala sentence, child name, math equation, or custom text directly.
 *  2. Normalizes math symbols (+, -, =, 1..20) into natural spoken Sri Lankan Sinhala automatically.
 *  3. Real-time Web Audio DSP Voice Character Changer with 4 distinct selectable voices:
 *       - `teacher_female` (👩‍🏫 ගුරුතුමිය — Calm, warm female teacher)
 *       - `teacher_male`   (👨‍🏫 ගුරුතුමා — Deep, calm male teacher)
 *       - `kid_friend`     (🧒 චූටි යාළුවා — Friendly young peer companion)
 *       - `robot_buddy`    (🤖 මැත්බොට් — Cute 3D robot companion shimmer)
 *  4. Caches decoded AudioBuffers in memory so voice switching & replay (`🔁 නැවත අසන්න`) run in 0ms,
 *     with strict single-voice overlap prevention for ADHD sensory comfort.
 */

import type { AgentActionName } from '../types/agent.types';
import { ACTION_SPEECH_MAP } from '../dialogue/actionSpeechMap';

export type VoiceProfileId = 'teacher_female' | 'teacher_male' | 'kid_friend' | 'robot_buddy';

export interface VoiceProfileMeta {
  id: VoiceProfileId;
  labelSi: string;
  labelEn: string;
  emoji: string;
  detuneCents: number;
  playbackRate: number;
  filterType: BiquadFilterType;
  filterFreq: number;
  filterGainDb: number;
  robotChorus?: boolean;
  webSpeechPitch: number;
  webSpeechRate: number;
}

export const VOICE_PROFILES: Record<VoiceProfileId, VoiceProfileMeta> = {
  teacher_female: {
    id: 'teacher_female',
    labelSi: 'ගුරුතුමිය',
    labelEn: 'Female Teacher',
    emoji: '👩‍🏫',
    detuneCents: 35,
    playbackRate: 0.96,
    filterType: 'peaking',
    filterFreq: 2400,
    filterGainDb: 2.0,
    webSpeechPitch: 1.08,
    webSpeechRate: 0.9,
  },
  kid_friend: {
    id: 'kid_friend',
    labelSi: 'චූටි යාළුවා',
    labelEn: 'Kid Friend',
    emoji: '🧒',
    detuneCents: 290,
    playbackRate: 0.95,
    filterType: 'highshelf',
    filterFreq: 2800,
    filterGainDb: 2.5,
    webSpeechPitch: 1.38,
    webSpeechRate: 0.96,
  },
  robot_buddy: {
    id: 'robot_buddy',
    labelSi: 'මැත්බොට් රොබෝ',
    labelEn: 'MathBot Robot',
    emoji: '🤖',
    detuneCents: 95,
    playbackRate: 0.97,
    filterType: 'peaking',
    filterFreq: 1650,
    filterGainDb: 3.5,
    robotChorus: true,
    webSpeechPitch: 1.15,
    webSpeechRate: 0.92,
  },
  teacher_male: {
    id: 'teacher_male',
    labelSi: 'ගුරුතුමා',
    labelEn: 'Male Teacher',
    emoji: '👨‍🏫',
    detuneCents: -330,
    playbackRate: 1.06,
    filterType: 'lowshelf',
    filterFreq: 240,
    filterGainDb: 3.5,
    webSpeechPitch: 0.78,
    webSpeechRate: 0.92,
  },
};

export const VOICE_PROFILE_LIST: VoiceProfileMeta[] = [
  VOICE_PROFILES.teacher_female,
  VOICE_PROFILES.kid_friend,
  VOICE_PROFILES.robot_buddy,
  VOICE_PROFILES.teacher_male,
];

const MUTE_STORAGE_KEY = 'mq_pedagogical_voice_muted';
const PROFILE_STORAGE_KEY = 'mq_pedagogical_voice_profile';

const SINHALA_NUMBER_WORDS: Record<number, string> = {
  0: 'බිංදුව',
  1: 'එක',
  2: 'දෙක',
  3: 'තුන',
  4: 'හතර',
  5: 'පහ',
  6: 'හය',
  7: 'හත',
  8: 'අට',
  9: 'නවය',
  10: 'දහය',
  11: 'එකොළහ',
  12: 'දොළහ',
  13: 'දහතුන',
  14: 'දහහතර',
  15: 'පහළොව',
  16: 'දහසය',
  17: 'දහහත',
  18: 'දහඅට',
  19: 'දහනවය',
  20: 'විස්ස',
};

// Conjugated natural Sinhala prefix forms for `a + b = c` ("හතරයි පහයි නවය")
const SINHALA_ADD_CONJUGATED: Record<number, string> = {
  1: 'එකයි',
  2: 'දෙකයි',
  3: 'තුනයි',
  4: 'හතරයි',
  5: 'පහයි',
  6: 'හයයි',
  7: 'හතයි',
  8: 'අටයි',
  9: 'නවයයි',
  10: 'දහයයි',
};

let voiceCtx: AudioContext | null = null;
const decodedBufferCache = new Map<string, AudioBuffer>();
let activeNodes: AudioBufferSourceNode[] = [];
let activeRequestToken = 0;
let lastSpokenNaturalText: string | null = null;
let speakingListeners: Array<(speaking: boolean) => void> = [];

function getVoiceAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!voiceCtx) {
    voiceCtx = new Ctor();
  }
  if (voiceCtx.state === 'suspended') {
    voiceCtx.resume().catch(() => {});
  }
  return voiceCtx;
}

function notifySpeaking(isSpeaking: boolean) {
  for (const fn of speakingListeners) {
    try {
      fn(isSpeaking);
    } catch {
      // ignore
    }
  }
}

export function subscribeVoiceSpeaking(listener: (speaking: boolean) => void): () => void {
  speakingListeners.push(listener);
  return () => {
    speakingListeners = speakingListeners.filter((l) => l !== listener);
  };
}

export function getInitialVoiceMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function persistVoiceMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? 'true' : 'false');
  } catch {
    // ignore
  }
  if (muted) {
    stopActiveSinhalaVoice();
  }
}

export function getInitialVoiceProfile(): VoiceProfileId {
  if (typeof window === 'undefined') return 'teacher_female';
  try {
    const saved = window.localStorage.getItem(PROFILE_STORAGE_KEY) as VoiceProfileId | null;
    if (saved && VOICE_PROFILES[saved]) {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'teacher_female';
}

export function persistVoiceProfile(profileId: VoiceProfileId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_STORAGE_KEY, profileId);
  } catch {
    // ignore
  }
}

/**
 * Converts ANY Sinhala + Math UI text into natural spoken Sri Lankan Sinhala on the fly.
 * Examples:
 *  - "4 + 4 = 8 යි. 8 ට තව 1ක් දැම්මම කීයද?" -> "හතරයි හතරයි අට යි. අට ට තව එකක් දැම්මම කීයද?"
 *  - "1, 2, 3... තිත් ගණන් කරන්න!" -> "එක, දෙක, තුන, තිත් ගණන් කරන්න!"
 *  - "4 යි 5 යි එකතු කරමු (+)!" -> "හතර යි පහ යි එකතු කරමු!"
 */
export function normalizeSinhalaMathSpeech(rawText: string): string {
  let s = rawText
    // Strip emojis & pictographs so TTS never reads emoji names in English
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    // Replace counting sequence "1, 2, 3..."
    .replace(/1\s*,\s*2\s*,\s*3\s*\.{0,3}/g, 'එක, දෙක, තුන, ')
    // Remove parenthetical operator hints like "(+)" or "(-)" when words already explain it
    .replace(/\(\s*[+-]\s*\)/g, ' ')
    // Convert "a + b = c" into natural spoken Sinhala ("හතරයි හතරයි අට")
    .replace(/(\d+)\s*\+\s*(\d+)\s*=\s*(\d+)/g, (_m, aStr, bStr, cStr) => {
      const a = Number(aStr);
      const b = Number(bStr);
      const c = Number(cStr);
      const aWord = SINHALA_ADD_CONJUGATED[a] || `${SINHALA_NUMBER_WORDS[a] || aStr} එකතු කිරීම`;
      const bWord = SINHALA_ADD_CONJUGATED[b] || `${SINHALA_NUMBER_WORDS[b] || bStr} සමානයි`;
      const cWord = SINHALA_NUMBER_WORDS[c] || cStr;
      return `${aWord} ${bWord} ${cWord}`;
    })
    // Convert standalone "a + b" -> "හතරයි පහයි එකතු කිරීම"
    .replace(/(\d+)\s*\+\s*(\d+)/g, (_m, aStr, bStr) => {
      const a = Number(aStr);
      const b = Number(bStr);
      const aWord = SINHALA_ADD_CONJUGATED[a] || (SINHALA_NUMBER_WORDS[a] || aStr);
      const bWord = SINHALA_ADD_CONJUGATED[b] || (SINHALA_NUMBER_WORDS[b] || bStr);
      return `${aWord} ${bWord}`;
    })
    // Convert remaining math operators
    .replace(/\+/g, ' එකතු කිරීම ')
    .replace(/=/g, ' සමානයි ')
    // Convert "<num>ක්" -> "එකක්", "තුනක්", etc.
    .replace(/(\d+)\s*ක්/g, (_m, nStr) => {
      const n = Number(nStr);
      if (n === 1) return 'එකක්';
      const w = SINHALA_NUMBER_WORDS[n];
      return w ? `${w}ක්` : `${nStr}ක්`;
    })
    // Convert remaining standalone integers 0..20
    .replace(/\b(\d{1,2})\b/g, (m, nStr) => {
      const n = Number(nStr);
      return SINHALA_NUMBER_WORDS[n] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

/**
 * Stops all active Web Audio source nodes and browser SpeechSynthesis immediately.
 */
export function stopActiveSinhalaVoice(): void {
  activeRequestToken++;
  for (const node of activeNodes) {
    try {
      node.onended = null;
      node.stop();
      node.disconnect();
    } catch {
      // ignore already stopped nodes
    }
  }
  activeNodes = [];

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  notifySpeaking(false);
}

/**
 * Fetches & decodes live Sinhala speech audio on the fly (tries Vite `/api/sinhala-tts`
 * then Decision API `/api/telemetry/tts/sinhala`), caching the AudioBuffer in RAM.
 */
async function fetchLiveSinhalaAudioBuffer(
  spokenText: string,
  ctx: AudioContext
): Promise<AudioBuffer | null> {
  const cached = decodedBufferCache.get(spokenText);
  if (cached) return cached;

  const encoded = encodeURIComponent(spokenText);
  const endpoints = [
    `/api/sinhala-tts?text=${encoded}`,
    `/api/telemetry/tts/sinhala?text=${encoded}`,
  ];

  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('audio') && !contentType.includes('octet-stream')) {
        continue;
      }
      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength < 250) continue;

      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      if (decodedBufferCache.size > 140) {
        const oldest = decodedBufferCache.keys().next().value;
        if (oldest) decodedBufferCache.delete(oldest);
      }
      decodedBufferCache.set(spokenText, decoded);
      return decoded;
    } catch {
      // try next endpoint
    }
  }

  return null;
}

/**
 * Plays a decoded AudioBuffer through the real-time Web Audio DSP Voice Character chain!
 */
function playBufferWithVoiceProfile(
  buffer: AudioBuffer,
  profileId: VoiceProfileId,
  ctx: AudioContext
): void {
  const profile = VOICE_PROFILES[profileId] || VOICE_PROFILES.teacher_female;

  // Primary voice node
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = profile.playbackRate;
  source.detune.value = profile.detuneCents;

  // Formant / Timbre shaping filter
  const eqFilter = ctx.createBiquadFilter();
  eqFilter.type = profile.filterType;
  eqFilter.frequency.value = profile.filterFreq;
  eqFilter.gain.value = profile.filterGainDb;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.95;

  source.connect(eqFilter);
  eqFilter.connect(masterGain);
  masterGain.connect(ctx.destination);

  const spawnedNodes: AudioBufferSourceNode[] = [source];

  // Cute 3D Robot Micro-Chorus Shimmer Layer (for `robot_buddy` voice!)
  if (profile.robotChorus) {
    const chorusSource = ctx.createBufferSource();
    chorusSource.buffer = buffer;
    chorusSource.playbackRate.value = profile.playbackRate;
    chorusSource.detune.value = profile.detuneCents + 28;

    const delayNode = ctx.createDelay(0.1);
    delayNode.delayTime.value = 0.017; // 17ms metallic robot double-tracking

    const chorusGain = ctx.createGain();
    chorusGain.gain.value = 0.34;

    chorusSource.connect(delayNode);
    delayNode.connect(chorusGain);
    chorusGain.connect(eqFilter);
    spawnedNodes.push(chorusSource);
  }

  activeNodes = spawnedNodes;
  notifySpeaking(true);

  source.onended = () => {
    if (activeNodes.includes(source)) {
      activeNodes = [];
      notifySpeaking(false);
    }
  };

  const now = ctx.currentTime;
  for (const n of spawnedNodes) {
    n.start(now);
  }
}

/**
 * Offline Browser Web Speech API Fallback (works in Microsoft Edge / Android with `si-LK` voices).
 */
function tryBrowserWebSpeechFallback(spokenText: string, profileId: VoiceProfileId): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const profile = VOICE_PROFILES[profileId] || VOICE_PROFILES.teacher_female;

  try {
    const voices = window.speechSynthesis.getVoices();
    const siVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('si'));
    if (siVoices.length === 0) return;

    // If user selected Male Teacher and Microsoft Sameera is available, pick Sameera; otherwise Thilini/first
    const preferred =
      profileId === 'teacher_male'
        ? siVoices.find((v) => /sameera|male/i.test(v.name)) || siVoices[0]
        : siVoices.find((v) => /thilini|female/i.test(v.name)) || siVoices[0];

    const utter = new SpeechSynthesisUtterance(spokenText);
    utter.voice = preferred;
    utter.lang = 'si-LK';
    utter.pitch = profile.webSpeechPitch;
    utter.rate = profile.webSpeechRate;
    utter.onstart = () => notifySpeaking(true);
    utter.onend = () => notifySpeaking(false);
    utter.onerror = () => notifySpeaking(false);
    window.speechSynthesis.speak(utter);
  } catch {
    notifySpeaking(false);
  }
}

/**
 * Speaks ANY Sinhala phrase dynamically on the fly using the active Voice Profile!
 */
export async function speakSinhala(options: {
  text?: string;
  actionName?: AgentActionName;
  muted?: boolean;
  voiceProfile?: VoiceProfileId;
  rememberForReplay?: boolean;
}): Promise<void> {
  const {
    text,
    actionName,
    muted = false,
    voiceProfile = getInitialVoiceProfile(),
    rememberForReplay = true,
  } = options;

  if (muted) return;

  const rawPhrase =
    (text && text.trim()) ||
    (actionName && actionName !== 'idle' ? ACTION_SPEECH_MAP[actionName]?.sinhala : '') ||
    '';
  if (!rawPhrase) return;

  const spokenText = normalizeSinhalaMathSpeech(rawPhrase);
  if (!spokenText) return;

  stopActiveSinhalaVoice();
  const myToken = activeRequestToken;

  if (rememberForReplay) {
    lastSpokenNaturalText = spokenText;
  }

  const ctx = getVoiceAudioContext();
  if (ctx) {
    const buffer = await fetchLiveSinhalaAudioBuffer(spokenText, ctx);
    if (myToken !== activeRequestToken) return; // Superseded by a newer action
    if (buffer) {
      playBufferWithVoiceProfile(buffer, voiceProfile, ctx);
      return;
    }
  }

  if (myToken === activeRequestToken) {
    tryBrowserWebSpeechFallback(spokenText, voiceProfile);
  }
}

/**
 * Speaks a Sinhala counting number (1..20+) live when a child taps an interactive counter dot.
 */
export function speakSinhalaNumber(
  num: number,
  muted = false,
  voiceProfile: VoiceProfileId = getInitialVoiceProfile()
): void {
  if (muted || num < 0) return;
  const word = SINHALA_NUMBER_WORDS[Math.round(num)] || String(Math.round(num));
  speakSinhala({
    text: word,
    muted,
    voiceProfile,
    rememberForReplay: false, // Keep main hint explanation stored for `🔁 නැවත අසන්න`
  });
}

/**
 * Replays the most recent spoken Sinhala guidance using the CURRENT voice profile
 * (so switching voices and tapping Replay immediately speaks in the new voice!).
 */
export function replayLastSinhalaVoice(
  muted = false,
  voiceProfile: VoiceProfileId = getInitialVoiceProfile()
): boolean {
  if (muted) return false;
  const phrase = lastSpokenNaturalText || 'හායි! අපි ගණන් හදමු!';
  speakSinhala({
    text: phrase,
    muted: false,
    voiceProfile,
    rememberForReplay: true,
  });
  return true;
}
