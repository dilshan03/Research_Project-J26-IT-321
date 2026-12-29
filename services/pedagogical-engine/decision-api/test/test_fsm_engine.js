import assert from 'assert';
import { FSMDecisionEngine, FSM_STATES, FSM_STATE_DEFINITIONS, FSM_RULES } from '../src/engine/fsmDecisionEngine.js';

console.log('Running FSMDecisionEngine Comprehensive Unit Tests...\n');

const fsm = new FSMDecisionEngine();

// Test 1: Rule 1 - Two consecutive wrong answers without hint triggers Hint 1 Scaffold
{
  const res = fsm.evaluate({
    consecutiveErrors: 2,
    highestHintLevel: 0
  });

  assert.strictEqual(res.fsmState, FSM_STATES.HINT_SCAFFOLDING);
  assert.strictEqual(res.rule.id, 'RULE_1');
  assert.strictEqual(res.decision.action, 'OFFER_ASSISTANCE');
  assert.strictEqual(res.decision.animation, 'thinking');
  assert.strictEqual(res.decision.targetHintLevel, 1);
  console.log('✅ Test 1 Passed: Rule 1 triggered HINT_SCAFFOLDING (Level 1 Hint + thinking animation).');
}

// Test 2: Rule 2 - High idle time (>15s) triggers Attention Redirect
{
  const res = fsm.evaluate({
    currentIdleTimeMs: 16500,
    consecutiveErrors: 0
  });

  assert.strictEqual(res.fsmState, FSM_STATES.ATTENTION_REDIRECT);
  assert.strictEqual(res.rule.id, 'RULE_2');
  assert.strictEqual(res.decision.action, 'GENTLE_PROMPT');
  assert.strictEqual(res.decision.animation, 'wave');
  console.log('✅ Test 2 Passed: Rule 2 triggered ATTENTION_REDIRECT on prolonged idle latency.');
}

// Test 3: Rule 3 - Correct after ANY hint (L1..L4) praises hint-assisted effort without overcrediting autonomy
{
  const resL1 = fsm.evaluate({
    lastAnswerIsCorrect: true,
    highestHintLevel: 1,
    consecutiveErrors: 0
  });
  assert.strictEqual(resL1.rule.id, 'RULE_3');
  assert.strictEqual(resL1.decision.action, 'PRAISE_EFFORT');
  assert.strictEqual(resL1.decision.animation, 'clap');

  const resL4 = fsm.evaluate({
    lastAnswerIsCorrect: true,
    highestHintLevel: 4,
    consecutiveErrors: 0
  });
  assert.strictEqual(resL4.rule.id, 'RULE_3');
  assert.strictEqual(resL4.decision.action, 'PRAISE_EFFORT');
  assert.strictEqual(resL4.decision.animation, 'clap');
  console.log('✅ Test 3 Passed: Rule 3 recognized hint-assisted victory (L1–L4) and triggered praise.');
}

// Test 4: Rule 4 - Mastery attainment P(L) >= 0.85 with streaks triggers Celebration
{
  const res = fsm.evaluate({
    bktKnowledge: 0.90,
    consecutiveCorrect: 3,
    consecutiveErrors: 0
  });

  assert.strictEqual(res.fsmState, FSM_STATES.MASTERY_REINFORCEMENT);
  assert.strictEqual(res.rule.id, 'RULE_4');
  assert.strictEqual(res.decision.action, 'CELEBRATE');
  assert.strictEqual(res.decision.animation, 'correctCelebrate');
  console.log('✅ Test 4 Passed: Rule 4 celebrated concept mastery attainment.');
}

// Test 5: Rule 5 - Impulsive guess (<1.5s error) triggers Impulse Braking
{
  const res = fsm.evaluate({
    isImpulsive: true,
    consecutiveErrors: 1
  });

  assert.strictEqual(res.fsmState, FSM_STATES.IMPULSE_BRAKING);
  assert.strictEqual(res.rule.id, 'RULE_5');
  assert.strictEqual(res.decision.action, 'ENCOURAGE_PAUSE');
  console.log('✅ Test 5 Passed: Rule 5 halted impulsive guessing with deliberate reflection prompt.');
}

