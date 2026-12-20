import type { AgentActionName } from '../types/agent.types';

export interface ActionSpeechContent {
  sinhala: string;
  emoji: string;
  color: string;
}

/**
 * Ultra-short, child-friendly Sinhala micro-phrases (2–4 words max) for the 3D Agent head bubble.
 * Designed per ADHD low-cognitive-load guidelines & Research Panel feedback:
 *  - Zero academic jargon or long sentences in the speech bubble.
 *  - Visual steps and numbered counters appear on the HintBoard below.
 */
export const ACTION_SPEECH_MAP: Record<AgentActionName, ActionSpeechContent | null> = {
  idle: null,

  // Greetings & encouragement (2–3 simple words)
  wave: {
    sinhala: 'හායි! ගණන් හදමු!',
    emoji: '👋',
    color: '#3C82B4'
  },

  tryAgain: {
    sinhala: 'කමක් නෑ, ආයෙත් බලමු!',
    emoji: '🌱',
    color: '#E67E22'
  },

  correctCelebrate: {
    sinhala: 'ෂා! හරියටම හරි!',
    emoji: '🎉',
    color: '#27AE60'
  },

  encourage: {
    sinhala: 'ඔයාට පුළුවන්!',
    emoji: '⭐',
    color: '#2ECC71'
  },

  clap: {
    sinhala: 'නියමයි! හරි දක්ෂයි!',
    emoji: '👏',
    color: '#2980B9'
  },

  // Progressive Hint Cues (2–3 words directing eyes to visual HintBoard & dots)
  smallHint: {
    sinhala: 'පොඩි උදව්වක් බලමු!',
    emoji: '💡',
    color: '#F39C12'
  },

  guidedHint: {
    sinhala: 'තිත් ගණන් කරමු!',
    emoji: '🔵',
    color: '#0284C7'
  },

  stepByStep: {
    sinhala: 'පියවරෙන් බලමු!',
    emoji: '🪜',
    color: '#7C3AED'
  },

  explain: {
    sinhala: 'මෙහෙම හදමු!',
    emoji: '🎯',
    color: '#059669'
  },

  thinking: {
    sinhala: 'හෙමින් හිතමු...',
    emoji: '🤔',
    color: '#8D6CE7'
  },

  pointLeft: {
    sinhala: 'මෙතන බලන්න!',
    emoji: '👈',
    color: '#3498DB'
  },

  pointRight: {
    sinhala: 'මෙතන බලන්න!',
    emoji: '👉',
    color: '#3498DB'
  }
};
