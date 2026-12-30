# Constrained Pedagogical Finite State Machine (FSM) — Formal Rule Catalogue

**Research Project:** MathQuest – Adaptive Sinhala Mathematics Game for ADHD-Related Learning Support  
**Component:** Intelligent Pedagogical Agent & Adaptive Student Progress Engine (Component 4)  
**Author:** Yashas S.P.R (`IT23185470`) | **Project ID:** `J26-IT-321` | **Institution:** SLIIT  

---

## 1. Formal FSM Specification

The Pedagogical Decision Engine is formulated as a priority-ordered, cooldown-constrained deterministic Finite State Machine (FSM) coupled with an Expected Mastery Gain (EMG) difficulty selector:

$$\mathcal{M} = (S, \Sigma, \mathcal{R}, \delta, s_0, \tau_{\text{cool}})$$

- **$S$ (Finite State Set):** 8 discrete pedagogical states representing the active tutoring posture (`OBSERVING`, `IMPULSE_BRAKING`, `FRUSTRATION_REGULATION`, `DISTRACTED_RE_ENGAGE`, `ATTENTION_REDIRECT`, `REVISION_DUE`, `HINT_SCAFFOLDING`, `MASTERY_REINFORCEMENT`).
- **$\Sigma$ (Input Context Vector):** Continuous and discrete signals fused from gameplay telemetry, Component 3 behavioural signals, and AD-BKT posteriors:
  $$\mathbf{x}_t = \langle P(L_t), R(\Delta t), S_t, I_{\text{att}}, I_{\text{frust}}, c_{\text{cam}}, e_{\text{seq}}, c_{\text{seq}}, h_{\max}, \text{RT}_t, t_{\text{idle}}, \text{isImpulsive}, \text{isAttentionSlip} \rangle$$
- **$\mathcal{R} = \langle r_1, r_2, \dots, r_{12} \rangle$ (Ordered Rule List):** Strictly ordered rules where rule $r_i$ takes precedence over $r_j$ for all $i < j$.
- **$\delta: S \times \Sigma \to S \times \mathcal{A}$ (Transition & Action Function):** Selects the highest-priority rule $r_k$ whose guard predicate $\phi_k(\mathbf{x}_t)$ evaluates to `true`, transitions to target state $s'$, and emits multimodal agent intervention $a \in \mathcal{A}$ (3D animation, visual hint level, spoken/text prompt, and next-item difficulty).
- **$s_0 = \text{OBSERVING}$:** Non-intrusive initial state.
- **$\tau_{\text{cool}} = 12,000\text{ ms}$:** Passive anti-nagging cooldown window preventing repetitive animations during sustained idle periods.

---

## 2. State Transition Architecture

```mermaid
stateDiagram-v2
    [*] --> OBSERVING

    OBSERVING --> IMPULSE_BRAKING : P1: RT < 1.5s & Wrong (isImpulsive)
    OBSERVING --> FRUSTRATION_REGULATION : P2: Frustrated / >=3 Errors (I_frust >= 0.60)
    OBSERVING --> DISTRACTED_RE_ENGAGE : P3: Cam Attention <= 0.45 OR AD-BKT Slip
    OBSERVING --> REVISION_DUE : P4: Retention R(t) < 0.70
    OBSERVING --> MASTERY_REINFORCEMENT : P5: P(L) >= 0.85 & Streak >= 2
    OBSERVING --> ATTENTION_REDIRECT : P9: Idle >= 15s OR I_att >= 0.65
    OBSERVING --> HINT_SCAFFOLDING : P10/P11: >=2 Errors (Progressive Hints L1->L4)

    IMPULSE_BRAKING --> OBSERVING : Next deliberate attempt
    FRUSTRATION_REGULATION --> HINT_SCAFFOLDING : Calm prompt + Visual support
    FRUSTRATION_REGULATION --> OBSERVING : Correct solve
    DISTRACTED_RE_ENGAGE --> OBSERVING : Focus restored (Mastery protected)
    ATTENTION_REDIRECT --> OBSERVING : Learner resumes interaction
    REVISION_DUE --> OBSERVING : Warm-up review completed
    HINT_SCAFFOLDING --> OBSERVING : Correct solve (P6/P7 Praise)
    MASTERY_REINFORCEMENT --> OBSERVING : Advance ZPD Difficulty
```

