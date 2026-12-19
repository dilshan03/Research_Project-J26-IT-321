/**
 * State-Aware Constrained FSM Decision Engine for ADHD Pedagogical Agent (Steps 5 & 6)
 *
 * Research module implementing the Finite State Machine (FSM) rules
 * to adapt real-time pedagogical interventions based on:
 *  - Behavioral Telemetry (Idle time, response latency, clicking frequency)
 *  - Multimodal Attention Fusion (Optional Peer Camera + Gameplay Telemetry)
 *  - Cognitive & Affective States (Inattention index, Frustration flag, Persistence)
 *  - AD-BKT (Attention-Disentangled Mastery P(L), Mastery Protection, Slip Detection)
 *  - Stability-Based Forgetting & Spaced Revision (R(t) = exp(-Δt / S_t), REVISION_DUE)
 *  - Expected Mastery Gain (EMG) Optimal Challenge Difficulty Selector (Zone of Proximal Development)
 *  - Teacher (HITL) Explainable Decision Rationale Logs (Step 6)
 */

export const FSM_STATES = {
  OBSERVING: 'OBSERVING',
  ATTENTION_REDIRECT: 'ATTENTION_REDIRECT',
  DISTRACTED_RE_ENGAGE: 'DISTRACTED_RE_ENGAGE',
  REVISION_DUE: 'REVISION_DUE',
  HINT_SCAFFOLDING: 'HINT_SCAFFOLDING',
  FRUSTRATION_REGULATION: 'FRUSTRATION_REGULATION',
  IMPULSE_BRAKING: 'IMPULSE_BRAKING',
  MASTERY_REINFORCEMENT: 'MASTERY_REINFORCEMENT'
};

export const FSM_STATE_DEFINITIONS = [
  {
    state: FSM_STATES.OBSERVING,
    category: 'Baseline / Monitoring',
    adhdMeaning: 'Focused Flow or Healthy Autonomous Work',
    pedagogicalGoal: 'Minimize visual distraction while passively tracking telemetry and praising independent effort.'
  },
  {
    state: FSM_STATES.IMPULSE_BRAKING,
    category: 'Behavioral Inhibition',
    adhdMeaning: 'Impulsive Fast-Fire Guessing (RT < 1.5s Error)',
    pedagogicalGoal: 'Apply gentle cognitive braking before revealing hints so rapid clicking is not reinforced.'
  },
  {
    state: FSM_STATES.FRUSTRATION_REGULATION,
    category: 'Affective Co-Regulation',
    adhdMeaning: 'Acute Emotional Frustration / Cognitive Overload',
    pedagogicalGoal: 'De-escalate emotional distress with calm encouragement before pushing academic content.'
  },
  {
    state: FSM_STATES.DISTRACTED_RE_ENGAGE,
    category: 'Multimodal Attention',
    adhdMeaning: 'Gaze Drift or AD-BKT Attention Slip',
    pedagogicalGoal: 'Re-orient visual focus and reassure the child that their mastery score is protected.'
  },
  {
    state: FSM_STATES.ATTENTION_REDIRECT,
    category: 'Telemetry Attention',
    adhdMeaning: 'Prolonged Idle Latency (> 15s Inactivity)',
    pedagogicalGoal: 'Deliver a friendly, non-nagging wave prompt (throttled by cooldown) to resume task engagement.'
  },
  {
    state: FSM_STATES.REVISION_DUE,
    category: 'Spaced Memory',
    adhdMeaning: 'Ebbinghaus Memory Decay (Retention R(t) < 70%)',
    pedagogicalGoal: 'Schedule a low-friction warm-up review item to refresh memory stability before harder tasks.'
  },
  {
    state: FSM_STATES.HINT_SCAFFOLDING,
    category: 'Cognitive Scaffolding',
    adhdMeaning: 'Productive Struggle / Conceptual Gap (2+ Errors)',
    pedagogicalGoal: 'Unlock progressive 4-tier visual scaffolding (Focus -> Numbered Dots -> Steps -> Guided).'
  },
  {
    state: FSM_STATES.MASTERY_REINFORCEMENT,
    category: 'Positive Reinforcement',
    adhdMeaning: 'Sustained Concept Mastery (P(L) >= 0.85 & Streak >= 2)',
    pedagogicalGoal: 'Celebrate mastery milestone and advance challenge difficulty within the Zone of Proximal Development.'
  }
];

