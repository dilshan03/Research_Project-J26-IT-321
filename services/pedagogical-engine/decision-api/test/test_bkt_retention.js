import assert from 'assert';
import { HintAwareBKT } from '../src/engine/bktEngine.js';

console.log('Running Task 6 Ebbinghaus Forgetting Curve & Spaced-Repetition Unit Tests...\n');

const bkt = new HintAwareBKT();

// Test 1: Day 0 retention is 100% and does not trigger revision
{
  const state = bkt.computeRetentionState({
    p_prior: 0.84,
    memoryStability: 3.5,
    elapsedDays: 0
  });
  assert.strictEqual(state.retentionScore, 1.0);
  assert.strictEqual(state.decayedPrior, 0.84);
  assert.strictEqual(state.revisionRecommended, false);
  console.log('✅ Test 1 Passed: Day 0 retention is 100% with no premature revision prompt.');
}

// Test 2: Retention crosses 70% threshold at Δt > -S_t * ln(0.70) and flags revisionRecommended
{
  const state = bkt.computeRetentionState({
    p_prior: 0.80,
    memoryStability: 2.8,
    elapsedDays: 1.4
  });
  assert.ok(state.retentionScore < 0.70, 'Retention at Δt=1.4d, S=2.8d must be < 0.70');
  assert.strictEqual(state.revisionRecommended, true);
  assert.ok(state.decayedPrior < 0.80 && state.decayedPrior > 0.20);
  console.log(`✅ Test 2 Passed: R(t)=${Math.round(state.retentionScore * 100)}% < 70% accurately flagged REVISION_DUE.`);
}

// Test 3: Unassisted recall expands Memory Stability S_t more strongly than hint-assisted recall
{
  const unassisted = bkt.updateStep({
    p_prior: 0.75,
    isCorrect: true,
    hintLevel: 0,
    inattentionIndex: 0.1,
    memoryStability: 3.0,
    elapsedDays: 1.0
  });
  const hintAssisted = bkt.updateStep({
    p_prior: 0.75,
    isCorrect: true,
    hintLevel: 3,
    inattentionIndex: 0.1,
    memoryStability: 3.0,
    elapsedDays: 1.0
  });

  assert.ok(
    unassisted.memoryStability > hintAssisted.memoryStability,
    'Unassisted recall must expand S_t faster than hint-assisted recall'
  );
  assert.ok(unassisted.optimalNextReviewDays > 1.0);
  console.log(
    `✅ Test 3 Passed: Stability S_t expanded to ${unassisted.memoryStability}d (unassisted) vs ${hintAssisted.memoryStability}d (hint L3).`
  );
}

// Test 4: 14-day retention forecast curve monotonicity
{
  const curve = bkt.simulateRetentionCurve({
    currentKnowledge: 0.82,
    memoryStability: 3.2,
    daysHorizon: 14
  });
  assert.strictEqual(curve.length, 15);
  assert.strictEqual(curve[0].retentionScore, 1.0);
  assert.ok(curve[14].retentionScore < curve[0].retentionScore);
  console.log('✅ Test 4 Passed: 14-day Ebbinghaus retention forecast curve generated cleanly.');
}

// Test 5: Mastery Acquisition Gate — Forgetting Curve stays LOCKED if < 10 questions OR P(L) < 75%
{
  const lowMastery = bkt.computeRetentionState({
    p_prior: 0.54,
    memoryStability: 2.2,
    elapsedDays: 5.0,
    questionsCompleted: 10
  });
  assert.strictEqual(lowMastery.forgettingCurveActive, false);
  assert.strictEqual(lowMastery.revisionRecommended, false);
  assert.strictEqual(lowMastery.retentionScore, 1.0);

  const incompleteSession = bkt.computeRetentionState({
    p_prior: 0.82,
    memoryStability: 2.8,
    elapsedDays: 4.0,
    questionsCompleted: 6
  });
  assert.strictEqual(incompleteSession.forgettingCurveActive, false);
  assert.strictEqual(incompleteSession.revisionRecommended, false);

  const masteredSession = bkt.computeRetentionState({
    p_prior: 0.82,
    memoryStability: 2.8,
    elapsedDays: 2.0,
    questionsCompleted: 10
  });
  assert.strictEqual(masteredSession.forgettingCurveActive, true);
  assert.strictEqual(masteredSession.revisionRecommended, true);
  console.log('✅ Test 5 Passed: 2-Stage Mastery Gate (10/10 Qs & P(L) >= 75%) blocks premature Forgetting Curve activation.');
}

console.log('\nAll 5 Forgetting Curve & Mastery Gate Tests Passed! 🎯');
