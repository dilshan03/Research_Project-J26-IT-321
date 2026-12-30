/**
 * Stability-Based Ebbinghaus Forgetting Curve & Spaced-Repetition Review Scheduler (Task 6)
 *
 * Two-Phase Pedagogical Architecture (Mastery Acquisition Gate):
 *   1. Acquisition / Learning Phase (LOCKED):
 *      - Evaluated cumulatively across all 10 questions of a concept session (Q1 -> Q10).
 *      - If questionsCompleted < 10 OR final AD-BKT mastery P(L_10) < 0.75 (75%),
 *        the student has NOT yet acquired the concept -> Forgetting Curve is INACTIVE.
 *   2. Retention / Spaced-Repetition Phase (ACTIVE):
 *      - Unlocks ONLY when questionsCompleted >= 10 AND P(L_10) >= 0.75.
 *      - Retention probability after Δt days: R(Δt) = exp(-Δt / S_t)
 *      - Triggers 3-Question Micro Warm-Up (REVISION_DUE) when R(Δt) < 0.70.
 */

export type ConceptId =
  | 'single_digit_addition'
  | 'make_ten_addition'
  | 'number_bonds_counting'
  | 'basic_subtraction';

export type RevisionUrgency =
  | 'REVISION_DUE'
  | 'UPCOMING_SOON'
  | 'RETENTION_STRONG'
  | 'LEARNING_LOCKED';

export interface WarmUpQuestionItem {
  id: string;
  concept: ConceptId;
  num1: number;
  num2: number;
  operator: '+' | '-';
  answer: number;
  options: number[];
  hints: {
    1: string;
    2: string;
    3: string;
    4: string;
  };
}

export interface ConceptMemoryRecord {
  conceptId: ConceptId;
  titleSi: string;
  titleEn: string;
  icon: string;
  questionsCompleted: number; // Must reach 10/10 to complete full concept assessment
  requiredQuestions: number; // 10
  masteryProbability: number; // Cumulative AD-BKT P(L) across the 10 questions
  memoryStabilityDays: number; // S_t in [1.0, 30.0]
  baseElapsedDays: number; // Days since mastery acquisition / last spaced review
  reviewCount: number;
  lastReviewedIso: string;
}

export interface RetentionCurvePoint {
  day: number;
  retentionScore: number;
  projectedBoostedRetention: number;
  decayedMastery: number;
  isBelowThreshold: boolean;
}

export interface EvaluatedConceptSchedule extends ConceptMemoryRecord {
  forgettingCurveActive: boolean; // True ONLY when questionsCompleted >= 10 && P(L) >= 0.75
  gateReasonSi: string;
  effectiveElapsedDays: number;
  retentionScore: number;
  decayedMastery: number;
  optimalReviewIntervalDays: number;
  daysUntilReviewDue: number;
  urgency: RevisionUrgency;
  urgencyLabelSi: string;
  urgencyLabelEn: string;
  nextReviewTextSi: string;
  curve14Days: RetentionCurvePoint[];
}

export const FORGETTING_ACTIVATION_THRESHOLD = 0.75; // 75% AD-BKT Mastery required after 10/10 questions
export const REQUIRED_ASSESSMENT_QUESTIONS = 10;
export const RETENTION_REVISION_THRESHOLD = 0.7;
const BASE_PRIOR_P_L0 = 0.2;
const STORAGE_KEY_PREFIX = 'mq_forgetting_schedule_v2_';

