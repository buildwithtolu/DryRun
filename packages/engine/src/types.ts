export type ConceptId = 'recursion' | 'references' | 'closures' | 'event-loop';

export type ChallengeRole = 'diagnostic' | 'transfer-probe';

export type ConfidenceLevel = 'guess' | 'unsure' | 'certain';

export type PanelId = 'stack' | 'heap' | 'closures' | 'queues' | 'console';

export type MisconceptionId =
  | 'STACK_COLLAPSE'
  | 'POST_CALL_BLINDNESS'
  | 'BASE_CASE_OVERWRITE'
  | 'COPY_ON_ASSIGN'
  | 'REASSIGN_MUTATES_ORIGIN'
  | 'SHALLOW_CLONE_ILLUSION'
  | 'DEFINITION_SNAPSHOT'
  | 'SHARED_LOOP_BINDING'
  | 'ISOLATED_COUNTER_CONFUSION'
  | 'SYNC_OVER_ASYNC'
  | 'ZERO_DELAY_IMMEDIATE'
  | 'MACRO_BEFORE_MICRO';

export interface MisconceptionMeta {
  id: MisconceptionId;
  conceptId: ConceptId;
  title: string;
  shortTag: string;
  brokenBelief: string;
  runtimeRule: string;
  evidenceSource: string;
}

export type ValueRef =
  | { kind: 'primitive'; display: string }
  | { kind: 'heap-ref'; heapId: string; addressTag: string }
  | { kind: 'function-ref'; label: string; closureEnvId?: string };

export interface StackFrame {
  id: string;
  name: string;
  status: 'active' | 'suspended' | 'returning';
  origin?: 'call-stack' | 'microtask' | 'macrotask';
  locals: Record<string, ValueRef>;
  pendingAfterReturn?: string;
  returnValue?: string;
}

export interface HeapObject {
  id: string;
  addressTag: string;
  label: string;
  entries: Record<string, ValueRef>;
  mutatedOnStep?: boolean;
}

export interface ClosureEnv {
  id: string;
  label: string;
  bindings: Record<string, string>;
  shared?: boolean;
}

export interface QueueTask {
  id: string;
  label: string;
  sourceLine: number;
}

export interface RuntimeSnapshot {
  stepIndex: number;
  line: number;
  annotation: string;
  callStack: StackFrame[];
  heap: HeapObject[];
  closureEnvs: ClosureEnv[];
  microtaskQueue: QueueTask[];
  macrotaskQueue: QueueTask[];
  consoleOutput: string[];
}

export type GhostDelta =
  | { kind: 'console-next'; predictedOutput: string[] }
  | { kind: 'heap-field'; heapId: string; field: string; predictedDisplay: string }
  | { kind: 'stack-next'; predictedTopFrame: string | 'STACK_EMPTY' }
  | {
      kind: 'queue-next';
      predictedSource: 'call-stack' | 'microtask' | 'macrotask';
      predictedLabel: string;
    }
  | { kind: 'closure-binding'; envId: string; binding: string; predictedDisplay: string }
  | { kind: 'return-value'; frameName: string; predictedReturn: string };

export interface GhostComparison {
  focusPanel: PanelId;
  deltaKind: GhostDelta['kind'];
  targetLabel: string;
  predictedDisplay: string;
  actualDisplay: string;
  matched: boolean;
}

export interface PredictionOption {
  id: string;
  label: string;
  ghostDelta: GhostDelta;
  isCorrect: boolean;
  misconceptionId?: MisconceptionId;
  divergenceSummary: string;
}

