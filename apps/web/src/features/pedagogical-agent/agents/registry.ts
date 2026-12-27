import type { AgentConfig, AgentId } from '../types/agent.types';
import { greenbot } from './greenbot';

export const punchiGaja: AgentConfig = {
  id: 'punchi_gaja',
  name: 'Punchi Gaja',
  nameSi: 'පුංචි ගජා',
  emoji: '🐘',
  accentColor: '#0EA5E9',
  greetingSi: 'හායි! මම පුංචි ගජා! ගණන් හදමු!',
  defaultVoiceProfile: 'kid_friend',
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
  accentColor: '#F59E0B',
  greetingSi: 'හායි! මම ටිකිරි බකමූණා! ගණන් හදමු!',
  defaultVoiceProfile: 'teacher_female',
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
  punchi_gaja: punchiGaja,
  tikiri_owl: tikiriOwl,
  blinkybot,
};

export const AGENT_LIST: AgentConfig[] = [
  greenbot,
  punchiGaja,
  tikiriOwl,
  blinkybot,
];

export const getAgentConfig = (id: AgentId): AgentConfig => {
  return AGENTS[id] || AGENTS.greenbot;
};