export const DEFAULT_CONCEPT_RECORDS: ConceptMemoryRecord[] = [
  {
    // Previously completed 10/10 with P(L)=82% (>=75% Gate Passed!) -> 1.4 days elapsed -> R(t)=61% (<70% REVISION_DUE)
    conceptId: 'make_ten_addition',
    titleSi: 'දහය සෑදීමේ එකතු කිරීම',
    titleEn: 'Make-10 Bridging Addition',
    icon: '🔟',
    questionsCompleted: 10,
    requiredQuestions: 10,
    masteryProbability: 0.82,
    memoryStabilityDays: 2.8,
    baseElapsedDays: 1.4,
    reviewCount: 2,
    lastReviewedIso: new Date(Date.now() - 1.4 * 86400000).toISOString(),
  },
  {
    // Previously completed 10/10 with P(L)=86% (>=75% Gate Passed!) -> 0.3 days elapsed -> R(t)=94% (RETENTION_STRONG)
    conceptId: 'number_bonds_counting',
    titleSi: 'සංඛ්‍යා බැඳීම් සහ ගණන් කිරීම',
    titleEn: 'Number Bonds & Dot Counting',
    icon: '🔵',
    questionsCompleted: 10,
    requiredQuestions: 10,
    masteryProbability: 0.86,
    memoryStabilityDays: 4.6,
    baseElapsedDays: 0.3,
    reviewCount: 3,
    lastReviewedIso: new Date(Date.now() - 0.3 * 86400000).toISOString(),
  },
  {
    // Current Live 10-Question Session Concept! Starts in Acquisition Phase (0/10) until student finishes 10 Qs with P(L)>=75%
    conceptId: 'single_digit_addition',
    titleSi: 'තනි ඉලක්කම් එකතු කිරීම (වත්මන් පාඩම)',
    titleEn: 'Single-Digit Addition (Active 10-Q Session)',
    icon: '➕',
    questionsCompleted: 0,
    requiredQuestions: 10,
    masteryProbability: 0.2,
    memoryStabilityDays: 3.0,
    baseElapsedDays: 0.0,
    reviewCount: 0,
    lastReviewedIso: new Date().toISOString(),
  },
  {
    // Attempted 10/10 earlier, but P(L)=54% (< 75% Mastery Gate!) -> Forgetting Curve stays LOCKED (needs guided learning first)
    conceptId: 'basic_subtraction',
    titleSi: 'මූලික අඩු කිරීම',
    titleEn: 'Basic Single-Digit Subtraction',
    icon: '➖',
    questionsCompleted: 10,
    requiredQuestions: 10,
    masteryProbability: 0.54,
    memoryStabilityDays: 2.2,
    baseElapsedDays: 1.2,
    reviewCount: 0,
    lastReviewedIso: new Date(Date.now() - 1.2 * 86400000).toISOString(),
  },
];

