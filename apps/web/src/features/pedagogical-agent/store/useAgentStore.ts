import { create } from 'zustand';
import type { AgentActionName, AgentActionOptions, AgentId, GameEvent, HintLevel } from '../types/agent.types';
import { AGENTS, getAgentConfig } from '../agents/registry';
import { playAgentSound, playUiSound, type UiSoundType } from '../engine/soundEngine';
import {
  getInitialVoiceMuted,
  getInitialVoiceProfile,
  persistVoiceMuted,
  persistVoiceProfile,
  replayLastSinhalaVoice,
  speakSinhala,
  speakSinhalaNumber,
  stopActiveSinhalaVoice,
  subscribeVoiceSpeaking,
  type VoiceProfileId,
} from '../engine/voiceEngine';
import { ACTION_SPEECH_MAP } from '../dialogue/actionSpeechMap';
import { mapGameEvent } from '../mapping/gameEventMapping';

export const DEFAULT_ACTION_DURATIONS: Partial<Record<AgentActionName, number>> = {
  wave: 2.4,
  smallHint: 2.8,
  guidedHint: 3.2,
  stepByStep: 3.6,
  explain: 4.5,
  pointLeft: 1.8,
  pointRight: 1.8,
  thinking: 3.0,
  correctCelebrate: 2.8,
  tryAgain: 2.4,
  encourage: 2.5,
  clap: 2.6,
};

const AGENT_STORAGE_KEY = 'mq_pedagogical_active_agent';

function getInitialAgentId(): AgentId {
  if (typeof window === 'undefined') return 'greenbot';
  try {
    const saved = window.localStorage.getItem(AGENT_STORAGE_KEY) as AgentId | null;
    if (saved && AGENTS[saved]) return saved;
  } catch {
    // ignore
  }
  return 'greenbot';
}

let pendingVoiceTimer: ReturnType<typeof setTimeout> | null = null;

interface AgentState {
  currentAction: AgentActionName;
  actionOptions: AgentActionOptions;
  activeAgentId: AgentId;
  actionInstanceId: number; // Incremented on every playAction to reset timers & prevent race conditions
  currentHintLevel: HintLevel;
  isVoiceMuted: boolean;
  isSpeaking: boolean;
  voiceProfile: VoiceProfileId;
  playAction: (actionName: AgentActionName, options?: AgentActionOptions) => void;
  triggerGameEvent: (event: GameEvent, customDuration?: number) => void;
  requestNextHint: (spokenHintText?: string) => HintLevel;
  setHintLevel: (level: HintLevel) => void;
  resetHints: () => void;
  finishAnimationToIdle: () => void;
  stopAction: () => void;
  setAgent: (agentId: AgentId, greetOnSwitch?: boolean) => void;
  toggleVoiceMute: () => void;
  setVoiceMuted: (muted: boolean) => void;
  setVoiceProfile: (profile: VoiceProfileId, playPreview?: boolean) => void;
  replayVoice: () => void;
  speakText: (text: string) => void;
  speakNumber: (num: number) => void;
  playMicroSound: (type: UiSoundType, stepIndex?: number) => void;
}