---

## 3. Formal FSM State Definitions (8 States)

| # | FSM State Code | Category | Detected ADHD / Cognitive Condition | Pedagogical Goal & Agent Posture |
|:---:|---|---|---|---|
| **S1** | `OBSERVING` | Baseline / Monitoring | Focused flow, autonomous work, or single high-mastery slip | Stay visually calm (`idle`) to avoid distracting the child; praise independent or hint-assisted success when achieved. |
| **S2** | `IMPULSE_BRAKING` | Behavioral Inhibition | Fast-fire impulsive guessing ($\text{RT} < 1.5\text{ s}$ with error) | Halt rapid clicking before revealing full hints so guessing is not rewarded. |
| **S3** | `FRUSTRATION_REGULATION` | Affective Co-Regulation | Acute emotional overload ($\ge 3$ errors with high frustration) | De-escalate distress with warm encouragement before pushing academic steps. |
| **S4** | `DISTRACTED_RE_ENGAGE` | Multimodal Attention | Gaze drift ($\le 45\%$) or AD-BKT attention slip ($I_{\text{att}} \ge 0.55$) | Wave gently to regain focus and reassure the child that their score is shielded. |
| **S5** | `ATTENTION_REDIRECT` | Telemetry Attention | Prolonged inactivity ($t_{\text{idle}} \ge 15\text{ s}$) | Issue a friendly, cooldown-throttled prompt and Level 1 orienting cue. |
| **S6** | `REVISION_DUE` | Spaced Memory | Ebbinghaus memory retention drop ($R(\Delta t) < 0.70$) | Trigger a low-stress warm-up revision item (`EASY_SCAFFOLD`) to rebuild stability $S_t$. |
| **S7** | `HINT_SCAFFOLDING` | Cognitive Scaffolding | Genuine conceptual struggle ($\ge 2$ consecutive errors) | Auto-open progressive 4-tier visual hints (Focus $\to$ Numbered Dots $\to$ Steps $\to$ Guided). |
| **S8** | `MASTERY_REINFORCEMENT` | Positive Reinforcement | Concept mastery attained ($P(L_t) \ge 0.85$ and streak $\ge 2$) | Celebrate mastery milestone and advance to optimal challenge difficulty. |

---

## 4. Master FSM Rule List (Priority 1 to 12)

Rules are evaluated strictly top-to-bottom (`Priority 1` $\to$ `Priority 12`). The **first** rule whose trigger condition holds determines the transition and intervention.

