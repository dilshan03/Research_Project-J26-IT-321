import type {
  FSMDecision,
  FSMRuleCatalogueEntry,
  FSMState,
  FSMStateDefinition,
  ChallengeRecommendation,
} from '../types/telemetry.types';
import type { HintLevel } from '../types/agent.types';

export const FORMAL_FSM_STATES: FSMStateDefinition[] = [
  {
    state: 'OBSERVING',
    category: 'Baseline / Monitoring',
    adhdMeaning: 'Focused Flow or Healthy Autonomous Work',
    pedagogicalGoal:
      'Minimize visual distraction while passively tracking telemetry and praising independent effort.',
  },
  {
    state: 'IMPULSE_BRAKING',
    category: 'Behavioral Inhibition',
    adhdMeaning: 'Impulsive Fast-Fire Guessing (RT < 1.5s Error)',
    pedagogicalGoal:
      'Apply gentle cognitive braking before revealing hints so rapid clicking is not reinforced.',
  },
  {
    state: 'FRUSTRATION_REGULATION',
    category: 'Affective Co-Regulation',
    adhdMeaning: 'Acute Emotional Frustration / Cognitive Overload',
    pedagogicalGoal:
      'De-escalate emotional distress with calm encouragement before pushing academic content.',
  },
  {
    state: 'DISTRACTED_RE_ENGAGE',
    category: 'Multimodal Attention',
    adhdMeaning: 'Gaze Drift (<=45%) or AD-BKT Attention Slip',
    pedagogicalGoal:
      'Re-orient visual focus and reassure the child that their mastery score is protected.',
  },
  {
    state: 'ATTENTION_REDIRECT',
    category: 'Telemetry Attention',
    adhdMeaning: 'Prolonged Idle Latency (> 15s Inactivity)',
    pedagogicalGoal:
      'Deliver a friendly, non-nagging wave prompt (12s cooldown) to resume task engagement.',
  },
  {
    state: 'REVISION_DUE',
    category: 'Spaced Memory',
    adhdMeaning: 'Ebbinghaus Memory Decay (Retention R(t) < 70%)',
    pedagogicalGoal:
      'Schedule a low-friction warm-up review item to refresh memory stability before harder tasks.',
  },
  {
    state: 'HINT_SCAFFOLDING',
    category: 'Cognitive Scaffolding',
    adhdMeaning: 'Productive Struggle / Conceptual Gap (2+ Errors)',
    pedagogicalGoal:
      'Unlock progressive 4-tier visual scaffolding (Focus -> Numbered Dots -> Steps -> Guided).',
  },
  {
    state: 'MASTERY_REINFORCEMENT',
    category: 'Positive Reinforcement',
    adhdMeaning: 'Sustained Concept Mastery (P(L) >= 0.85 & Streak >= 2)',
    pedagogicalGoal:
      'Celebrate mastery milestone and advance challenge difficulty within the Zone of Proximal Development.',
  },
];