// Test 6: Rule 6 - Progressive hint escalation
{
  const res = fsm.evaluate({
    consecutiveErrors: 2,
    highestHintLevel: 1
  });

  assert.strictEqual(res.fsmState, FSM_STATES.HINT_SCAFFOLDING);
  assert.strictEqual(res.rule.id, 'RULE_6');
  assert.strictEqual(res.decision.targetHintLevel, 2);
  console.log('✅ Test 6 Passed: Rule 6 escalated hint level from 1 to 2.');
}

// Test 7: Frustration Regulation (Affective Co-Regulation)
{
  const res = fsm.evaluate({
    isFrustrated: true,
    consecutiveErrors: 3,
    frustrationIndex: 0.75
  });

  assert.strictEqual(res.fsmState, FSM_STATES.FRUSTRATION_REGULATION);
  assert.strictEqual(res.rule.id, 'RULE_FRUSTRATION');
  assert.strictEqual(res.decision.action, 'CALM_AND_REGULATE');
  assert.strictEqual(res.decision.animation, 'encourage');
  console.log('✅ Test 7 Passed: Rule FRUSTRATION triggered FRUSTRATION_REGULATION with calming prompt.');
}

// Test 8: Autonomous Success Praise (Unassisted correct solve)
{
  const res = fsm.evaluate({
    lastAnswerIsCorrect: true,
    highestHintLevel: 0,
    bktKnowledge: 0.45,
    consecutiveErrors: 0
  });

  assert.strictEqual(res.fsmState, FSM_STATES.OBSERVING);
  assert.strictEqual(res.rule.id, 'RULE_AUTONOMY_PRAISE');
  assert.strictEqual(res.decision.action, 'PRAISE_AUTONOMY');
  assert.strictEqual(res.decision.animation, 'correctCelebrate');
  console.log('✅ Test 8 Passed: Autonomous success triggered PRAISE_AUTONOMY for clean independent solve.');
}

// Test 9: Knowledge-Adaptive Slip Verification (High P(L) Error)
{
  const res = fsm.evaluate({
    consecutiveErrors: 1,
    highestHintLevel: 0,
    bktKnowledge: 0.78,
    lastAnswerIsCorrect: false
  });

  assert.strictEqual(res.rule.id, 'RULE_KNOWLEDGE_SLIP');
  assert.strictEqual(res.decision.action, 'VERIFY_ATTENTION');
  assert.strictEqual(res.decision.targetHintLevel, 0);
  console.log('✅ Test 9 Passed: High-knowledge error triggered VERIFY_ATTENTION rather than premature scaffolding.');
}

// Test 10: Hierarchical Priority: Impulsive click takes precedence over 2 consecutive errors
{
  const res = fsm.evaluate({
    consecutiveErrors: 2,
    highestHintLevel: 0,
    isImpulsive: true
  });

  // Priority 1 (RULE_5) must intercept before Priority 8 (RULE_1)
  assert.strictEqual(res.fsmState, FSM_STATES.IMPULSE_BRAKING);
  assert.strictEqual(res.rule.id, 'RULE_5');
  console.log('✅ Test 10 Passed: Hierarchical priority validated — Impulsive click prioritizes brake over hint.');
}

// Test 11: Cooldown Throttling for Passive Prompts
{
  const engine = new FSMDecisionEngine(FSM_RULES, { cooldownMs: 10000 });

  // First idle prompt fires animation
  const res1 = engine.evaluate({ currentIdleTimeMs: 18000 });
  assert.strictEqual(res1.rule.id, 'RULE_2');
  assert.strictEqual(res1.decision.shouldTriggerAnimation, true);

  // Immediate second idle evaluation within cooldown window suppresses animation spamming
  const res2 = engine.evaluate({ currentIdleTimeMs: 19000 });
  assert.strictEqual(res2.rule.id, 'RULE_2');
  assert.strictEqual(res2.decision.shouldTriggerAnimation, false);
  assert.strictEqual(res2.meta.isCooldownActive, true);
  console.log('✅ Test 11 Passed: Passive idle reminder throttled by cooldown guard (no nagging spam).');
}

