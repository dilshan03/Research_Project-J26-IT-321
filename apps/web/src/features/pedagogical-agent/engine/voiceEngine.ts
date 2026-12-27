/**
 * Live Dynamic Sinhala TTS & Real-Time Web Audio Voice Character Engine (Task 3 & 4 Unified)
 *
 * Shares the single unlocked `AudioContext` from `soundEngine.ts` so every user click
 * unlocks BOTH musical chimes and live Sinhala voice playback synchronously.
 * Includes an automatic `HTMLAudioElement` Blob-URL safety fallback if Web Audio
 * decoding or resume is restricted by the browser.
 */

import type { AgentActionName } from '../types/agent.types';
import { ACTION_SPEECH_MAP } from '../dialogue/actionSpeechMap';
import { initAudio } from './soundEngine';

export type VoiceProfileId = 'teacher_female' | 'teacher_male' | 'kid_friend' | 'robot_buddy';

export interface VoiceProfileMeta {
  id: VoiceProfileId;
  labelSi: string;
  labelEn: string;
  emoji: string;
  detuneCents: number;
  playbackRate: number;
  htmlFallbackRate: number;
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
    htmlFallbackRate: 0.97,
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
    htmlFallbackRate: 1.16,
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
    htmlFallbackRate: 1.05,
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
    htmlFallbackRate: 0.85,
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

const rawMp3Cache = new Map<string, ArrayBuffer>();
const decodedBufferCache = new Map<string, AudioBuffer>();
let activeNodes: AudioBufferSourceNode[] = [];
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeRequestToken = 0;
let lastSpokenNaturalText: string | null = null;
let speakingListeners: Array<(speaking: boolean) => void> = [];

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

export function normalizeSinhalaMathSpeech(rawText: string): string {
  const s = rawText
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/1\s*,\s*2\s*,\s*3\s*\.{0,3}/g, 'එක, දෙක, තුන, ')
    .replace(/\(\s*[+-]\s*\)/g, ' ')
    .replace(/(\d+)\s*\+\s*(\d+)\s*=\s*(\d+)/g, (_m, aStr, bStr, cStr) => {
      const a = Number(aStr);
      const b = Number(bStr);
      const c = Number(cStr);
      const aWord = SINHALA_ADD_CONJUGATED[a] || `${SINHALA_NUMBER_WORDS[a] || aStr} එකතු කිරීම`;
      const bWord = SINHALA_ADD_CONJUGATED[b] || `${SINHALA_NUMBER_WORDS[b] || bStr} සමානයි`;
      const cWord = SINHALA_NUMBER_WORDS[c] || cStr;
      return `${aWord} ${bWord} ${cWord}`;
    })
    .replace(/(\d+)\s*\+\s*(\d+)/g, (_m, aStr, bStr) => {
      const a = Number(aStr);
      const b = Number(bStr);
      const aWord = SINHALA_ADD_CONJUGATED[a] || (SINHALA_NUMBER_WORDS[a] || aStr);
      const bWord = SINHALA_ADD_CONJUGATED[b] || (SINHALA_NUMBER_WORDS[b] || bStr);
      return `${aWord} ${bWord}`;
    })
    .replace(/\+/g, ' එකතු කිරීම ')
    .replace(/=/g, ' සමානයි ')
    // Join Sinhala postpositions smoothly onto numbers ("8 ට" -> "අටට", "5 න්" -> "පහෙන්", "4 යි" -> "හතරයි", "10 ම" -> "දහයම")
    .replace(/(\d+)\s*ට/g, (_m, nStr) => {
      const w = SINHALA_NUMBER_WORDS[Number(nStr)];
      return w ? `${w}ට` : `${nStr}ට`;
    })
    .replace(/(\d+)\s*න්/g, (_m, nStr) => {
      const n = Number(nStr);
      const stemMap: Record<number, string> = {
        1: 'එකෙන්',
        2: 'දෙකෙන්',
        3: 'තුනෙන්',
        4: 'හතරෙන්',
        5: 'පහෙන්',
        6: 'හයෙන්',
        7: 'හතෙන්',
        8: 'අටෙන්',
        9: 'නවයෙන්',
        10: 'දහයෙන්',
      };
      if (stemMap[n]) return stemMap[n];
      const w = SINHALA_NUMBER_WORDS[n];
      return w ? `${w}න්` : `${nStr}න්`;
    })
    .replace(/(\d+)\s*යි/g, (_m, nStr) => {
      const w = SINHALA_NUMBER_WORDS[Number(nStr)];
      return w ? `${w}යි` : `${nStr}යි`;
    })
    .replace(/(\d+)\s*ම\b/g, (_m, nStr) => {
      const w = SINHALA_NUMBER_WORDS[Number(nStr)];
      return w ? `${w}ම` : `${nStr}ම`;
    })
    .replace(/(\d+)\s*ක්/g, (_m, nStr) => {
      const n = Number(nStr);
      if (n === 1) return 'එකක්';
      const w = SINHALA_NUMBER_WORDS[n];
      return w ? `${w}ක්` : `${nStr}ක්`;
    })
    .replace(/\b(\d{1,2})\b/g, (m, nStr) => {
      const n = Number(nStr);
      return SINHALA_NUMBER_WORDS[n] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();

  return s;
}

export function stopActiveSinhalaVoice(): void {
  activeRequestToken++;
  for (const node of activeNodes) {
    try {
      node.onended = null;
      node.stop();
      node.disconnect();
    } catch {
      // ignore
    }
  }
  activeNodes = [];

  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeHtmlAudio = null;
  }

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
 * Fetches raw MP3 bytes from `/api/sinhala-tts` or `/api/telemetry/tts/sinhala` with RAM cache.
 */
async function fetchLiveSinhalaMp3Bytes(spokenText: string): Promise<ArrayBuffer | null> {
  const cachedRaw = rawMp3Cache.get(spokenText);
  if (cachedRaw) return cachedRaw;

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

      if (rawMp3Cache.size > 140) {
        const oldest = rawMp3Cache.keys().next().value;
        if (oldest) rawMp3Cache.delete(oldest);
      }
      rawMp3Cache.set(spokenText, arrayBuf);
      return arrayBuf;
    } catch {
      // try next endpoint
    }
  }