/**
 * Step 5 Novelty: Expected Mastery Gain (EMG) Optimal Challenge Difficulty Selector
 * Evaluates candidate difficulty tiers (EASY_WARMUP, OPTIMAL_FLOW, CHALLENGE_STRETCH)
 * to maximize Expected Mastery Gain while penalizing frustration and cognitive overload.
 */
export function selectOptimalChallengeDifficulty(context = {}) {
  const pL = Math.max(0.05, Math.min(0.99, Number(context.bktKnowledge ?? 0.20)));
  const retention = Math.max(0.10, Math.min(1.0, Number(context.retentionScore ?? 1.0)));
  const inatt = Math.max(0.0, Math.min(1.0, Number(context.inattentionIndex ?? 0.1)));
  const frust = Math.max(0.0, Math.min(1.0, Number(context.frustrationIndex ?? 0.0)));
  const revisionRecommended = Boolean(context.revisionRecommended || retention < 0.70);

  const candidates = [
    {
      level: 'EASY_SCAFFOLD',
      labelSinhala: 'පහසු පුහුණු මට්ටම (Warm-up / Micro-Review)',
      difficultyFactor: 0.30,
      targetSuccessProb: Math.min(0.95, 0.55 + 0.40 * pL * retention)
    },
    {
      level: 'OPTIMAL_ZPD',
      labelSinhala: 'ප්‍රශස්ත අභියෝග මට්ටම (Optimal Flow ZPD)',
      difficultyFactor: 0.60,
      targetSuccessProb: Math.min(0.90, 0.35 + 0.52 * pL * retention)
    },
    {
      level: 'CHALLENGE_MASTERY',
      labelSinhala: 'ඉහළ ප්‍රගුණතා අභියෝගය (Mastery Stretch)',
      difficultyFactor: 0.85,
      targetSuccessProb: Math.min(0.85, 0.20 + 0.60 * pL * retention)
    }
  ];

  // Expected Mastery Gain (EMG) peaks when predicted success is near the ZPD sweet spot (~0.72)
  // and is penalized if frustration or inattention is high for harder items.
  let bestCandidate = candidates[0];
  let bestEmg = -Infinity;

  for (const cand of candidates) {
    const zpdProximity = 1.0 - Math.abs(cand.targetSuccessProb - 0.72);
    const infoGain = 4.0 * cand.targetSuccessProb * (1.0 - cand.targetSuccessProb); // Max 1.0 at p=0.5
    const overloadPenalty = cand.difficultyFactor * (0.55 * frust + 0.35 * inatt);
    const revisionBonus = revisionRecommended && cand.level === 'EASY_SCAFFOLD' ? 0.35 : 0.0;
    const masteryBonus = pL >= 0.80 && cand.level === 'CHALLENGE_MASTERY' && frust < 0.30 ? 0.25 : 0.0;

    const emgScore = Math.max(
      0.05,
      0.50 * zpdProximity + 0.35 * infoGain - overloadPenalty + revisionBonus + masteryBonus
    );
    cand.expectedMasteryGain = Number(emgScore.toFixed(3));

    if (emgScore > bestEmg) {
      bestEmg = emgScore;
      bestCandidate = cand;
    }
  }

  return {
    recommendedDifficulty: bestCandidate.level,
    labelSinhala: bestCandidate.labelSinhala,
    expectedMasteryGain: bestCandidate.expectedMasteryGain,
    predictedSuccessProb: Number(bestCandidate.targetSuccessProb.toFixed(2)),
    candidates: candidates.map((c) => ({
      level: c.level,
      expectedMasteryGain: c.expectedMasteryGain,
      predictedSuccessProb: Number(c.targetSuccessProb.toFixed(2))
    }))
  };
}