| Priority | Rule ID (`Alias`) | Rule Name & Category | Formal Trigger Condition ($\phi_k$) | Target FSM State | Agent Action & 3D Animation | Visual Hint Policy | Cooldown Policy |
|:---:|---|---|---|---|:---:|---|---|
| **1** | `RULE_5`<br>(`RULE_IMPULSE_BRAKING`) | **Impulsive Guessing Inhibition**<br>*Behavioral Inhibition* | `isImpulsive == true`<br>($\text{RT}_t < 1500\text{ ms} \land Y_t = 0$) | `IMPULSE_BRAKING` | `ENCOURAGE_PAUSE`<br>(`encourage`) | **Level 1** (Brake before full hint) | Immediate (Event-driven) |
| **2** | `RULE_FRUSTRATION`<br>(`RULE_FRUSTRATION_REGULATION`) | **Affective Frustration Co-Regulation**<br>*Affective Co-Regulation* | `isFrustrated == true` $\lor$<br>(`consecutiveErrors >= 3` $\land$ $I_{\text{frust}} \ge 0.60$) | `FRUSTRATION_REGULATION` | `CALM_AND_REGULATE`<br>(`encourage`) | **Clamp L1–L4** (`max(1, h_max)`) | Immediate (Event-driven) |
| **3** | `RULE_DISTRACTED_RE_ENGAGE`<br>(`RULE_MULTIMODAL_RE_ENGAGE`) | **Multimodal Distraction Re-engagement**<br>*Multimodal Attention* | (`cameraGranted` $\land$ `camScore <= 0.45`) $\lor$<br>(`isAttentionSlip` $\land$ $I_{\text{att}} \ge 0.55$) | `DISTRACTED_RE_ENGAGE` | `RE_ENGAGE_BRAIN_BREAK`<br>(`wave`) | **Level 0** (Re-focus first; protect $P(L_t)$) | Immediate (Event-driven) |
| **4** | `RULE_REVISION_DUE`<br>(`RULE_SPACED_REVISION`) | **Spaced Memory Revision Trigger**<br>*Spaced Memory* | $P(L_t) \ge 0.75 \land$<br>(`revisionRecommended == true` $\lor$ $R(\Delta t) < 0.70$) | `REVISION_DUE` | `SCHEDULE_SPACED_REVIEW`<br>(`thinking`) | **Level 1** + `EASY_SCAFFOLD` item | Immediate (Session/Item boundary) |
| **5** | `RULE_4`<br>(`RULE_MASTERY_CELEBRATION`) | **Mastery Attainment Celebration**<br>*Positive Reinforcement* | $P(L_t) \ge 0.85 \land$<br>`consecutiveCorrect >= 2` | `MASTERY_REINFORCEMENT` | `CELEBRATE`<br>(`correctCelebrate`) | **None** (Advance difficulty) | Immediate (Event-driven) |
| **6** | `RULE_AUTONOMY_PRAISE`<br>(`RULE_INDEPENDENT_SUCCESS`) | **Autonomous Success Praise**<br>*Positive Reinforcement* | $Y_t = 1 \land$<br>`highestHintLevel == 0` | `OBSERVING` | `PRAISE_AUTONOMY`<br>(`correctCelebrate`) | **None** (Expands stability $S_{t+1}$) | Immediate (Event-driven) |
| **7** | `RULE_3`<br>(`RULE_HINT_ASSISTED_SUCCESS`) | **Hint-Assisted Success Reinforcement**<br>*Positive Reinforcement* | $Y_t = 1 \land$<br>`highestHintLevel >= 1` | `OBSERVING` | `PRAISE_EFFORT`<br>(`clap`) | **None** (Graded BKT credit) | Immediate (Event-driven) |
| **8** | `RULE_KNOWLEDGE_SLIP`<br>(`RULE_HIGH_KNOWLEDGE_SLIP`) | **Knowledge-Adaptive Slip Verification**<br>*Knowledge-Adaptive Slip* | $Y_t = 0 \land e_{\text{seq}} \ge 1 \land$<br>$P(L_t) \ge 0.65 \land h_{\max} = 0$ | `OBSERVING` | `VERIFY_ATTENTION`<br>(`thinking`) | **Level 0** (Allow self-correction first) | Immediate (Event-driven) |
| **9** | `RULE_2`<br>(`RULE_ATTENTION_REDIRECT`) | **Attentional Lapse Re-engagement**<br>*Telemetry Attention* | $t_{\text{idle}} \ge 15000\text{ ms} \lor$<br>$I_{\text{att}} \ge 0.65$ | `ATTENTION_REDIRECT` | `GENTLE_PROMPT`<br>(`wave`) | **Level 1** (Orienting Focus Cue) | **Throttled** (`12s` cooldown guard) |
| **10** | `RULE_1`<br>(`RULE_REPEATED_FAILURE_SCAFFOLDING`) | **Repeated Failure Initial Scaffolding**<br>*Cognitive Scaffolding* | `consecutiveErrors >= 2` $\land$<br>`highestHintLevel == 0` | `HINT_SCAFFOLDING` | `OFFER_ASSISTANCE`<br>(`thinking`) | **Unlock Level 1** (Auto-open HintBoard) | **Throttled** (`12s` cooldown guard) |
| **11** | `RULE_6`<br>(`RULE_PROGRESSIVE_SCAFFOLDING`) | **Progressive Scaffolding Escalation**<br>*Cognitive Scaffolding* | `consecutiveErrors >= 2` $\land$<br>$0 < h_{\max} < 4$ | `HINT_SCAFFOLDING` | `OFFER_ASSISTANCE`<br>(`thinking`) | **Escalate** $\min(4, h_{\max}+1)$ | **Throttled** (`12s` cooldown guard) |
| **12** | `RULE_DEFAULT`<br>(`RULE_DEFAULT`) | **Baseline Passive Observation**<br>*Baseline / Monitoring* | `true` (Fallback when P1–P11 are `false`) | `OBSERVING` | `IDLE_OBSERVE`<br>(`idle`) | **None** (Zero visual clutter) | Passive (No emission) |