export const FORMAL_FSM_RULES: FSMRuleCatalogueEntry[] = [
  {
    priority: 1,
    id: 'RULE_5',
    alias: 'RULE_IMPULSE_BRAKING',
    category: 'Behavioral Inhibition',
    name: 'Impulsive Guessing Inhibition',
    description:
      'Triggers when an incorrect answer is submitted in under 1.5s without reflection. Halts fast-fire clicking.',
    formalCondition: 'isImpulsive == true (RT < 1500ms ∧ Y_t == 0)',
    targetState: 'IMPULSE_BRAKING',
    action: 'ENCOURAGE_PAUSE',
    animation: 'encourage',
    hintPolicy: 'Hold at Level 1 (Cognitive brake before full scaffolding)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'හොඳට ප්‍රශ්නය කියවලා, පොඩ්ඩක් හිතලා උත්තරය තෝරමු.',
    sampleTriggerContext: { isImpulsive: true, consecutiveErrors: 1, lastAnswerIsCorrect: false },
  },
  {
    priority: 2,
    id: 'RULE_FRUSTRATION',
    alias: 'RULE_FRUSTRATION_REGULATION',
    category: 'Affective Co-Regulation',
    name: 'Affective Frustration Co-Regulation',
    description:
      'Triggers when student shows acute frustration (isFrustrated = true or >=3 errors with frustration >= 0.60).',
    formalCondition: 'isFrustrated == true ∨ (consecutiveErrors >= 3 ∧ I_frust >= 0.60)',
    targetState: 'FRUSTRATION_REGULATION',
    action: 'CALM_AND_REGULATE',
    animation: 'encourage',
    hintPolicy: 'Maintain active visual support: clamp(highestHintLevel, 1, 4)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala:
      'කලබල වෙන්න එපා! අපි ගැඹුරු හුස්මක් අරන් පොඩ්ඩක් විවේකීව බලමු. ඔයාට මේක කරන්න පුළුවන්.',
    sampleTriggerContext: { isFrustrated: true, consecutiveErrors: 3, frustrationIndex: 0.8 },
  },
  {
    priority: 3,
    id: 'RULE_DISTRACTED_RE_ENGAGE',
    alias: 'RULE_MULTIMODAL_RE_ENGAGE',
    category: 'Multimodal Attention',
    name: 'Multimodal Distraction Re-engagement',
    description:
      'Triggers when peer camera detects gaze drift (<= 0.45) or an AD-BKT attention slip is flagged.',
    formalCondition: '(camGranted ∧ camScore <= 0.45) ∨ (isAttentionSlip ∧ I_att >= 0.55)',
    targetState: 'DISTRACTED_RE_ENGAGE',
    action: 'RE_ENGAGE_BRAIN_BREAK',
    animation: 'wave',
    hintPolicy: 'Level 0 (Re-orient focus first; AD-BKT shields mastery)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala:
      'පොඩ්ඩක් තිරය දෙස බලමුද? ඔයාගේ ලකුණු ආරක්ෂිතයි! අපි අවධානයෙන් මේ පියවර කරමු.',
    sampleTriggerContext: {
      cameraPermissionGranted: true,
      cameraAttentionScore: 0.3,
      inattentionIndex: 0.65,
      isAttentionSlip: true,
      bktKnowledge: 0.72,
    },
  },
  {
    priority: 4,
    id: 'RULE_REVISION_DUE',
    alias: 'RULE_SPACED_REVISION',
    category: 'Spaced Memory',
    name: 'Spaced Memory Revision Trigger',
    description:
      'Triggers when knowledge retention R(t) drops below 70% across elapsed days. Schedules warm-up review.',
    formalCondition: 'revisionRecommended == true ∨ R(Δt) = exp(-Δt/S_t) < 0.70',
    targetState: 'REVISION_DUE',
    action: 'SCHEDULE_SPACED_REVIEW',
    animation: 'thinking',
    hintPolicy: 'Level 1 Warm-up Orienting Cue + EASY_SCAFFOLD difficulty',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala:
      'දවස් කිහිපයකට පසු අපි නැවත හමුවුණා! මුලින්ම පොඩි පුනරීක්ෂණ ප්‍රශ්නයකින් මතකය අලුත් කරගමු.',
    sampleTriggerContext: {
      retentionScore: 0.52,
      revisionRecommended: true,
      elapsedDays: 5,
      memoryStability: 2.5,
      bktKnowledge: 0.78,
    },
  },
  {
    priority: 5,
    id: 'RULE_4',
    alias: 'RULE_MASTERY_CELEBRATION',
    category: 'Positive Reinforcement',
    name: 'Mastery Attainment Celebration',
    description:
      'Triggers when AD-BKT knowledge crosses mastery threshold (P(L) >= 0.85) with repeated success.',
    formalCondition: 'P(L_t) >= 0.85 ∧ consecutiveCorrect >= 2',
    targetState: 'MASTERY_REINFORCEMENT',
    action: 'CELEBRATE',
    animation: 'correctCelebrate',
    hintPolicy: 'None (Concept mastered; advance ZPD challenge)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'විශිෂ්ටයි! ඔයා මේ ගණිත සංකල්පය සම්පූර්ණයෙන්ම ප්‍රගුණ කර අවසන්!',
    sampleTriggerContext: { bktKnowledge: 0.92, consecutiveCorrect: 3, consecutiveErrors: 0 },
  },
  {
    priority: 6,
    id: 'RULE_AUTONOMY_PRAISE',
    alias: 'RULE_INDEPENDENT_SUCCESS',
    category: 'Positive Reinforcement',
    name: 'Autonomous Success Praise',
    description:
      'Triggers when student answers correctly without heavy hint scaffolding (Hint Level <= 1).',
    formalCondition: 'Y_t == 1 ∧ highestHintLevel <= 1',
    targetState: 'OBSERVING',
    action: 'PRAISE_AUTONOMY',
    animation: 'correctCelebrate',
    hintPolicy: 'None (Unassisted recall expands memory stability S_t)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'විශිෂ්ටයි! කිසිම උදව්වක් නැතුව ඔයා තනියම නිවැරදි උත්තරය සොයාගත්තා!',
    sampleTriggerContext: { lastAnswerIsCorrect: true, highestHintLevel: 0, bktKnowledge: 0.55 },
  },
  {
    priority: 7,
    id: 'RULE_3',
    alias: 'RULE_HINT_ASSISTED_SUCCESS',
    category: 'Positive Reinforcement',
    name: 'Hint-Assisted Success Reinforcement',
    description:
      'Triggers when student solves problem correctly using higher hint scaffolding (L2–L4). Praises effort.',
    formalCondition: 'Y_t == 1 ∧ highestHintLevel >= 2',
    targetState: 'OBSERVING',
    action: 'PRAISE_EFFORT',
    animation: 'clap',
    hintPolicy: 'None (Graded BKT credit weighted by hint tier)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'නියමයි! හෝඩුවාවේ ආධාරයෙන් ඔයා නිවැරදි උත්තරය සොයාගත්තා. දිගටම කරමු!',
    sampleTriggerContext: { lastAnswerIsCorrect: true, highestHintLevel: 3, bktKnowledge: 0.45 },
  },
  {
    priority: 8,
    id: 'RULE_KNOWLEDGE_SLIP',
    alias: 'RULE_HIGH_KNOWLEDGE_SLIP',
    category: 'Knowledge-Adaptive Slip',
    name: 'Knowledge-Adaptive Slip Verification',
    description:
      'Triggers when a high-knowledge student (P(L) >= 0.65) makes an unassisted error. Prompts self-check.',
    formalCondition: 'Y_t == 0 ∧ consecutiveErrors >= 1 ∧ P(L_t) >= 0.65 ∧ highestHintLevel == 0',
    targetState: 'OBSERVING',
    action: 'VERIFY_ATTENTION',
    animation: 'thinking',
    hintPolicy: 'Level 0 (Withhold hint to preserve self-correction agency)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'ඔයා මේ ගණිත ක්‍රමය හොඳට දන්නවා! පොඩි අතපසුවීමක් උනේ, ආයෙත් ගණනය කර බලන්න.',
    sampleTriggerContext: {
      consecutiveErrors: 1,
      highestHintLevel: 0,
      bktKnowledge: 0.78,
      lastAnswerIsCorrect: false,
    },
  },
  {
    priority: 9,
    id: 'RULE_2',
    alias: 'RULE_ATTENTION_REDIRECT',
    category: 'Telemetry Attention',
    name: 'Attentional Lapse Re-engagement',
    description:
      'Triggers when idle time exceeds 15s or inattention index >= 0.65. Gentle re-orientation cue.',
    formalCondition: 'currentIdleTimeMs >= 15000 ∨ I_att >= 0.65',
    targetState: 'ATTENTION_REDIRECT',
    action: 'GENTLE_PROMPT',
    animation: 'wave',
    hintPolicy: 'Offer Level 1 Focus Prompt',
    cooldownPolicy: 'Throttled (12s Cooldown Guard prevents nagging)',
    messageSinhala: 'අපි ඊළඟ පියවර කරමුද? මම ඔයාට උදව් කරන්න ලෑස්තියි!',
    sampleTriggerContext: { currentIdleTimeMs: 16500, consecutiveErrors: 0 },
  },
  {
    priority: 10,
    id: 'RULE_1',
    alias: 'RULE_REPEATED_FAILURE_SCAFFOLDING',
    category: 'Cognitive Scaffolding',
    name: 'Repeated Failure Initial Scaffolding',
    description: 'Triggers when student has 2 consecutive errors without having used hints.',
    formalCondition: 'consecutiveErrors >= 2 ∧ highestHintLevel == 0',
    targetState: 'HINT_SCAFFOLDING',
    action: 'OFFER_ASSISTANCE',
    animation: 'thinking',
    hintPolicy: 'Unlock Level 1 (Auto-open HintBoard)',
    cooldownPolicy: 'Throttled (12s Cooldown Guard on repeated passive trigger)',
    messageSinhala: 'කලබල වෙන්න එපා! අපි පළවෙනි හෝඩුවාවෙන් පටන් ගමු.',
    sampleTriggerContext: { consecutiveErrors: 2, highestHintLevel: 0, bktKnowledge: 0.35 },
  },
  {
    priority: 11,
    id: 'RULE_6',
    alias: 'RULE_PROGRESSIVE_SCAFFOLDING',
    category: 'Cognitive Scaffolding',
    name: 'Progressive Scaffolding Escalation',
    description:
      'Triggers when student continues failing despite having viewed a lower hint level.',
    formalCondition: 'consecutiveErrors >= 2 ∧ 0 < highestHintLevel < 4',
    targetState: 'HINT_SCAFFOLDING',
    action: 'OFFER_ASSISTANCE',
    animation: 'thinking',
    hintPolicy: 'Escalate Tier: min(4, h + 1) (Dots -> Steps -> Guided)',
    cooldownPolicy: 'Throttled (12s Cooldown Guard on repeated passive trigger)',
    messageSinhala: 'තව හෝඩුවාවක් බලමුද? මම ඊළඟ පියවර පැහැදිලි කරන්නම්.',
    sampleTriggerContext: { consecutiveErrors: 2, highestHintLevel: 1, bktKnowledge: 0.32 },
  },
  {
    priority: 12,
    id: 'RULE_DEFAULT',
    alias: 'RULE_DEFAULT',
    category: 'Baseline / Monitoring',
    name: 'Baseline Passive Observation',
    description: 'Default state when student is engaged normally within healthy parameters.',
    formalCondition: 'true (Fallback when P1–P11 are false)',
    targetState: 'OBSERVING',
    action: 'IDLE_OBSERVE',
    animation: 'idle',
    hintPolicy: 'None (Passive non-intrusive observation)',
    cooldownPolicy: 'Passive (No active intervention emitted)',
    messageSinhala: 'ඔයාට පුළුවන්! හොඳට හිතලා බලන්න.',
    sampleTriggerContext: { consecutiveErrors: 0, currentIdleTimeMs: 1200, bktKnowledge: 0.45 },
  },
];