export const FSM_RULES = [
  // PRIORITY 1: Impulsive Guessing Inhibition (Immediate behavioral brake)
  // Higher priority than cognitive scaffolding: halt rapid clicking before offering hints.
  {
    priority: 1,
    id: 'RULE_5',
    alias: 'RULE_IMPULSE_BRAKING',
    category: 'Behavioral Inhibition',
    name: 'Impulsive Guessing Inhibition',
    description: 'Triggers when an incorrect answer is submitted in under 1.5s without reflection. Halts fast-fire clicking.',
    formalCondition: 'isImpulsive == true (RT < 1500ms AND lastAnswerIsCorrect == false)',
    targetState: FSM_STATES.IMPULSE_BRAKING,
    action: 'ENCOURAGE_PAUSE',
    animation: 'encourage',
    targetHintLevel: 1,
    hintPolicy: 'Hold at Level 1 (Cognitive brake before full scaffolding)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'හොඳට ප්‍රශ්නය කියවලා, පොඩ්ඩක් හිතලා උත්තරය තෝරමු.',
    condition: (ctx) => ctx.isImpulsive === true
  },

  // PRIORITY 2: Affective Co-Regulation (Frustration relief & emotional de-escalation)
  // Resolves student struggle/frustration before pushing academic hints to avoid task abandonment.
  {
    priority: 2,
    id: 'RULE_FRUSTRATION',
    alias: 'RULE_FRUSTRATION_REGULATION',
    category: 'Affective Co-Regulation',
    name: 'Affective Frustration Co-Regulation',
    description: 'Triggers when student shows acute frustration (isFrustrated = true or repeated errors with frustration index >= 0.60). Promotes calm breathing & encouragement.',
    formalCondition: 'isFrustrated == true OR (consecutiveErrors >= 3 AND frustrationIndex >= 0.60)',
    targetState: FSM_STATES.FRUSTRATION_REGULATION,
    action: 'CALM_AND_REGULATE',
    animation: 'encourage',
    targetHintLevel: (ctx) => Math.min(4, Math.max(1, ctx.highestHintLevel || 1)),
    hintPolicy: 'Maintain active visual support: clamp(highestHintLevel, 1, 4)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'කලබල වෙන්න එපා! අපි ගැඹුරු හුස්මක් අරන් පොඩ්ඩක් විවේකීව බලමු. ඔයාට මේක කරන්න පුළුවන්.',
    condition: (ctx) => ctx.isFrustrated === true || (ctx.consecutiveErrors >= 3 && ctx.frustrationIndex >= 0.60)
  },

  // PRIORITY 3: Multimodal Distraction & Attention Slip Re-Engagement (Step 5 Novelty)
  // Triggers when peer camera attention drops (< 45%) or fused inattention is severe with an attention slip.
  {
    priority: 3,
    id: 'RULE_DISTRACTED_RE_ENGAGE',
    alias: 'RULE_MULTIMODAL_RE_ENGAGE',
    category: 'Multimodal Attention',
    name: 'Multimodal Distraction Re-engagement',
    description: 'Triggers when optional peer camera detects gaze drift (cameraAttentionScore <= 0.45) or an AD-BKT attention slip is flagged. Re-engages focus while protecting mastery.',
    formalCondition: '(cameraPermissionGranted AND cameraAttentionScore <= 0.45) OR (isAttentionSlip == true AND inattentionIndex >= 0.55)',
    targetState: FSM_STATES.DISTRACTED_RE_ENGAGE,
    action: 'RE_ENGAGE_BRAIN_BREAK',
    animation: 'wave',
    targetHintLevel: 0,
    hintPolicy: 'Level 0 (Re-orient focus first; AD-BKT shields mastery)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'පොඩ්ඩක් තිරය දෙස බලමුද? ඔයාගේ ලකුණු ආරක්ෂිතයි! අපි අවධානයෙන් මේ පියවර කරමු.',
    condition: (ctx) =>
      (ctx.cameraPermissionGranted === true && typeof ctx.cameraAttentionScore === 'number' && ctx.cameraAttentionScore <= 0.45) ||
      (ctx.isAttentionSlip === true && ctx.inattentionIndex >= 0.55)
  },

  // PRIORITY 4: Forgetting-Aware Spaced Revision Trigger (Step 4 & Step 5 Novelty)
  // Triggers when Ebbinghaus retention R(t) = exp(-Δt/S_t) falls below 0.70 after a time gap.
  {
    priority: 4,
    id: 'RULE_REVISION_DUE',
    alias: 'RULE_SPACED_REVISION',
    category: 'Spaced Memory',
    name: 'Spaced Memory Revision Trigger',
    description: 'Triggers when knowledge retention R(t) drops below 70% across elapsed days (revisionRecommended = true). Schedules a quick warm-up review before new difficulty.',
    formalCondition: 'revisionRecommended == true OR retentionScore R(t) < 0.70',
    targetState: FSM_STATES.REVISION_DUE,
    action: 'SCHEDULE_SPACED_REVIEW',
    animation: 'thinking',
    targetHintLevel: 1,
    hintPolicy: 'Level 1 Warm-up Orienting Cue + EASY_SCAFFOLD difficulty',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'දවස් කිහිපයකට පසු අපි නැවත හමුවුණා! මුලින්ම පොඩි පුනරීක්ෂණ ප්‍රශ්නයකින් මතකය අලුත් කරගමු.',
    condition: (ctx) => ctx.revisionRecommended === true || (typeof ctx.retentionScore === 'number' && ctx.retentionScore < 0.70)
  },

  // PRIORITY 5: Mastery Attainment Celebration (High Knowledge Milestone)
  {
    priority: 5,
    id: 'RULE_4',
    alias: 'RULE_MASTERY_CELEBRATION',
    category: 'Positive Reinforcement',
    name: 'Mastery Attainment Celebration',
    description: 'Triggers when BKT knowledge crosses mastery threshold (P(L) >= 0.85) with repeated success.',
    formalCondition: 'bktKnowledge P(L) >= 0.85 AND consecutiveCorrect >= 2',
    targetState: FSM_STATES.MASTERY_REINFORCEMENT,
    action: 'CELEBRATE',
    animation: 'correctCelebrate',
    targetHintLevel: null,
    hintPolicy: 'None (Concept mastered; advance ZPD challenge)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'විශිෂ්ටයි! ඔයා මේ ගණිත සංකල්පය සම්පූර්ණයෙන්ම ප්‍රගුණ කර අවසන්!',
    condition: (ctx) => ctx.bktKnowledge >= 0.85 && ctx.consecutiveCorrect >= 2
  },

  // PRIORITY 6: Independent Success Reinforcement (Autonomous Mastery Praise)
  // Positive reinforcement when student answers correctly without relying on heavy scaffolding.
  {
    priority: 6,
    id: 'RULE_AUTONOMY_PRAISE',
    alias: 'RULE_INDEPENDENT_SUCCESS',
    category: 'Positive Reinforcement',
    name: 'Autonomous Success Praise',
    description: 'Triggers when student answers correctly without heavy hint scaffolding (Hint Level <= 1). Delivers immediate positive reinforcement.',
    formalCondition: 'lastAnswerIsCorrect == true AND highestHintLevel <= 1',
    targetState: FSM_STATES.OBSERVING,
    action: 'PRAISE_AUTONOMY',
    animation: 'correctCelebrate',
    targetHintLevel: null,
    hintPolicy: 'None (Unassisted recall expands memory stability S_t)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'විශිෂ්ටයි! කිසිම උදව්වක් නැතුව ඔයා තනියම නිවැරදි උත්තරය සොයාගත්තා!',
    condition: (ctx) => ctx.lastAnswerIsCorrect === true && (ctx.highestHintLevel == null || ctx.highestHintLevel <= 1)
  },

  // PRIORITY 7: Hint-Assisted Success Reinforcement (Effort Praise)
  {
    priority: 7,
    id: 'RULE_3',
    alias: 'RULE_HINT_ASSISTED_SUCCESS',
    category: 'Positive Reinforcement',
    name: 'Hint-Assisted Success Reinforcement',
    description: 'Triggers when student solves problem correctly using higher hint scaffolding (L2-L4). Praises persistence without over-attributing unassisted competence.',
    formalCondition: 'lastAnswerIsCorrect == true AND highestHintLevel >= 2',
    targetState: FSM_STATES.OBSERVING,
    action: 'PRAISE_EFFORT',
    animation: 'clap',
    targetHintLevel: null,
    hintPolicy: 'None (Graded BKT credit weighted by hint tier)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'නියමයි! හෝඩුවාවේ ආධාරයෙන් ඔයා නිවැරදි උත්තරය සොයාගත්තා. දිගටම කරමු!',
    condition: (ctx) => ctx.lastAnswerIsCorrect === true && ctx.highestHintLevel >= 2
  },

  // PRIORITY 8: Knowledge-Adaptive Slip Verification (High P(L) Careless Error)
  // Avoids giving hints to high-knowledge students who merely made an attentional slip.
  {
    priority: 8,
    id: 'RULE_KNOWLEDGE_SLIP',
    alias: 'RULE_HIGH_KNOWLEDGE_SLIP',
    category: 'Knowledge-Adaptive Slip',
    name: 'Knowledge-Adaptive Slip Verification',
    description: 'Triggers when a high-knowledge student (P(L) >= 0.65) makes an unassisted error. Prompts verification rather than unnecessary scaffolding.',
    formalCondition: 'consecutiveErrors >= 1 AND bktKnowledge P(L) >= 0.65 AND highestHintLevel == 0 AND lastAnswerIsCorrect == false',
    targetState: FSM_STATES.OBSERVING,
    action: 'VERIFY_ATTENTION',
    animation: 'thinking',
    targetHintLevel: 0,
    hintPolicy: 'Level 0 (Withhold hint to preserve self-correction agency)',
    cooldownPolicy: 'Immediate (Bypasses passive cooldown)',
    messageSinhala: 'ඔයා මේ ගණිත ක්‍රමය හොඳට දන්නවා! පොඩි අතපසුවීමක් උනේ, ආයෙත් ගණනය කර බලන්න.',
    condition: (ctx) => ctx.consecutiveErrors >= 1 && ctx.bktKnowledge >= 0.65 && (ctx.highestHintLevel === 0 || ctx.highestHintLevel == null) && ctx.lastAnswerIsCorrect === false
  },

  // PRIORITY 9: Attentional Lapse Re-engagement (Idle Latency / Drift Cue)
  {
    priority: 9,
    id: 'RULE_2',
    alias: 'RULE_ATTENTION_REDIRECT',
    category: 'Telemetry Attention',
    name: 'Attentional Lapse Re-engagement',
    description: 'Triggers when idle time exceeds 15s or inattention index >= 0.65. Gentle re-orientation cue.',
    formalCondition: 'currentIdleTimeMs >= 15000 OR inattentionIndex >= 0.65',
    targetState: FSM_STATES.ATTENTION_REDIRECT,
    action: 'GENTLE_PROMPT',
    animation: 'wave',
    targetHintLevel: 1,
    hintPolicy: 'Offer Level 1 Focus Prompt',
    cooldownPolicy: 'Throttled (12s Cooldown Guard prevents nagging)',
    messageSinhala: 'අපි ඊළඟ පියවර කරමුද? මම ඔයාට උදව් කරන්න ලෑස්තියි!',
    condition: (ctx) => ctx.currentIdleTimeMs >= 15000 || ctx.inattentionIndex >= 0.65
  },

  // PRIORITY 10: Repeated Failure Initial Scaffolding
  {
    priority: 10,
    id: 'RULE_1',
    alias: 'RULE_REPEATED_FAILURE_SCAFFOLDING',
    category: 'Cognitive Scaffolding',
    name: 'Repeated Failure Scaffolding',
    description: 'Triggers when student has 2 consecutive errors without having used hints.',
    formalCondition: 'consecutiveErrors >= 2 AND highestHintLevel == 0',
    targetState: FSM_STATES.HINT_SCAFFOLDING,
    action: 'OFFER_ASSISTANCE',
    animation: 'thinking',
    targetHintLevel: 1,
    hintPolicy: 'Unlock Level 1 (Focus Prompt)',
    cooldownPolicy: 'Throttled (12s Cooldown Guard on repeated passive trigger)',
    messageSinhala: 'කලබල වෙන්න එපා! අපි පළවෙනි හෝඩුවාවෙන් පටන් ගමු.',
    condition: (ctx) => ctx.consecutiveErrors >= 2 && ctx.highestHintLevel === 0
  },

  // PRIORITY 11: Progressive Scaffolding Escalation
  {
    priority: 11,
    id: 'RULE_6',
    alias: 'RULE_PROGRESSIVE_SCAFFOLDING',
    category: 'Cognitive Scaffolding',
    name: 'Progressive Scaffolding Escalation',
    description: 'Triggers when student continues failing despite having viewed a lower hint level.',
    formalCondition: 'consecutiveErrors >= 2 AND 0 < highestHintLevel < 4',
    targetState: FSM_STATES.HINT_SCAFFOLDING,
    action: 'OFFER_ASSISTANCE',
    animation: 'thinking',
    targetHintLevel: (ctx) => Math.min(4, (ctx.highestHintLevel || 0) + 1),
    hintPolicy: 'Escalate Tier: min(4, highestHintLevel + 1) (Dots -> Steps -> Guided)',
    cooldownPolicy: 'Throttled (12s Cooldown Guard on repeated passive trigger)',
    messageSinhala: 'තව හෝඩුවාවක් බලමුද? මම ඊළඟ පියවර පැහැදිලි කරන්නම්.',
    condition: (ctx) => ctx.consecutiveErrors >= 2 && ctx.highestHintLevel > 0 && ctx.highestHintLevel < 4
  },

  // PRIORITY 12: Baseline Passive Observation (Default fallback)
  {
    priority: 12,
    id: 'RULE_DEFAULT',
    alias: 'RULE_DEFAULT',
    category: 'Baseline / Monitoring',
    name: 'Baseline Passive Observation',
    description: 'Default state when student is engaged normally within healthy parameters.',
    formalCondition: 'true (Default fallback when no higher-priority condition holds)',
    targetState: FSM_STATES.OBSERVING,
    action: 'IDLE_OBSERVE',
    animation: 'idle',
    targetHintLevel: null,
    hintPolicy: 'None (Passive non-intrusive observation)',
    cooldownPolicy: 'Passive (No active intervention emitted)',
    messageSinhala: 'ඔයාට පුළුවන්! හොඳට හිතලා බලන්න.',
    condition: () => true
  }
];