---

## 5. Why Priority Ordering Matters for ADHD Learners (Conflict Resolution)

1. **Behavioral Brake Before Academic Hints (`P1` > `P10`):**  
   If a child rapidly clicks two wrong answers in under 1.5 seconds each (`consecutiveErrors = 2` AND `isImpulsive = true`), standard tutoring systems immediately open full hints (`P10`), inadvertently **training the child to spam-click to unlock answers**. Placing `RULE_5` at **Priority 1** intercepts impulsive clicking first and encourages a calm pause.
2. **Emotional Regulation Before Cognitive Load (`P2` > `P10/P11`):**  
   When an ADHD learner reaches 3+ consecutive failures with high frustration ($I_{\text{frust}} \ge 0.60$), pushing dense mathematical instructions worsens executive overload. **Priority 2** (`RULE_FRUSTRATION`) delivers emotional co-regulation before further cognitive demand.
3. **Attention Re-Orientation & Mastery Shielding (`P3` & `P8` > `P10`):**  
   If an error occurs while distracted (`P3`) or when AD-BKT confirms the child already knows the skill ($P(L_t) \ge 0.65$, `P8`), the agent prompts attention verification rather than force-feeding low-level hints or demoting difficulty.
4. **Anti-Nagging Cooldown Guard ($\tau_{\text{cool}} = 12\text{ s}$):**  
   Passive telemetry triggers (`P9`, `P10`, `P11`) enforce a 12-second animation/audio throttle so the 3D agent never flickers or nags a child who is quietly thinking.

---

## 6. Sub-Policy: Expected Mastery Gain (EMG) Difficulty Selector

Alongside every FSM transition, the engine computes the next question's optimal difficulty tier $d^* \in \{\text{EASY\_SCAFFOLD}, \text{OPTIMAL\_ZPD}, \text{CHALLENGE\_MASTERY}\}$ by maximizing Expected Mastery Gain around the Zone of Proximal Development ($p^* \approx 0.72$):

$$\text{EMG}(d) = 0.50\big(1 - |\hat{p}_d - 0.72|\big) + 0.35\big(4\hat{p}_d(1 - \hat{p}_d)\big) - \lambda_d(0.55 I_{\text{frust}} + 0.35 I_{\text{att}}) + \beta_{\text{rev}} + \beta_{\text{mast}}$$

| Difficulty Tier | Factor ($\lambda_d$) | Selected When | Pedagogical Role |
|---|:---:|---|---|
| `EASY_SCAFFOLD` | `0.30` | $R(\Delta t) < 0.70$ (`REVISION_DUE`), low $P(L_t)$, or high frustration/inattention | Warm-up micro-review to rebuild confidence and memory stability |
| `OPTIMAL_ZPD` | `0.60` | Moderate mastery ($0.35 \le P(L_t) < 0.80$) with focused engagement | Core learning zone maximizing information and mastery gain |
| `CHALLENGE_MASTERY` | `0.85` | High mastery ($P(L_t) \ge 0.80$) with low frustration ($I_{\text{frust}} < 0.30$) | Prevents boredom in high-ability ADHD learners |

---

## 7. Implementation & Verification Locations

- **Production FSM Engine:** `services/pedagogical-engine/decision-api/src/engine/fsmDecisionEngine.js`
- **Live Rule Inspection Endpoint:** `GET /api/telemetry/fsm/rules` (`Port 5002`)
- **Automated Unit Test Suite:** `services/pedagogical-engine/decision-api/test/test_fsm_engine.js`