export const CONCEPT_WARMUP_QUESTIONS: Record<ConceptId, WarmUpQuestionItem[]> = {
  single_digit_addition: [
    {
      id: 'warmup_add_01',
      concept: 'single_digit_addition',
      num1: 3,
      num2: 4,
      operator: '+',
      answer: 7,
      options: [5, 6, 7, 8],
      hints: {
        1: '3 යි 4 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '3 න් පස්සේ තව පියවර 4ක් ගණිමු!',
        4: '3 + 3 = 6 යි, 6 ට තව 1ක් දැම්මම කීයද?',
      },
    },
    {
      id: 'warmup_add_02',
      concept: 'single_digit_addition',
      num1: 5,
      num2: 2,
      operator: '+',
      answer: 7,
      options: [6, 7, 8, 9],
      hints: {
        1: '5 යි 2 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '5 න් පස්සේ තව පියවර 2ක් ගණිමු!',
        4: '5 + 1 = 6 යි, 6 ට තව 1ක් දැම්මම කීයද?',
      },
    },
    {
      id: 'warmup_add_03',
      concept: 'single_digit_addition',
      num1: 4,
      num2: 4,
      operator: '+',
      answer: 8,
      options: [6, 7, 8, 9],
      hints: {
        1: '4 යි 4 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '4 න් පස්සේ තව පියවර 4ක් ගණිමු!',
        4: '4 + 3 = 7 යි, 7 ට තව 1ක් දැම්මම කීයද?',
      },
    },
  ],
  make_ten_addition: [
    {
      id: 'warmup_m10_01',
      concept: 'make_ten_addition',
      num1: 8,
      num2: 3,
      operator: '+',
      answer: 11,
      options: [10, 11, 12, 13],
      hints: {
        1: '8 යි 3 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '8 + 2 = 10 යි, තව 1ක් ඉතිරියි!',
        4: '10 ට තව 1ක් දැම්මම කීයද? තෝරන්න!',
      },
    },
    {
      id: 'warmup_m10_02',
      concept: 'make_ten_addition',
      num1: 9,
      num2: 3,
      operator: '+',
      answer: 12,
      options: [11, 12, 13, 14],
      hints: {
        1: '9 යි 3 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '9 + 1 = 10 යි, තව 2ක් ඉතිරියි!',
        4: '10 ට තව 2ක් දැම්මම කීයද? තෝරන්න!',
      },
    },
    {
      id: 'warmup_m10_03',
      concept: 'make_ten_addition',
      num1: 7,
      num2: 5,
      operator: '+',
      answer: 12,
      options: [10, 11, 12, 13],
      hints: {
        1: '7 යි 5 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '7 + 3 = 10 යි, තව 2ක් ඉතිරියි!',
        4: '10 ට තව 2ක් දැම්මම කීයද? තෝරන්න!',
      },
    },
  ],
  number_bonds_counting: [
    {
      id: 'warmup_nb_01',
      concept: 'number_bonds_counting',
      num1: 6,
      num2: 4,
      operator: '+',
      answer: 10,
      options: [8, 9, 10, 11],
      hints: {
        1: '6 යි 4 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '6 න් පස්සේ තව පියවර 4ක් ගණිමු!',
        4: '6 + 3 = 9 යි, 9 ට තව 1ක් දැම්මම කීයද?',
      },
    },
    {
      id: 'warmup_nb_02',
      concept: 'number_bonds_counting',
      num1: 7,
      num2: 3,
      operator: '+',
      answer: 10,
      options: [8, 9, 10, 11],
      hints: {
        1: '7 යි 3 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: '7 න් පස්සේ තව පියවර 3ක් ගණිමු!',
        4: '7 + 2 = 9 යි, 9 ට තව 1ක් දැම්මම කීයද?',
      },
    },
    {
      id: 'warmup_nb_03',
      concept: 'number_bonds_counting',
      num1: 5,
      num2: 5,
      operator: '+',
      answer: 10,
      options: [9, 10, 11, 12],
      hints: {
        1: '5 යි 5 යි එකතු කරමු!',
        2: 'වමේ සිට තිත් ටික 1, 2, 3... ගණන් කරන්න!',
        3: 'අත් දෙකේ ඇඟිලි 5 බැගින් ගණන් කරමු!',
        4: '5 + 4 = 9 යි, 9 ට තව 1ක් දැම්මම කීයද?',
      },
    },
  ],
  basic_subtraction: [
    {
      id: 'warmup_sub_01',
      concept: 'basic_subtraction',
      num1: 6,
      num2: 2,
      operator: '-',
      answer: 4,
      options: [3, 4, 5, 6],
      hints: {
        1: '6 න් 2ක් අඩු කරමු!',
        2: 'තිත් 6කින් තිත් 2ක් අයින් කරලා ඉතිරි ගණිමු!',
        3: '6 සිට පියවර 2ක් පස්සට ගණිමු!',
        4: '6 න් 1ක් අඩු කළාම 5 යි, තව 1ක් අඩු කළාම කීයද?',
      },
    },
    {
      id: 'warmup_sub_02',
      concept: 'basic_subtraction',
      num1: 8,
      num2: 3,
      operator: '-',
      answer: 5,
      options: [4, 5, 6, 7],
      hints: {
        1: '8 න් 3ක් අඩු කරමු!',
        2: 'තිත් 8කින් තිත් 3ක් අයින් කරලා ඉතිරි ගණිමු!',
        3: '8 සිට පියවර 3ක් පස්සට ගණිමු!',
        4: '8 න් 2ක් අඩු කළාම 6 යි, තව 1ක් අඩු කළාම කීයද?',
      },
    },
    {
      id: 'warmup_sub_03',
      concept: 'basic_subtraction',
      num1: 9,
      num2: 4,
      operator: '-',
      answer: 5,
      options: [4, 5, 6, 7],
      hints: {
        1: '9 න් 4ක් අඩු කරමු!',
        2: 'තිත් 9කින් තිත් 4ක් අයින් කරලා ඉතිරි ගණිමු!',
        3: '9 සිට පියවර 4ක් පස්සට ගණිමු!',
        4: '9 න් 3ක් අඩු කළාම 6 යි, තව 1ක් අඩු කළාම කීයද?',
      },
    },
  ],
};

