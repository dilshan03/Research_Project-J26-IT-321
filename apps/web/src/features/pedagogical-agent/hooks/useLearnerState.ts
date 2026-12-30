import { useState, useCallback, useEffect, useRef } from 'react';
import type { InteractionEvent, LearnerState, BKTComparisonState, FSMDecision, FSMState } from '../types/telemetry.types';
import type { AgentActionName, HintLevel } from '../types/agent.types';
import { useAgentStore } from '../store/useAgentStore';
import { FORMAL_FSM_RULES, evaluateClientFallbackFSM } from '../engine/fsmRuleCatalogue';

export interface UseLearnerStateProps {
  studentId?: string;
  parentId?: string;
  sessionId?: string;
  autoIntervene?: boolean; // Automatically triggers 3D agent reaction & speech bubble
}

export function useLearnerState({
  studentId = 'student_trial_01',
  parentId = 'parent_demo',
  sessionId = 'sess_adhd_study_01',
  autoIntervene = true
}: UseLearnerStateProps = {}) {
  const [learnerState, setLearnerState] = useState<LearnerState | null>(null);
  const [bktComparison, setBktComparison] = useState<BKTComparisonState>({
    hintAwareKnowledge: 0.20,
    standardKnowledge: 0.20,
    predictedNextCorrect: 0.364,
    effectiveSlip: 0.18,
    effectiveGuess: 0.25,
    isMastered: false,
    overestimationGap: 0.0,
    masteryProtected: false,
    falseDemotionPrevented: 0.0,
    forgettingCurveActive: false,
    questionsAnsweredCount: 0,
    requiredQuestionsForGate: 10,
    forgettingActivationThreshold: 0.75,
    retentionScore: 1.0,
    memoryStability: 3.0,
    decayedKnowledge: 0.20,
    elapsedDays: 0.0,
    revisionRecommended: false,
    optimalNextReviewDays: 1.1
  });

  const [fsmDecision, setFsmDecision] = useState<FSMDecision>({
    fsmState: 'OBSERVING',
    previousState: 'OBSERVING',
    stateTransitionOccurred: false,
    rule: {
      priority: 12,
      id: 'RULE_DEFAULT',
      alias: 'RULE_DEFAULT',
      category: 'Baseline / Monitoring',
      name: 'Baseline Passive Observation',
      description: 'Default state when student is engaged normally within healthy parameters.',
      formalCondition: 'true (Fallback when P1–P11 are false)',
      hintPolicy: 'None (Passive non-intrusive observation)',
      cooldownPolicy: 'Passive (No active intervention emitted)'
    },
    decision: {
      action: 'IDLE_OBSERVE',
      animation: 'idle',
      targetHintLevel: null,
      messageSinhala: 'හෙමින් හිතලා බලමු!',
      autoOpenHint: false
    },
    timestamp: new Date().toISOString()
  });

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const playAction = useAgentStore((state) => state.playAction);
  const setHintLevel = useAgentStore((state) => state.setHintLevel);
  const currentFsmStateRef = useRef<FSMState>('OBSERVING');
  const lastIntervenedEventIdRef = useRef<string>('');
  const lastContextSignatureRef = useRef<string>('');

  /**
   * Computes Standard BKT, AD-BKT (Step 3: Attention-Disentangled Slip Protection),
   * and Stability-Based Retention (Step 4: Ebbinghaus Forgetting Curve) side-by-side.
   */
  const computeBKTComparison = useCallback(
    (interactions: InteractionEvent[], elapsedDaysOverride: number = 0.0): BKTComparisonState => {
      let p_hintAware = 0.20;
      let p_std = 0.20;
      let effSlip = 0.18;
      let effGuess = 0.25;
      let stability = 3.0; // Initial memory stability S_0 = 3.0 days
      let lastMasteryProtected = false;
      let lastFalseDemotionPrevented = 0.0;
      const seenRts: number[] = [];

      const allAnswers = interactions.filter(
        (e) => e.eventType === 'ANSWER_SUBMIT' && typeof e.isCorrect === 'boolean'
      );
      // Exclude 3-question spaced warm-up answers from polluting the 10-question main concept BKT assessment
      const answers = allAnswers.filter(
        (e) => !String(e.questionId || '').startsWith('warmup_')
      );

      for (const item of answers) {
        const isCorrect = item.isCorrect === true;
        const hintLvl = item.hintLevelReached || 0;
        const rtMs =
          typeof item.responseTimeMs === 'number' && item.responseTimeMs > 0
            ? item.responseTimeMs
            : typeof item.timeLimitMs === 'number' && typeof item.remainingTimeMs === 'number'
              ? Math.max(100, item.timeLimitMs - item.remainingTimeMs)
              : 5000;

        // Compute personal log-RT Z-score up to current item
        let rtZScore = 0.0;
        if (seenRts.length >= 3) {
          const logRts = seenRts.map((r) => Math.log(Math.max(100, r)));
          const logMean = logRts.reduce((a, b) => a + b, 0) / logRts.length;
          const logStd = Math.max(
            0.25,
            Math.sqrt(logRts.reduce((acc, v) => acc + Math.pow(v - logMean, 2), 0) / logRts.length)
          );
          rtZScore = (Math.log(Math.max(100, rtMs)) - logMean) / logStd;
        }
        seenRts.push(rtMs);

        const inatt = item.idleTimeBeforeFirstActionMs
          ? Math.min(1, item.idleTimeBeforeFirstActionMs / 20000)
          : 0;
        const isImpulsiveError = !isCorrect && rtMs < 1500;
        const isRtAnomaly = Math.abs(rtZScore) >= 1.5;
        const isAttentionSlip = !isCorrect && (isImpulsiveError || isRtAnomaly || inatt >= 0.60);

        // 1. Step 3: AD-BKT Step with Attention-Disentangled Dynamic Slip
        effSlip = Math.max(0.18, Math.min(0.45, 0.18 + 0.22 * inatt));
        if (isAttentionSlip && (isImpulsiveError || isRtAnomaly)) {
          effSlip = Math.max(effSlip, 0.62);
        }
        const hintFraction = Math.max(0.0, Math.min(1.0, hintLvl / 4.0));

        // 2. Standard Baseline BKT Step (ignores hints, ignores attention slip)
        let nextStd = p_std;
        if (isCorrect) {
          const numStd = p_std * (1.0 - 0.18);
          const denStd = numStd + (1.0 - p_std) * 0.25;
          const postStd = denStd > 0 ? numStd / denStd : p_std;
          nextStd = Math.max(p_std, Math.min(1.0, postStd + (1.0 - postStd) * 0.15));
        } else {
          const numStd = p_std * 0.18;
          const denStd = numStd + (1.0 - p_std) * (1.0 - 0.25);
          const postStd = denStd > 0 ? numStd / denStd : p_std;
          nextStd = Math.min(p_std * 0.95, postStd);
        }

        if (isCorrect) {
          effGuess = 0.25 + 0.85 * hintFraction * (1.0 - 0.25);
          const numHA = p_hintAware * (1.0 - effSlip);
          const denHA = numHA + (1.0 - p_hintAware) * effGuess;
          const postHA = denHA > 0 ? numHA / denHA : p_hintAware;
          const effT = 0.15 * (1.0 - 0.30 * inatt);
          const updatedHA = postHA + (1.0 - postHA) * effT;
          p_hintAware = Math.max(p_hintAware, Math.min(1.0, updatedHA));
          lastMasteryProtected = false;
          lastFalseDemotionPrevented = 0.0;

          // Step 4: Stability growth S_t on correct recall
          if (hintLvl === 0 && inatt < 0.60) {
            stability = Math.min(30.0, stability * (1.0 + 0.35 * (1.0 - inatt)));
          } else {
            stability = Math.min(30.0, stability * (1.0 + 0.10 * (1.0 - hintFraction)));
          }
        } else {
          effGuess = 0.25;
          const numHA = p_hintAware * effSlip;
          const denHA = numHA + (1.0 - p_hintAware) * (1.0 - effGuess);
          const postHA = denHA > 0 ? numHA / denHA : p_hintAware;

          // What standard BKT would drop p_hintAware to if unprotected:
          const stdDropFromCurrent = (p_hintAware * 0.18) / (p_hintAware * 0.18 + (1.0 - p_hintAware) * 0.75);

          if (isAttentionSlip) {
            // Step 3 Novelty: Protect mastery against ADHD attention/impulsivity slip!
            p_hintAware = Math.max(p_hintAware * 0.96, Math.min(p_hintAware * 0.98, postHA));
            lastMasteryProtected = true;
            lastFalseDemotionPrevented = Math.max(0, p_hintAware - stdDropFromCurrent);
            // Memory stability S_t is preserved during an attention slip
          } else {
            p_hintAware = Math.min(p_hintAware * 0.95, postHA);
            lastMasteryProtected = false;
            lastFalseDemotionPrevented = 0.0;
            stability = Math.max(1.0, stability * 0.80);
          }
        }

        p_std = nextStd;
      }

      // Count distinct answered questions across the 10-question assessment
      const distinctQuestionIds = new Set(
        answers
          .filter((a) => !String(a.questionId || '').startsWith('warmup_'))
          .map((a) => a.questionId)
      );
      const hasFull10Simulation = answers.some((a) => String(a.id || '').startsWith('sim_gate10_'));
      const questionsAnsweredCount = hasFull10Simulation
        ? 10
        : Math.min(10, distinctQuestionIds.size);
      const requiredQuestionsForGate = 10;
      const forgettingActivationThreshold = 0.75;

      // Step 4 Mastery Gate: Forgetting Curve ONLY activates after all 10 questions are evaluated AND P(L) >= 75%
      const forgettingCurveActive =
        questionsAnsweredCount >= requiredQuestionsForGate &&
        p_hintAware >= forgettingActivationThreshold;

      // Apply Ebbinghaus Retention Decay R(t) = exp(-elapsedDays / S_t) ONLY when concept passed Mastery Gate
      const safeElapsedDays = Math.max(0.0, Number(elapsedDaysOverride) || 0.0);
      const retentionScore =
        forgettingCurveActive && safeElapsedDays > 0
          ? Math.exp(-safeElapsedDays / stability)
          : 1.0;
      const decayedKnowledge =
        forgettingCurveActive && safeElapsedDays > 0
          ? 0.20 + (p_hintAware - 0.20) * retentionScore
          : p_hintAware;
      const optimalNextReviewDays = Math.max(0.5, -stability * Math.log(0.70));
      const revisionRecommended = forgettingCurveActive && retentionScore < 0.70;

      const activeMastery = decayedKnowledge;
      const predNext = activeMastery * (1.0 - 0.18) + (1.0 - activeMastery) * 0.25;

      return {
        hintAwareKnowledge: Number(p_hintAware.toFixed(4)),
        standardKnowledge: Number(p_std.toFixed(4)),
        predictedNextCorrect: Number(predNext.toFixed(4)),
        effectiveSlip: Number(effSlip.toFixed(4)),
        effectiveGuess: Number(effGuess.toFixed(4)),
        isMastered: activeMastery >= 0.85,
        overestimationGap: Number((p_std - p_hintAware).toFixed(4)),
        masteryProtected: lastMasteryProtected,
        falseDemotionPrevented: Number(lastFalseDemotionPrevented.toFixed(4)),
        forgettingCurveActive,
        questionsAnsweredCount,
        requiredQuestionsForGate,
        forgettingActivationThreshold,
        retentionScore: Number(retentionScore.toFixed(4)),
        memoryStability: Number(stability.toFixed(2)),
        decayedKnowledge: Number(decayedKnowledge.toFixed(4)),
        elapsedDays: Number(safeElapsedDays.toFixed(1)),
        revisionRecommended,
        optimalNextReviewDays: Number(optimalNextReviewDays.toFixed(1))
      };
    },
    []
  );

  /**
   * Directly triggers and evaluates an arbitrary context on the FSM Decision Engine
   */
  const triggerFSMContext = useCallback(
    async (
      context: Record<string, any>,
      options: { silent?: boolean; forceSpeak?: boolean } = {}
    ) => {
      const applyAndAnimate = (rawPayload: FSMDecision, shouldAnimate = true) => {
        // Sync dialogue & metadata with updated client FORMAL_FSM_RULES (handles un-restarted Port 5002 process smoothly)
        const localEval = evaluateClientFallbackFSM(context, currentFsmStateRef.current);
        const catalogueEntry = FORMAL_FSM_RULES.find((r) => r.id === localEval.rule.id);
        const decisionPayload: FSMDecision = {
          ...rawPayload,
          fsmState: localEval.fsmState,
          rule: localEval.rule,
          decision: {
            ...rawPayload.decision,
            ...localEval.decision,
            messageSinhala: catalogueEntry?.messageSinhala || localEval.decision.messageSinhala,
          },
          explainableRationale: localEval.explainableRationale || rawPayload.explainableRationale,
        };

        currentFsmStateRef.current = decisionPayload.fsmState;
        setFsmDecision(decisionPayload);

        // Auto-unlock / escalate HintBoard when FSM Scaffolding Rules (RULE_1 / RULE_6 / RULE_FRUSTRATION) fire!
        if (
          !options.silent &&
          autoIntervene &&
          decisionPayload.decision?.targetHintLevel &&
          decisionPayload.decision.targetHintLevel > 0 &&
          (decisionPayload.decision.autoOpenHint ||
            decisionPayload.fsmState === 'FRUSTRATION_REGULATION')
        ) {
          const curLvl = useAgentStore.getState().currentHintLevel;
          const nextTarget = decisionPayload.decision.targetHintLevel as HintLevel;
          if (nextTarget > curLvl) {
            setHintLevel(nextTarget);
          }
        }

        const effectiveShouldAnimate = Boolean(options.forceSpeak || shouldAnimate);

        if (!options.silent && (autoIntervene || options.forceSpeak) && effectiveShouldAnimate) {
          if (decisionPayload.decision?.action !== 'IDLE_OBSERVE' || options.forceSpeak) {
            let targetAction: AgentActionName = 'thinking';
            const anim = decisionPayload.decision.animation;
            if (anim === 'wave') targetAction = 'wave';
            else if (anim === 'thinking') targetAction = 'thinking';
            else if (anim === 'clap') targetAction = 'clap';
            else if (anim === 'correctCelebrate') targetAction = 'correctCelebrate';
            else if (anim === 'encourage') targetAction = 'encourage';
            else if (anim === 'smallHint') targetAction = 'smallHint';
            else if (anim === 'guidedHint') targetAction = 'guidedHint';
            else if (anim === 'stepByStep') targetAction = 'stepByStep';
            else if (anim === 'explain') targetAction = 'explain';
            else if (anim === 'idle' && options.forceSpeak) targetAction = 'wave';

            playAction(targetAction, {
              message: decisionPayload.decision.messageSinhala,
              spokenText: decisionPayload.decision.messageSinhala,
              duration: 3.8
            });
          } else if (context.lastAnswerIsCorrect === false) {
            // 1st calm wrong attempt at low mastery (<65%): gentle non-punitive retry encouragement
            playAction('tryAgain', {
              duration: 3.0
            });
          }
        }

        return decisionPayload;
      };

      try {
        const res = await fetch('/api/telemetry/fsm/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(context)
        });

        if (res.ok) {
          const data = await res.json();
          if (data.success) {
            // Bypass passive cooldown for all direct answer/state feedback rules; only throttle repeated passive RULE_2 idle checks
            const isPassiveIdleOnly = data.rule?.id === 'RULE_2' && !options.forceSpeak;
            const allowAnim = isPassiveIdleOnly
              ? data.decision?.shouldTriggerAnimation !== false
              : true;
            return applyAndAnimate(data, allowAnim);
          }
        }
      } catch (err) {
        console.warn('[useLearnerState] FSM backend unavailable, using client-side formal rule catalogue:', (err as Error).message);
      }

      // Seamless client-side fallback matching formal 12-rule catalogue
      const fallbackResult = evaluateClientFallbackFSM(context, currentFsmStateRef.current);
      return applyAndAnimate(fallbackResult, true);
    },
    [autoIntervene, playAction, setHintLevel]
  );

  /**
   * Evaluate state using backend Decision API, BKT comparison, and FSM Engine
   */
  const evaluateInteractions = useCallback(
    async (
      interactions: InteractionEvent[],
      cameraTelemetry?: { cameraPermissionGranted: boolean; cameraAttentionScore?: number | null },
      elapsedDaysOverride: number = 0.0
    ) => {
      if (!interactions || interactions.length === 0) return null;

      const newestEvent = interactions[interactions.length - 1];
      const hasActiveCameraAlert =
        Boolean(cameraTelemetry?.cameraPermissionGranted) &&
        typeof cameraTelemetry?.cameraAttentionScore === 'number' &&
        cameraTelemetry.cameraAttentionScore <= 0.45;
      const hasElapsedDecay = Number(elapsedDaysOverride) > 0;

      const isPassiveQuestionLoad =
        newestEvent?.eventType === 'QUESTION_VIEW' &&
        !newestEvent.idleTimeBeforeFirstActionMs &&
        !newestEvent.responseTimeMs;

      // Do not overwrite active BKT/FSM state on passive question view loads UNLESS camera drift or forgetting decay is active
      if (isPassiveQuestionLoad && !hasActiveCameraAlert && !hasElapsedDecay) {
        return null;
      }

      // 1. Update AD-BKT & Retention comparative model across all answered questions (Steps 3 & 4)
      const bktResult = computeBKTComparison(interactions, elapsedDaysOverride);
      setBktComparison(bktResult);

      const isNewEvent = newestEvent?.id !== lastIntervenedEventIdRef.current;
      const contextSig = `${newestEvent?.id || ''}|cam:${Boolean(
        cameraTelemetry?.cameraPermissionGranted
      )}:${hasActiveCameraAlert ? 'low' : 'ok'}|rev:${Boolean(bktResult.revisionRecommended)}`;
      const isNewEnvironmentalTrigger =
        !isNewEvent &&
        contextSig !== lastContextSignatureRef.current &&
        (hasActiveCameraAlert || bktResult.revisionRecommended);

      if (newestEvent?.id) {
        lastIntervenedEventIdRef.current = newestEvent.id;
      }
      lastContextSignatureRef.current = contextSig;

      try {
        setIsLoading(true);
        // 2. Fetch Learner State from backend (passing optional cameraTelemetry for Step 1 & Step 2 fusion)
        const res = await fetch('/api/telemetry/learner-state/evaluate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ interactions, cameraTelemetry: cameraTelemetry || null })
        });

        if (!res.ok) throw new Error(`HTTP error ${res.status}`);
        const data = await res.json();

        if (data.success && data.learnerState) {
          const state: LearnerState = data.learnerState;
          setLearnerState(state);

          // 3. Evaluate FSM Decision Engine with full learner and BKT metrics
          const isExplicitHintEvent = newestEvent?.eventType === 'HINT_REQUEST' && isNewEvent;
          // Only attach lastAnswerIsCorrect when THIS evaluation is for a brand-new ANSWER_SUBMIT
          const lastIsCorrect =
            isNewEvent && newestEvent?.eventType === 'ANSWER_SUBMIT'
              ? newestEvent.isCorrect
              : null;

          const effectiveHighestHint = Math.max(
            state.metrics.highestHintLevel || 0,
            isNewEvent ? newestEvent?.hintLevelReached || 0 : 0,
            useAgentStore.getState().currentHintLevel || 0
          );

          const fsmContext = {
            consecutiveErrors: isNewEvent || !isPassiveQuestionLoad ? state.metrics.consecutiveErrors : 0,
            consecutiveCorrect: isNewEvent || !isPassiveQuestionLoad ? state.metrics.consecutiveCorrect : 0,
            highestHintLevel: effectiveHighestHint,
            currentIdleTimeMs: isNewEvent ? newestEvent?.idleTimeBeforeFirstActionMs || 0 : 0,
            inattentionIndex: state.metrics.inattentionIndex,
            frustrationIndex: state.metrics.frustrationIndex,
            isImpulsive: isNewEvent ? state.flags.isImpulsive : false,
            // Reserve acute frustration co-regulation for 3+ consecutive errors so 2 errors trigger Hint Scaffolding (P10/P11)
            isFrustrated:
              isNewEvent &&
              (state.metrics.consecutiveErrors >= 3 || state.metrics.frustrationIndex >= 0.85),
            isAttentionSlip: Boolean(
              (isNewEvent && (state.flags.isAttentionSlip || state.attentionFusion?.isAttentionSlip)) ||
                bktResult.masteryProtected
            ),
            cameraPermissionGranted: Boolean(
              cameraTelemetry?.cameraPermissionGranted ?? state.attentionFusion?.cameraPermissionGranted
            ),
            cameraAttentionScore: cameraTelemetry?.cameraAttentionScore ?? null,
            retentionScore: bktResult.retentionScore ?? 1.0,
            memoryStability: bktResult.memoryStability ?? 3.0,
            elapsedDays: bktResult.elapsedDays ?? elapsedDaysOverride,
            revisionRecommended: Boolean(bktResult.revisionRecommended),
            lastAnswerIsCorrect: lastIsCorrect,
            bktKnowledge: bktResult.hintAwareKnowledge
          };

          const shouldStaySilent =
            isExplicitHintEvent || (!isNewEvent && !isNewEnvironmentalTrigger);
          await triggerFSMContext(fsmContext, { silent: shouldStaySilent });
          return state;
        }
      } catch (err) {
        console.warn('[useLearnerState] Backend evaluation fallback:', (err as Error).message);

        // Client-side resilience fallback so FSM gameplay reactions work even if Port 5002 is offline
        let consecutiveErrors = 0;
        let consecutiveCorrect = 0;
        let highestHintLevel = 0;
        for (const ev of interactions) {
          if (ev.eventType === 'QUESTION_VIEW' && !ev.idleTimeBeforeFirstActionMs && !ev.responseTimeMs) {
            highestHintLevel = 0;
            continue;
          }
          if (ev.eventType === 'HINT_REQUEST') {
            highestHintLevel = Math.max(highestHintLevel, ev.hintLevelReached || 0);
          } else if (ev.eventType === 'ANSWER_SUBMIT') {
            highestHintLevel = Math.max(highestHintLevel, ev.hintLevelReached || 0);
            if (ev.isCorrect) {
              consecutiveCorrect++;
              consecutiveErrors = 0;
            } else {
              consecutiveErrors++;
              consecutiveCorrect = 0;
            }
          }
        }

        const isExplicitHintEvent = newestEvent?.eventType === 'HINT_REQUEST' && isNewEvent;
        const lastIsCorrect =
          isNewEvent && newestEvent?.eventType === 'ANSWER_SUBMIT' ? newestEvent.isCorrect : null;
        const rtMs = newestEvent?.responseTimeMs || 5000;
        const isImpulsive = isNewEvent && lastIsCorrect === false && rtMs > 0 && rtMs < 1500;
        const effectiveHighestHint = Math.max(
          highestHintLevel,
          useAgentStore.getState().currentHintLevel || 0
        );

        await triggerFSMContext(
          {
            consecutiveErrors: isNewEvent || !isPassiveQuestionLoad ? consecutiveErrors : 0,
            consecutiveCorrect: isNewEvent || !isPassiveQuestionLoad ? consecutiveCorrect : 0,
            highestHintLevel: effectiveHighestHint,
            currentIdleTimeMs: isNewEvent ? newestEvent?.idleTimeBeforeFirstActionMs || 0 : 0,
            inattentionIndex:
              cameraTelemetry?.cameraPermissionGranted && typeof cameraTelemetry.cameraAttentionScore === 'number'
                ? Math.max(0, Math.min(1, 1 - cameraTelemetry.cameraAttentionScore))
                : 0.1,
            frustrationIndex: Math.min(1, consecutiveErrors * 0.3),
            isImpulsive,
            isFrustrated: isNewEvent && consecutiveErrors >= 3,
            isAttentionSlip: Boolean(bktResult.masteryProtected),
            cameraPermissionGranted: Boolean(cameraTelemetry?.cameraPermissionGranted),
            cameraAttentionScore: cameraTelemetry?.cameraAttentionScore ?? null,
            retentionScore: bktResult.retentionScore ?? 1.0,
            memoryStability: bktResult.memoryStability ?? 3.0,
            elapsedDays: bktResult.elapsedDays ?? elapsedDaysOverride,
            revisionRecommended: Boolean(bktResult.revisionRecommended),
            lastAnswerIsCorrect: lastIsCorrect,
            bktKnowledge: bktResult.hintAwareKnowledge,
          },
          { silent: isExplicitHintEvent || (!isNewEvent && !isNewEnvironmentalTrigger) }
        );
      } finally {
        setIsLoading(false);
      }

      return null;
    },
    [computeBKTComparison, triggerFSMContext]
  );

  /**
   * Fetch current state from backend MongoDB persistent records
   */
  const fetchLearnerState = useCallback(async () => {
    try {
      setIsLoading(true);
      const params = new URLSearchParams({
        studentId,
        parentId,
        sessionId
      });
      const res = await fetch(`/api/telemetry/learner-state?${params.toString()}`);
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const data = await res.json();
      if (data.success && data.learnerState) {
        setLearnerState(data.learnerState);
        return data.learnerState;
      }
    } catch (err) {
      console.warn('[useLearnerState] Fetch state failed:', (err as Error).message);
    } finally {
      setIsLoading(false);
    }
    return null;
  }, [studentId, parentId, sessionId]);

  useEffect(() => {
    fetchLearnerState();
  }, [fetchLearnerState]);

  return {
    learnerState,
    bktComparison,
    fsmDecision,
    isLoading,
    evaluateInteractions,
    triggerFSMContext,
    fetchLearnerState,
    setLearnerState
  };
}
