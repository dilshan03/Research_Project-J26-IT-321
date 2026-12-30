import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  PedagogicalCompanion,
  AgentDevPanel,
  LearnerStateHUD,
  ForgettingCurveScheduleCard,
  usePedagogicalAgent,
  useInteractionLogger,
  useLearnerState,
  useAgentStore,
  FORMAL_FSM_RULES,
  FORMAL_FSM_STATES,
  CONCEPT_WARMUP_QUESTIONS,
  loadStudentConceptRecords,
  saveStudentConceptRecords,
  resetStudentConceptRecords,
  evaluateSpacedRepetitionSchedule,
  recordConcept10QuestionOutcome,
  applyConceptReviewCompletion,
  FORGETTING_ACTIVATION_THRESHOLD,
  type ConceptId,
  type ConceptMemoryRecord,
} from '../../features/pedagogical-agent';
import type { InteractionEvent, HintLevel } from '../../features/pedagogical-agent';

interface TestQuestion {
  id: string;
  stepNumber: number;
  concept: string;
  num1: number;
  num2: number;
  operator?: '+' | '-';
  answer: number;
  options: number[];
  hints: {
    1: string;
    2: string;
    3: string;
    4: string;
  };
}

const TEST_QUESTIONS: TestQuestion[] = [
  {
    id: 'math_q_add_01',
    stepNumber: 1,
    concept: 'single_digit_addition',
    num1: 5,
    num2: 3,
    answer: 8,
    options: [6, 7, 8, 9],
    hints: {
      1: '5 යි 3 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '5 න් පස්සේ තව පියවර 3ක් ගණිමු!',
      4: '5 + 2 = 7 යි. තව 1ක් දැම්මම කීයද?',
    },
  },
  {
    id: 'math_q_add_02',
    stepNumber: 2,
    concept: 'single_digit_addition',
    num1: 4,
    num2: 5,
    answer: 9,
    options: [7, 8, 9, 10],
    hints: {
      1: '4 යි 5 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '4 + 4 = 8 යි. තව 1ක් ඉතිරියි!',
      4: '8 ට තව 1ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_03',
    stepNumber: 3,
    concept: 'single_digit_addition',
    num1: 6,
    num2: 7,
    answer: 13,
    options: [11, 12, 13, 14],
    hints: {
      1: '6 යි 7 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '6 + 6 = 12 යි. තව 1ක් ඉතිරියි!',
      4: '12 ට තව 1ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_04',
    stepNumber: 4,
    concept: 'single_digit_addition',
    num1: 5,
    num2: 6,
    answer: 11,
    options: [10, 11, 12, 13],
    hints: {
      1: '5 යි 6 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '5 + 5 = 10 යි. තව 1ක් ඉතිරියි!',
      4: '10 ට තව 1ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_05',
    stepNumber: 5,
    concept: 'single_digit_addition',
    num1: 8,
    num2: 5,
    answer: 13,
    options: [12, 13, 14, 15],
    hints: {
      1: '8 යි 5 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '8 + 2 = 10 යි. තව 3ක් ඉතිරියි!',
      4: '10 ට තව 3ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_06',
    stepNumber: 6,
    concept: 'single_digit_addition',
    num1: 7,
    num2: 8,
    answer: 15,
    options: [13, 14, 15, 16],
    hints: {
      1: '7 යි 8 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '7 + 7 = 14 යි. තව 1ක් ඉතිරියි!',
      4: '14 ට තව 1ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_07',
    stepNumber: 7,
    concept: 'single_digit_addition',
    num1: 9,
    num2: 4,
    answer: 13,
    options: [11, 12, 13, 14],
    hints: {
      1: '9 යි 4 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '9 + 1 = 10 යි. තව 3ක් ඉතිරියි!',
      4: '10 ට තව 3ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_08',
    stepNumber: 8,
    concept: 'single_digit_addition',
    num1: 8,
    num2: 8,
    answer: 16,
    options: [14, 15, 16, 18],
    hints: {
      1: '8 යි 8 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '8 + 2 = 10 යි. තව 6ක් ඉතිරියි!',
      4: '10 ට තව 6ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_09',
    stepNumber: 9,
    concept: 'single_digit_addition',
    num1: 9,
    num2: 6,
    answer: 15,
    options: [14, 15, 16, 17],
    hints: {
      1: '9 යි 6 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '9 + 1 = 10 යි. තව 5ක් ඉතිරියි!',
      4: '10 ට තව 5ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
  {
    id: 'math_q_add_10',
    stepNumber: 10,
    concept: 'single_digit_addition',
    num1: 9,
    num2: 8,
    answer: 17,
    options: [15, 16, 17, 18],
    hints: {
      1: '9 යි 8 යි එකතු කරමු (+)!',
      2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
      3: '9 + 1 = 10 යි. තව 7ක් ඉතිරියි!',
      4: '10 ට තව 7ක් දැම්මම කීයද? තෝරන්න!',
    },
  },
];

const QUESTION_TIME_LIMIT_SEC = 30;

export function AgentTestPage() {
  const { playAction, onGameEvent, resetHints } = usePedagogicalAgent();
  const currentHintLevel = useAgentStore((state) => state.currentHintLevel);
  const speakNumber = useAgentStore((state) => state.speakNumber);

  // 10-Question Progression State
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [isSessionComplete, setIsSessionComplete] = useState<boolean>(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const [showDevPanel, setShowDevPanel] = useState<boolean>(false);
  const [showLogsDrawer, setShowLogsDrawer] = useState<boolean>(true); // Default open for live inspection
  const [showFSMCatalogueModal, setShowFSMCatalogueModal] = useState<boolean>(false);
  const [showForgettingScheduleModal, setShowForgettingScheduleModal] = useState<boolean>(false);

  // Task 6: Stability-Based Forgetting Curve & 3-Question Spaced Micro-Review Queue State
  const [conceptRecords, setConceptRecords] = useState<ConceptMemoryRecord[]>(() =>
    loadStudentConceptRecords('student_trial_01')
  );
  const [activeWarmUpConceptId, setActiveWarmUpConceptId] = useState<ConceptId | null>(null);
  const [warmUpQuestionIdx, setWarmUpQuestionIdx] = useState<number>(0);
  const [warmUpCompletedSteps, setWarmUpCompletedSteps] = useState<number[]>([]);
  const [warmUpHintsUsed, setWarmUpHintsUsed] = useState<boolean>(false);
  const [lastBoostBannerSi, setLastBoostBannerSi] = useState<string | null>(null);

  // Step 1 & Step 2 Visual State: Live Remaining Time & Privacy-Aware Optional Camera Fusion
  const [remainingTimeSec, setRemainingTimeSec] = useState<number>(QUESTION_TIME_LIMIT_SEC);
  const [cameraPermissionGranted, setCameraPermissionGranted] = useState<boolean>(false);
  const [cameraAttentionScore, setCameraAttentionScore] = useState<number>(0.85);
  // Step 4 Visual State: Simulated Elapsed Days (Δt) for Stability-Based Forgetting Curve
  const [simulatedElapsedDays, setSimulatedElapsedDays] = useState<number>(0);

  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const activeQuestionsList: TestQuestion[] = useMemo(() => {
    if (!activeWarmUpConceptId) return TEST_QUESTIONS;
    return CONCEPT_WARMUP_QUESTIONS[activeWarmUpConceptId].map((wq, idx) => ({
      id: wq.id,
      stepNumber: idx + 1,
      concept: wq.concept,
      num1: wq.num1,
      num2: wq.num2,
      operator: wq.operator,
      answer: wq.answer,
      options: wq.options,
      hints: wq.hints,
    }));
  }, [activeWarmUpConceptId]);

  const activeStepIdx = activeWarmUpConceptId ? warmUpQuestionIdx : currentQuestionIdx;
  const activeDoneSteps = activeWarmUpConceptId ? warmUpCompletedSteps : completedSteps;
  const safeQIdx = Math.min(activeStepIdx, activeQuestionsList.length - 1);
  const question = activeQuestionsList[safeQIdx];

  // Clear pending timer on unmount
  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  // Countdown remainingTimeSec per question
  useEffect(() => {
    setRemainingTimeSec(QUESTION_TIME_LIMIT_SEC);
    if (isSessionComplete) return;
    const interval = setInterval(() => {
      setRemainingTimeSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [safeQIdx, activeWarmUpConceptId, isSessionComplete]);

  // Initialize Research Telemetry Logger across all 10 questions (Task #17)
  const { logs, metrics, logAnswer, logHint, clearLogs } = useInteractionLogger({
    sessionId: 'sess_adhd_study_01',
    studentId: 'student_trial_01',
    questionId: question.id,
    concept: question.concept,
  });

  // Initialize Real-time Learner State Builder, Hint-Aware BKT & FSM (Tasks #19, #20, #21)
  const {
    learnerState,
    bktComparison,
    fsmDecision,
    isLoading: isStateLoading,
    evaluateInteractions,
    triggerFSMContext,
  } = useLearnerState({
    studentId: 'student_trial_01',
    sessionId: 'sess_adhd_study_01',
    autoIntervene: true, // Automatically triggers 3D agent reaction & speech bubble
  });

  const prevLogsLenRef = useRef<number>(0);

  // Evaluate state immediately on new interaction logs, and debounce slider drags (320ms) so speech isn't cut mid-drag
  useEffect(() => {
    if (logs.length === 0) return;
    const isNewLog = logs.length !== prevLogsLenRef.current;
    prevLogsLenRef.current = logs.length;

    if (isNewLog) {
      evaluateInteractions(
        logs,
        {
          cameraPermissionGranted,
          cameraAttentionScore,
        },
        simulatedElapsedDays
      );
      return;
    }

    const sliderTimer = setTimeout(() => {
      evaluateInteractions(
        logs,
        {
          cameraPermissionGranted,
          cameraAttentionScore,
        },
        simulatedElapsedDays
      );
    }, 320);
    return () => clearTimeout(sliderTimer);
  }, [logs, cameraPermissionGranted, cameraAttentionScore, simulatedElapsedDays, evaluateInteractions]);

  // Live 15s Inactivity Watchdog -> Triggers FSM Rule 2 (ATTENTION_REDIRECT: wave + gentle Sinhala prompt)
  useEffect(() => {
    if (isSessionComplete || feedback === 'correct') return;
    const idleTimer = setTimeout(() => {
      triggerFSMContext({
        currentIdleTimeMs: 16000,
        consecutiveErrors: 0,
        bktKnowledge: bktComparison.hintAwareKnowledge,
      });
    }, 15000);
    return () => clearTimeout(idleTimer);
  }, [
    isSessionComplete,
    feedback,
    currentQuestionIdx,
    selectedOption,
    currentHintLevel,
    bktComparison.hintAwareKnowledge,
    triggerFSMContext,
  ]);

  const evaluatedSchedule = useMemo(
    () =>
      evaluateSpacedRepetitionSchedule(conceptRecords, {
        extraElapsedDaysOffset: simulatedElapsedDays,
        liveAdditionQuestionsAnswered:
          bktComparison.questionsAnsweredCount ?? completedSteps.length,
        liveAdditionMastery: logs.length > 1 ? bktComparison.hintAwareKnowledge : undefined,
        liveAdditionStability: logs.length > 1 ? bktComparison.memoryStability : undefined,
      }),
    [
      conceptRecords,
      simulatedElapsedDays,
      completedSteps.length,
      logs.length,
      bktComparison.questionsAnsweredCount,
      bktComparison.hintAwareKnowledge,
      bktComparison.memoryStability,
    ]
  );

  // Sync full 10-question assessment outcome into Spaced-Repetition Tracker ONLY once all 10 Qs complete
  useEffect(() => {
    if (!isSessionComplete || activeWarmUpConceptId) return;
    setConceptRecords((prev) => {
      const updated = recordConcept10QuestionOutcome(
        prev,
        'single_digit_addition',
        bktComparison.hintAwareKnowledge,
        bktComparison.memoryStability ?? 3.0,
        10
      );
      saveStudentConceptRecords('student_trial_01', updated);
      return updated;
    });
  }, [
    isSessionComplete,
    activeWarmUpConceptId,
    bktComparison.hintAwareKnowledge,
    bktComparison.memoryStability,
  ]);

  const dueConceptsCount = useMemo(
    () => evaluatedSchedule.filter((c) => c.urgency === 'REVISION_DUE').length,
    [evaluatedSchedule]
  );

  const activeWarmUpConceptMeta = useMemo(
    () =>
      activeWarmUpConceptId
        ? evaluatedSchedule.find((c) => c.conceptId === activeWarmUpConceptId) || null
        : null,
    [activeWarmUpConceptId, evaluatedSchedule]
  );

  const handleStartConceptWarmUp = (conceptId: ConceptId) => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setShowForgettingScheduleModal(false);
    setActiveWarmUpConceptId(conceptId);
    setWarmUpQuestionIdx(0);
    setWarmUpCompletedSteps([]);
    setWarmUpHintsUsed(false);
    setLastBoostBannerSi(null);
    setSelectedOption(null);
    setFeedback(null);
    setRemainingTimeSec(QUESTION_TIME_LIMIT_SEC);
    resetHints();

    const targetMeta = evaluatedSchedule.find((c) => c.conceptId === conceptId);
    triggerFSMContext(
      {
        retentionScore: targetMeta?.retentionScore ?? 0.58,
        revisionRecommended: true,
        elapsedDays: targetMeta?.effectiveElapsedDays ?? 3,
        memoryStability: targetMeta?.memoryStabilityDays ?? 2.8,
        bktKnowledge: targetMeta?.masteryProbability ?? 0.75,
      },
      { forceSpeak: true }
    );
  };

  const handleExitWarmUpMode = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setActiveWarmUpConceptId(null);
    setWarmUpQuestionIdx(0);
    setWarmUpCompletedSteps([]);
    setSelectedOption(null);
    setFeedback(null);
    setRemainingTimeSec(QUESTION_TIME_LIMIT_SEC);
    resetHints();
  };

  const handleResetConceptSchedule = () => {
    const fresh = resetStudentConceptRecords('student_trial_01');
    setConceptRecords(fresh);
    setSimulatedElapsedDays(0);
    setLastBoostBannerSi(null);
  };

  const goToQuestion = (nextIdx: number) => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    if (activeWarmUpConceptId) {
      setWarmUpQuestionIdx(nextIdx);
    } else {
      setCurrentQuestionIdx(nextIdx);
    }
    setSelectedOption(null);
    setFeedback(null);
    setRemainingTimeSec(QUESTION_TIME_LIMIT_SEC);
    resetHints();
  };

  const handleSelectOption = (num: number) => {
    // Prevent duplicate clicks while auto-advancing after a correct answer
    if (feedback === 'correct' || isSessionComplete) return;

    setSelectedOption(num);
    const isCorrect = num === question.answer;

    // Record telemetry event with latency, remainingTimeMs, accuracy, hint level & optional camera telemetry
    logAnswer(num, isCorrect, currentHintLevel, {
      remainingTimeMs: remainingTimeSec * 1000,
      timeLimitMs: QUESTION_TIME_LIMIT_SEC * 1000,
      cameraPermissionGranted,
      cameraAttentionScore: cameraPermissionGranted ? cameraAttentionScore : null,
    });

    if (isCorrect) {
      setFeedback('correct');

      if (activeWarmUpConceptId) {
        if (!warmUpCompletedSteps.includes(question.stepNumber)) {
          setWarmUpCompletedSteps((prev) => [...prev, question.stepNumber]);
        }
      } else if (!completedSteps.includes(question.stepNumber)) {
        setCompletedSteps((prev) => [...prev, question.stepNumber]);
      }

      // Speech-aware auto-advance: wait at least 2.4s AND until Sinhala praise finishes speaking (max 6.8s guard)
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
      const startedAt = Date.now();
      const checkReadyToAdvance = () => {
        const elapsed = Date.now() - startedAt;
        if (useAgentStore.getState().isSpeaking && elapsed < 6800) {
          autoAdvanceTimerRef.current = setTimeout(checkReadyToAdvance, 220);
          return;
        }
        if (safeQIdx < activeQuestionsList.length - 1) {
          goToQuestion(safeQIdx + 1);
        } else if (activeWarmUpConceptId) {
          // Completed 3-Question Spaced Micro-Review! Boost Memory Stability S_t & reset Δt -> 0
          // without wiping any in-progress 10-question main session steps!
          const usedAnyHint = warmUpHintsUsed || currentHintLevel > 0;
          const updated = applyConceptReviewCompletion(conceptRecords, activeWarmUpConceptId, {
            accuracyRate: 1.0,
            usedHints: usedAnyHint,
          });
          setConceptRecords(updated);
          saveStudentConceptRecords('student_trial_01', updated);
          setSimulatedElapsedDays(0);
          const boostedRec = updated.find((r) => r.conceptId === activeWarmUpConceptId);
          setLastBoostBannerSi(
            `✅ "${boostedRec?.titleSi || ''}" පුනරීක්ෂණය සාර්ථකයි! මතක ස්ථාවරත්වය S_t දින ${boostedRec?.memoryStabilityDays} දක්වා වැඩි වුණා (R(t) = 100%)!`
          );
          setActiveWarmUpConceptId(null);
          setWarmUpQuestionIdx(0);
          setWarmUpCompletedSteps([]);
          setSelectedOption(null);
          setFeedback(null);
          resetHints();
          useAgentStore.getState().playMicroSound('session_win');
          playAction('correctCelebrate', {
            message: 'නියමයි! පුනරීක්ෂණය සාර්ථකයි! මතකය තවත් ශක්තිමත් වුණා!',
            spokenText: 'නියමයි, පුනරීක්ෂණය සාර්ථකයි, දැන් මතකය තවත් ශක්තිමත් වුණා',
            duration: 3.8,
          });
        } else {
          setIsSessionComplete(true);
          useAgentStore.getState().playMicroSound('session_win');
        }
      };
      autoAdvanceTimerRef.current = setTimeout(checkReadyToAdvance, 2400);
    } else {
      setFeedback('wrong');
      // Let useLearnerState's 12-Rule FSM handle wrong answers (RULE_5 Impulse Brake,
      // RULE_KNOWLEDGE_SLIP, RULE_1/RULE_6 Hint Scaffolding, RULE_FRUSTRATION, or 1st-error retry)
    }
  };

  const handleResetCurrentQuestion = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setSelectedOption(null);
    setFeedback(null);
    setRemainingTimeSec(QUESTION_TIME_LIMIT_SEC);
    resetHints();
    playAction('wave');
  };

  const handleRestartFullSession = () => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    clearLogs();
    setActiveWarmUpConceptId(null);
    setWarmUpQuestionIdx(0);
    setWarmUpCompletedSteps([]);
    setCompletedSteps([]);
    setIsSessionComplete(false);
    setCurrentQuestionIdx(0);
    setSelectedOption(null);
    setFeedback(null);
    setRemainingTimeSec(QUESTION_TIME_LIMIT_SEC);
    resetHints();
    // Reset active 10-question concept back to 0/10 so a fresh 10-question Mastery Gate run can be evaluated cleanly
    setConceptRecords((prev) => {
      const resetLive = recordConcept10QuestionOutcome(prev, 'single_digit_addition', 0.2, 3.0, 0);
      saveStudentConceptRecords('student_trial_01', resetLive);
      return resetLive;
    });
    playAction('wave', {
      message: 'මුල ඉඳන් කරමු!',
      duration: 2.5,
    });
  };

  const handleHintRequest = (lvl: HintLevel) => {
    if (lvl === 0) return;
    if (activeWarmUpConceptId) {
      setWarmUpHintsUsed(true);
    }
    logHint(lvl);
  };

  const activeHintBoardHints = {
    1: { title: 'ඉලක්කම් බලමු', description: question.hints[1] },
    2: { title: 'තිත් ගණිමු', description: question.hints[2] },
    3: { title: 'ලේසි පියවර', description: question.hints[3] },
    4: { title: 'හදන හැටි', description: question.hints[4] },
  };

  // --- Real-time Simulator Test Triggers (For immediate researcher verification) ---
  const handleSimulateInattention = () => {
    const simEvent: InteractionEvent = {
      id: 'sim_inatt_' + Math.random().toString(36).substring(2, 7),
      sessionId: 'sess_adhd_study_01',
      studentId: 'student_trial_01',
      questionId: question.id,
      concept: question.concept,
      eventType: 'QUESTION_VIEW',
      attemptNumber: 0,
      hintLevelReached: 0,
      totalHintsRequested: 0,
      responseTimeMs: 25000,
      idleTimeBeforeFirstActionMs: 22000,
      remainingTimeMs: 5000,
      timeLimitMs: 30000,
      cameraPermissionGranted,
      cameraAttentionScore: cameraPermissionGranted ? cameraAttentionScore : null,
      timestamp: new Date().toISOString(),
    };
    evaluateInteractions([...logs, simEvent], { cameraPermissionGranted, cameraAttentionScore }, simulatedElapsedDays);
  };

  const handleSimulateFrustration = () => {
    const simEvents: InteractionEvent[] = [
      {
        id: 'sim_err1_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.options[0],
        isCorrect: false,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 4000,
        idleTimeBeforeFirstActionMs: 1500,
        remainingTimeMs: 26000,
        timeLimitMs: 30000,
        timestamp: new Date().toISOString(),
      },
      {
        id: 'sim_err2_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 2,
        selectedAnswer: question.options[1],
        isCorrect: false,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 3500,
        idleTimeBeforeFirstActionMs: 1000,
        remainingTimeMs: 26500,
        timeLimitMs: 30000,
        timestamp: new Date().toISOString(),
      },
      {
        id: 'sim_err3_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 3,
        selectedAnswer: question.options[0],
        isCorrect: false,
        hintLevelReached: 1,
        totalHintsRequested: 1,
        responseTimeMs: 3200,
        idleTimeBeforeFirstActionMs: 900,
        remainingTimeMs: 26800,
        timeLimitMs: 30000,
        timestamp: new Date().toISOString(),
      },
    ];
    evaluateInteractions([...logs, ...simEvents], { cameraPermissionGranted, cameraAttentionScore }, simulatedElapsedDays);
  };

  const handleSimulateFocusedFlow = () => {
    const simEvents: InteractionEvent[] = [
      {
        id: 'sim_flow1_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.answer,
        isCorrect: true,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 5000,
        idleTimeBeforeFirstActionMs: 1200,
        remainingTimeMs: 25000,
        timeLimitMs: 30000,
        timestamp: new Date().toISOString(),
      },
      {
        id: 'sim_flow2_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.answer,
        isCorrect: true,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 4800,
        idleTimeBeforeFirstActionMs: 1100,
        remainingTimeMs: 25200,
        timeLimitMs: 30000,
        timestamp: new Date().toISOString(),
      },
    ];
    evaluateInteractions([...logs, ...simEvents], { cameraPermissionGranted, cameraAttentionScore }, simulatedElapsedDays);
  };

  const handleSimulateHintAssisted = () => {
    const simEvents: InteractionEvent[] = [
      {
        id: 'sim_hint4_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'HINT_REQUEST',
        attemptNumber: 1,
        hintLevelReached: 4,
        totalHintsRequested: 4,
        responseTimeMs: 3000,
        idleTimeBeforeFirstActionMs: 800,
        timestamp: new Date().toISOString(),
      },
      {
        id: 'sim_hint_ans_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.answer,
        isCorrect: true,
        hintLevelReached: 4,
        totalHintsRequested: 4,
        responseTimeMs: 6000,
        idleTimeBeforeFirstActionMs: 800,
        remainingTimeMs: 24000,
        timeLimitMs: 30000,
        timestamp: new Date().toISOString(),
      },
    ];
    evaluateInteractions([...logs, ...simEvents], { cameraPermissionGranted, cameraAttentionScore }, simulatedElapsedDays);
  };

  // Step 2 & Step 3 Novelty Trigger: Personal RT Baseline Z-Score & Attention Slip Mastery Protection Simulation
  const handleSimulateRapidAttentionSlip = () => {
    const now = Date.now();
    const simEvents: InteractionEvent[] = [
      {
        id: 'sim_base1_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.answer,
        isCorrect: true,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 5200,
        idleTimeBeforeFirstActionMs: 1100,
        remainingTimeMs: 24800,
        timeLimitMs: 30000,
        timestamp: new Date(now - 30000).toISOString(),
      },
      {
        id: 'sim_base2_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.answer,
        isCorrect: true,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 5500,
        idleTimeBeforeFirstActionMs: 1000,
        remainingTimeMs: 24500,
        timeLimitMs: 30000,
        timestamp: new Date(now - 20000).toISOString(),
      },
      {
        id: 'sim_base3_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.answer,
        isCorrect: true,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 5100,
        idleTimeBeforeFirstActionMs: 900,
        remainingTimeMs: 24900,
        timeLimitMs: 30000,
        timestamp: new Date(now - 10000).toISOString(),
      },
      {
        id: 'sim_slip_' + Math.random().toString(36).substring(2, 7),
        sessionId: 'sess_adhd_study_01',
        studentId: 'student_trial_01',
        questionId: question.id,
        concept: question.concept,
        eventType: 'ANSWER_SUBMIT',
        attemptNumber: 1,
        selectedAnswer: question.options[0],
        isCorrect: false,
        hintLevelReached: 0,
        totalHintsRequested: 0,
        responseTimeMs: 700,
        idleTimeBeforeFirstActionMs: 300,
        remainingTimeMs: 29300,
        timeLimitMs: 30000,
        cameraPermissionGranted,
        cameraAttentionScore: cameraPermissionGranted ? cameraAttentionScore : null,
        timestamp: new Date(now).toISOString(),
      },
    ];
    evaluateInteractions([...logs, ...simEvents], { cameraPermissionGranted, cameraAttentionScore }, simulatedElapsedDays);
  };

  const formattedQNum = String(question.stepNumber).padStart(2, '0');
  const formattedTotalQ = String(activeQuestionsList.length).padStart(2, '0');

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100vw',
        height: '100vh',
        background: '#0B1120',
        color: '#F8FAFC',
        overflow: 'hidden',
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Top Navigation Bar */}
      <header
        style={{
          height: '56px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          background: 'rgba(15, 23, 42, 0.95)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          zIndex: 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <a
            href="/"
            style={{
              padding: '6px 12px',
              background: 'rgba(255, 255, 255, 0.08)',
              color: '#E2E8F0',
              borderRadius: '8px',
              textDecoration: 'none',
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: '1px solid rgba(255, 255, 255, 0.12)',
            }}
          >
            ← Back to Home
          </a>
          <span style={{ fontSize: '0.95rem', fontWeight: 700, color: '#38BDF8' }}>
            🎮 MathQuest Learning Session Simulator (10 Questions)
          </span>
        </div>

        {/* Live Metrics Telemetry Badges */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Camera Consent Quick Toggle Pill (Step 1 & Step 2 Visual Indicator) */}
          <button
            type="button"
            onClick={() => setCameraPermissionGranted(!cameraPermissionGranted)}
            title="Toggle optional peer camera consent (Multimodal vs Telemetry-Only Fallback)"
            style={{
              padding: '5px 10px',
              borderRadius: '18px',
              fontSize: '0.75rem',
              fontWeight: 800,
              cursor: 'pointer',
              background: cameraPermissionGranted
                ? 'rgba(16, 185, 129, 0.2)'
                : 'rgba(56, 189, 248, 0.12)',
              color: cameraPermissionGranted ? '#34D399' : '#38BDF8',
              border: cameraPermissionGranted
                ? '1px solid rgba(16, 185, 129, 0.45)'
                : '1px solid rgba(56, 189, 248, 0.3)',
            }}
          >
            {cameraPermissionGranted
              ? `📷 Camera ON (${Math.round(cameraAttentionScore * 100)}%)`
              : '🛡️ Camera OFF (Telemetry Mode)'}
          </button>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '4px 12px',
              borderRadius: '20px',
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              fontSize: '0.78rem',
            }}
          >
            <span style={{ color: '#38BDF8', fontWeight: 800 }}>
              Q: {formattedQNum}/{formattedTotalQ}
            </span>
            <span style={{ color: '#10B981', fontWeight: 700 }}>✓ {metrics.correctCount}</span>
            <span style={{ color: '#EF4444', fontWeight: 700 }}>✕ {metrics.wrongCount}</span>
            <span style={{ color: '#F59E0B', fontWeight: 700 }}>💡 {metrics.totalHintsCount}</span>
            <span style={{ color: '#94A3B8' }}>
              ⏱️{' '}
              {metrics.avgResponseTimeMs
                ? `${(metrics.avgResponseTimeMs / 1000).toFixed(1)}s`
                : '0s'}
            </span>
          </div>

          {/* Real-time State Badge (Task #19 Visual Indicator) */}
          <button
            onClick={() => setShowLogsDrawer(!showLogsDrawer)}
            style={{
              padding: '6px 12px',
              background: showLogsDrawer
                ? 'rgba(56, 189, 248, 0.2)'
                : 'rgba(255, 255, 255, 0.08)',
              color: showLogsDrawer ? '#38BDF8' : '#E2E8F0',
              borderRadius: '8px',
              border: showLogsDrawer
                ? '1px solid rgba(56, 189, 248, 0.5)'
                : '1px solid rgba(255, 255, 255, 0.15)',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>🧠</span>
            <span>
              State:{' '}
              <b style={{ color: '#F8FAFC' }}>{learnerState?.cognitiveState || 'SYNCING'}</b>
              {' | '}
              FSM: <b style={{ color: '#C084FC' }}>{fsmDecision.fsmState}</b>
            </span>
          </button>

          <button
            onClick={() => setShowForgettingScheduleModal(true)}
            style={{
              padding: '6px 12px',
              background:
                dueConceptsCount > 0
                  ? 'rgba(245, 158, 11, 0.24)'
                  : 'rgba(16, 185, 129, 0.16)',
              color: dueConceptsCount > 0 ? '#FCD34D' : '#6EE7B7',
              borderRadius: '8px',
              border:
                dueConceptsCount > 0
                  ? '1px solid rgba(245, 158, 11, 0.55)'
                  : '1px solid rgba(16, 185, 129, 0.4)',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <span>⏳</span>
            <span>
              Review Schedule ({dueConceptsCount > 0 ? `${dueConceptsCount} Due` : 'All Strong'})
            </span>
          </button>

          <button
            onClick={() => setShowFSMCatalogueModal(true)}
            style={{
              padding: '6px 12px',
              background: showFSMCatalogueModal
                ? 'rgba(168, 85, 247, 0.35)'
                : 'rgba(168, 85, 247, 0.16)',
              color: '#E9D5FF',
              borderRadius: '8px',
              border: '1px solid rgba(192, 132, 252, 0.45)',
              fontSize: '0.78rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <span>📋</span>
            <span>FSM Rule List (12)</span>
          </button>

          <button
            onClick={() => setShowDevPanel(!showDevPanel)}
            style={{
              padding: '6px 12px',
              background: showDevPanel ? '#8B5CF6' : 'rgba(255, 255, 255, 0.08)',
              color: '#FFFFFF',
              borderRadius: '8px',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
            }}
          >
            <span>⚙️</span>
            <span>Dev Controls</span>
          </button>
        </div>
      </header>

      {/* Main Horizontal Work Area: Left = Game Area | Right = Pedagogical Companion | Far Right = HUD Drawer */}
      <div style={{ display: 'flex', flex: 1, height: 'calc(100vh - 56px)', overflow: 'hidden' }}>
        {/* Left Side: 10-Question Math Game Workspace */}
        <main
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            position: 'relative',
            background:
              'radial-gradient(circle at 50% 40%, rgba(30, 58, 138, 0.22) 0%, rgba(11, 17, 32, 1) 75%)',
          }}
        >
          {/* Question Card */}
          <div
            style={{
              width: '100%',
              maxWidth: '540px',
              background: 'rgba(15, 23, 42, 0.88)',
              backdropFilter: 'blur(16px)',
              border: '1.5px solid rgba(255, 255, 255, 0.12)',
              borderRadius: '24px',
              padding: '26px',
              boxShadow: '0 20px 40px rgba(0, 0, 0, 0.45)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px',
            }}
          >
            {/* Task 6 Active Warm-Up Mode or Post-Review Boost Banner */}
            {activeWarmUpConceptMeta && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: '12px',
                  background: 'rgba(245, 158, 11, 0.18)',
                  border: '1.5px solid rgba(245, 158, 11, 0.55)',
                  fontSize: '0.78rem',
                }}
              >
                <span style={{ color: '#FDE68A', fontWeight: 800 }}>
                  🔔 මතක පුනරීක්ෂණ වටය (3-Q Warm-Up): {activeWarmUpConceptMeta.icon}{' '}
                  {activeWarmUpConceptMeta.titleSi}
                </span>
                <button
                  type="button"
                  onClick={handleExitWarmUpMode}
                  style={{
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    background: 'rgba(15, 23, 42, 0.65)',
                    color: '#FCA5A5',
                    border: '1px solid rgba(248, 113, 113, 0.4)',
                  }}
                >
                  ✕ Exit Warm-Up
                </button>
              </div>
            )}

            {lastBoostBannerSi && !activeWarmUpConceptMeta && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderRadius: '12px',
                  background: 'rgba(16, 185, 129, 0.16)',
                  border: '1px solid rgba(16, 185, 129, 0.45)',
                  fontSize: '0.76rem',
                  color: '#6EE7B7',
                  fontWeight: 700,
                  textAlign: 'left',
                }}
              >
                <span>{lastBoostBannerSi}</span>
                <button
                  type="button"
                  onClick={() => setShowForgettingScheduleModal(true)}
                  style={{
                    marginLeft: '8px',
                    padding: '3px 8px',
                    borderRadius: '6px',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    background: 'rgba(16, 185, 129, 0.25)',
                    color: '#ECFDF5',
                    border: '1px solid rgba(52, 211, 153, 0.5)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  📈 View Curve
                </button>
              </div>
            )}

            {/* Header Row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 700,
                  color: activeWarmUpConceptMeta ? '#FBBF24' : '#38BDF8',
                  background: activeWarmUpConceptMeta
                    ? 'rgba(245, 158, 11, 0.15)'
                    : 'rgba(56, 189, 248, 0.12)',
                  padding: '4px 12px',
                  borderRadius: '20px',
                }}
              >
                {activeWarmUpConceptMeta ? activeWarmUpConceptMeta.titleSi : 'මූලික එකතු කිරීම'}
              </span>

              {/* Live Remaining Time Pill (Step 1 Telemetry Indicator) */}
              <span
                style={{
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  color: remainingTimeSec <= 8 ? '#F87171' : '#34D399',
                  background:
                    remainingTimeSec <= 8 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.12)',
                  border:
                    remainingTimeSec <= 8
                      ? '1px solid rgba(239, 68, 68, 0.4)'
                      : '1px solid rgba(16, 185, 129, 0.3)',
                  padding: '3px 10px',
                  borderRadius: '14px',
                }}
              >
                ⏳ ඉතිරි කාලය: {remainingTimeSec}s / {QUESTION_TIME_LIMIT_SEC}s
              </span>

              <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#E2E8F0' }}>
                ප්‍රශ්න අංක: {formattedQNum} / {formattedTotalQ}
              </span>
            </div>

            {/* Step 5 Novelty: Active FSM Intervention & Expected Mastery Gain (EMG) Difficulty Bar */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '6px 12px',
                borderRadius: '12px',
                background:
                  fsmDecision.fsmState === 'DISTRACTED_RE_ENGAGE'
                    ? 'rgba(56, 189, 248, 0.16)'
                    : fsmDecision.fsmState === 'REVISION_DUE'
                    ? 'rgba(245, 158, 11, 0.16)'
                    : 'rgba(255, 255, 255, 0.04)',
                border:
                  fsmDecision.fsmState === 'DISTRACTED_RE_ENGAGE'
                    ? '1px solid rgba(56, 189, 248, 0.45)'
                    : fsmDecision.fsmState === 'REVISION_DUE'
                    ? '1px solid rgba(245, 158, 11, 0.45)'
                    : '1px solid rgba(255, 255, 255, 0.08)',
                fontSize: '0.76rem',
              }}
            >
              <span style={{ color: '#CBD5E1', fontWeight: 700 }}>
                🎯 EMG Difficulty:{' '}
                <b style={{ color: '#34D399' }}>
                  {fsmDecision.challengeRecommendation?.recommendedDifficulty || 'OPTIMAL_ZPD'}
                </b>
                {fsmDecision.challengeRecommendation && (
                  <span style={{ color: '#94A3B8', marginLeft: '6px' }}>
                    (+{Math.round(fsmDecision.challengeRecommendation.expectedMasteryGain * 100)}% Gain)
                  </span>
                )}
              </span>

              <span style={{ color: '#38BDF8', fontWeight: 800 }}>
                {fsmDecision.fsmState === 'DISTRACTED_RE_ENGAGE'
                  ? '🛡️ Focus Re-Engage (Mastery Protected)'
                  : fsmDecision.fsmState === 'REVISION_DUE'
                  ? '🔔 Spaced Warm-Up Review Active'
                  : `🤖 Policy: ${fsmDecision.decision.action}`}
              </span>
            </div>

            {/* 10-Question Interactive Stepper Bar */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: '14px',
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
              }}
            >
              {activeQuestionsList.map((q, idx) => {
                const isCurrent = idx === safeQIdx && (!isSessionComplete || Boolean(activeWarmUpConceptId));
                const isDone = activeDoneSteps.includes(q.stepNumber);

                return (
                  <React.Fragment key={q.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSessionComplete(false);
                        goToQuestion(idx);
                      }}
                      title={`ප්‍රශ්නය ${q.stepNumber}: ${q.num1} ${q.operator || '+'} ${q.num2}`}
                      style={{
                        width: isCurrent ? '28px' : '24px',
                        height: isCurrent ? '28px' : '24px',
                        borderRadius: '50%',
                        fontSize: '0.72rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: isCurrent
                          ? '2px solid #38BDF8'
                          : isDone
                          ? '1.5px solid #10B981'
                          : '1px solid rgba(255, 255, 255, 0.18)',
                        background: isCurrent
                          ? 'rgba(56, 189, 248, 0.25)'
                          : isDone
                          ? '#10B981'
                          : 'rgba(255, 255, 255, 0.05)',
                        color: '#FFFFFF',
                        transition: 'all 0.2s ease',
                      }}
                    >
                      {isDone && !isCurrent ? '✓' : q.stepNumber}
                    </button>
                    {idx < activeQuestionsList.length - 1 && (
                      <div
                        style={{
                          flex: 1,
                          height: '2px',
                          margin: '0 3px',
                          background: isDone ? '#10B981' : 'rgba(255, 255, 255, 0.12)',
                        }}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            {isSessionComplete && !activeWarmUpConceptId ? (
              /* 10-Question Session Completed Summary View */
              <div
                style={{
                  padding: '20px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  alignItems: 'center',
                }}
              >
                <div style={{ fontSize: '2.6rem' }}>🏆</div>
                <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 800, color: '#4ADE80' }}>
                  ප්‍රශ්න 10 ම සාර්ථකව අවසන්!
                </h3>
                <p style={{ margin: 0, fontSize: '0.88rem', color: '#CBD5E1', lineHeight: 1.5 }}>
                  ප්‍රශ්න 10 තුළ ඔබේ සමස්ත BKT ප්‍රගුණතා මට්ටම සහ FSM ප්‍රතිඵල පහතින් බලන්න:
                </p>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '10px',
                    width: '100%',
                    marginTop: '4px',
                  }}
                >
                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'rgba(16, 185, 129, 0.12)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>AD-BKT P(L)</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#34D399' }}>
                      {Math.round(bktComparison.hintAwareKnowledge * 100)}%
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'rgba(56, 189, 248, 0.12)',
                      border: '1px solid rgba(56, 189, 248, 0.3)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>Standard P(L)</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#38BDF8' }}>
                      {Math.round(bktComparison.standardKnowledge * 100)}%
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'rgba(168, 85, 247, 0.12)',
                      border: '1px solid rgba(168, 85, 247, 0.3)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>Stability S<sub>t</sub></div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#C084FC' }}>
                      {(bktComparison.memoryStability ?? 1.0).toFixed(1)}d
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '10px',
                      borderRadius: '12px',
                      background: 'rgba(245, 158, 11, 0.12)',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                    }}
                  >
                    <div style={{ fontSize: '0.72rem', color: '#94A3B8' }}>Hints Used</div>
                    <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#FBBF24' }}>
                      {metrics.totalHintsCount}
                    </div>
                  </div>
                </div>

                {/* 10-Question Mastery Acquisition Gate Status Banner */}
                <div
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    background:
                      bktComparison.hintAwareKnowledge >= FORGETTING_ACTIVATION_THRESHOLD
                        ? 'rgba(16, 185, 129, 0.14)'
                        : 'rgba(245, 158, 11, 0.14)',
                    border:
                      bktComparison.hintAwareKnowledge >= FORGETTING_ACTIVATION_THRESHOLD
                        ? '1px solid rgba(16, 185, 129, 0.45)'
                        : '1px solid rgba(245, 158, 11, 0.45)',
                    color:
                      bktComparison.hintAwareKnowledge >= FORGETTING_ACTIVATION_THRESHOLD
                        ? '#6EE7B7'
                        : '#FDE68A',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    lineHeight: 1.45,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    textAlign: 'left',
                  }}
                >
                  <span>
                    {bktComparison.hintAwareKnowledge >= FORGETTING_ACTIVATION_THRESHOLD
                      ? `✅ දැනුම 75% සීමාව පසු කළා (P(L)=${Math.round(
                          bktComparison.hintAwareKnowledge * 100
                        )}%)! මෙම පාඩමට දැන් Forgetting Curve මතක කාලසටහන සක්‍රිය වුණා.`
                      : `🔒 දැනුම තවම 75% සීමාවට අඩුයි (P(L)=${Math.round(
                          bktComparison.hintAwareKnowledge * 100
                        )}% < 75%). Forgetting Curve ආරම්භ වීමට පෙර පාඩම නැවත පුහුණු වන්න.`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowForgettingScheduleModal(true)}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '8px',
                      fontSize: '0.73rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      background: 'rgba(15, 23, 42, 0.75)',
                      color: '#38BDF8',
                      border: '1px solid rgba(56, 189, 248, 0.45)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    ⏳ කාලසටහන බලන්න
                  </button>
                </div>

                <button
                  onClick={handleRestartFullSession}
                  style={{
                    marginTop: '8px',
                    padding: '11px 22px',
                    borderRadius: '14px',
                    background: 'linear-gradient(180deg, #10B981 0%, #059669 100%)',
                    border: 'none',
                    color: '#FFFFFF',
                    fontSize: '0.9rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
                  }}
                >
                  🔄 ප්‍රශ්න 10 නැවත මුලසිට ආරම්භ කරන්න
                </button>
              </div>
            ) : (
              <>
                {/* Math Expression */}
                <div style={{ padding: '8px 0', textAlign: 'center' }}>
                  <span
                    style={{
                      fontSize: '3.2rem',
                      fontWeight: 900,
                      letterSpacing: '4px',
                      color: '#FFFFFF',
                    }}
                  >
                    {question.num1} {question.operator || '+'} {question.num2} ={' '}
                    {selectedOption !== null ? selectedOption : '?'}
                  </span>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.88rem', color: '#94A3B8' }}>
                    නිවැරදි කාඩ්පත තෝරන්න!
                  </p>

                  {/* Visual Numbered Counter Dots for Hint Level >= 2 (Supports both + and - concretely!) */}
                  {currentHintLevel >= 2 && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '10px 14px',
                        borderRadius: '16px',
                        background: 'rgba(15, 23, 42, 0.72)',
                        border: '1px dashed rgba(56, 189, 248, 0.45)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      {question.operator === '-' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', justifyContent: 'center' }}>
                          {Array.from({ length: question.num1 }).map((_, i) => {
                            const isRemoved = i >= question.num1 - question.num2;
                            return (
                              <button
                                type="button"
                                key={`subdot-${i}`}
                                onClick={() => speakNumber(i + 1)}
                                title={
                                  isRemoved
                                    ? `ඉවත් කළ තිත (${i + 1})`
                                    : `ඉතිරි තිත ${i + 1} (හඬින් අසන්න ඔබන්න)`
                                }
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '50%',
                                  background: isRemoved ? 'rgba(239, 68, 68, 0.22)' : '#0EA5E9',
                                  border: isRemoved
                                    ? '1.5px dashed rgba(248, 113, 113, 0.65)'
                                    : '1.5px solid rgba(255,255,255,0.45)',
                                  color: isRemoved ? '#FCA5A5' : '#FFFFFF',
                                  textDecoration: isRemoved ? 'line-through' : 'none',
                                  opacity: isRemoved ? 0.6 : 1,
                                  fontSize: '0.76rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                {i + 1}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            {Array.from({ length: question.num1 }).map((_, i) => (
                              <button
                                type="button"
                                key={`td1-${i}`}
                                onClick={() => speakNumber(i + 1)}
                                title={`තිත ${i + 1} (හඬින් අසන්න ඔබන්න)`}
                                style={{
                                  width: '28px',
                                  height: '28px',
                                  borderRadius: '50%',
                                  background: '#0EA5E9',
                                  border: '1.5px solid rgba(255,255,255,0.45)',
                                  color: '#FFFFFF',
                                  fontSize: '0.76rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  boxShadow: '0 2px 6px rgba(14, 165, 233, 0.45)',
                                }}
                              >
                                {i + 1}
                              </button>
                            ))}
                          </div>

                          <span style={{ fontSize: '1.2rem', fontWeight: 900, color: '#38BDF8' }}>+</span>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                            {Array.from({ length: question.num2 }).map((_, i) => {
                              const numLabel = question.num1 + i + 1;
                              return (
                                <button
                                  type="button"
                                  key={`td2-${i}`}
                                  onClick={() => speakNumber(numLabel)}
                                  title={`තිත ${numLabel} (හඬින් අසන්න ඔබන්න)`}
                                  style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '50%',
                                    background: '#10B981',
                                    border: '1.5px solid rgba(255,255,255,0.45)',
                                    color: '#FFFFFF',
                                    fontSize: '0.76rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    boxShadow: '0 2px 6px rgba(16, 185, 129, 0.45)',
                                  }}
                                >
                                  {numLabel}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#7DD3FC' }}>
                        {question.operator === '-'
                          ? '🔊 නිල් පාටින් ඉතිරි වී ඇති තිත් ගණන් කරන්න!'
                          : '🔊 1, 2, 3... තිත් උඩ ඔබමින් හඬින් ගණන් කරන්න!'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Answer Options Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  {question.options.map((option) => {
                    const isSelected = selectedOption === option;
                    const isCorrect = isSelected && feedback === 'correct';
                    const isWrong = isSelected && feedback === 'wrong';

                    return (
                      <button
                        key={option}
                        onClick={() => handleSelectOption(option)}
                        style={{
                          padding: '14px',
                          fontSize: '1.5rem',
                          fontWeight: 800,
                          borderRadius: '16px',
                          cursor: feedback === 'correct' ? 'default' : 'pointer',
                          border: isCorrect
                            ? '2px solid #22C55E'
                            : isWrong
                            ? '2px solid #EF4444'
                            : '1.5px solid rgba(255, 255, 255, 0.15)',
                          background: isCorrect
                            ? 'rgba(34, 197, 94, 0.25)'
                            : isWrong
                            ? 'rgba(239, 68, 68, 0.25)'
                            : 'rgba(255, 255, 255, 0.05)',
                          color: '#FFFFFF',
                          boxShadow: isCorrect
                            ? '0 0 20px rgba(34, 197, 94, 0.4)'
                            : isWrong
                            ? '0 0 20px rgba(239, 68, 68, 0.4)'
                            : 'none',
                          transition: 'all 0.15s ease-in-out',
                        }}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>

                {/* Result Feedback Banner */}
                {feedback && (
                  <div
                    style={{
                      padding: '10px 14px',
                      borderRadius: '12px',
                      fontWeight: 700,
                      fontSize: '0.9rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      background:
                        feedback === 'correct'
                          ? 'rgba(34, 197, 94, 0.15)'
                          : 'rgba(239, 68, 68, 0.15)',
                      color: feedback === 'correct' ? '#4ADE80' : '#F87171',
                      border:
                        feedback === 'correct' ? '1px solid #22C55E' : '1px solid #EF4444',
                    }}
                  >
                    <span>{feedback === 'correct' ? '🎉' : '🤔'}</span>
                    <span>
                      {feedback === 'correct'
                        ? safeQIdx < activeQuestionsList.length - 1
                          ? 'ෂා! හරියටම හරි!'
                          : activeWarmUpConceptId
                          ? 'ෂා! මතක පුනරීක්ෂණ ප්‍රශ්න 3 ම අවසන්!'
                          : 'ෂා! ප්‍රශ්න 10 ම ඉවරයි!'
                        : 'කමක් නෑ, ආයෙත් බලමු! 💡 උදව් ගන්න පුළුවන්.'}
                    </span>
                  </div>
                )}

                {/* Quick Actions */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'center',
                    gap: '10px',
                    marginTop: '2px',
                  }}
                >
                  <button
                    onClick={handleResetCurrentQuestion}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '10px',
                      background: 'rgba(255, 255, 255, 0.08)',
                      border: 'none',
                      color: '#CBD5E1',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    🔄 මෙම ප්‍රශ්නය මුලසිට
                  </button>

                  <button
                    onClick={handleRestartFullSession}
                    style={{
                      padding: '7px 14px',
                      borderRadius: '10px',
                      background: 'rgba(56, 189, 248, 0.12)',
                      border: '1px solid rgba(56, 189, 248, 0.25)',
                      color: '#38BDF8',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ⏮️ ප්‍රශ්න 10 ම මුලසිට
                  </button>
                </div>
              </>
            )}
          </div>
        </main>

        {/* Right Side: Standalone Pedagogical Companion Panel */}
        <PedagogicalCompanion
          interactive={false}
          hints={activeHintBoardHints}
          onHintRequest={handleHintRequest}
          style={{ width: '420px', minWidth: '380px' }}
        />

        {/* Telemetry & ADHD Learner State Drawer (Task #17 & #19 Live Inspection) */}
        {showLogsDrawer && (
          <aside
            style={{
              width: '380px',
              minWidth: '360px',
              background: '#0F172A',
              borderLeft: '1px solid rgba(255, 255, 255, 0.12)',
              padding: '16px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px',
              zIndex: 20,
            }}
          >
            {/* Visual Tasks #19, #20 & #21 + Step 1, Step 2, Step 3 & Step 4 HUD */}
            <LearnerStateHUD
              learnerState={learnerState}
              bktComparison={bktComparison}
              fsmDecision={fsmDecision}
              isLoading={isStateLoading}
              cameraPermissionGranted={cameraPermissionGranted}
              cameraAttentionScore={cameraAttentionScore}
              onToggleCameraPermission={setCameraPermissionGranted}
              onChangeCameraScore={setCameraAttentionScore}
              elapsedDays={simulatedElapsedDays}
              onChangeElapsedDays={setSimulatedElapsedDays}
              onOpenForgettingSchedule={() => setShowForgettingScheduleModal(true)}
              onSimulateInattention={handleSimulateInattention}
              onSimulateFrustration={handleSimulateFrustration}
              onSimulateFocusedFlow={handleSimulateFocusedFlow}
              onSimulateHintAssisted={handleSimulateHintAssisted}
              onSimulateRapidAttentionSlip={handleSimulateRapidAttentionSlip}
              onTriggerFSMRule={triggerFSMContext}
            />

            {/* Raw Interaction Event Stream */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginTop: '8px',
              }}
            >
              <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#10B981' }}>
                📊 Interaction Stream ({logs.length})
              </span>
              <button
                onClick={handleRestartFullSession}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94A3B8',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                Reset Session
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                fontSize: '0.78rem',
              }}
            >
              {logs
                .slice()
                .reverse()
                .map((evt) => (
                  <div
                    key={evt.id}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      background: 'rgba(255, 255, 255, 0.04)',
                      borderLeft:
                        evt.eventType === 'ANSWER_SUBMIT'
                          ? evt.isCorrect
                            ? '3px solid #10B981'
                            : '3px solid #EF4444'
                          : '3px solid #F59E0B',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: '#38BDF8',
                        fontWeight: 700,
                      }}
                    >
                      <span>
                        {evt.eventType} ({evt.questionId.replace('math_q_add_', 'Q')})
                      </span>
                      <span style={{ color: '#94A3B8', fontWeight: 400 }}>
                        {evt.responseTimeMs ? `${(evt.responseTimeMs / 1000).toFixed(2)}s` : ''}
                        {typeof evt.remainingTimeMs === 'number'
                          ? ` (Rem: ${Math.round(evt.remainingTimeMs / 1000)}s)`
                          : ''}
                      </span>
                    </div>
                    {evt.eventType === 'ANSWER_SUBMIT' && (
                      <div
                        style={{
                          marginTop: '2px',
                          color: evt.isCorrect ? '#4ADE80' : '#F87171',
                        }}
                      >
                        Answer: {evt.selectedAnswer} ({evt.isCorrect ? 'Correct' : 'Incorrect'}) |
                        Hint: L{evt.hintLevelReached}
                        {evt.cameraPermissionGranted
                          ? ` | 📷 Cam: ${Math.round((evt.cameraAttentionScore ?? 0.85) * 100)}%`
                          : ' | 🛡️ Cam: OFF'}
                      </div>
                    )}
                    {evt.eventType === 'HINT_REQUEST' && (
                      <div style={{ marginTop: '2px', color: '#FCD34D' }}>
                        Requested Level: L{evt.hintLevelReached} (Total hints:{' '}
                        {evt.totalHintsRequested})
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </aside>
        )}

        {/* Optional Collapsible Dev Panel for thorough debugging */}
        {showDevPanel && (
          <aside
            style={{
              width: '320px',
              background: '#18181B',
              borderLeft: '1px solid rgba(255, 255, 255, 0.1)',
              padding: '16px',
              overflowY: 'auto',
            }}
          >
            <AgentDevPanel />
          </aside>
        )}
      </div>

      {/* Task 6 Modal: Interactive 14-Day Forgetting Curve & Spaced-Repetition Review Schedule */}
      {showForgettingScheduleModal && (
        <div
          onClick={() => setShowForgettingScheduleModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9998,
            background: 'rgba(2, 6, 23, 0.82)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(820px, 95vw)',
              maxHeight: '90vh',
              overflowY: 'auto',
              borderRadius: '22px',
              position: 'relative',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                marginBottom: '8px',
              }}
            >
              <button
                type="button"
                onClick={() => setShowForgettingScheduleModal(false)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  background: 'rgba(15, 23, 42, 0.92)',
                  color: '#FCA5A5',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                ✕ Close Schedule
              </button>
            </div>

            <ForgettingCurveScheduleCard
              schedule={evaluatedSchedule}
              onStartWarmUp={handleStartConceptWarmUp}
              onStartLearningConcept={() => {
                setShowForgettingScheduleModal(false);
                handleRestartFullSession();
              }}
              activeWarmUpConceptId={activeWarmUpConceptId}
              simulatedDaysOffset={simulatedElapsedDays}
              onChangeSimulatedDaysOffset={setSimulatedElapsedDays}
              onResetSchedule={handleResetConceptSchedule}
              theme="dark"
              showResearchChart={true}
            />
          </div>
        </div>
      )}

      {/* Formal 12-Rule FSM Priority Catalogue & 8-State Specification Modal (Panel Defense View) */}
      {showFSMCatalogueModal && (
        <div
          onClick={() => setShowFSMCatalogueModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(2, 6, 23, 0.82)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(1260px, 96vw)',
              maxHeight: '90vh',
              background: '#0F172A',
              border: '1px solid rgba(56, 189, 248, 0.35)',
              borderRadius: '16px',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.65)',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              color: '#F8FAFC',
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '16px 22px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'linear-gradient(90deg, rgba(30, 41, 59, 0.95), rgba(15, 23, 42, 0.95))',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#F8FAFC', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>📋 Constrained Pedagogical FSM — Formal 12-Rule Priority Catalogue</span>
                  <span
                    style={{
                      fontSize: '0.7rem',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: 'rgba(56, 189, 248, 0.18)',
                      color: '#38BDF8',
                      border: '1px solid rgba(56, 189, 248, 0.4)',
                    }}
                  >
                    Active: {fsmDecision.fsmState} ({fsmDecision.rule.id})
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#94A3B8', marginTop: '2px' }}>
                  Evaluated strictly top-to-bottom (Priority 1 → Priority 12) with 12s passive anti-nagging cooldown guard. Click &quot;▶ Simulate&quot; to test any rule live on MathBot.
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFSMCatalogueModal(false)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '8px',
                  background: 'rgba(239, 68, 68, 0.18)',
                  color: '#FCA5A5',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                ✕ Close
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div style={{ padding: '18px 22px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
              {/* 8 Formal States Overview Grid */}
              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#38BDF8', marginBottom: '8px' }}>
                  1. Formal FSM Discrete State Space (8 Pedagogical States)
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    gap: '8px',
                  }}
                >
                  {FORMAL_FSM_STATES.map((st, idx) => {
                    const isCurrentState = fsmDecision.fsmState === st.state;
                    return (
                      <div
                        key={st.state}
                        style={{
                          padding: '9px 11px',
                          borderRadius: '10px',
                          background: isCurrentState
                            ? 'rgba(16, 185, 129, 0.16)'
                            : 'rgba(30, 41, 59, 0.65)',
                          border: isCurrentState
                            ? '1px solid #34D399'
                            : '1px solid rgba(255, 255, 255, 0.08)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontSize: '0.72rem', fontWeight: 800, color: isCurrentState ? '#34D399' : '#E2E8F0' }}>
                            S{idx + 1}: {st.state}
                          </span>
                          {isCurrentState && (
                            <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#34D399' }}>● ACTIVE</span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.66rem', color: '#C084FC', fontWeight: 700, marginTop: '2px' }}>
                          {st.adhdMeaning}
                        </div>
                        <div style={{ fontSize: '0.65rem', color: '#94A3B8', marginTop: '3px', lineHeight: 1.35 }}>
                          {st.pedagogicalGoal}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 12 Priority Rules Table */}
              <div>
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#C084FC', marginBottom: '8px' }}>
                  2. Hierarchical FSM Transition Rules (Priority 1 → Priority 12)
                </div>
                <div style={{ overflowX: 'auto', borderRadius: '10px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.73rem', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: 'rgba(30, 41, 59, 0.95)', color: '#94A3B8', borderBottom: '1px solid rgba(255, 255, 255, 0.12)' }}>
                        <th style={{ padding: '9px 10px' }}>Pri</th>
                        <th style={{ padding: '9px 10px' }}>Rule ID &amp; Category</th>
                        <th style={{ padding: '9px 10px' }}>Formal Trigger Condition (φ)</th>
                        <th style={{ padding: '9px 10px' }}>Target State</th>
                        <th style={{ padding: '9px 10px' }}>Action &amp; 3D Anim</th>
                        <th style={{ padding: '9px 10px' }}>Hint &amp; Cooldown Policy</th>
                        <th style={{ padding: '9px 10px', textAlign: 'center' }}>Live Test</th>
                      </tr>
                    </thead>
                    <tbody>
                      {FORMAL_FSM_RULES.map((r) => {
                        const isFired = fsmDecision.rule.id === r.id;
                        return (
                          <tr
                            key={r.id}
                            style={{
                              background: isFired ? 'rgba(56, 189, 248, 0.14)' : 'transparent',
                              borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                            }}
                          >
                            <td style={{ padding: '9px 10px', fontWeight: 800, color: isFired ? '#38BDF8' : '#E9D5FF' }}>
                              P{r.priority}
                            </td>
                            <td style={{ padding: '9px 10px' }}>
                              <div style={{ fontWeight: 800, color: '#F8FAFC' }}>{r.name}</div>
                              <div style={{ fontSize: '0.66rem', color: '#94A3B8' }}>
                                <code>{r.id}</code> · {r.category}
                              </div>
                            </td>
                            <td style={{ padding: '9px 10px', fontFamily: 'monospace', fontSize: '0.68rem', color: '#7DD3FC' }}>
                              {r.formalCondition}
                            </td>
                            <td style={{ padding: '9px 10px', fontWeight: 700, color: '#C084FC', whiteSpace: 'nowrap' }}>
                              {r.targetState}
                            </td>
                            <td style={{ padding: '9px 10px', whiteSpace: 'nowrap' }}>
                              <div style={{ fontWeight: 700, color: '#34D399' }}>{r.action}</div>
                              <div style={{ fontSize: '0.66rem', color: '#94A3B8' }}>Anim: {r.animation}</div>
                            </td>
                            <td style={{ padding: '9px 10px', fontSize: '0.68rem', color: '#CBD5E1' }}>
                              <div>{r.hintPolicy}</div>
                              <div style={{ color: '#64748B', fontSize: '0.64rem' }}>{r.cooldownPolicy}</div>
                            </td>
                            <td style={{ padding: '9px 10px', textAlign: 'center' }}>
                              <button
                                type="button"
                                onClick={() =>
                                  triggerFSMContext(r.sampleTriggerContext, { forceSpeak: true })
                                }
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  background: isFired ? '#10B981' : 'rgba(56, 189, 248, 0.16)',
                                  color: isFired ? '#052E16' : '#38BDF8',
                                  border: isFired ? '1px solid #34D399' : '1px solid rgba(56, 189, 248, 0.4)',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {isFired ? '● Active' : '▶ Simulate'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AgentTestPage;