export function loadStudentConceptRecords(studentId = 'student_trial_01'): ConceptMemoryRecord[] {
  if (typeof window === 'undefined') {
    return DEFAULT_CONCEPT_RECORDS;
  }
  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${studentId}`);
    if (raw) {
      const parsed = JSON.parse(raw) as ConceptMemoryRecord[];
      if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0].questionsCompleted === 'number') {
        return parsed;
      }
    }
  } catch {
    // fallback to defaults
  }
  return DEFAULT_CONCEPT_RECORDS.map((r) => ({ ...r }));
}

export function saveStudentConceptRecords(
  studentId: string,
  records: ConceptMemoryRecord[]
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${studentId}`, JSON.stringify(records));
  } catch {
    // ignore storage quota errors
  }
}

export function resetStudentConceptRecords(studentId = 'student_trial_01'): ConceptMemoryRecord[] {
  const fresh = DEFAULT_CONCEPT_RECORDS.map((r) => ({ ...r }));
  saveStudentConceptRecords(studentId, fresh);
  return fresh;
}

export function build14DayRetentionCurve(
  masteryProbability: number,
  memoryStabilityDays: number,
  horizonDays = 14
): RetentionCurvePoint[] {
  const safeS = Math.max(0.5, memoryStabilityDays);
  const boostedS = Math.min(30.0, safeS * 1.38);
  const points: RetentionCurvePoint[] = [];

  for (let day = 0; day <= horizonDays; day++) {
    const r = day === 0 ? 1.0 : Math.exp(-day / safeS);
    const rBoosted = day === 0 ? 1.0 : Math.exp(-day / boostedS);
    const decayed = BASE_PRIOR_P_L0 + (masteryProbability - BASE_PRIOR_P_L0) * r;
    points.push({
      day,
      retentionScore: Number(r.toFixed(4)),
      projectedBoostedRetention: Number(rBoosted.toFixed(4)),
      decayedMastery: Number(Math.max(0, Math.min(1, decayed)).toFixed(4)),
      isBelowThreshold: r < RETENTION_REVISION_THRESHOLD,
    });
  }

  return points;
}

/**
 * Evaluates all tracked concepts enforcing the 10-Question & P(L) >= 75% Mastery Acquisition Gate.
 */
