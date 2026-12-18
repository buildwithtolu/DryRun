import vm from 'node:vm';
import {
  CURRICULUM,
  MISCONCEPTIONS,
  MODULES,
  computeGhostComparison,
  type Challenge,
  type ConceptId,
  type RuntimeSnapshot,
} from '../packages/engine/src/index';

interface V8RunResult {
  consoleOutput: string[];
  probeValues: Record<string, unknown>;
}

async function runInSandboxedV8(
  code: string,
  probes: Record<string, unknown> | undefined
): Promise<V8RunResult> {
  const capturedConsole: string[] = [];
  let pendingTimers = 0;
  let allDrainedResolve: (() => void) | null = null;

  const checkDrained = () => {
    if (pendingTimers === 0 && allDrainedResolve) {
      allDrainedResolve();
      allDrainedResolve = null;
    }
  };

  const sandbox: Record<string, unknown> = {
    console: {
      log: (...args: unknown[]) => {
        capturedConsole.push(args.map((a) => String(a)).join(' '));
      },
    },
    Promise,
    structuredClone,
    setTimeout: (fn: (...args: unknown[]) => void, delay?: number, ...args: unknown[]) => {
      pendingTimers += 1;
      return globalThis.setTimeout(() => {
        try {
          fn(...args);
        } finally {
          pendingTimers -= 1;
          // Flush any microtasks queued inside the macrotask before declaring drain
          queueMicrotask(checkDrained);
        }
      }, delay ?? 0);
    },
    clearTimeout: (id: ReturnType<typeof globalThis.setTimeout>) => {
      globalThis.clearTimeout(id);
    },
  };

  const context = vm.createContext(sandbox);

  // Wrap script in IIFE? No — top-level `var` and probes like `i`, `a.score`, `first`
  // must stay accessible in context! `vm.runInContext` evaluates in script scope.
  vm.runInContext(code, context, { timeout: 1000 });

  // Wait for microtasks even if there are zero macrotasks, and wait for all macrotasks if any.
  await new Promise<void>((resolve, reject) => {
    const abortTimer = globalThis.setTimeout(() => {
      reject(new Error('V8 sandbox timed out (>1000ms) waiting for async queue drain.'));
    }, 1000);

    const done = () => {
      globalThis.clearTimeout(abortTimer);
      resolve();
    };

    if (pendingTimers === 0) {
      // Two microtask/macrotask ticks ensure async/await continuations complete
      globalThis.setTimeout(done, 0);
    } else {
      allDrainedResolve = done;
    }
  });

  const probeValues: Record<string, unknown> = {};
  if (probes) {
    for (const expr of Object.keys(probes)) {
      probeValues[expr] = vm.runInContext(expr, context, { timeout: 500 });
    }
  }

  return { consoleOutput: capturedConsole, probeValues };
}

function assertSnapshotReferences(
  label: string,
  snap: RuntimeSnapshot,
  errors: string[]
): void {
  const heapById = new Map(snap.heap.map((h) => [h.id, h]));
  const envById = new Map(snap.closureEnvs.map((e) => [e.id, e]));

  const checkValueRef = (where: string, ref: { kind: string; heapId?: string; addressTag?: string; closureEnvId?: string }) => {
    if (ref.kind === 'heap-ref') {
      const target = ref.heapId ? heapById.get(ref.heapId) : undefined;
      if (!target) {
        errors.push(`${label} step ${snap.stepIndex} (${where}): dangling heapId "${ref.heapId}".`);
      } else if (target.addressTag !== ref.addressTag) {
        errors.push(
          `${label} step ${snap.stepIndex} (${where}): addressTag mismatch "${ref.addressTag}" vs heap "${target.addressTag}".`
        );
      }
    }
    if (ref.kind === 'function-ref' && ref.closureEnvId && !envById.has(ref.closureEnvId)) {
      errors.push(
        `${label} step ${snap.stepIndex} (${where}): dangling closureEnvId "${ref.closureEnvId}".`
      );
    }
  };

  for (const frame of snap.callStack) {
    for (const [k, v] of Object.entries(frame.locals)) {
      checkValueRef(`frame:${frame.name}.${k}`, v);
    }
  }
  for (const obj of snap.heap) {
    for (const [k, v] of Object.entries(obj.entries)) {
      checkValueRef(`heap:${obj.id}.${k}`, v);
    }
  }
}

