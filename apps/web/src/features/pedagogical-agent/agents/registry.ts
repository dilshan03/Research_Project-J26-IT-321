import type { AgentConfig, AgentId } from '../types/agent.types';
import { greenbot } from './greenbot';

/**
 * 1. ROVER BUDDY (රෝවර් බඩී) — Cute Yellow Binocular Tracked Robot (WALL-E Style Reference 1)
 */
export const roverBot: AgentConfig = {
  id: 'rover_bot',
  name: 'Rover Buddy',
  nameSi: 'රෝවර් බඩී',
  emoji: '🚜',
  accentColor: '#F59E0B',
  greetingSi: 'හායි! මම රෝවර් බඩී! අපි එකතු වෙලා ගණන් හදමු!',
  defaultVoiceProfile: 'rover_cute',
  soundTheme: 'rover_whistle',
  rendererType: 'procedural',
  modelUrl: '',
  scale: 1,
  position: [0, -0.52, 0],
  camera: { position: [0, 1.1, 3.4], target: [0, 0.8, 0] },
  calibration: { restPose: 'A', armRaiseSign: 1, armOffsetZ: 0 },
  intensity: 1.0,
  voice: { pitch: 1.06, waveType: 'triangle' },
};

/**
 * 2. MITHURU BOT (මිතුරු බොට්) — Chubby White & Matcha-Mint Care-Bot with Heart Badge (Reference 2)
 */
export const mithuruBot: AgentConfig = {
  id: 'mithuru_bot',
  name: 'Mithuru Bot',
  nameSi: 'මිතුරු බොට්',
  emoji: '💚',
  accentColor: '#65A30D',
  greetingSi: 'හායි යාළුවේ! මම මිතුරු බොට්! සතුටින් ගණන් හදමු!',
  defaultVoiceProfile: 'kid_friend',
  soundTheme: 'jade_kalimba',
  rendererType: 'procedural',
  modelUrl: '',
  scale: 1,
  position: [0, -0.55, 0],
  camera: { position: [0, 1.1, 3.4], target: [0, 0.8, 0] },
  calibration: { restPose: 'A', armRaiseSign: 1, armOffsetZ: 0 },
  intensity: 1.0,
  voice: { pitch: 1.02, waveType: 'sine' },
};

/**
 * 3. ROSA BOT (රෝස බොට්) — Glossy Pearl-Blush Pink Care-Bot with Glowing Heart Badge (Reference 3)
 */
export const rosaBot: AgentConfig = {
  id: 'rosa_bot',
  name: 'Rosa Bot',
  nameSi: 'රෝස බොට්',
  emoji: '🩷',
  accentColor: '#EC4899',
  greetingSi: 'ආයුබෝවන්! මම රෝස බොට්! අපි ආසාවෙන් ගණන් ඉගෙනගමු!',
  defaultVoiceProfile: 'sweet_care',
  soundTheme: 'crystal_harp',
  rendererType: 'procedural',
  modelUrl: '',
  scale: 1,
  position: [0, -0.55, 0],
  camera: { position: [0, 1.1, 3.4], target: [0, 0.8, 0] },
  calibration: { restPose: 'A', armRaiseSign: 1, armOffsetZ: 0 },
  intensity: 1.0,
  voice: { pitch: 1.05, waveType: 'sine' },
};

export const punchiGaja: AgentConfig = {
  id: 'punchi_gaja',
  name: 'Punchi Gaja',
  nameSi: 'පුංචි ගජා',
  emoji: '🐘',
  accentColor: '#0EA5E9',
  greetingSi: 'හායි! මම පුංචි ගජා! ගණන් හදමු!',
  defaultVoiceProfile: 'kid_friend',
  soundTheme: 'classic_marimba',
  rendererType: 'procedural',
  modelUrl: '',
  scale: 1,
  position: [0, -0.55, 0],
  camera: { position: [0, 1.1, 3.4], target: [0, 0.8, 0] },
  calibration: { restPose: 'A', armRaiseSign: 1, armOffsetZ: 0 },
  intensity: 1.0,
  voice: { pitch: 1.05, waveType: 'triangle' },
};

export const tikiriOwl: AgentConfig = {
  id: 'tikiri_owl',
  name: 'Tikiri Owl',
  nameSi: 'ටිකිරි බකමූණා',
  emoji: '🦉',
  accentColor: '#D97706',
  greetingSi: 'හායි! මම ටිකිරි බකමූණා! ගණන් හදමු!',
  defaultVoiceProfile: 'teacher_female',
  soundTheme: 'jade_kalimba',
  rendererType: 'procedural',
  modelUrl: '',
  scale: 1,
  position: [0, -0.55, 0],
  camera: { position: [0, 1.1, 3.4], target: [0, 0.8, 0] },
  calibration: { restPose: 'A', armRaiseSign: 1, armOffsetZ: 0 },
  intensity: 1.0,
  voice: { pitch: 0.98, waveType: 'sine' },
};

export const blinkybot: AgentConfig = {
  id: 'blinkybot',
  name: 'Tharu Bot',
  nameSi: 'තරු බොට්',
  emoji: '🚀',
  accentColor: '#8B5CF6',
  greetingSi: 'හායි! මම තරු බොට්! ගණන් හදමු!',
  defaultVoiceProfile: 'teacher_male',
  soundTheme: 'cosmic_synth',
  rendererType: 'procedural',
  modelUrl: '',
  scale: 1,
  position: [0, -0.5, 0],
  camera: { position: [0, 1.1, 3.4], target: [0, 0.8, 0] },
  calibration: { restPose: 'A', armRaiseSign: 1, armOffsetZ: 0 },
  intensity: 1.0,
  voice: { pitch: 0.94, waveType: 'sine' },
};

export const AGENTS: Record<AgentId, AgentConfig> = {
  greenbot,
  rover_bot: roverBot,
  mithuru_bot: mithuruBot,
  rosa_bot: rosaBot,
  punchi_gaja: punchiGaja,
  tikiri_owl: tikiriOwl,
  blinkybot,
};

export const AGENT_LIST: AgentConfig[] = [
  greenbot,
  rover_bot_entry(),
  mithuruBot,
  rosaBot,
  punchiGaja,
  tikiriOwl,
  blinkybot,
];

function rover_bot_entry(): AgentConfig {
  return roverBot;
}

export const getAgentConfig = (id: AgentId): AgentConfig => {
  return AGENTS[id] || AGENTS.greenbot;
};