export function evaluateSpacedRepetitionSchedule(
  records: ConceptMemoryRecord[],
  options: {
    extraElapsedDaysOffset?: number;
    liveAdditionQuestionsAnswered?: number;
    liveAdditionMastery?: number;
    liveAdditionStability?: number;
  } = {}
): EvaluatedConceptSchedule[] {
  const offsetDays = Math.max(0, Number(options.extraElapsedDaysOffset) || 0);

  const urgencyRank: Record<RevisionUrgency, number> = {
    REVISION_DUE: 0,
    UPCOMING_SOON: 1,
    RETENTION_STRONG: 2,
    LEARNING_LOCKED: 3,
  };

  const evaluated = records.map((rec) => {
    const isLiveAddition = rec.conceptId === 'single_digit_addition';
    const liveQs = options.liveAdditionQuestionsAnswered ?? 0;
    const isActivelyAssessingLive = isLiveAddition && liveQs > 0 && liveQs < rec.requiredQuestions;
    const hasCompleted10Previously = rec.questionsCompleted >= rec.requiredQuestions;

    const qDone = isLiveAddition
      ? hasCompleted10Previously && liveQs === 0
        ? rec.questionsCompleted
        : liveQs
      : rec.questionsCompleted;

    const pL =
      isLiveAddition && typeof options.liveAdditionMastery === 'number' && liveQs > 0
        ? options.liveAdditionMastery
        : isActivelyAssessingLive
        ? rec.masteryProbability
        : rec.masteryProbability;

    const stability =
      isLiveAddition && typeof options.liveAdditionStability === 'number' && liveQs > 0
        ? options.liveAdditionStability
        : rec.memoryStabilityDays;

    // 2-Condition Mastery Gate:
    //   (1) Full 10-question assessment completed (qDone >= 10)
    //   (2) Cumulative AD-BKT mastery P(L_10) >= 0.75 (75%)
    const forgettingCurveActive =
      qDone >= rec.requiredQuestions && pL >= FORGETTING_ACTIVATION_THRESHOLD;

    const effectiveElapsedDays = forgettingCurveActive
      ? Number((rec.baseElapsedDays + offsetDays).toFixed(2))
      : 0.0;

    const retentionScore =
      forgettingCurveActive && effectiveElapsedDays > 0
        ? Math.exp(-effectiveElapsedDays / Math.max(0.5, stability))
        : 1.0;

    const decayedMastery =
      forgettingCurveActive && effectiveElapsedDays > 0
        ? BASE_PRIOR_P_L0 + (pL - BASE_PRIOR_P_L0) * retentionScore
        : pL;

    const optimalReviewIntervalDays = Number(
      Math.max(0.5, -Math.max(0.5, stability) * Math.log(RETENTION_REVISION_THRESHOLD)).toFixed(1)
    );
    const daysUntilReviewDue = forgettingCurveActive
      ? Number(Math.max(0, optimalReviewIntervalDays - effectiveElapsedDays).toFixed(1))
      : 0;

    let urgency: RevisionUrgency = 'RETENTION_STRONG';
    let urgencyLabelSi = 'මතකයේ හොඳින් ඇත';
    let urgencyLabelEn = 'Strong Memory';
    let nextReviewTextSi = `දින ${daysUntilReviewDue} කින් පුනරීක්ෂණය`;
    let gateReasonSi = `ප්‍රශ්න ${qDone}/${rec.requiredQuestions} අවසන් · P(L)=${Math.round(pL * 100)}% ≥ 75% (Forgetting Curve සක්‍රියයි)`;

    if (!forgettingCurveActive) {
      urgency = 'LEARNING_LOCKED';
      urgencyLabelSi = 'තවමත් ප්‍රගුණ කර නැත';
      urgencyLabelEn = 'Learning Phase (Curve Locked)';
      if (qDone < rec.requiredQuestions) {
        gateReasonSi = `ප්‍රශ්න ${qDone}/${rec.requiredQuestions} ඇගයෙමින් පවතී · වත්මන් P(L)=${Math.round(
          pL * 100
        )}% (ප්‍රශ්න 10 අවසානයේ P(L) ≥ 75% නම් Forgetting Curve ඇරඹේ)`;
        nextReviewTextSi = `ප්‍රශ්න ${rec.requiredQuestions}ම සම්පූර්ණ කරන්න (${qDone}/${rec.requiredQuestions})`;
      } else {
        gateReasonSi = `ප්‍රශ්න 10 අවසන් නමුත් P(L)=${Math.round(
          pL * 100
        )}% < 75% — මුලින්ම පාඩම ඉගෙනගෙන 75% සීමාව පසු කළ යුතුය`;
        nextReviewTextSi = `දැනුම ${Math.round(pL * 100)}% (< 75% සීමාව) · Forgetting Curve අක්‍රියයි`;
      }
    } else if (retentionScore < RETENTION_REVISION_THRESHOLD) {
      urgency = 'REVISION_DUE';
      urgencyLabelSi = 'දැන් මතක් කරගමු';
      urgencyLabelEn = 'Revision Due Now';
      nextReviewTextSi = 'අද පුනරීක්ෂණය නිර්දේශ කෙරේ';
    } else if (retentionScore < 0.82) {
      urgency = 'UPCOMING_SOON';
      urgencyLabelSi = 'ළඟදීම මතක් කරමු';
      urgencyLabelEn = 'Review Soon';
      nextReviewTextSi =
        daysUntilReviewDue <= 0.5 ? 'හෙට පුනරීක්ෂණය' : `දින ${daysUntilReviewDue} කින්`;
    }

    return {
      ...rec,
      questionsCompleted: qDone,
      masteryProbability: Number(pL.toFixed(4)),
      memoryStabilityDays: Number(stability.toFixed(2)),
      forgettingCurveActive,
      gateReasonSi,
      effectiveElapsedDays,
      retentionScore: Number(retentionScore.toFixed(4)),
      decayedMastery: Number(decayedMastery.toFixed(4)),
      optimalReviewIntervalDays,
      daysUntilReviewDue,
      urgency,
      urgencyLabelSi,
      urgencyLabelEn,
      nextReviewTextSi,
      curve14Days: build14DayRetentionCurve(pL, stability, 14),
    };
  });

  // Sort active REVISION_DUE first, then UPCOMING_SOON, then RETENTION_STRONG, then LEARNING_LOCKED at bottom
  return evaluated.sort((a, b) => {
    const rankDiff = urgencyRank[a.urgency] - urgencyRank[b.urgency];
    if (rankDiff !== 0) return rankDiff;
    return a.retentionScore - b.retentionScore;
  });
}