function lintTraceStructure(
  label: string,
  code: string,
  steps: RuntimeSnapshot[],
  expectedFinalConsole: string[],
  errors: string[]
): void {
  const lines = code.split('\n');
  if (lines.length < 8 || lines.length > 14) {
    errors.push(`${label}: code has ${lines.length} lines (must be strictly 8–14 lines).`);
  }

  if (steps.length === 0) {
    errors.push(`${label}: steps array cannot be empty.`);
    return;
  }

  steps.forEach((snap, idx) => {
    if (snap.stepIndex !== idx) {
      errors.push(`${label}: step at index ${idx} has stepIndex ${snap.stepIndex} (expected contiguous).`);
    }
    if (snap.line < 1 || snap.line > lines.length) {
      errors.push(`${label} step ${idx}: line ${snap.line} out of bounds (1..${lines.length}).`);
    } else if ((lines[snap.line - 1] ?? '').trim() === '') {
      errors.push(`${label} step ${idx}: line ${snap.line} points to a blank line.`);
    }
    assertSnapshotReferences(label, snap, errors);
  });

  const finalSnap = steps[steps.length - 1]!;
  if (finalSnap.callStack.length > 0) {
    errors.push(`${label}: final snapshot still has ${finalSnap.callStack.length} callStack frame(s).`);
  }
  if (finalSnap.microtaskQueue.length > 0) {
    errors.push(`${label}: final snapshot still has ${finalSnap.microtaskQueue.length} microtask(s).`);
  }
  if (finalSnap.macrotaskQueue.length > 0) {
    errors.push(`${label}: final snapshot still has ${finalSnap.macrotaskQueue.length} macrotask(s).`);
  }
  if (JSON.stringify(finalSnap.consoleOutput) !== JSON.stringify(expectedFinalConsole)) {
    errors.push(
      `${label}: final step consoleOutput ${JSON.stringify(finalSnap.consoleOutput)} !== expectedFinalConsole ${JSON.stringify(expectedFinalConsole)}.`
    );
  }
}

function lintCheckpoints(challenge: Challenge, errors: string[]): void {
  const cps = challenge.checkpoints;
  if (cps.length < 2 || cps.length > 3) {
    errors.push(`${challenge.id}: has ${cps.length} checkpoints (must be 2–3).`);
  }

  let prevGate = 0;
  for (const cp of cps) {
    if (cp.gateBeforeStepIndex <= prevGate || cp.gateBeforeStepIndex >= challenge.steps.length) {
      errors.push(
        `${challenge.id}/${cp.id}: gateBeforeStepIndex ${cp.gateBeforeStepIndex} must be strictly ascending and < ${challenge.steps.length}.`
      );
    }
    prevGate = cp.gateBeforeStepIndex;

    const targetSnap = challenge.steps[cp.gateBeforeStepIndex];
    if (!targetSnap) continue;

    const correctOptions = cp.options.filter((o) => o.isCorrect);
    if (correctOptions.length !== 1) {
      errors.push(`${challenge.id}/${cp.id}: must have exactly 1 correct option (found ${correctOptions.length}).`);
    }

    for (const opt of cp.options) {
      if (!opt.isCorrect) {
        if (!opt.misconceptionId || !MISCONCEPTIONS[opt.misconceptionId]) {
          errors.push(`${challenge.id}/${cp.id}/${opt.id}: wrong option missing valid misconceptionId.`);
        }
      }

      const delta = opt.ghostDelta;
      if (delta.kind === 'heap-field') {
        const heapObj = targetSnap.heap.find((h) => h.id === delta.heapId);
        if (!heapObj || !(delta.field in heapObj.entries)) {
          errors.push(
            `${challenge.id}/${cp.id}/${opt.id}: heap-field target ${delta.heapId}.${delta.field} missing at step ${targetSnap.stepIndex}.`
          );
        }
      }
      if (delta.kind === 'closure-binding') {
        const env = targetSnap.closureEnvs.find((e) => e.id === delta.envId);
        if (!env || !(delta.binding in env.bindings)) {
          errors.push(
            `${challenge.id}/${cp.id}/${opt.id}: closure-binding target ${delta.envId}.${delta.binding} missing at step ${targetSnap.stepIndex}.`
          );
        }
      }

      const cmp = computeGhostComparison(opt.ghostDelta, targetSnap, cp.focusPanel);
      if (cmp.matched !== opt.isCorrect) {
        errors.push(
          `${challenge.id}/${cp.id}/${opt.id}: GhostComparison.matched (${cmp.matched}) !== isCorrect (${opt.isCorrect}) — predicted "${cmp.predictedDisplay}" vs actual "${cmp.actualDisplay}".`
        );
      }
    }

    const correctWhy = cp.whyCheck.choices.filter((c) => c.isCorrect);
    if (correctWhy.length !== 1) {
      errors.push(`${challenge.id}/${cp.id}: whyCheck must have exactly 1 correct choice.`);
    }
  }
}