function computeFallbackEMG(ctx: Record<string, any>): ChallengeRecommendation {
  const pL = Math.max(0.05, Math.min(0.99, Number(ctx.bktKnowledge ?? 0.2)));
  const retention = Math.max(0.1, Math.min(1.0, Number(ctx.retentionScore ?? 1.0)));
  const inatt = Math.max(0.0, Math.min(1.0, Number(ctx.inattentionIndex ?? 0.1)));
  const frust = Math.max(0.0, Math.min(1.0, Number(ctx.frustrationIndex ?? 0.0)));
  const revisionRecommended = Boolean(ctx.revisionRecommended || retention < 0.7);

  const candidates = [
    {
      level: 'EASY_SCAFFOLD' as const,
      labelSinhala: 'පහසු පුහුණු මට්ටම (Warm-up / Micro-Review)',
      factor: 0.3,
      pSucc: Math.min(0.95, 0.55 + 0.4 * pL * retention),
    },
    {
      level: 'OPTIMAL_ZPD' as const,
      labelSinhala: 'ප්‍රශස්ත අභියෝග මට්ටම (Optimal Flow ZPD)',
      factor: 0.6,
      pSucc: Math.min(0.9, 0.35 + 0.52 * pL * retention),
    },
    {
      level: 'CHALLENGE_MASTERY' as const,
      labelSinhala: 'ඉහළ ප්‍රගුණතා අභියෝගය (Mastery Stretch)',
      factor: 0.85,
      pSucc: Math.min(0.85, 0.2 + 0.6 * pL * retention),
    },
  ];

  let best = candidates[0];
  let bestScore = -Infinity;
  const scored = candidates.map((c) => {
    const zpd = 1.0 - Math.abs(c.pSucc - 0.72);
    const info = 4.0 * c.pSucc * (1.0 - c.pSucc);
    const pen = c.factor * (0.55 * frust + 0.35 * inatt);
    const revBonus = revisionRecommended && c.level === 'EASY_SCAFFOLD' ? 0.35 : 0.0;
    const mastBonus = pL >= 0.8 && c.level === 'CHALLENGE_MASTERY' && frust < 0.3 ? 0.25 : 0.0;
    const emg = Number(Math.max(0.05, 0.5 * zpd + 0.35 * info - pen + revBonus + mastBonus).toFixed(3));
    if (emg > bestScore) {
      bestScore = emg;
      best = c;
    }
    return {
      level: c.level,
      expectedMasteryGain: emg,
      predictedSuccessProb: Number(c.pSucc.toFixed(2)),
    };
  });

  return {
    recommendedDifficulty: best.level,
    labelSinhala: best.labelSinhala,
    expectedMasteryGain: Number(bestScore.toFixed(3)),
    predictedSuccessProb: Number(best.pSucc.toFixed(2)),
    candidates: scored,
  };
}