/**
 * Records the final outcome of a full 10-question concept assessment.
 * Unlocks Forgetting Curve tracking ONLY if final AD-BKT mastery P(L_10) >= 0.75.
 */
export function recordConcept10QuestionOutcome(
  records: ConceptMemoryRecord[],
  conceptId: ConceptId,
  finalMastery: number,
  finalStability: number,
  questionsCompleted = 10
): ConceptMemoryRecord[] {
  return records.map((rec) => {
    if (rec.conceptId !== conceptId) return rec;
    const clampedP = Number(Math.max(0.2, Math.min(0.99, finalMastery)).toFixed(4));
    const clampedS = Number(Math.max(1.0, Math.min(30.0, finalStability)).toFixed(2));
    return {
      ...rec,
      questionsCompleted: Math.max(0, questionsCompleted),
      masteryProbability: clampedP,
      memoryStabilityDays: clampedS,
      baseElapsedDays: 0.0,
      lastReviewedIso: new Date().toISOString(),
    };
  });
}

/**
 * Applies spaced-retrieval stability expansion S_{t+1} and resets elapsed decay Δt -> 0
 * when a learner completes a 3-question micro warm-up review for an already-acquired concept.
 */
export function applyConceptReviewCompletion(
  records: ConceptMemoryRecord[],
  conceptId: ConceptId,
  options: { accuracyRate?: number; usedHints?: boolean } = {}
): ConceptMemoryRecord[] {
  const accuracy = options.accuracyRate ?? 1.0;
  const usedHints = Boolean(options.usedHints);

  return records.map((rec) => {
    if (rec.conceptId !== conceptId) return rec;

    const growthFactor = accuracy >= 0.66 ? (usedHints ? 1.2 : 1.38) : 1.08;
    const nextStability = Number(Math.min(30.0, rec.memoryStabilityDays * growthFactor).toFixed(2));
    const masteryBoost = accuracy >= 0.66 ? (usedHints ? 0.04 : 0.07) : 0.02;
    const nextMastery = Number(Math.min(0.98, rec.masteryProbability + masteryBoost).toFixed(4));

    return {
      ...rec,
      questionsCompleted: Math.max(rec.questionsCompleted, rec.requiredQuestions),
      masteryProbability: nextMastery,
      memoryStabilityDays: nextStability,
      baseElapsedDays: 0.0,
      reviewCount: rec.reviewCount + 1,
      lastReviewedIso: new Date().toISOString(),
    };
  });
}
