import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  CURRICULUM,
  MODULES,
  buildSessionDiagnosticReport,
  canAutoAdvance,
  createEmptyLedger,
  createRunnerState,
  getActiveCheckpoint,
  getChallengeById,
  getCurrentSnapshot,
  recordCheckpointAttempt,
  scrubToStep,
  stepForward,
  submitPrediction,
  submitWhyCheck,
  switchRunnerMode,
  type AttemptLedger,
  type Challenge,
  type Checkpoint,
  type ConfidenceLevel,
  type RunnerMode,
  type RunnerState,
  type RuntimeSnapshot,
  type SessionDiagnosticReport,
} from '@dryrun/engine';
import { buildSampleLedger } from './sampleReport';

export type AppView = 'entry' | 'lab' | 'summary' | 'report';

const STORAGE_KEY = 'dryrun.session.v1';
const SCHEMA_VERSION = 1;
const DEFAULT_CHALLENGE_ID = CURRICULUM[0]?.id ?? 'rec-diag';

interface PersistedSession {
  schemaVersion: number;
  activeView: AppView;
  activeChallengeId: string;
  runnerStates: Record<string, RunnerState>;
  ledger: AttemptLedger;
  elapsedMsByChallenge: Record<string, number>;
}

function createInitialSession(): PersistedSession {
  const runnerStates: Record<string, RunnerState> = {};
  const elapsedMsByChallenge: Record<string, number> = {};
  for (const ch of CURRICULUM) {
    runnerStates[ch.id] = createRunnerState(ch, 'challenge');
    elapsedMsByChallenge[ch.id] = 0;
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    activeView: 'entry',
    activeChallengeId: DEFAULT_CHALLENGE_ID,
    runnerStates,
    ledger: createEmptyLedger(),
    elapsedMsByChallenge,
  };
}

function parseHashView(): AppView | null {
  if (typeof window === 'undefined') return null;
  const h = window.location.hash.replace('#', '');
  if (h === 'entry' || h === 'lab' || h === 'summary' || h === 'report') {
    return h;
  }
  return null;
}

function isValidRunnerState(ch: Challenge, raw: unknown): raw is RunnerState {
  if (!raw || typeof raw !== 'object') return false;
  const rs = raw as Partial<RunnerState>;
  if (rs.challengeId !== ch.id) return false;
  if (rs.mode !== 'challenge') return false;

  if (
    typeof rs.unlockedMaxStepIndex !== 'number' ||
    !Number.isInteger(rs.unlockedMaxStepIndex) ||
    rs.unlockedMaxStepIndex < 0 ||
    rs.unlockedMaxStepIndex >= ch.steps.length
  ) {
    return false;
  }
  if (
    typeof rs.viewingStepIndex !== 'number' ||
    !Number.isInteger(rs.viewingStepIndex) ||
    rs.viewingStepIndex < 0 ||
    rs.viewingStepIndex > rs.unlockedMaxStepIndex
  ) {
    return false;
  }
  if (
    rs.phase !== 'stepping' &&
    rs.phase !== 'awaiting-prediction' &&
    rs.phase !== 'awaiting-why-check' &&
    rs.phase !== 'completed'
  ) {
    return false;
  }
  if (!rs.resolutions || typeof rs.resolutions !== 'object') return false;
  return true;
}