export const useAgentStore = create<AgentState>((set, get) => ({
  currentAction: 'idle',
  actionOptions: {},
  activeAgentId: getInitialAgentId(),
  actionInstanceId: 0,
  currentHintLevel: 0,
  isVoiceMuted: getInitialVoiceMuted(),
  isSpeaking: false,
  voiceProfile: getInitialVoiceProfile(),

  playAction: (actionName: AgentActionName, options: AgentActionOptions = {}) => {
    const nextInstanceId = get().actionInstanceId + 1;
    const defaultDuration = actionName === 'idle' ? undefined : DEFAULT_ACTION_DURATIONS[actionName];
    const duration = options.loop ? undefined : (options.duration ?? defaultDuration);
    const muted = get().isVoiceMuted;

    set({
      currentAction: actionName,
      actionOptions: {
        ...options,
        duration,
      },
      actionInstanceId: nextInstanceId,
    });

    // Play synchronized chime sound unless muted or explicitly disabled
    if (options.playSound !== false && !muted) {
      const config = getAgentConfig(get().activeAgentId);
      playAgentSound(actionName, config);
    }

    if (pendingVoiceTimer) {
      clearTimeout(pendingVoiceTimer);
      pendingVoiceTimer = null;
    }

    if (actionName === 'idle') {
      return;
    }

    // Call speakSinhala SYNCHRONOUSLY inside user gesture so Web Audio unlocks cleanly!
    if (options.speakVoice !== false && !muted) {
      const textToSpeak =
        options.spokenText || options.message || ACTION_SPEECH_MAP[actionName]?.sinhala;
      speakSinhala({
        text: textToSpeak,
        actionName,
        muted: false,
        voiceProfile: get().voiceProfile,
        delaySec: options.playSound === false ? 0 : 0.14,
      });
    }
  },

  triggerGameEvent: (event: GameEvent, customDuration?: number) => {
    const config = mapGameEvent(event);
    const duration = customDuration ?? config.duration;
    get().playAction(config.action, { duration });
  },

  requestNextHint: (spokenHintText?: string) => {
    const current = get().currentHintLevel;
    const nextLevel = Math.min(current + 1, 4) as HintLevel;
    set({ currentHintLevel: nextLevel });

    const hintEvent: GameEvent = `HINT_LEVEL_${nextLevel}` as GameEvent;
    const mapped = mapGameEvent(hintEvent);
    get().playAction(mapped.action, {
      duration: mapped.duration,
      spokenText: spokenHintText,
    });
    return nextLevel;
  },

  setHintLevel: (level: HintLevel) => {
    const clamped = Math.max(0, Math.min(4, level)) as HintLevel;
    set({ currentHintLevel: clamped });
  },

  resetHints: () => {
    set({ currentHintLevel: 0 });
  },

  // Called automatically when a 3D animation duration finishes: NEVER cuts off active Sinhala speech!
  finishAnimationToIdle: () => {
    set({
      currentAction: 'idle',
      actionOptions: {},
      actionInstanceId: get().actionInstanceId + 1,
    });
  },

  // Explicit manual stop (e.g. Dev Controls "Reset to Idle")
  stopAction: () => {
    stopActiveSinhalaVoice();
    set({
      currentAction: 'idle',
      actionOptions: {},
      actionInstanceId: get().actionInstanceId + 1,
    });
  },

  setAgent: (agentId: AgentId, greetOnSwitch = true) => {
    const cfg = getAgentConfig(agentId);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(AGENT_STORAGE_KEY, cfg.id);
      }
    } catch {
      // ignore
    }
    persistVoiceProfile(cfg.defaultVoiceProfile);
    set({
      activeAgentId: cfg.id,
      voiceProfile: cfg.defaultVoiceProfile,
    });

    if (greetOnSwitch) {
      get().playAction('wave', {
        message: cfg.greetingSi,
        spokenText: cfg.greetingSi,
        duration: 3.0,
      });
    }
  },

  toggleVoiceMute: () => {
    const nextMuted = !get().isVoiceMuted;
    persistVoiceMuted(nextMuted);
    set({ isVoiceMuted: nextMuted });
  },

  setVoiceMuted: (muted: boolean) => {
    persistVoiceMuted(muted);
    set({ isVoiceMuted: muted });
  },

  setVoiceProfile: (profile: VoiceProfileId, playPreview = true) => {
    persistVoiceProfile(profile);
    set({ voiceProfile: profile });
    if (playPreview && !get().isVoiceMuted) {
      replayLastSinhalaVoice(false, profile);
    }
  },

  replayVoice: () => {
    if (get().isVoiceMuted) {
      persistVoiceMuted(false);
      set({ isVoiceMuted: false });
    }
    replayLastSinhalaVoice(false, get().voiceProfile);
  },

  speakText: (text: string) => {
    speakSinhala({
      text,
      muted: get().isVoiceMuted,
      voiceProfile: get().voiceProfile,
    });
  },

  speakNumber: (num: number) => {
    const muted = get().isVoiceMuted;
    playUiSound('dot_pop', num, muted);
    speakSinhalaNumber(num, muted, get().voiceProfile);
  },

  playMicroSound: (type: UiSoundType, stepIndex = 1) => {
    playUiSound(type, stepIndex, get().isVoiceMuted);
  },
}));

// Keep store `isSpeaking` synced with Web Audio / SpeechSynthesis lifecycle
subscribeVoiceSpeaking((speaking) => {
  useAgentStore.setState({ isSpeaking: speaking });
});