  return null;
}

function playBufferWithVoiceProfile(
  buffer: AudioBuffer,
  profileId: VoiceProfileId,
  ctx: AudioContext,
  delaySec = 0
): void {
  const profile = VOICE_PROFILES[profileId] || VOICE_PROFILES.teacher_female;

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = profile.playbackRate;
  source.detune.value = profile.detuneCents;

  const eqFilter = ctx.createBiquadFilter();
  eqFilter.type = profile.filterType;
  eqFilter.frequency.value = profile.filterFreq;
  eqFilter.gain.value = profile.filterGainDb;

  const masterGain = ctx.createGain();
  masterGain.gain.value = 1.0;

  source.connect(eqFilter);
  eqFilter.connect(masterGain);
  masterGain.connect(ctx.destination);

  const spawnedNodes: AudioBufferSourceNode[] = [source];

  if (profile.robotChorus) {
    const chorusSource = ctx.createBufferSource();
    chorusSource.buffer = buffer;
    chorusSource.playbackRate.value = profile.playbackRate;
    chorusSource.detune.value = profile.detuneCents + 28;

    const delayNode = ctx.createDelay(0.1);
    delayNode.delayTime.value = 0.017;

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

  const startAt = ctx.currentTime + Math.max(0, delaySec);
  for (const n of spawnedNodes) {
    n.start(startAt);
  }
}

/**
 * Guaranteed HTML5 `<audio>` fallback using pitch-unpreserved `playbackRate`
 * in case Web Audio `AudioContext` is suspended or `decodeAudioData` fails.
 */
function playHtmlAudioBlobFallback(rawBytes: ArrayBuffer, profileId: VoiceProfileId): boolean {
  if (typeof window === 'undefined') return false;
  const profile = VOICE_PROFILES[profileId] || VOICE_PROFILES.teacher_female;
  try {
    const blob = new Blob([rawBytes], { type: 'audio/mpeg' });
    const blobUrl = URL.createObjectURL(blob);
    const audio = new Audio(blobUrl);
    (audio as unknown as { preservesPitch?: boolean; webkitPreservesPitch?: boolean }).preservesPitch = false;
    (audio as unknown as { webkitPreservesPitch?: boolean }).webkitPreservesPitch = false;
    audio.playbackRate = profile.htmlFallbackRate;
    audio.volume = 1.0;
    activeHtmlAudio = audio;

    const cleanup = () => {
      URL.revokeObjectURL(blobUrl);
      if (activeHtmlAudio === audio) {
        activeHtmlAudio = null;
        notifySpeaking(false);
      }
    };

    audio.onplay = () => notifySpeaking(true);
    audio.onended = cleanup;
    audio.onerror = cleanup;

    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(cleanup);
    }
    return true;
  } catch {
    return false;
  }
}