function hydrateSession(): PersistedSession {
  const fallback = createInitialSession();
  const hashView = parseHashView();

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const safeHash = hashView === 'summary' ? 'entry' : hashView;
      return safeHash ? { ...fallback, activeView: safeHash } : fallback;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedSession>;
    if (!parsed || parsed.schemaVersion !== SCHEMA_VERSION) {
      const safeHash = hashView === 'summary' ? 'entry' : hashView;
      return safeHash ? { ...fallback, activeView: safeHash } : fallback;
    }

    const activeChallengeId =
      typeof parsed.activeChallengeId === 'string' && getChallengeById(parsed.activeChallengeId)
        ? parsed.activeChallengeId
        : DEFAULT_CHALLENGE_ID;

    const storedView = parsed.activeView;
    let activeView: AppView =
      hashView ??
      (storedView === 'entry' ||
      storedView === 'lab' ||
      storedView === 'summary' ||
      storedView === 'report'
        ? storedView
        : 'entry');

    const runnerStates: Record<string, RunnerState> = {};
    const elapsedMsByChallenge: Record<string, number> = {};
    for (const ch of CURRICULUM) {
      const candidate = parsed.runnerStates?.[ch.id];
      runnerStates[ch.id] = isValidRunnerState(ch, candidate)
        ? {
            ...candidate,
            lastResolvedCheckpointId: candidate.lastResolvedCheckpointId ?? null,
          }
        : createRunnerState(ch, 'challenge');

      const ms = parsed.elapsedMsByChallenge?.[ch.id];
      elapsedMsByChallenge[ch.id] =
        typeof ms === 'number' && Number.isFinite(ms) && ms >= 0 ? ms : 0;
    }

    const ledgerValid =
      parsed.ledger &&
      typeof parsed.ledger === 'object' &&
      parsed.ledger.firstAttempts &&
      typeof parsed.ledger.firstAttempts === 'object' &&
      parsed.ledger.latestAttempts &&
      typeof parsed.ledger.latestAttempts === 'object' &&
      typeof parsed.ledger.totalSubmissions === 'number';

    const resolvedLedger = ledgerValid ? parsed.ledger! : createEmptyLedger();

    // Prevent landing on an empty #summary screen if the active challenge is not completed
    if (activeView === 'summary' && runnerStates[activeChallengeId]?.phase !== 'completed') {
      const hasAnyProgress =
        Object.keys(resolvedLedger.firstAttempts).length > 0 ||
        (runnerStates[activeChallengeId]?.viewingStepIndex ?? 0) > 0;
      activeView = hasAnyProgress ? 'lab' : 'entry';
    }

    return {
      schemaVersion: SCHEMA_VERSION,
      activeView,
      activeChallengeId,
      runnerStates,
      ledger: resolvedLedger,
      elapsedMsByChallenge,
    };
  } catch {
    return fallback;
  }
}

export interface SessionContextValue {
  modules: typeof MODULES;
  curriculum: Challenge[];
  activeView: AppView;
  activeChallenge: Challenge;
  runnerState: RunnerState;
  challengeRunnerState: RunnerState;
  runnerStates: Record<string, RunnerState>;
  currentSnapshot: RuntimeSnapshot;
  activeCheckpoint: Checkpoint | null;
  lastResolvedCheckpoint: Checkpoint | null;
  isAutoPlaying: boolean;
  ledger: AttemptLedger;
  report: SessionDiagnosticReport;
  sampleReport: SessionDiagnosticReport;
  isSamplePreview: boolean;
  elapsedSeconds: number;
  lastWhyError: boolean;
  navigateTo: (view: AppView) => void;
  startQuickChallenge: () => void;
  openChallenge: (challengeId: string, mode?: RunnerMode) => void;
  retestChallenge: (challengeId: string) => void;
  openSampleReport: () => void;
  exitSampleReport: () => void;
  step: () => void;
  scrub: (stepIndex: number) => void;
  toggleAutoPlay: () => void;
  resetCurrentChallenge: () => void;
  setMode: (mode: RunnerMode) => void;
  commitPrediction: (optionId: string, confidence: ConfidenceLevel) => void;
  commitWhyCheck: (choiceId: string) => void;
  resetAllSession: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<PersistedSession>(() => hydrateSession());
  const [activeModeByChallenge, setActiveModeByChallenge] = useState<Record<string, RunnerMode>>({});
  const [perturbStates, setPerturbStates] = useState<Record<string, RunnerState>>({});
  const [isAutoPlaying, setIsAutoPlaying] = useState(() => {
    const hydrated = hydrateSession();
    return hydrated.activeView === 'lab';
  });
  const [isSamplePreview, setIsSamplePreview] = useState(false);
  const [lastWhyError, setLastWhyError] = useState(false);

