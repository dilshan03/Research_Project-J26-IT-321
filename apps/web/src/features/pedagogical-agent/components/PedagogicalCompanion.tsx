import React, { useState, useEffect } from 'react';
import { AgentAvatar } from './AgentAvatar';
import { HintBoard, type HintBoardProps } from './HintBoard';
import { useAgentStore } from '../store/useAgentStore';
import { AGENT_LIST, getAgentConfig } from '../agents/registry';
import { VOICE_PROFILE_LIST, type VoiceProfileId } from '../engine/voiceEngine';
import type { AgentId, HintLevel } from '../types/agent.types';

export interface PedagogicalCompanionProps {
  agentId?: AgentId;
  hints?: HintBoardProps['hints'];
  onHintRequest?: (level: HintLevel) => void;
  disabled?: boolean;
  interactive?: boolean; // Default false to prevent zoom/rotate/pan
  theme?: 'light' | 'dark';
  className?: string;
  style?: React.CSSProperties;
  onClose?: () => void;
  defaultAvatar?: string;
  calm?: boolean;
}

/**
 * PedagogicalCompanion:
 * Dedicated side companion widget for MathQuest.
 * Initially presents ONLY 3D MathBot with zero visual clutter.
 * Tapping MathBot expands the progressive Hint Board.
 */