/**
 * Step 6 Novelty: Builds human-readable, explainable clinical/pedagogical decision rationale
 * for Teachers & Parents (HITL Dashboard).
 */
export function buildTeacherExplainableRationale(matchedRule, safeContext, challengeRecommendation) {
  const fusionMode = safeContext.cameraPermissionGranted
    ? `Multimodal (Cam ${Math.round((safeContext.cameraAttentionScore ?? 0.85) * 100)}% + Gameplay)`
    : 'Privacy-Safe Telemetry Fallback (Camera OFF)';
  const pLPct = Math.round((safeContext.bktKnowledge ?? 0.20) * 100);
  const retPct = Math.round((safeContext.retentionScore ?? 1.0) * 100);

  let whyTriggered = matchedRule.description;
  if (matchedRule.id === 'RULE_DISTRACTED_RE_ENGAGE') {
    whyTriggered = safeContext.cameraPermissionGranted
      ? `Peer camera attention dropped to ${Math.round((safeContext.cameraAttentionScore ?? 0.4) * 100)}% with fused I_att=${Math.round(safeContext.inattentionIndex * 100)}%. AD-BKT protected mastery (${pLPct}%) from false demotion.`
      : `Attention slip detected via RT Z-score / idle drift (I_att=${Math.round(safeContext.inattentionIndex * 100)}%). AD-BKT shielded mastery (${pLPct}%).`;
  } else if (matchedRule.id === 'RULE_REVISION_DUE') {
    whyTriggered = `Memory retention R(t)=${retPct}% fell below the 70% spaced-retrieval threshold across Δt=${safeContext.elapsedDays ?? 0}d (Stability S_t=${safeContext.memoryStability ?? 3.0}d).`;
  } else if (matchedRule.id === 'RULE_5') {
    whyTriggered = `Impulsive error (<1.5s latency) detected. Applied cognitive braking before hint scaffolding to curb fast-fire guessing.`;
  } else if (matchedRule.id === 'RULE_FRUSTRATION') {
    whyTriggered = `Affective frustration index reached ${Math.round(safeContext.frustrationIndex * 100)}% (${safeContext.consecutiveErrors} consecutive errors). Prioritized emotional co-regulation.`;
  }

  return {
    summary: `[${matchedRule.id}] ${matchedRule.name} → ${matchedRule.action}`,
    whyTriggered,
    fusionSource: fusionMode,
    masteryAndRetention: `AD-BKT P(L): ${pLPct}% | Retention R(t): ${retPct}%`,
    difficultyRationale: `Selected ${challengeRecommendation.recommendedDifficulty} (Expected Mastery Gain: +${Math.round(
      challengeRecommendation.expectedMasteryGain * 100
    )}%, P(Success): ${Math.round(challengeRecommendation.predictedSuccessProb * 100)}%)`
  };
}