export interface WhyCheckChoice {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface WhyCheck {
  question: string;
  choices: WhyCheckChoice[];
}

export interface Checkpoint {
  id: string;
  gateBeforeStepIndex: number;
  prompt: string;
  focusPanel: PanelId;
  options: PredictionOption[];
  consolidationNote: string;
  whyCheck: WhyCheck;
}

export interface PerturbVariant {
  label: string;
  code: string;
  expectedFinalConsole: string[];
  verificationProbes?: Record<string, unknown>;
  steps: RuntimeSnapshot[];
  takeaway: string;
}

export interface Challenge {
  id: string;
  conceptId: ConceptId;
  role: ChallengeRole;
  pairId: string;
  title: string;
  subtitle: string;
  code: string;
  expectedFinalConsole: string[];
  verificationProbes?: Record<string, unknown>;
  visiblePanels: PanelId[];
  steps: RuntimeSnapshot[];
  checkpoints: Checkpoint[];
  perturbVariant?: PerturbVariant;
}

export type RunnerMode = 'challenge' | 'perturb';

export type RunnerPhase =
  | 'stepping'
  | 'awaiting-prediction'
  | 'awaiting-why-check'
  | 'completed';

export interface CheckpointResolution {
  checkpointId: string;
  selectedOptionId: string;
  confidence: ConfidenceLevel;
  isCorrect: boolean;
  illusionAlert: boolean;
  luckyGuessNote?: string;
  misconceptionId?: MisconceptionId;
  divergenceSummary: string;
  ghostComparison: GhostComparison;
  whyCheckPassed: boolean;
  wrongWhyAttempts: number;
}

export interface RunnerState {
  challengeId: string;
  mode: RunnerMode;
  phase: RunnerPhase;
  viewingStepIndex: number;
  unlockedMaxStepIndex: number;
  activeCheckpointId: string | null;
  lastResolvedCheckpointId: string | null;
  resolutions: Record<string, CheckpointResolution>;
}

export type MasteryQuadrant =
  | 'verified-mastery'
  | 'fragile-guess'
  | 'illusion-of-competence'
  | 'conscious-gap';

export type CalibrationBias = 'well-calibrated' | 'overconfident' | 'underconfident';

export type MisconceptionRepairStatus =
  | 'repaired-on-transfer'
  | 'still-active'
  | 'awaiting-transfer';

export interface CheckpointAttemptRecord {
  challengeId: string;
  conceptId: ConceptId;
  role: ChallengeRole;
  pairId: string;
  checkpointId: string;
  selectedOptionId: string;
  confidence: ConfidenceLevel;
  isCorrect: boolean;
  misconceptionId?: MisconceptionId;
  quadrant: MasteryQuadrant;
  attemptNumber: number;
}

export interface AttemptLedger {
  firstAttempts: Record<string, CheckpointAttemptRecord>;
  latestAttempts: Record<string, CheckpointAttemptRecord>;
  totalSubmissions: number;
}

export interface MisconceptionReportItem {
  misconceptionId: MisconceptionId;
  meta: MisconceptionMeta;
  triggeredInChallengeIds: string[];
  highConfidenceTriggerCount: number;
  status: MisconceptionRepairStatus;
}

export interface ConceptDiagnosticSummary {
  conceptId: ConceptId;
  diagnosticAnswered: number;
  diagnosticCorrect: number;
  diagnosticAccuracyPct: number | null;
  transferAnswered: number;
  transferCorrect: number;
  transferAccuracyPct: number | null;
  transferGainPct: number | null;
  illusionCount: number;
}

export interface SessionDiagnosticReport {
  totalFirstAttempts: number;
  accuracy: {
    overallPct: number;
    correctCount: number;
    diagnosticPct: number | null;
    transferPct: number | null;
    transferGainPct: number | null;
  };
  illusionOfCompetence: {
    count: number;
    ratePct: number;
    checkpointKeys: string[];
  };
  calibration: {
    score: number;
    rawBrier: number;
    meanSignedBias: number;
    bias: CalibrationBias;
    interpretation: string;
  };
  quadrants: Record<MasteryQuadrant, number>;
  misconceptions: MisconceptionReportItem[];
  byConcept: Record<ConceptId, ConceptDiagnosticSummary>;
  retryImprovementCount: number;
}
