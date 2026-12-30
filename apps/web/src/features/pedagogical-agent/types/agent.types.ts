export type AgentId =
  | 'greenbot'
  | 'rover_bot'
  | 'mithuru_bot'
  | 'rosa_bot'
  | 'punchi_gaja'
  | 'tikiri_owl'
  | 'blinkybot';

export type AgentSoundTheme =
  | 'classic_marimba'
  | 'rover_whistle'
  | 'jade_kalimba'
  | 'crystal_harp'
  | 'cosmic_synth';

export type AgentVoiceProfileId =
  | 'teacher_female'
  | 'teacher_male'
  | 'kid_friend'
  | 'robot_buddy'
  | 'rover_cute'
  | 'sweet_care';

export interface AgentConfig {
  id: AgentId;
  name: string;
  nameSi: string;
  emoji: string;
  accentColor: string;
  greetingSi: string;
  defaultVoiceProfile: AgentVoiceProfileId;
  soundTheme?: AgentSoundTheme;
  rendererType?: 'glb' | 'procedural';
  modelUrl: string;
  scale: number;
  position: [number, number, number];
  camera: {
    position: [number, number, number];
    target: [number, number, number];
  };
  boneOverrides?: Record<string, string>;
  calibration: {
    restPose: 'A' | 'T';
    armRaiseSign: number;
    armOffsetZ: number;
  };
  intensity: number;
  voice: {
    pitch: number;
    waveType: OscillatorType;
  };
  face?: {
    blinkMorph?: string;
  };
}

export type AgentAnimation = AgentActionName;

export interface ActionContext {
  intensity: number;
  calibration: AgentConfig['calibration'];
  progress: number; // 0 to 1 if not looping
}

export type PedagogicalIntent = 
  | 'GREET'
  | 'CELEBRATE'
  | 'RETRY_PROMPT'
  | 'SMALL_HINT'
  | 'GUIDED_HINT'
  | 'STEP_BY_STEP'
  | 'EXPLAIN'
  | 'REENGAGE'
  | 'PROCESSING'
  | 'IDLE';

export type AgentActionName =
  | 'idle'
  | 'wave'
  | 'smallHint'
  | 'guidedHint'
  | 'stepByStep'
  | 'explain'
  | 'pointLeft'
  | 'pointRight'
  | 'thinking'
  | 'correctCelebrate'
  | 'tryAgain'
  | 'encourage'
  | 'clap';

export type GameEvent =
  | 'GAME_START'
  | 'QUESTION_SHOW'
  | 'THINKING'
  | 'CORRECT_ANSWER'
  | 'WRONG_ANSWER'
  | 'HINT_LEVEL_1'
  | 'HINT_LEVEL_2'
  | 'HINT_LEVEL_3'
  | 'HINT_LEVEL_4'
  | 'ENCOURAGE'
  | 'CELEBRATE';

export type HintLevel = 0 | 1 | 2 | 3 | 4;

export interface AgentActionOptions {
  duration?: number;
  loop?: boolean;
  intensity?: number;
  playSound?: boolean;
  speakVoice?: boolean;
  spokenText?: string;
  message?: string;
  secondaryMessage?: string;
}
