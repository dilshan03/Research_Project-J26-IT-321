export { AgentAvatar } from './components/AgentAvatar';
export { AgentSpeechBubble } from './components/AgentSpeechBubble';
export { HintBoard } from './components/HintBoard';
export { PedagogicalCompanion } from './components/PedagogicalCompanion';
export { PedagogicalPracticeArena } from './components/PedagogicalPracticeArena';
export { PedagogicalAdventureArena } from './components/PedagogicalAdventureArena';
export { LearnerStateHUD } from './components/LearnerStateHUD';
export { ForgettingCurveScheduleCard } from './components/ForgettingCurveScheduleCard';
export { DetailsForParent } from './components/DetailsForParent';
export { DetailsForTeacher } from './components/DetailsForTeacher';
export { AgentDevPanel } from './components/dev/AgentDevPanel';
export { usePedagogicalAgent } from './hooks/usePedagogicalAgent';
export { useInteractionLogger } from './hooks/useInteractionLogger';
export { useLearnerState } from './hooks/useLearnerState';
export { useAgentStore } from './store/useAgentStore';
export { GAME_EVENT_MAP, mapGameEvent } from './mapping/gameEventMapping';
export { ACTION_SPEECH_MAP } from './dialogue/actionSpeechMap';
export { AGENTS, AGENT_LIST, getAgentConfig } from './agents/registry';
export { FORMAL_FSM_RULES, FORMAL_FSM_STATES, evaluateClientFallbackFSM } from './engine/fsmRuleCatalogue';
export {
  FORGETTING_ACTIVATION_THRESHOLD,
  REQUIRED_ASSESSMENT_QUESTIONS,
  RETENTION_REVISION_THRESHOLD,
  DEFAULT_CONCEPT_RECORDS,
  CONCEPT_WARMUP_QUESTIONS,
  loadStudentConceptRecords,
  saveStudentConceptRecords,
  resetStudentConceptRecords,
  build14DayRetentionCurve,
  evaluateSpacedRepetitionSchedule,
  recordConcept10QuestionOutcome,
  applyConceptReviewCompletion,
  type ConceptId,
  type RevisionUrgency,
  type ConceptMemoryRecord,
  type RetentionCurvePoint,
  type EvaluatedConceptSchedule,
  type WarmUpQuestionItem,
} from './engine/forgettingCurveScheduler';
export {
  speakSinhala,
  speakSinhalaNumber,
  replayLastSinhalaVoice,
  stopActiveSinhalaVoice,
  normalizeSinhalaMathSpeech,
  VOICE_PROFILES,
  VOICE_PROFILE_LIST,
  type VoiceProfileId,
} from './engine/voiceEngine';
export {
  playAgentSound,
  playUiSound,
  type UiSoundType,
} from './engine/soundEngine';
export type * from './types/agent.types';
export type * from './types/telemetry.types';