/**
 * Client-side fallback evaluator matching backend `fsmDecisionEngine.js` 1:1
 * so `/agent-test` rule testing works even if Port 5002 backend is offline.
 */
export function evaluateClientFallbackFSM(
  rawCtx: Record<string, any> = {},
  previousState: FSMState = 'OBSERVING'
): FSMDecision {
  const ctx = {
    consecutiveErrors: rawCtx.consecutiveErrors ?? 0,
    consecutiveCorrect: rawCtx.consecutiveCorrect ?? 0,
    highestHintLevel: rawCtx.highestHintLevel ?? 0,
    currentIdleTimeMs: rawCtx.currentIdleTimeMs ?? 0,
    inattentionIndex: rawCtx.inattentionIndex ?? 0.0,
    frustrationIndex: rawCtx.frustrationIndex ?? 0.0,
    isImpulsive: rawCtx.isImpulsive ?? false,
    isFrustrated: rawCtx.isFrustrated ?? false,
    isAttentionSlip: rawCtx.isAttentionSlip ?? false,
    cameraPermissionGranted: rawCtx.cameraPermissionGranted ?? false,
    cameraAttentionScore: rawCtx.cameraAttentionScore ?? null,
    retentionScore: rawCtx.retentionScore ?? 1.0,
    memoryStability: rawCtx.memoryStability ?? 3.0,
    elapsedDays: rawCtx.elapsedDays ?? 0,
    revisionRecommended: rawCtx.revisionRecommended ?? false,
    lastAnswerIsCorrect: rawCtx.lastAnswerIsCorrect ?? null,
    bktKnowledge: rawCtx.bktKnowledge ?? 0.2,
    ...rawCtx,
  };

  let matched = FORMAL_FSM_RULES[11]; // P12 default
  let targetHint: HintLevel | null = null;

  if (ctx.isImpulsive === true) {
    matched = FORMAL_FSM_RULES[0];
    targetHint = 1;
  } else if (ctx.isFrustrated === true || (ctx.consecutiveErrors >= 3 && ctx.frustrationIndex >= 0.6)) {
    matched = FORMAL_FSM_RULES[1];
    targetHint = Math.min(4, Math.max(1, ctx.highestHintLevel || 1)) as HintLevel;
  } else if (
    (ctx.cameraPermissionGranted === true &&
      typeof ctx.cameraAttentionScore === 'number' &&
      ctx.cameraAttentionScore <= 0.45) ||
    (ctx.isAttentionSlip === true && ctx.inattentionIndex >= 0.55)
  ) {
    matched = FORMAL_FSM_RULES[2];
    targetHint = 0;
  } else if (
    ctx.revisionRecommended === true ||
    (typeof ctx.retentionScore === 'number' && ctx.retentionScore < 0.7)
  ) {
    matched = FORMAL_FSM_RULES[3];
    targetHint = 1;
  } else if (ctx.bktKnowledge >= 0.85 && ctx.consecutiveCorrect >= 2) {
    matched = FORMAL_FSM_RULES[4];
    targetHint = null;
  } else if (ctx.lastAnswerIsCorrect === true && (ctx.highestHintLevel == null || ctx.highestHintLevel <= 1)) {
    matched = FORMAL_FSM_RULES[5];
    targetHint = null;
  } else if (ctx.lastAnswerIsCorrect === true && ctx.highestHintLevel >= 2) {
    matched = FORMAL_FSM_RULES[6];
    targetHint = null;
  } else if (
    ctx.consecutiveErrors >= 1 &&
    ctx.bktKnowledge >= 0.65 &&
    (ctx.highestHintLevel === 0 || ctx.highestHintLevel == null) &&
    ctx.lastAnswerIsCorrect === false
  ) {
    matched = FORMAL_FSM_RULES[7];
    targetHint = 0;
  } else if (ctx.currentIdleTimeMs >= 15000 || ctx.inattentionIndex >= 0.65) {
    matched = FORMAL_FSM_RULES[8];
    targetHint = 1;
  } else if (ctx.consecutiveErrors >= 2 && ctx.highestHintLevel === 0) {
    matched = FORMAL_FSM_RULES[9];
    targetHint = 1;
  } else if (ctx.consecutiveErrors >= 2 && ctx.highestHintLevel > 0 && ctx.highestHintLevel < 4) {
    matched = FORMAL_FSM_RULES[10];
    targetHint = Math.min(4, (ctx.highestHintLevel || 0) + 1) as HintLevel;
  }

  const challengeRecommendation = computeFallbackEMG(ctx);
  const pLPct = Math.round(ctx.bktKnowledge * 100);
  const retPct = Math.round(ctx.retentionScore * 100);

  return {
    fsmState: matched.targetState,
    previousState,
    stateTransitionOccurred: previousState !== matched.targetState,
    rule: {
      priority: matched.priority,
      id: matched.id,
      alias: matched.alias,
      category: matched.category,
      name: matched.name,
      description: matched.description,
      formalCondition: matched.formalCondition,
      hintPolicy: matched.hintPolicy,
      cooldownPolicy: matched.cooldownPolicy,
    },
    decision: {
      action: matched.action,
      animation: matched.animation,
      targetHintLevel: targetHint,
      messageSinhala: matched.messageSinhala,
      autoOpenHint: matched.targetState === 'HINT_SCAFFOLDING',
      recommendedDifficulty: challengeRecommendation.recommendedDifficulty,
      expectedMasteryGain: challengeRecommendation.expectedMasteryGain,
    },
    challengeRecommendation,
    explainableRationale: {
      summary: `[P${matched.priority} · ${matched.id}] ${matched.name} → ${matched.action}`,
      whyTriggered: matched.description,
      fusionSource: ctx.cameraPermissionGranted
        ? `Multimodal (Cam ${Math.round((ctx.cameraAttentionScore ?? 0.85) * 100)}% + Gameplay)`
        : 'Privacy-Safe Telemetry Fallback (Camera OFF)',
      masteryAndRetention: `AD-BKT P(L): ${pLPct}% | Retention R(t): ${retPct}%`,
      difficultyRationale: `Selected ${challengeRecommendation.recommendedDifficulty} (EMG: +${Math.round(
        challengeRecommendation.expectedMasteryGain * 100
      )}%, P(Success): ${Math.round(challengeRecommendation.predictedSuccessProb * 100)}%)`,
    },
    timestamp: new Date().toISOString(),
  };
}