// Test 12 (Step 5): Multimodal Distraction Re-engagement (Peer Camera / Attention Slip)
{
  const res = fsm.evaluate({
    cameraPermissionGranted: true,
    cameraAttentionScore: 0.30,
    inattentionIndex: 0.65,
    bktKnowledge: 0.72
  });

  assert.strictEqual(res.fsmState, FSM_STATES.DISTRACTED_RE_ENGAGE);
  assert.strictEqual(res.rule.id, 'RULE_DISTRACTED_RE_ENGAGE');
  assert.strictEqual(res.decision.action, 'RE_ENGAGE_BRAIN_BREAK');
  console.log('✅ Test 12 Passed: Step 5 Multimodal Distraction Re-engagement triggered on low peer camera attention.');
}

// Test 13 (Step 5): Spaced Memory Revision Trigger (REVISION_DUE when R(t) < 0.70)
{
  const res = fsm.evaluate({
    retentionScore: 0.52,
    revisionRecommended: true,
    elapsedDays: 5,
    memoryStability: 2.5,
    bktKnowledge: 0.78
  });

  assert.strictEqual(res.fsmState, FSM_STATES.REVISION_DUE);
  assert.strictEqual(res.rule.id, 'RULE_REVISION_DUE');
  assert.strictEqual(res.decision.action, 'SCHEDULE_SPACED_REVIEW');
  assert.strictEqual(res.challengeRecommendation.recommendedDifficulty, 'EASY_SCAFFOLD');
  console.log('✅ Test 13 Passed: Step 5 Spaced Memory Revision triggered REVISION_DUE & selected EASY_SCAFFOLD warmup.');
}

// Test 14 (Step 5 & Step 6): Expected Mastery Gain (EMG) Difficulty Selector & Teacher Explainable Rationale
{
  const res = fsm.evaluate({
    bktKnowledge: 0.88,
    consecutiveCorrect: 3,
    retentionScore: 0.96,
    frustrationIndex: 0.1,
    inattentionIndex: 0.1
  });

  assert.strictEqual(res.challengeRecommendation.recommendedDifficulty, 'CHALLENGE_MASTERY');
  assert.ok(res.challengeRecommendation.expectedMasteryGain > 0);
  assert.ok(res.explainableRationale.summary.includes('RULE_4'));
  assert.ok(res.recentDecisionLogs.length > 0);
  console.log('✅ Test 14 Passed: Step 5 EMG selected CHALLENGE_MASTERY & Step 6 generated Teacher Explainable Logs.');
}

// Test 15: Formal FSM Rule Catalogue Metadata Completeness (Panel Requirement)
{
  assert.strictEqual(FSM_RULES.length, 12, 'FSM must contain all 12 hierarchical rules');
  assert.strictEqual(FSM_STATE_DEFINITIONS.length, 8, 'FSM must document all 8 discrete states');

  FSM_RULES.forEach((rule, idx) => {
    assert.strictEqual(rule.priority, idx + 1, `Rule ${rule.id} must have priority ${idx + 1}`);
    assert.ok(rule.category && rule.category.length > 0, `Rule ${rule.id} missing category`);
    assert.ok(rule.formalCondition && rule.formalCondition.length > 0, `Rule ${rule.id} missing formalCondition`);
    assert.ok(rule.hintPolicy && rule.hintPolicy.length > 0, `Rule ${rule.id} missing hintPolicy`);
    assert.ok(rule.cooldownPolicy && rule.cooldownPolicy.length > 0, `Rule ${rule.id} missing cooldownPolicy`);
  });

  console.log('✅ Test 15 Passed: All 12 FSM Rules & 8 States verified with complete formal catalogue metadata.');
}

console.log('\nAll 15 FSM Decision Engine Tests Passed! 🎯');