  // Sync persistence (always preserves real challenge-mode RunnerStates)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors
    }
  }, [session]);

  useEffect(() => {
    const targetHash = `#${session.activeView}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
  }, [session.activeView]);

  useEffect(() => {
    const onHashChange = () => {
      const h = parseHashView();
      if (h) {
        setSession((prev) => {
          const safeView: AppView =
            h === 'summary' &&
            prev.runnerStates[prev.activeChallengeId]?.phase !== 'completed'
              ? 'lab'
              : h;
          return prev.activeView === safeView ? prev : { ...prev, activeView: safeView };
        });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const activeChallenge = useMemo(
    () => getChallengeById(session.activeChallengeId) ?? CURRICULUM[0]!,
    [session.activeChallengeId]
  );

  const challengeRunnerState = useMemo(
    () => session.runnerStates[activeChallenge.id] ?? createRunnerState(activeChallenge, 'challenge'),
    [session.runnerStates, activeChallenge]
  );

  const activeMode: RunnerMode =
    activeModeByChallenge[activeChallenge.id] === 'perturb' && activeChallenge.perturbVariant
      ? 'perturb'
      : 'challenge';

  const runnerState = useMemo(() => {
    if (activeMode === 'perturb' && activeChallenge.perturbVariant) {
      return perturbStates[activeChallenge.id] ?? switchRunnerMode(activeChallenge, 'perturb');
    }
    return challengeRunnerState;
  }, [activeMode, activeChallenge, perturbStates, challengeRunnerState]);

  const currentSnapshot = useMemo(
    () => getCurrentSnapshot(activeChallenge, runnerState),
    [activeChallenge, runnerState]
  );

  const activeCheckpoint = useMemo(
    () => getActiveCheckpoint(activeChallenge, runnerState),
    [activeChallenge, runnerState]
  );

  const lastResolvedCheckpoint = useMemo(() => {
    if (!runnerState.lastResolvedCheckpointId) return null;
    return (
      activeChallenge.checkpoints.find((cp) => cp.id === runnerState.lastResolvedCheckpointId) ??
      null
    );
  }, [activeChallenge, runnerState.lastResolvedCheckpointId]);

  const report = useMemo(
    () => buildSessionDiagnosticReport(session.ledger, CURRICULUM),
    [session.ledger]
  );

  const sampleReport = useMemo(
    () => buildSessionDiagnosticReport(buildSampleLedger(), CURRICULUM),
    []
  );

  const elapsedSeconds = Math.max(
    1,
    Math.round((session.elapsedMsByChallenge[activeChallenge.id] ?? 0) / 1000)
  );

  // Authentic elapsed timer while actively working in challenge mode in Lab
  useEffect(() => {
    if (
      session.activeView !== 'lab' ||
      activeMode !== 'challenge' ||
      challengeRunnerState.phase === 'completed'
    ) {
      return;
    }

    const interval = window.setInterval(() => {
      setSession((prev) => ({
        ...prev,
        elapsedMsByChallenge: {
          ...prev.elapsedMsByChallenge,
          [activeChallenge.id]: (prev.elapsedMsByChallenge[activeChallenge.id] ?? 0) + 1000,
        },
      }));
    }, 1000);

    return () => window.clearInterval(interval);
  }, [session.activeView, activeChallenge.id, activeMode, challengeRunnerState.phase]);

  // StrictMode-safe auto-step effect
  useEffect(() => {
    if (session.activeView !== 'lab') return;

    const canReplayOrAdvance =
      canAutoAdvance(runnerState) ||
      runnerState.viewingStepIndex < runnerState.unlockedMaxStepIndex;

    if (!isAutoPlaying || !canReplayOrAdvance) {
      if (isAutoPlaying && !canReplayOrAdvance) {
        setIsAutoPlaying(false);
      }
      return;
    }

    const timer = window.setTimeout(() => {
      if (activeMode === 'perturb') {
        setPerturbStates((prev) => {
          const current =
            prev[activeChallenge.id] ?? switchRunnerMode(activeChallenge, 'perturb');
          const next = stepForward(activeChallenge, current);
          return { ...prev, [activeChallenge.id]: next };
        });
      } else {
        setSession((prev) => {
          const ch = getChallengeById(prev.activeChallengeId) ?? CURRICULUM[0]!;
          const current = prev.runnerStates[ch.id] ?? createRunnerState(ch, 'challenge');
          const next = stepForward(ch, current);
          return {
            ...prev,
            runnerStates: {
              ...prev.runnerStates,
              [ch.id]: next,
            },
          };
        });
      }
    }, 520);

    return () => window.clearTimeout(timer);
  }, [
    session.activeView,
    isAutoPlaying,
    activeChallenge,
    activeMode,
    runnerState.phase,
    runnerState.viewingStepIndex,
    runnerState.unlockedMaxStepIndex,
  ]);

  const navigateTo = useCallback(
    (view: AppView) => {
      if (view !== 'report') {
        setIsSamplePreview(false);
      }
      if (view !== 'lab') {
        setIsAutoPlaying(false);
      }
      if (view === 'summary') {
        setActiveModeByChallenge((prev) => ({
          ...prev,
          [activeChallenge.id]: 'challenge',
        }));
      }
      setSession((prev) => ({ ...prev, activeView: view }));
    },
    [activeChallenge.id]
  );

  const openChallenge = useCallback(
    (challengeId: string, mode: RunnerMode = 'challenge') => {
      const ch = getChallengeById(challengeId);
      if (!ch) return;
      setIsSamplePreview(false);
      setLastWhyError(false);

      if (mode === 'perturb' && ch.perturbVariant) {
        setActiveModeByChallenge((prev) => ({ ...prev, [ch.id]: 'perturb' }));
        setPerturbStates((prev) => ({
          ...prev,
          [ch.id]: switchRunnerMode(ch, 'perturb'),
        }));
        setIsAutoPlaying(true);
        setSession((prev) => ({
          ...prev,
          activeView: 'lab',
          activeChallengeId: ch.id,
        }));
        return;
      }

      setActiveModeByChallenge((prev) => ({ ...prev, [ch.id]: 'challenge' }));
      setSession((prev) => {
        const existing = prev.runnerStates[ch.id] ?? createRunnerState(ch, 'challenge');
        const shouldAuto =
          existing.phase === 'stepping' ||
          existing.viewingStepIndex < existing.unlockedMaxStepIndex;
        setIsAutoPlaying(shouldAuto);
        return {
          ...prev,
          activeView: 'lab',
          activeChallengeId: ch.id,
        };
      });
    },
    []
  );

  const retestChallenge = useCallback((challengeId: string) => {
    const ch = getChallengeById(challengeId);
    if (!ch) return;
    setIsSamplePreview(false);
    setLastWhyError(false);
    setActiveModeByChallenge((prev) => ({ ...prev, [ch.id]: 'challenge' }));
    setIsAutoPlaying(true);
    setSession((prev) => ({
      ...prev,
      activeView: 'lab',
      activeChallengeId: ch.id,
      runnerStates: {
        ...prev.runnerStates,
        [ch.id]: createRunnerState(ch, 'challenge'),
      },
      elapsedMsByChallenge: {
        ...prev.elapsedMsByChallenge,
        [ch.id]: 0,
      },
    }));
  }, []);

  const startQuickChallenge = useCallback(() => {
    const firstPending = CURRICULUM.find(
      (ch) => (session.runnerStates[ch.id]?.phase ?? 'stepping') !== 'completed'
    );
    openChallenge(firstPending?.id ?? DEFAULT_CHALLENGE_ID, 'challenge');
  }, [openChallenge, session.runnerStates]);

  const openSampleReport = useCallback(() => {
    setIsAutoPlaying(false);
    setIsSamplePreview(true);
    setSession((prev) => ({ ...prev, activeView: 'report' }));
  }, []);

  const exitSampleReport = useCallback(() => {
    setIsSamplePreview(false);
  }, []);

  const step = useCallback(() => {
    setIsAutoPlaying(false);
    if (activeMode === 'perturb') {
      setPerturbStates((prev) => {
        const current =
          prev[activeChallenge.id] ?? switchRunnerMode(activeChallenge, 'perturb');
        const next = stepForward(activeChallenge, current);
        return next === current ? prev : { ...prev, [activeChallenge.id]: next };
      });
      return;
    }

    setSession((prev) => {
      const ch = getChallengeById(prev.activeChallengeId) ?? CURRICULUM[0]!;
      const current = prev.runnerStates[ch.id] ?? createRunnerState(ch, 'challenge');
      const next = stepForward(ch, current);
      if (next === current) return prev;
      return {
        ...prev,
        runnerStates: {
          ...prev.runnerStates,
          [ch.id]: next,
        },
      };
    });
  }, [activeMode, activeChallenge]);

  const scrub = useCallback(
    (stepIndex: number) => {
      setIsAutoPlaying(false);
      if (activeMode === 'perturb') {
        setPerturbStates((prev) => {
          const current =
            prev[activeChallenge.id] ?? switchRunnerMode(activeChallenge, 'perturb');
          const next = scrubToStep(activeChallenge, current, stepIndex);
          return next === current ? prev : { ...prev, [activeChallenge.id]: next };
        });
        return;
      }

      setSession((prev) => {
        const ch = getChallengeById(prev.activeChallengeId) ?? CURRICULUM[0]!;
        const current = prev.runnerStates[ch.id] ?? createRunnerState(ch, 'challenge');
        const next = scrubToStep(ch, current, stepIndex);
        if (next === current) return prev;
        return {
          ...prev,
          runnerStates: {
            ...prev.runnerStates,
            [ch.id]: next,
          },
        };
      });
    },
    [activeMode, activeChallenge]
  );

  const toggleAutoPlay = useCallback(() => {
    setIsAutoPlaying((prev) => !prev);
  }, []);

  const resetCurrentChallenge = useCallback(() => {
    setLastWhyError(false);
    setActiveModeByChallenge((prev) => ({ ...prev, [activeChallenge.id]: 'challenge' }));
    setIsAutoPlaying(true);
    setSession((prev) => {
      const ch = getChallengeById(prev.activeChallengeId) ?? CURRICULUM[0]!;
      return {
        ...prev,
        runnerStates: {
          ...prev.runnerStates,
          [ch.id]: createRunnerState(ch, 'challenge'),
        },
        elapsedMsByChallenge: {
          ...prev.elapsedMsByChallenge,
          [ch.id]: 0,
        },
      };
    });
  }, [activeChallenge.id]);

  const setMode = useCallback(
    (mode: RunnerMode) => {
      setLastWhyError(false);
      if (mode === 'perturb') {
        if (!activeChallenge.perturbVariant) return;
        setActiveModeByChallenge((prev) => ({ ...prev, [activeChallenge.id]: 'perturb' }));
        setPerturbStates((prev) => ({
          ...prev,
          [activeChallenge.id]: switchRunnerMode(activeChallenge, 'perturb'),
        }));
        setIsAutoPlaying(true);
        setSession((prev) => ({ ...prev, activeView: 'lab' }));
        return;
      }

      setActiveModeByChallenge((prev) => ({ ...prev, [activeChallenge.id]: 'challenge' }));
      const shouldAuto =
        challengeRunnerState.phase === 'stepping' ||
        challengeRunnerState.viewingStepIndex < challengeRunnerState.unlockedMaxStepIndex;
      setIsAutoPlaying(shouldAuto);
      setSession((prev) => ({ ...prev, activeView: 'lab' }));
    },
    [activeChallenge, challengeRunnerState.phase, challengeRunnerState.viewingStepIndex, challengeRunnerState.unlockedMaxStepIndex]
  );

  const commitPrediction = useCallback((optionId: string, confidence: ConfidenceLevel) => {
    setIsAutoPlaying(false);
    setLastWhyError(false);
    setSession((prev) => {
      const ch = getChallengeById(prev.activeChallengeId) ?? CURRICULUM[0]!;
      const current = prev.runnerStates[ch.id] ?? createRunnerState(ch, 'challenge');
      const cp = getActiveCheckpoint(ch, current);
      if (!cp) return prev;

      const nextState = submitPrediction(ch, current, optionId, confidence);
      const resolution = nextState.resolutions[cp.id];
      if (!resolution) return prev;

      const nextLedger = recordCheckpointAttempt(prev.ledger, {
        challengeId: ch.id,
        conceptId: ch.conceptId,
        role: ch.role,
        pairId: ch.pairId,
        checkpointId: cp.id,
        selectedOptionId: optionId,
        confidence,
        isCorrect: resolution.isCorrect,
        misconceptionId: resolution.misconceptionId,
      });

      if (nextState.phase === 'stepping') {
        setIsAutoPlaying(true);
      }

      return {
        ...prev,
        runnerStates: {
          ...prev.runnerStates,
          [ch.id]: nextState,
        },
        ledger: nextLedger,
      };
    });
  }, []);

  const commitWhyCheck = useCallback((choiceId: string) => {
    setSession((prev) => {
      const ch = getChallengeById(prev.activeChallengeId) ?? CURRICULUM[0]!;
      const current = prev.runnerStates[ch.id] ?? createRunnerState(ch, 'challenge');
      const { state: nextState, choiceCorrect } = submitWhyCheck(ch, current, choiceId);
      setLastWhyError(!choiceCorrect);
      if (choiceCorrect && nextState.phase === 'stepping') {
        setIsAutoPlaying(true);
      }
      return {
        ...prev,
        runnerStates: {
          ...prev.runnerStates,
          [ch.id]: nextState,
        },
      };
    });
  }, []);

  const resetAllSession = useCallback(() => {
    setIsAutoPlaying(false);
    setIsSamplePreview(false);
    setLastWhyError(false);
    setActiveModeByChallenge({});
    setPerturbStates({});
    const fresh = createInitialSession();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors
    }
    setSession(fresh);
  }, []);

  const value: SessionContextValue = {
    modules: MODULES,
    curriculum: CURRICULUM,
    activeView: session.activeView,
    activeChallenge,
    runnerState,
    challengeRunnerState,
    runnerStates: session.runnerStates,
    currentSnapshot,
    activeCheckpoint,
    lastResolvedCheckpoint,
    isAutoPlaying,
    ledger: session.ledger,
    report,
    sampleReport,
    isSamplePreview,
    elapsedSeconds,
    lastWhyError,
    navigateTo,
    startQuickChallenge,
    openChallenge,
    retestChallenge,
    openSampleReport,
    exitSampleReport,
    step,
    scrub,
    toggleAutoPlay,
    resetCurrentChallenge,
    setMode,
    commitPrediction,
    commitWhyCheck,
    resetAllSession,
  };

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSessionStore(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSessionStore must be used within a SessionProvider.');
  }
  return ctx;
}