export class FSMDecisionEngine {
  constructor(rules = FSM_RULES, { cooldownMs = 12000 } = {}) {
    this.rules = rules;
    this.currentState = FSM_STATES.OBSERVING;
    this.lastInterventionTime = 0;
    this.lastInterventionAction = null;
    this.interventionCount = 0;
    this.cooldownMs = cooldownMs;
    this.stateHistory = [];
  }

  /**
   * Evaluates the active context and executes the highest-priority matching FSM transition rule.
   * Includes cooldown enforcement to prevent "nagging agent" intervention spamming,
   * Expected Mastery Gain difficulty selection (Step 5), and Teacher Explainable Logs (Step 6).
   */
  evaluate(context = {}, options = {}) {
    const safeContext = {
      consecutiveErrors: context.consecutiveErrors ?? 0,
      consecutiveCorrect: context.consecutiveCorrect ?? 0,
      highestHintLevel: context.highestHintLevel ?? 0,
      currentIdleTimeMs: context.currentIdleTimeMs ?? 0,
      inattentionIndex: context.inattentionIndex ?? 0.0,
      frustrationIndex: context.frustrationIndex ?? 0.0,
      isImpulsive: context.isImpulsive ?? false,
      isFrustrated: context.isFrustrated ?? false,
      isAttentionSlip: context.isAttentionSlip ?? false,
      cameraPermissionGranted: context.cameraPermissionGranted ?? false,
      cameraAttentionScore: context.cameraAttentionScore ?? null,
      retentionScore: context.retentionScore ?? 1.0,
      memoryStability: context.memoryStability ?? 3.0,
      elapsedDays: context.elapsedDays ?? 0,
      revisionRecommended: context.revisionRecommended ?? false,
      lastAnswerIsCorrect: context.lastAnswerIsCorrect ?? null,
      bktKnowledge: context.bktKnowledge ?? 0.20,
      ...context
    };

    // Find the highest-priority rule whose conditions are satisfied
    let matchedRule = this.rules[this.rules.length - 1]; // fallback default

    for (const rule of this.rules) {
      try {
        if (rule.condition(safeContext)) {
          matchedRule = rule;
          break;
        }
      } catch (err) {
        console.warn(`[FSM] Rule evaluation error on ${rule.id}:`, err.message);
      }
    }

    // Determine target hint level if dynamic
    let hintLevel = matchedRule.targetHintLevel;
    if (typeof hintLevel === 'function') {
      hintLevel = hintLevel(safeContext);
    }

    const previousState = this.currentState;
    this.currentState = matchedRule.targetState;

    // Cooldown & Throttling evaluation
    const now = Date.now();
    const timeSinceLastIntervention = now - this.lastInterventionTime;
    const isCooldownActive = timeSinceLastIntervention < this.cooldownMs;

    // Direct event feedbacks bypass passive cooldown
    const isDirectEventFeedback = [
      'ENCOURAGE_PAUSE',
      'CALM_AND_REGULATE',
      'RE_ENGAGE_BRAIN_BREAK',
      'SCHEDULE_SPACED_REVIEW',
      'CELEBRATE',
      'PRAISE_AUTONOMY',
      'PRAISE_EFFORT',
      'VERIFY_ATTENTION'
    ].includes(matchedRule.action);

    let shouldTriggerAnimation = true;
    if (!isDirectEventFeedback && isCooldownActive && this.lastInterventionAction === matchedRule.action) {
      shouldTriggerAnimation = false;
    }

    if (matchedRule.action !== 'IDLE_OBSERVE' && shouldTriggerAnimation) {
      this.lastInterventionTime = now;
      this.lastInterventionAction = matchedRule.action;
      this.interventionCount++;
    }

    // Step 5: Compute Expected Mastery Gain (EMG) Optimal Challenge Difficulty
    const challengeRecommendation = selectOptimalChallengeDifficulty(safeContext);

    // Step 6: Build Explainable Teacher (HITL) Decision Rationale
    const explainableRationale = buildTeacherExplainableRationale(
      matchedRule,
      safeContext,
      challengeRecommendation
    );

    const timestamp = new Date().toISOString();

    // Keep recent history (last 10 transitions) with explainable rationales
    this.stateHistory.push({
      timestamp,
      ruleId: matchedRule.id,
      ruleName: matchedRule.name,
      state: this.currentState,
      previousState,
      action: matchedRule.action,
      recommendedDifficulty: challengeRecommendation.recommendedDifficulty,
      expectedMasteryGain: challengeRecommendation.expectedMasteryGain,
      rationale: explainableRationale.whyTriggered,
      fusionSource: explainableRationale.fusionSource
    });
    if (this.stateHistory.length > 10) {
      this.stateHistory.shift();
    }

    return {
      fsmState: this.currentState,
      previousState,
      stateTransitionOccurred: previousState !== this.currentState,
      rule: {
        priority: matchedRule.priority,
        id: matchedRule.id,
        alias: matchedRule.alias,
        category: matchedRule.category,
        name: matchedRule.name,
        description: matchedRule.description,
        formalCondition: matchedRule.formalCondition,
        hintPolicy: matchedRule.hintPolicy,
        cooldownPolicy: matchedRule.cooldownPolicy
      },
      decision: {
        action: matchedRule.action,
        animation: matchedRule.animation,
        targetHintLevel: hintLevel,
        messageSinhala: matchedRule.messageSinhala,
        autoOpenHint: matchedRule.targetState === FSM_STATES.HINT_SCAFFOLDING,
        shouldTriggerAnimation,
        recommendedDifficulty: challengeRecommendation.recommendedDifficulty,
        expectedMasteryGain: challengeRecommendation.expectedMasteryGain
      },
      challengeRecommendation,
      explainableRationale,
      recentDecisionLogs: [...this.stateHistory].reverse(),
      meta: {
        isCooldownActive,
        timeSinceLastInterventionMs: timeSinceLastIntervention,
        interventionCount: this.interventionCount
      },
      evaluatedContext: safeContext,
      timestamp
    };
  }

  /**
   * Reset FSM back to OBSERVING state and clear intervention cooldowns
   */
  reset() {
    this.currentState = FSM_STATES.OBSERVING;
    this.lastInterventionTime = 0;
    this.lastInterventionAction = null;
    this.interventionCount = 0;
    this.stateHistory = [];
  }
}

export const defaultFSM = new FSMDecisionEngine();
