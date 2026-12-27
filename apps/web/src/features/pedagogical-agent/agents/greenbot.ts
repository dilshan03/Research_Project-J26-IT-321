import type { AgentConfig } from '../types/agent.types';

export const greenbot: AgentConfig = {
  id: 'greenbot',
  name: 'MathBot',
  nameSi: 'මැත්බොට්',
  emoji: '🤖',
  accentColor: '#10B981',
  greetingSi: 'හායි! මම මැත්බොට්! ගණන් හදමු!',
  defaultVoiceProfile: 'robot_buddy',
  rendererType: 'glb',
  modelUrl: '/assets/agents/greenbot/greenbot.glb',
  scale: 1,
  position: [0, -1, 0],
  camera: {
    position: [0, 1.2, 3.5],
    target: [0, 1, 0],
  },
  calibration: {
    restPose: 'A',
    armRaiseSign: 1,
    armOffsetZ: 0,
  },
  intensity: 1.0,
  voice: {
    pitch: 1.0,
    waveType: 'sine',
  },
};