async function main(): Promise<void> {
  const errors: string[] = [];
  const rows: Array<{
    id: string;
    role: string;
    lines: number;
    gates: number;
    v8Console: string;
    status: string;
  }> = [];

  // Verify 4 concepts have complete diagnostic + transfer pairing
  const expectedConcepts: ConceptId[] = ['recursion', 'references', 'closures', 'event-loop'];
  if (MODULES.length !== 4) {
    errors.push(`Expected 4 modules, found ${MODULES.length}.`);
  }
  for (const cid of expectedConcepts) {
    const diag = CURRICULUM.filter((c) => c.conceptId === cid && c.role === 'diagnostic');
    const trans = CURRICULUM.filter((c) => c.conceptId === cid && c.role === 'transfer-probe');
    if (diag.length !== 1 || trans.length !== 1) {
      errors.push(`Concept "${cid}" must have 1 diagnostic and 1 transfer-probe (got ${diag.length}, ${trans.length}).`);
    }
  }

  for (const ch of CURRICULUM) {
    const chErrorsBefore = errors.length;

    // Stage B: Structural Trace & Checkpoint Lint
    lintTraceStructure(ch.id, ch.code, ch.steps, ch.expectedFinalConsole, errors);
    lintCheckpoints(ch, errors);

    // Stage A: Sandboxed V8 Parity
    const v8 = await runInSandboxedV8(ch.code, ch.verificationProbes);
    if (JSON.stringify(v8.consoleOutput) !== JSON.stringify(ch.expectedFinalConsole)) {
      errors.push(
        `${ch.id} V8 console mismatch: got ${JSON.stringify(v8.consoleOutput)}, expected ${JSON.stringify(ch.expectedFinalConsole)}.`
      );
    }
    if (ch.verificationProbes) {
      for (const [expr, expectedVal] of Object.entries(ch.verificationProbes)) {
        if (v8.probeValues[expr] !== expectedVal) {
          errors.push(
            `${ch.id} V8 probe "${expr}" mismatch: got ${JSON.stringify(v8.probeValues[expr])}, expected ${JSON.stringify(expectedVal)}.`
          );
        }
      }
    }

    rows.push({
      id: ch.id,
      role: ch.role,
      lines: ch.code.split('\n').length,
      gates: ch.checkpoints.length,
      v8Console: JSON.stringify(v8.consoleOutput),
      status: errors.length === chErrorsBefore ? 'PASS' : 'FAIL',
    });

    if (ch.perturbVariant) {
      const pLabel = `${ch.id}:perturb`;
      const pErrBefore = errors.length;
      lintTraceStructure(
        pLabel,
        ch.perturbVariant.code,
        ch.perturbVariant.steps,
        ch.perturbVariant.expectedFinalConsole,
        errors
      );
      const pv8 = await runInSandboxedV8(
        ch.perturbVariant.code,
        ch.perturbVariant.verificationProbes
      );
      if (JSON.stringify(pv8.consoleOutput) !== JSON.stringify(ch.perturbVariant.expectedFinalConsole)) {
        errors.push(
          `${pLabel} V8 console mismatch: got ${JSON.stringify(pv8.consoleOutput)}, expected ${JSON.stringify(ch.perturbVariant.expectedFinalConsole)}.`
        );
      }
      if (ch.perturbVariant.verificationProbes) {
        for (const [expr, expectedVal] of Object.entries(ch.perturbVariant.verificationProbes)) {
          if (pv8.probeValues[expr] !== expectedVal) {
            errors.push(
              `${pLabel} V8 probe "${expr}" mismatch: got ${JSON.stringify(pv8.probeValues[expr])}, expected ${JSON.stringify(expectedVal)}.`
            );
          }
        }
      }

      rows.push({
        id: pLabel,
        role: 'perturb',
        lines: ch.perturbVariant.code.split('\n').length,
        gates: 0,
        v8Console: JSON.stringify(pv8.consoleOutput),
        status: errors.length === pErrBefore ? 'PASS' : 'FAIL',
      });
    }
  }

  // Anti-guessing bias guards across all checkpoints
  const allCheckpoints = CURRICULUM.flatMap((c) => c.checkpoints);
  const optionIdxCounts = new Map<number, number>();
  const whyIdxCounts = new Map<number, number>();
  for (const cp of allCheckpoints) {
    const optIdx = cp.options.findIndex((o) => o.isCorrect);
    optionIdxCounts.set(optIdx, (optionIdxCounts.get(optIdx) ?? 0) + 1);
    const whyIdx = cp.whyCheck.choices.findIndex((c) => c.isCorrect);
    whyIdxCounts.set(whyIdx, (whyIdxCounts.get(whyIdx) ?? 0) + 1);
  }
  for (const [idx, count] of optionIdxCounts.entries()) {
    if (count / allCheckpoints.length > 0.5) {
      errors.push(
        `Position bias detected: ${count}/${allCheckpoints.length} checkpoints place the correct option at index ${idx} (> 50%).`
      );
    }
  }
  for (const [idx, count] of whyIdxCounts.entries()) {
    if (count / allCheckpoints.length > 0.65) {
      errors.push(
        `Why-check bias detected: ${count}/${allCheckpoints.length} checkpoints place the correct whyCheck at index ${idx} (> 65%).`
      );
    }
  }
  for (const cid of expectedConcepts) {
    const modCheckpoints = CURRICULUM.filter((c) => c.conceptId === cid).flatMap(
      (c) => c.checkpoints
    );
    const modOptCounts = new Map<number, number>();
    for (const cp of modCheckpoints) {
      const optIdx = cp.options.findIndex((o) => o.isCorrect);
      modOptCounts.set(optIdx, (modOptCounts.get(optIdx) ?? 0) + 1);
    }
    for (const [idx, count] of modOptCounts.entries()) {
      if (count / modCheckpoints.length > 0.5) {
        errors.push(
          `Module position bias detected in "${cid}": ${count}/${modCheckpoints.length} checkpoints place the correct option at index ${idx} (> 50%).`
        );
      }
    }
  }

  console.log('\n=== DryRun 2-Stage V8 Parity & Structural Trace Verifier ===');
  console.table(rows);

  if (errors.length > 0) {
    console.error(`\nVerification FAILED (${errors.length} error(s)):`);
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }

  console.log(
    `\nALL ${rows.length} TRACES VERIFIED (8 challenges + 4 perturb variants, 100% V8 parity & trace lint clean).\n`
  );
}

main().catch((err) => {
  console.error('Verifier crashed:', err);
  process.exit(1);
});