function tryBrowserWebSpeechFallback(spokenText: string, profileId: VoiceProfileId): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const profile = VOICE_PROFILES[profileId] || VOICE_PROFILES.teacher_female;

  try {
    const voices = window.speechSynthesis.getVoices();
    const siVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('si'));
    if (siVoices.length === 0) return;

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
  delaySec?: number;
}): Promise<void> {
  const {
    text,
    actionName,
    muted = false,
    voiceProfile = getInitialVoiceProfile(),
    rememberForReplay = true,
    delaySec = 0,
  } = options;

  if (muted) return;

  const rawPhrase =
    (text && text.trim()) ||
    (actionName && actionName !== 'idle' ? ACTION_SPEECH_MAP[actionName]?.sinhala : '') ||
    '';
  if (!rawPhrase) return;

  const spokenText = normalizeSinhalaMathSpeech(rawPhrase);
  if (!spokenText) return;

  // Unlock shared AudioContext synchronously inside user click stack BEFORE awaiting network!
  const ctx = initAudio();

  stopActiveSinhalaVoice();
  const myToken = activeRequestToken;

  if (rememberForReplay) {
    lastSpokenNaturalText = spokenText;
  }

  const rawBytes = await fetchLiveSinhalaMp3Bytes(spokenText);
  if (myToken !== activeRequestToken) return;

  if (rawBytes) {
    if (ctx) {
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          // handled below if still suspended
        }
      }
      if (myToken !== activeRequestToken) return;

      if (ctx.state === 'running') {
        try {
          let decoded = decodedBufferCache.get(spokenText);
          if (!decoded) {
            decoded = await ctx.decodeAudioData(rawBytes.slice(0));
            if (decodedBufferCache.size > 120) {
              const oldest = decodedBufferCache.keys().next().value;
              if (oldest) decodedBufferCache.delete(oldest);
            }
            decodedBufferCache.set(spokenText, decoded);
          }
          if (myToken !== activeRequestToken) return;
          playBufferWithVoiceProfile(decoded, voiceProfile, ctx, delaySec);
          return;
        } catch {
          // fall through to HTML5 Audio Blob fallback
        }
      }
    }

    // Safety fallback if Web Audio context wasn't unlocked yet
    if (playHtmlAudioBlobFallback(rawBytes, voiceProfile)) {
      return;
    }
  }

  if (myToken === activeRequestToken) {
    tryBrowserWebSpeechFallback(spokenText, voiceProfile);
  }
}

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
    rememberForReplay: false,
    delaySec: 0.06,
  });
}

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
    delaySec: 0,
  });
  return true;
}
