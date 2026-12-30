import React, { useState, useMemo } from 'react';
import {
  FORGETTING_ACTIVATION_THRESHOLD,
  RETENTION_REVISION_THRESHOLD,
  type ConceptId,
  type EvaluatedConceptSchedule,
} from '../engine/forgettingCurveScheduler';

export interface ForgettingCurveScheduleCardProps {
  schedule: EvaluatedConceptSchedule[];
  onStartWarmUp?: (conceptId: ConceptId) => void;
  onStartLearningConcept?: (conceptId: ConceptId) => void;
  activeWarmUpConceptId?: ConceptId | null;
  simulatedDaysOffset?: number;
  onChangeSimulatedDaysOffset?: (days: number) => void;
  onResetSchedule?: () => void;
  theme?: 'light' | 'dark';
  showResearchChart?: boolean;
  compact?: boolean;
}

export const ForgettingCurveScheduleCard: React.FC<ForgettingCurveScheduleCardProps> = ({
  schedule,
  onStartWarmUp,
  onStartLearningConcept,
  activeWarmUpConceptId = null,
  simulatedDaysOffset = 0,
  onChangeSimulatedDaysOffset,
  onResetSchedule,
  theme = 'light',
  showResearchChart = true,
  compact = false,
}) => {
  const isLight = theme === 'light';
  const [selectedConceptId, setSelectedConceptId] = useState<ConceptId>(
    schedule.find((c) => c.forgettingCurveActive)?.conceptId ||
      schedule[0]?.conceptId ||
      'make_ten_addition'
  );

  const dueConcepts = useMemo(
    () => schedule.filter((c) => c.urgency === 'REVISION_DUE'),
    [schedule]
  );

  const activeTrackedCount = useMemo(
    () => schedule.filter((c) => c.forgettingCurveActive).length,
    [schedule]
  );

  const inspectedConcept = useMemo(() => {
    return (
      schedule.find((c) => c.conceptId === selectedConceptId) ||
      schedule[0] ||
      null
    );
  }, [schedule, selectedConceptId]);

  const chartW = 440;
  const chartH = 148;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 24;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const toX = (day: number) => padL + (Math.min(14, Math.max(0, day)) / 14) * plotW;
  const toY = (ret: number) => padT + (1 - Math.min(1, Math.max(0, ret))) * plotH;

  const currentCurvePath = useMemo(() => {
    if (!inspectedConcept) return '';
    return inspectedConcept.curve14Days
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.day).toFixed(1)} ${toY(pt.retentionScore).toFixed(1)}`)
      .join(' ');
  }, [inspectedConcept]);

  const boostedCurvePath = useMemo(() => {
    if (!inspectedConcept) return '';
    // Classic Ebbinghaus Spaced-Repetition Sawtooth Step-Up:
    // At current elapsed day Δt, reviewing jumps retention back to 100% and decays slower with S_{t+1} = 1.38 * S_t
    const startDay = Math.min(13.5, Math.max(0, inspectedConcept.effectiveElapsedDays));
    const boostedS = Math.min(30, Math.max(0.5, inspectedConcept.memoryStabilityDays) * 1.38);
    const segments: string[] = [];
    if (startDay > 0.05) {
      segments.push(
        `M ${toX(startDay).toFixed(1)} ${toY(inspectedConcept.retentionScore).toFixed(1)}`
      );
      segments.push(`L ${toX(startDay).toFixed(1)} ${toY(1.0).toFixed(1)}`);
    } else {
      segments.push(`M ${toX(0).toFixed(1)} ${toY(1.0).toFixed(1)}`);
    }
    for (let d = Math.ceil(startDay * 2) / 2; d <= 14; d += 0.5) {
      if (d <= startDay) continue;
      const rAfterReview = Math.exp(-(d - startDay) / boostedS);
      segments.push(`L ${toX(d).toFixed(1)} ${toY(rAfterReview).toFixed(1)}`);
    }
    return segments.join(' ');
  }, [inspectedConcept]);

  return (
    <div
      style={{
        background: isLight
          ? 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%)'
          : 'linear-gradient(180deg, rgba(15, 23, 42, 0.96) 0%, rgba(30, 41, 59, 0.95) 100%)',
        border:
          dueConcepts.length > 0
            ? isLight
              ? '1.5px solid #F59E0B'
              : '1px solid rgba(245, 158, 11, 0.55)'
            : isLight
            ? '1.5px solid #D6E4ED'
            : '1px solid rgba(148, 163, 184, 0.22)',
        borderRadius: compact ? '16px' : '22px',
        padding: compact ? '12px' : '18px',
        color: isLight ? '#0F172A' : '#F8FAFC',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? '10px' : '14px',
        boxShadow: isLight
          ? '0 8px 24px -8px rgba(15, 23, 42, 0.08)'
          : '0 14px 32px rgba(0, 0, 0, 0.45)',
        width: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: compact ? '1.15rem' : '1.35rem' }}>⏳</span>
          <div>
            <div
              style={{
                fontSize: compact ? '0.86rem' : '0.98rem',
                fontWeight: 800,
                color: isLight ? '#0D2340' : '#F8FAFC',
                fontFamily: "'Noto Sans Sinhala', 'Lexend', sans-serif",
              }}
            >
              මතක පුනරීක්ෂණ කාලසටහන (Spaced-Repetition Schedule)
            </div>
            <div
              style={{
                fontSize: '0.72rem',
                color: isLight ? '#475569' : '#94A3B8',
                marginTop: '1px',
              }}
            >
              ප්‍රශ්න 10 අවසානයේ දැනුම P(L) ≥ {Math.round(FORGETTING_ACTIVATION_THRESHOLD * 100)}% පසු කළ පාඩම් ({activeTrackedCount}/{schedule.length}) සඳහා පමණක් Forgetting Curve ක්‍රියාත්මක වේ
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              padding: '4px 10px',
              borderRadius: '999px',
              fontSize: '0.72rem',
              fontWeight: 800,
              background:
                dueConcepts.length > 0
                  ? isLight
                    ? '#FEF3C7'
                    : 'rgba(245, 158, 11, 0.22)'
                  : isLight
                  ? '#DCFCE7'
                  : 'rgba(16, 185, 129, 0.2)',
              color:
                dueConcepts.length > 0
                  ? isLight
                    ? '#B45309'
                    : '#FBBF24'
                  : isLight
                  ? '#15803D'
                  : '#34D399',
              border:
                dueConcepts.length > 0
                  ? '1px solid rgba(245, 158, 11, 0.45)'
                  : '1px solid rgba(16, 185, 129, 0.4)',
            }}
          >
            {dueConcepts.length > 0
              ? `🔔 අද මතක් කරගත යුතු පාඩම්: ${dueConcepts.length}`
              : '✅ උගත් පාඩම් හොඳින් මතකයේ ඇත'}
          </span>

          {onResetSchedule && (
            <button
              type="button"
              onClick={onResetSchedule}
              title="කාලසටහන මුල් තත්ත්වයට පත් කරන්න (Reset Demo Schedule)"
              style={{
                padding: '4px 8px',
                borderRadius: '8px',
                fontSize: '0.68rem',
                fontWeight: 700,
                cursor: 'pointer',
                background: isLight ? '#F1F5F9' : 'rgba(255, 255, 255, 0.07)',
                color: isLight ? '#475569' : '#CBD5E1',
                border: isLight ? '1px solid #CBD5E1' : '1px solid rgba(255, 255, 255, 0.14)',
              }}
            >
              🔄 Reset
            </button>
          )}
        </div>
      </div>

      {/* Optional Time-Gap Simulator Bar */}
      {onChangeSimulatedDaysOffset && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '7px 11px',
            borderRadius: '12px',
            background: isLight ? '#F1F5F9' : 'rgba(15, 23, 42, 0.72)',
            border: isLight ? '1px solid #E2E8F0' : '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          <span
            style={{
              fontSize: '0.73rem',
              fontWeight: 700,
              color: isLight ? '#334155' : '#CBD5E1',
            }}
          >
            🗓️ කාල පරතරය අනුකරණය (Simulate Days Passed +Δt on Mastered Concepts):
          </span>
          <div style={{ display: 'flex', gap: '5px' }}>
            {[0, 1, 3, 5, 7].map((d) => {
              const active = simulatedDaysOffset === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeSimulatedDaysOffset(d)}
                  style={{
                    padding: '3px 9px',
                    borderRadius: '7px',
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    background: active
                      ? '#F59E0B'
                      : isLight
                      ? '#FFFFFF'
                      : 'rgba(255, 255, 255, 0.06)',
                    color: active ? '#0F172A' : isLight ? '#475569' : '#94A3B8',
                    border: active
                      ? '1px solid #FBBF24'
                      : isLight
                      ? '1px solid #CBD5E1'
                      : '1px solid rgba(255, 255, 255, 0.12)',
                  }}
                >
                  {d === 0 ? 'අද (0d)' : `+${d}d`}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive 14-Day Ebbinghaus Decay Curve Chart (or Locked Mastery Gate Notice) */}
      {showResearchChart && inspectedConcept && (
        <div
          style={{
            padding: '10px 12px',
            borderRadius: '14px',
            background: isLight ? '#F8FAFC' : 'rgba(2, 6, 23, 0.58)',
            border: isLight ? '1px solid #E2E8F0' : '1px solid rgba(56, 189, 248, 0.22)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {!inspectedConcept.forgettingCurveActive ? (
            <div
              style={{
                padding: '16px 12px',
                borderRadius: '10px',
                background: isLight ? '#F1F5F9' : 'rgba(30, 41, 59, 0.65)',
                border: isLight
                  ? '1px dashed #94A3B8'
                  : '1px dashed rgba(148, 163, 184, 0.35)',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span style={{ fontSize: '1.4rem' }}>🔒</span>
              <div
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 800,
                  color: isLight ? '#1E293B' : '#E2E8F0',
                  fontFamily: "'Noto Sans Sinhala', 'Lexend', sans-serif",
                }}
              >
                {inspectedConcept.icon} {inspectedConcept.titleSi} — Forgetting Curve තවම ආරම්භ වී නැත
              </div>
              <div
                style={{
                  fontSize: '0.74rem',
                  color: isLight ? '#475569' : '#94A3B8',
                  maxWidth: '560px',
                  lineHeight: 1.45,
                }}
              >
                {inspectedConcept.gateReasonSi}. ළමයෙක් පාඩමේ ප්‍රශ්න 10ම අවසන් කර AD-BKT දැනුම{' '}
                <b>75% සීමාව (P(L) ≥ 75%)</b> පසු කළ පසු පමණක් මතක වක්‍රය ආරම්භ වේ.
              </div>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.73rem',
                }}
              >
                <span style={{ fontWeight: 800, color: isLight ? '#1E293B' : '#E2E8F0' }}>
                  {inspectedConcept.icon} {inspectedConcept.titleSi} — දින 14 මතක වක්‍රය (P(L)=
                  {Math.round(inspectedConcept.masteryProbability * 100)}% · S<sub>t</sub> ={' '}
                  {inspectedConcept.memoryStabilityDays}d)
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.68rem' }}>
                  <span style={{ color: '#38BDF8', fontWeight: 700 }}>━ වත්මන් R(t)</span>
                  <span style={{ color: '#10B981', fontWeight: 700 }}>╌ පුනරීක්ෂණයෙන් පසු S_t+1</span>
                  <span style={{ color: '#F59E0B', fontWeight: 700 }}>┄ 70% සීමාව</span>
                </div>
              </div>

              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                style={{ width: '100%', height: compact ? '125px' : '148px', overflow: 'visible' }}
              >
                {[1.0, 0.7, 0.4].map((val) => {
                  const y = toY(val);
                  const isThresh = Math.abs(val - 0.7) < 0.01;
                  return (
                    <g key={val}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke={
                          isThresh
                            ? '#F59E0B'
                            : isLight
                            ? 'rgba(148, 163, 184, 0.3)'
                            : 'rgba(148, 163, 184, 0.16)'
                        }
                        strokeWidth={isThresh ? 1.5 : 1}
                        strokeDasharray={isThresh ? '5 4' : undefined}
                      />
                      <text
                        x={padL - 5}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="9.5"
                        fontWeight={isThresh ? '800' : '600'}
                        fill={isThresh ? '#F59E0B' : isLight ? '#64748B' : '#94A3B8'}
                      >
                        {Math.round(val * 100)}%
                      </text>
                    </g>
                  );
                })}

                {[0, 2, 4, 6, 8, 10, 12, 14].map((day) => {
                  const x = toX(day);
                  return (
                    <text
                      key={day}
                      x={x}
                      y={chartH - 6}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="600"
                      fill={isLight ? '#64748B' : '#94A3B8'}
                    >
                      {day}d
                    </text>
                  );
                })}

                {inspectedConcept.optimalReviewIntervalDays <= 14 && (
                  <line
                    x1={toX(inspectedConcept.optimalReviewIntervalDays)}
                    y1={padT}
                    x2={toX(inspectedConcept.optimalReviewIntervalDays)}
                    y2={chartH - padB}
                    stroke="rgba(192, 132, 252, 0.55)"
                    strokeWidth={1.2}
                    strokeDasharray="3 3"
                  />
                )}

                <path
                  d={boostedCurvePath}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  opacity={0.85}
                />

                <path
                  d={currentCurvePath}
                  fill="none"
                  stroke={
                    inspectedConcept.urgency === 'REVISION_DUE'
                      ? '#F59E0B'
                      : '#0EA5E9'
                  }
                  strokeWidth={2.6}
                />

                {(() => {
                  const cx = toX(inspectedConcept.effectiveElapsedDays);
                  const cy = toY(inspectedConcept.retentionScore);
                  const isDue = inspectedConcept.urgency === 'REVISION_DUE';
                  return (
                    <g>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={5.5}
                        fill={isDue ? '#EF4444' : '#10B981'}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                      <text
                        x={Math.min(chartW - 38, Math.max(padL + 16, cx + 8))}
                        y={Math.max(padT + 10, cy - 7)}
                        fontSize="10"
                        fontWeight="800"
                        fill={isDue ? (isLight ? '#B91C1C' : '#FCA5A5') : isLight ? '#047857' : '#6EE7B7'}
                      >
                        දැන්: {Math.round(inspectedConcept.retentionScore * 100)}%
                      </text>
                    </g>
                  );
                })()}
              </svg>
            </>
          )}
        </div>
      )}

      {/* Multi-Concept Spaced-Repetition & Mastery Gate Queue */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {schedule.map((item) => {
          const isLocked = !item.forgettingCurveActive;
          const isDue = item.urgency === 'REVISION_DUE';
          const isSoon = item.urgency === 'UPCOMING_SOON';
          const isSelected = inspectedConcept?.conceptId === item.conceptId;
          const isWarmUpActive = activeWarmUpConceptId === item.conceptId;
          const retPct = Math.round(item.retentionScore * 100);
          const pLPct = Math.round(item.masteryProbability * 100);

          return (
            <div
              key={item.conceptId}
              onClick={() => setSelectedConceptId(item.conceptId)}
              style={{
                padding: compact ? '9px 11px' : '12px 14px',
                borderRadius: '14px',
                cursor: 'pointer',
                opacity: isLocked ? 0.88 : 1,
                background: isLocked
                  ? isLight
                    ? '#F8FAFC'
                    : 'rgba(15, 23, 42, 0.5)'
                  : isDue
                  ? isLight
                    ? '#FFFBEB'
                    : 'rgba(245, 158, 11, 0.13)'
                  : isSelected
                  ? isLight
                    ? '#F0F9FF'
                    : 'rgba(56, 189, 248, 0.11)'
                  : isLight
                  ? '#FFFFFF'
                  : 'rgba(255, 255, 255, 0.03)',
                border: isLocked
                  ? isSelected
                    ? '1.5px dashed #94A3B8'
                    : isLight
                    ? '1px dashed #CBD5E1'
                    : '1px dashed rgba(148, 163, 184, 0.25)'
                  : isDue
                  ? '1.5px solid rgba(245, 158, 11, 0.55)'
                  : isSelected
                  ? isLight
                    ? '1.5px solid #38BDF8'
                    : '1px solid rgba(56, 189, 248, 0.45)'
                  : isLight
                  ? '1px solid #E2E8F0'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '10px',
                transition: 'all 0.18s ease',
              }}
            >
              {/* Left Info */}
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '1.1rem' }}>{item.icon}</span>
                  <span
                    style={{
                      fontSize: compact ? '0.82rem' : '0.9rem',
                      fontWeight: 800,
                      color: isLight ? '#0F172A' : '#F8FAFC',
                      fontFamily: "'Noto Sans Sinhala', 'Lexend', sans-serif",
                    }}
                  >
                    {item.titleSi}
                  </span>
                  <span
                    style={{
                      fontSize: '0.66rem',
                      fontWeight: 800,
                      padding: '1px 7px',
                      borderRadius: '999px',
                      background: isLocked
                        ? isLight
                          ? '#E2E8F0'
                          : 'rgba(148, 163, 184, 0.18)'
                        : isDue
                        ? isLight
                          ? '#FEF3C7'
                          : 'rgba(245, 158, 11, 0.24)'
                        : isSoon
                        ? isLight
                          ? '#E0F2FE'
                          : 'rgba(56, 189, 248, 0.2)'
                        : isLight
                        ? '#DCFCE7'
                        : 'rgba(16, 185, 129, 0.2)',
                      color: isLocked
                        ? isLight
                          ? '#475569'
                          : '#94A3B8'
                        : isDue
                        ? isLight
                          ? '#B45309'
                          : '#FBBF24'
                        : isSoon
                        ? isLight
                          ? '#0369A1'
                          : '#38BDF8'
                        : isLight
                        ? '#15803D'
                        : '#34D399',
                    }}
                  >
                    {isLocked ? '🔒 ' : isDue ? '🔔 ' : isSoon ? '⏳ ' : '✅ '}
                    {item.urgencyLabelSi}
                  </span>
                </div>

                {/* Progress Bar: Mastery Gate Progress when Locked vs Retention Bar when Active */}
                <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <div
                    style={{
                      flex: 1,
                      minWidth: '100px',
                      maxWidth: '165px',
                      height: '6px',
                      borderRadius: '999px',
                      background: isLight ? '#E2E8F0' : 'rgba(255, 255, 255, 0.1)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${isLocked ? pLPct : retPct}%`,
                        height: '100%',
                        borderRadius: '999px',
                        background: isLocked
                          ? 'linear-gradient(90deg, #64748B, #94A3B8)'
                          : isDue
                          ? 'linear-gradient(90deg, #F59E0B, #EF4444)'
                          : isSoon
                          ? 'linear-gradient(90deg, #0EA5E9, #38BDF8)'
                          : 'linear-gradient(90deg, #10B981, #34D399)',
                        transition: 'width 0.35s ease',
                      }}
                    />
                  </div>

                  {isLocked ? (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        color: isLight ? '#64748B' : '#94A3B8',
                      }}
                    >
                      ප්‍රශ්න {item.questionsCompleted}/{item.requiredQuestions} · දැනුම P(L):{' '}
                      <b>{pLPct}%</b> / 75% අවශ්‍යයි
                    </span>
                  ) : (
                    <>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: isDue
                            ? isLight
                              ? '#B45309'
                              : '#FBBF24'
                            : isLight
                            ? '#334155'
                            : '#CBD5E1',
                        }}
                      >
                        මතකය: {retPct}%
                      </span>
                      <span
                        style={{
                          fontSize: '0.68rem',
                          color: isLight ? '#64748B' : '#94A3B8',
                        }}
                      >
                        · P(L)={pLPct}% · {item.nextReviewTextSi}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Right CTA: Spaced Warm-Up ONLY for Mastered Concepts; Guided Learning notice for Locked Concepts */}
              {isLocked ? (
                onStartLearningConcept && item.conceptId === 'single_digit_addition' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartLearningConcept(item.conceptId);
                    }}
                    style={{
                      padding: compact ? '6px 11px' : '8px 13px',
                      borderRadius: '11px',
                      fontSize: compact ? '0.7rem' : '0.75rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: isLight ? '1px solid #CBD5E1' : '1px solid rgba(148, 163, 184, 0.35)',
                      background: isLight ? '#FFFFFF' : 'rgba(30, 41, 59, 0.85)',
                      color: isLight ? '#334155' : '#CBD5E1',
                      whiteSpace: 'nowrap',
                      fontFamily: "'Noto Sans Sinhala', 'Lexend', sans-serif",
                    }}
                  >
                    📘 ප්‍රශ්න 10 පුහුණු වන්න
                  </button>
                ) : (
                  <span
                    style={{
                      padding: '5px 10px',
                      borderRadius: '9px',
                      fontSize: '0.69rem',
                      fontWeight: 700,
                      background: isLight ? '#F1F5F9' : 'rgba(255, 255, 255, 0.05)',
                      color: isLight ? '#64748B' : '#94A3B8',
                      border: isLight ? '1px solid #E2E8F0' : '1px solid rgba(255, 255, 255, 0.08)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    🔒 P(L) ≥ 75% පසු සක්‍රිය වේ
                  </span>
                )
              ) : (
                onStartWarmUp && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartWarmUp(item.conceptId);
                    }}
                    style={{
                      padding: compact ? '6px 11px' : '8px 14px',
                      borderRadius: '11px',
                      fontSize: compact ? '0.72rem' : '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: 'none',
                      whiteSpace: 'nowrap',
                      fontFamily: "'Noto Sans Sinhala', 'Lexend', sans-serif",
                      background: isWarmUpActive
                        ? 'linear-gradient(180deg, #10B981 0%, #059669 100%)'
                        : isDue
                        ? 'linear-gradient(180deg, #F59E0B 0%, #D97706 100%)'
                        : isLight
                        ? '#E0F2FE'
                        : 'rgba(56, 189, 248, 0.16)',
                      color:
                        isWarmUpActive || isDue
                          ? '#FFFFFF'
                          : isLight
                          ? '#0369A1'
                          : '#38BDF8',
                      boxShadow: isDue
                        ? '0 4px 12px rgba(245, 158, 11, 0.3)'
                        : 'none',
                    }}
                  >
                    {isWarmUpActive
                      ? '⚡ පුහුණු වෙමින්...'
                      : isDue
                      ? '🔔 පුනරීක්ෂණය අරඹන්න (3 Q)'
                      : '↻ මතක් කරගමු'}
                  </button>
                )
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ForgettingCurveScheduleCard;