export const PedagogicalCompanion: React.FC<PedagogicalCompanionProps> = ({
  agentId,
  hints,
  onHintRequest,
  disabled = false,
  interactive = false,
  theme = 'light',
  className = '',
  style = {},
  onClose,
}) => {
  const activeAgentId = useAgentStore((state) => state.activeAgentId);
  const setAgent = useAgentStore((state) => state.setAgent);
  const targetAgentId = activeAgentId || agentId || 'greenbot';
  const activeAgentCfg = getAgentConfig(targetAgentId);
  const isLight = theme === 'light';

  const currentHintLevel = useAgentStore((state) => state.currentHintLevel);
  const requestNextHint = useAgentStore((state) => state.requestNextHint);
  const isVoiceMuted = useAgentStore((state) => state.isVoiceMuted);
  const isSpeaking = useAgentStore((state) => state.isSpeaking);
  const voiceProfile = useAgentStore((state) => state.voiceProfile);
  const toggleVoiceMute = useAgentStore((state) => state.toggleVoiceMute);
  const setVoiceProfile = useAgentStore((state) => state.setVoiceProfile);
  const replayVoice = useAgentStore((state) => state.replayVoice);
  const [isHintsExpanded, setIsHintsExpanded] = useState<boolean>(currentHintLevel > 0);

  // Once a hint is requested or active, ensure the hints board stays open without auto-collapsing
  useEffect(() => {
    if (currentHintLevel > 0) {
      setIsHintsExpanded(true);
    }
  }, [currentHintLevel]);

  const handleAvatarClick = () => {
    if (!isHintsExpanded || currentHintLevel === 0) {
      setIsHintsExpanded(true);
      // If no hint has been requested on the current question yet, unlock Level 1 and speak Hint 1 aloud
      if (currentHintLevel === 0) {
        const lvl1Text = hints?.[1]?.description;
        const nextLevel = requestNextHint(lvl1Text);
        if (onHintRequest) {
          onHintRequest(nextLevel);
        }
      }
    } else {
      // Gentle friendly wave without interrupting open hints
      useAgentStore.getState().playAction('wave', { duration: 2.0 });
    }
  };

  const handleCollapseHints = () => {
    setIsHintsExpanded(false);
  };

  return (
    <aside
      className={`pedagogical-companion-panel ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: 'auto',
        background: isLight
          ? 'linear-gradient(180deg, #FFFFFF 0%, #F4F8FB 100%)'
          : 'linear-gradient(180deg, rgba(15, 23, 42, 0.95) 0%, rgba(30, 41, 59, 0.98) 100%)',
        backdropFilter: 'blur(16px)',
        border: isLight ? '1.5px solid #D6E4ED' : '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: '24px',
        padding: '14px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        gap: '10px',
        boxShadow: isLight
          ? '0 10px 30px -8px rgba(13, 35, 64, 0.08)'
          : '-8px 0 30px rgba(0, 0, 0, 0.35)',
        ...style,
      }}
    >
      {/* Top Support Header with Voice Replay, Mute Toggle & Close Action */}
      <div
        className="flex items-center justify-between pb-2"
        style={{
          borderBottom: isLight ? '1px solid rgba(214, 228, 237, 0.8)' : '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <div className="flex items-center gap-1.5 text-xs font-black" style={{ color: isLight ? '#275F88' : '#38BDF8' }}>
          <span className="text-base">{activeAgentCfg.emoji}</span>
          <span>{activeAgentCfg.nameSi}</span>
          {isSpeaking && !isVoiceMuted && (
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                padding: '1px 7px',
                borderRadius: '999px',
                fontSize: '0.68rem',
                fontWeight: 800,
                background: isLight ? '#DCFCE7' : 'rgba(16, 185, 129, 0.22)',
                color: isLight ? '#15803D' : '#34D399',
                border: isLight ? '1px solid #86EFAC' : '1px solid rgba(52, 211, 153, 0.45)',
              }}
            >
              <span>🔊</span>
              <span>කතා කරයි...</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {/* Voice Character Changer Dropdown (Female Teacher / Kid / Robot / Male Teacher) */}
          <select
            value={voiceProfile}
            onChange={(e) => {
              e.stopPropagation();
              setVoiceProfile(e.target.value as VoiceProfileId, true);
            }}
            onClick={(e) => e.stopPropagation()}
            title="කටහඬ තෝරන්න (Change Sinhala Voice Character)"
            style={{
              padding: '2px 5px',
              borderRadius: '8px',
              fontSize: '0.68rem',
              fontWeight: 800,
              cursor: 'pointer',
              background: isLight ? '#F1F5F9' : 'rgba(30, 41, 59, 0.9)',
              color: isLight ? '#0F172A' : '#E2E8F0',
              border: isLight ? '1px solid #CBD5E1' : '1px solid rgba(148, 163, 184, 0.35)',
              outline: 'none',
            }}
          >
            {VOICE_PROFILE_LIST.map((vp) => (
              <option key={vp.id} value={vp.id}>
                {vp.emoji} {vp.labelSi}
              </option>
            ))}
          </select>

          {/* Replay Last Voice Button (ADHD Attention Lapse Recovery) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              replayVoice();
            }}
            style={{
              padding: '3px 7px',
              borderRadius: '8px',
              fontSize: '0.68rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '3px',
              background: isLight ? '#E0F2FE' : 'rgba(56, 189, 248, 0.16)',
              color: isLight ? '#0369A1' : '#7DD3FC',
              border: isLight ? '1px solid #BAE6FD' : '1px solid rgba(56, 189, 248, 0.35)',
            }}
            title="නැවත අසන්න (Replay Sinhala Voice)"
          >
            <span>🔁</span>
            <span>නැවත</span>
          </button>

          {/* Mute / Unmute Sinhala Voice Toggle */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleVoiceMute();
            }}
            style={{
              padding: '3px 8px',
              borderRadius: '8px',
              fontSize: '0.72rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: isVoiceMuted
                ? isLight
                  ? '#FEE2E2'
                  : 'rgba(239, 68, 68, 0.2)'
                : isLight
                ? '#ECFDF5'
                : 'rgba(16, 185, 129, 0.18)',
              color: isVoiceMuted
                ? isLight
                  ? '#B91C1C'
                  : '#FCA5A5'
                : isLight
                ? '#047857'
                : '#34D399',
              border: isVoiceMuted
                ? isLight
                  ? '1px solid #FECACA'
                  : '1px solid rgba(239, 68, 68, 0.4)'
                : isLight
                ? '1px solid #A7F3D0'
                : '1px solid rgba(16, 185, 129, 0.4)',
            }}
            title={isVoiceMuted ? 'හඬ ක්‍රියාත්මක කරන්න (Unmute Voice)' : 'හඬ නිහඬ කරන්න (Mute Voice)'}
          >
            <span>{isVoiceMuted ? '🔇' : '🔊'}</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-xs font-bold text-mq-text-muted hover:text-mq-text px-2 py-0.5 rounded-lg hover:bg-mq-surface-soft transition cursor-pointer flex items-center gap-1 border border-transparent hover:border-mq-border/50"
              title="සඟවන්න"
            >
              <span>✕</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Character 3D Companion Switcher Bar (Kid-Friendly 1-Click Friend Picker) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: '6px',
        }}
      >
        {AGENT_LIST.map((ag) => {
          const isSelected = targetAgentId === ag.id;
          return (
            <button
              key={ag.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (targetAgentId !== ag.id) {
                  setAgent(ag.id, true);
                } else {
                  useAgentStore.getState().playAction('wave', {
                    message: ag.greetingSi,
                    spokenText: ag.greetingSi,
                    duration: 2.6,
                  });
                }
              }}
              title={`${ag.nameSi} (${ag.name}) තෝරන්න`}
              style={{
                padding: '5px 4px',
                borderRadius: '12px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1px',
                transition: 'all 0.18s ease',
                background: isSelected
                  ? isLight
                    ? `${ag.accentColor}18`
                    : `${ag.accentColor}2E`
                  : isLight
                  ? '#F8FAFC'
                  : 'rgba(30, 41, 59, 0.65)',
                border: isSelected
                  ? `1.8px solid ${ag.accentColor}`
                  : isLight
                  ? '1px solid #E2E8F0'
                  : '1px solid rgba(255, 255, 255, 0.08)',
                boxShadow: isSelected ? `0 3px 10px ${ag.accentColor}28` : 'none',
              }}
            >
              <span style={{ fontSize: '1.05rem', lineHeight: 1.1 }}>{ag.emoji}</span>
              <span
                style={{
                  fontSize: '0.64rem',
                  fontWeight: 800,
                  color: isSelected
                    ? isLight
                      ? '#0F172A'
                      : '#FFFFFF'
                    : isLight
                    ? '#475569'
                    : '#94A3B8',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {ag.nameSi}
              </span>
            </button>
          );
        })}
      </div>

      {/* 3D Agent Avatar Container - Interactive Tap to Reveal Hints */}
      <div
        role="button"
        tabIndex={0}
        onClick={handleAvatarClick}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleAvatarClick();
          }
        }}
        className={`group relative select-none transition-transform duration-200 ${
          !isHintsExpanded ? 'cursor-pointer hover:scale-[1.01] active:scale-[0.98]' : ''
        }`}
        style={{
          width: '100%',
          height: '245px',
          minHeight: '235px',
          position: 'relative',
          borderRadius: '18px',
          background: isLight
            ? 'radial-gradient(circle at 50% 58%, rgba(60, 130, 180, 0.16) 0%, rgba(233, 243, 255, 0.65) 52%, rgba(255, 255, 255, 0) 80%)'
            : 'radial-gradient(circle at 50% 60%, rgba(56, 189, 248, 0.08) 0%, rgba(15, 23, 42, 0) 70%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
        title={!isHintsExpanded ? 'හෝඩුවාවන් බලන්න MathBot ඔබන්න' : 'MathBot'}
      >
        <AgentAvatar
          agentId={targetAgentId}
          showSpeechBubble={true}
          interactive={interactive}
        />

        {/* Minimal kid-friendly prompt pill when collapsed */}
        {!isHintsExpanded && (
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-white/95 text-mq-primary border border-mq-primary/30 shadow-md backdrop-blur-xs animate-bounce">
              <span>💡</span>
              <span>හෝඩුවාවන් බලන්න මාව ඔබන්න</span>
            </span>
          </div>
        )}
      </div>

      {/* Progressive Hint Board (Levels 1 to 4) - Shown when expanded */}
      {isHintsExpanded && (
        <div className="w-full space-y-2 animate-fade-in">
          <HintBoard
            hints={hints}
            onHintRequest={onHintRequest}
            disabled={disabled}
            theme={theme}
          />
          <button
            type="button"
            onClick={handleCollapseHints}
            className="w-full py-1.5 px-3 text-xs font-bold text-mq-text-muted hover:text-mq-primary hover:bg-mq-surface-soft/80 border border-transparent hover:border-mq-border/50 transition-all flex items-center justify-center gap-1.5 cursor-pointer rounded-xl"
            title="හෝඩුවාවන් සඟවන්න (Hide hints)"
          >
            <span className="text-[10px]">▲</span>
            <span>හෝඩුවාවන් සඟවන්න</span>
          </button>
        </div>
      )}
    </aside>
  );
};

export default PedagogicalCompanion;
