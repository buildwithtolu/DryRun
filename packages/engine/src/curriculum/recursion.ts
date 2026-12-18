import type { Challenge } from '../types';

const REC_DIAG_CODE = `function trace(n) {
  if (n === 0) return;
  console.log("in " + n);
  trace(n - 1);
  console.log("out " + n);
}

trace(2);`;

const REC_DIAG_PERTURB_CODE = `function trace(n) {
  if (n === 0) return;
  console.log("in " + n);
  console.log("out " + n);
  trace(n - 1);
}

trace(2);`;

const REC_TRANSFER_CODE = `function wrap(level) {
  if (level === 0) {
    return "core";
  }
  const inner = wrap(level - 1);
  return "[" + level + ":" + inner + "]";
}

console.log(wrap(2));`;

export const recursionChallenges: Challenge[] = [
  {
    id: 'rec-diag',
    conceptId: 'recursion',
    role: 'diagnostic',
    pairId: 'pair-recursion',
    title: 'Suspended Frames & LIFO Unwinding',
    subtitle: 'Track what stays waiting on the call stack when a base case returns.',
    code: REC_DIAG_CODE,
    expectedFinalConsole: ['in 2', 'in 1', 'out 1', 'out 2'],
    visiblePanels: ['stack', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 8,
        annotation: 'Program starts: invoke trace(2) and push frame onto call stack.',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'active',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 3,
        annotation: 'Inside trace(2): n !== 0, log "in 2" before descending.',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'active',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2'],
      },
      {
        stepIndex: 2,
        line: 4,
        annotation: 'trace(2) calls trace(1) at line 4; push frame trace(1).',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
          },
          {
            id: 'f-trace-1',
            name: 'trace(1)',
            status: 'active',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '1' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2'],
      },
      {
        stepIndex: 3,
        line: 3,
        annotation: 'Inside trace(1): n !== 0, log "in 1".',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
          },
          {
            id: 'f-trace-1',
            name: 'trace(1)',
            status: 'active',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '1' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2', 'in 1'],
      },
      {
        stepIndex: 4,
        line: 4,
        annotation: 'trace(1) calls trace(0) at line 4; push base-case frame trace(0).',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
          },
          {
            id: 'f-trace-1',
            name: 'trace(1)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '1' } },
          },
          {
            id: 'f-trace-0',
            name: 'trace(0)',
            status: 'active',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '0' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2', 'in 1'],
      },
      {
        stepIndex: 5,
        line: 2,
        annotation: 'Base case n === 0 pops trace(0); control resumes at top suspended frame trace(1).',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
            pendingAfterReturn: 'line 5: console.log("out " + n)',
          },
          {
            id: 'f-trace-1',
            name: 'trace(1)',
            status: 'active',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '1' } },
            pendingAfterReturn: 'line 5: console.log("out " + n)',
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2', 'in 1'],
      },
      {
        stepIndex: 6,
        line: 5,
        annotation: 'trace(1) runs its pending line 5 ("out 1") and prepares to return.',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
            pendingAfterReturn: 'line 5: console.log("out " + n)',
          },
          {
            id: 'f-trace-1',
            name: 'trace(1)',
            status: 'returning',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '1' } },
            returnValue: 'undefined',
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2', 'in 1', 'out 1'],
      },
      {
        stepIndex: 7,
        line: 5,
        annotation: 'trace(1) popped; trace(2) resumes line 5 and logs "out 2".',
        callStack: [
          {
            id: 'f-trace-2',
            name: 'trace(2)',
            status: 'returning',
            origin: 'call-stack',
            locals: { n: { kind: 'primitive', display: '2' } },
            returnValue: 'undefined',
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2', 'in 1', 'out 1', 'out 2'],
      },
      {
        stepIndex: 8,
        line: 8,
        annotation: 'trace(2) pops; call stack is empty and execution finishes.',
        callStack: [],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['in 2', 'in 1', 'out 1', 'out 2'],
      },
    ],
    checkpoints: [
      {
        id: 'rec-diag-cp1',
        gateBeforeStepIndex: 5,
        prompt: 'Base case `n === 0` in `trace(0)` just hit `return`. Which frame is active next?',
        focusPanel: 'stack',
        consolidationNote: 'Returning only pops the top frame (`trace(0)`); suspended caller `trace(1)` resumes.',
        options: [
          {
            id: 'rec-diag-cp1-b',
            label: 'Stack empties and program exits immediately',
            ghostDelta: { kind: 'stack-next', predictedTopFrame: 'STACK_EMPTY' },
            isCorrect: false,
            misconceptionId: 'STACK_COLLAPSE',
            divergenceSummary:
              'You predicted immediate stack exit; trace(1) and trace(2) were still suspended waiting to run line 5.',
          },
          {
            id: 'rec-diag-cp1-a',
            label: 'trace(1) resumes at line 5',
            ghostDelta: { kind: 'stack-next', predictedTopFrame: 'trace(1)' },
            isCorrect: true,
            divergenceSummary: 'Popping trace(0) returns control directly to its caller trace(1).',
          },
          {
            id: 'rec-diag-cp1-c',
            label: 'trace(2) resumes first (outer-in)',
            ghostDelta: { kind: 'stack-next', predictedTopFrame: 'trace(2)' },
            isCorrect: false,
            misconceptionId: 'POST_CALL_BLINDNESS',
            divergenceSummary:
              'You predicted trace(2) would resume first, skipping LIFO order where trace(1) sits above trace(2).',
          },
        ],
        whyCheck: {
          question: 'Why did `trace(1)` resume instead of the whole function exiting?',
          choices: [
            {
              id: 'w1',
              text: '`return` exits all recursive calls at once like `break` in a loop.',
              isCorrect: false,
            },
            {
              id: 'w2',
              text: '`return` pops only the innermost frame `trace(0)`, resuming caller `trace(1)` right after line 4.',
              isCorrect: true,
            },
          ],
        },
      },
      {
        id: 'rec-diag-cp2',
        gateBeforeStepIndex: 6,
        prompt: 'As `trace(1)` executes line 5 (`console.log("out " + n)`), what is the console output?',
        focusPanel: 'console',
        consolidationNote: 'LIFO unwinding prints innermost `out 1` before `out 2`, with each frame keeping its own `n`.',
        options: [
          {
            id: 'rec-diag-cp2-b',
            label: '["in 2", "in 1", "out 2"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['in 2', 'in 1', 'out 2'] },
            isCorrect: false,
            misconceptionId: 'POST_CALL_BLINDNESS',
            divergenceSummary:
              'You predicted "out 2" before "out 1", reversing the LIFO unwind order of the call stack.',
          },
          {
            id: 'rec-diag-cp2-c',
            label: '["in 2", "in 1", "out 0"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['in 2', 'in 1', 'out 0'] },
            isCorrect: false,
            misconceptionId: 'BASE_CASE_OVERWRITE',
            divergenceSummary:
              'You predicted "out 0", assuming trace(0) overwrote n in caller trace(1); each frame owns its own local n.',
          },
          {
            id: 'rec-diag-cp2-a',
            label: '["in 2", "in 1", "out 1"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['in 2', 'in 1', 'out 1'] },
            isCorrect: true,
            divergenceSummary: 'Frame trace(1) has its own local n = 1, so it logs "out 1" first.',
          },
          {
            id: 'rec-diag-cp2-d',
            label: '["in 2", "in 1"] (nothing else prints)',
            ghostDelta: { kind: 'console-next', predictedOutput: ['in 2', 'in 1'] },
            isCorrect: false,
            misconceptionId: 'STACK_COLLAPSE',
            divergenceSummary:
              'You predicted no post-recursion output, overlooking pending line 5 inside suspended frames.',
          },
        ],
        whyCheck: {
          question: 'Why did `"out 1"` print instead of `"out 0"` or `"out 2"`?',
          choices: [
            {
              id: 'w1',
              text: 'Because `trace(1)` is on top of the stack and preserves its own local `n = 1`.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because `n` is one shared variable across recursive calls that hit `0` and stepped back up to `1` on return.',
              isCorrect: false,
            },
          ],
        },
      },
    ],
    perturbVariant: {
      label: 'Move `console.log("out " + n)` BEFORE `trace(n - 1)`',
      code: REC_DIAG_PERTURB_CODE,
      expectedFinalConsole: ['in 2', 'out 2', 'in 1', 'out 1'],
      steps: [
        {
          stepIndex: 0,
          line: 8,
          annotation: 'Invoke trace(2).',
          callStack: [
            {
              id: 'pf-2',
              name: 'trace(2)',
              status: 'active',
              origin: 'call-stack',
              locals: { n: { kind: 'primitive', display: '2' } },
            },
          ],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: [],
        },
        {
          stepIndex: 1,
          line: 4,
          annotation: 'Both "in 2" and "out 2" execute BEFORE descending into trace(1).',
          callStack: [
            {
              id: 'pf-2',
              name: 'trace(2)',
              status: 'active',
              origin: 'call-stack',
              locals: { n: { kind: 'primitive', display: '2' } },
            },
          ],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: ['in 2', 'out 2'],
        },
        {
          stepIndex: 2,
          line: 5,
          annotation: 'Descend into trace(1); log "in 1" and "out 1" before descending to trace(0).',
          callStack: [
            {
              id: 'pf-2',
              name: 'trace(2)',
              status: 'suspended',
              origin: 'call-stack',
              locals: { n: { kind: 'primitive', display: '2' } },
            },
            {
              id: 'pf-1',
              name: 'trace(1)',
              status: 'active',
              origin: 'call-stack',
              locals: { n: { kind: 'primitive', display: '1' } },
            },
          ],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: ['in 2', 'out 2', 'in 1', 'out 1'],
        },
        {
          stepIndex: 3,
          line: 8,
          annotation: 'trace(0) returns; nothing remains after line 5, so all frames unwind cleanly.',
          callStack: [],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: ['in 2', 'out 2', 'in 1', 'out 1'],
        },
      ],
      takeaway:
        'Moving work above the recursive call shifts it from unwind order (LIFO) to call order (top-down).',
    },
  },
  {
    id: 'rec-transfer',
    conceptId: 'recursion',
    role: 'transfer-probe',
    pairId: 'pair-recursion',
    title: 'Return-Value Bubbling in Nested Wrappers',
    subtitle: 'Unseen Transfer Probe: trace return values combining as frames unwind.',
    code: REC_TRANSFER_CODE,
    expectedFinalConsole: ['[2:[1:core]]'],
    visiblePanels: ['stack', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 9,
        annotation: 'Invoke wrap(2) inside console.log(...).',
        callStack: [
          {
            id: 'w-2',
            name: 'wrap(2)',
            status: 'active',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '2' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 5,
        annotation: 'wrap(2) calls wrap(1) at line 5; push frame wrap(1).',
        callStack: [
          {
            id: 'w-2',
            name: 'wrap(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '2' } },
          },
          {
            id: 'w-1',
            name: 'wrap(1)',
            status: 'active',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '1' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 2,
        line: 5,
        annotation: 'wrap(1) calls wrap(0) at line 5; push base-case frame wrap(0).',
        callStack: [
          {
            id: 'w-2',
            name: 'wrap(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '2' } },
          },
          {
            id: 'w-1',
            name: 'wrap(1)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '1' } },
          },
          {
            id: 'w-0',
            name: 'wrap(0)',
            status: 'active',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '0' } },
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 3,
        line: 3,
        annotation: 'Base case wrap(0) returns "core" back up to caller wrap(1).',
        callStack: [
          {
            id: 'w-2',
            name: 'wrap(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '2' } },
            pendingAfterReturn: 'line 6: return "[" + level + ":" + inner + "]"',
          },
          {
            id: 'w-1',
            name: 'wrap(1)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '1' } },
            pendingAfterReturn: 'line 6: return "[" + level + ":" + inner + "]"',
          },
          {
            id: 'w-0',
            name: 'wrap(0)',
            status: 'returning',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '0' } },
            returnValue: '"core"',
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 4,
        line: 6,
        annotation: 'wrap(1) binds inner = "core" (with its own level = 1) and returns "[1:core]".',
        callStack: [
          {
            id: 'w-2',
            name: 'wrap(2)',
            status: 'suspended',
            origin: 'call-stack',
            locals: { level: { kind: 'primitive', display: '2' } },
            pendingAfterReturn: 'line 6: return "[" + level + ":" + inner + "]"',
          },
          {
            id: 'w-1',
            name: 'wrap(1)',
            status: 'returning',
            origin: 'call-stack',
            locals: {
              level: { kind: 'primitive', display: '1' },
              inner: { kind: 'primitive', display: '"core"' },
            },
            returnValue: '"[1:core]"',
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 5,
        line: 6,
        annotation: 'wrap(2) binds inner = "[1:core]" (with level = 2) and returns "[2:[1:core]]".',
        callStack: [
          {
            id: 'w-2',
            name: 'wrap(2)',
            status: 'returning',
            origin: 'call-stack',
            locals: {
              level: { kind: 'primitive', display: '2' },
              inner: { kind: 'primitive', display: '"[1:core]"' },
            },
            returnValue: '"[2:[1:core]]"',
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 6,
        line: 9,
        annotation: 'wrap(2) popped; console.log prints "[2:[1:core]]".',
        callStack: [],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['[2:[1:core]]'],
      },
    ],
    checkpoints: [
      {
        id: 'rec-trans-cp1',
        gateBeforeStepIndex: 4,
        prompt: '`wrap(0)` returned `"core"` into `wrap(1)`. What does `wrap(1)` return at line 6?',
        focusPanel: 'stack',
        consolidationNote: 'Each suspended frame combines its own preserved `level` with the child frame’s return value.',
        options: [
          {
            id: 'rec-trans-cp1-b',
            label: '"core" (base return skips straight out)',
            ghostDelta: { kind: 'return-value', frameName: 'wrap(1)', predictedReturn: '"core"' },
            isCorrect: false,
            misconceptionId: 'STACK_COLLAPSE',
            divergenceSummary:
              'You predicted "core" escapes directly; returning from wrap(0) hands "core" to wrap(1), which still runs line 6.',
          },
          {
            id: 'rec-trans-cp1-c',
            label: '"[0:core]"',
            ghostDelta: { kind: 'return-value', frameName: 'wrap(1)', predictedReturn: '"[0:core]"' },
            isCorrect: false,
            misconceptionId: 'BASE_CASE_OVERWRITE',
            divergenceSummary:
              'You predicted level = 0, confusing wrap(0)’s parameter with wrap(1)’s isolated local level = 1.',
          },
          {
            id: 'rec-trans-cp1-d',
            label: '"[2:core]"',
            ghostDelta: { kind: 'return-value', frameName: 'wrap(1)', predictedReturn: '"[2:core]"' },
            isCorrect: false,
            misconceptionId: 'POST_CALL_BLINDNESS',
            divergenceSummary:
              'You predicted outer level 2 first; wrap(1) unwinds before wrap(2) resumes.',
          },
          {
            id: 'rec-trans-cp1-a',
            label: '"[1:core]"',
            ghostDelta: { kind: 'return-value', frameName: 'wrap(1)', predictedReturn: '"[1:core]"' },
            isCorrect: true,
            divergenceSummary: 'wrap(1) wraps "core" using its isolated local level = 1.',
          },
        ],
        whyCheck: {
          question: 'Why does `wrap(1)` format `1` around `"core"` instead of `0` or returning `"core"` raw?',
          choices: [
            {
              id: 'w1',
              text: 'Because `wrap(1)` kept `level = 1` in its suspended frame and resumes at line 6 with `inner = "core"`.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because recursive calls share one `level` variable, and returning from `wrap(0)` restores `level` by undoing `level - 1`.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'rec-trans-cp2',
        gateBeforeStepIndex: 6,
        prompt: 'Once `wrap(2)` finishes unwinding into `console.log`, what is printed?',
        focusPanel: 'console',
        consolidationNote: 'Innermost frames build the inside of the string first; outermost frame wraps last.',
        options: [
          {
            id: 'rec-trans-cp2-a',
            label: '["[2:[1:core]]"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['[2:[1:core]]'] },
            isCorrect: true,
            divergenceSummary: 'wrap(2) wraps the returned "[1:core]" string on the outside.',
          },
          {
            id: 'rec-trans-cp2-b',
            label: '["[1:[2:core]]"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['[1:[2:core]]'] },
            isCorrect: false,
            misconceptionId: 'POST_CALL_BLINDNESS',
            divergenceSummary:
              'You inverted the nesting order; wrap(1) completes before wrap(2), placing 2 on the outside.',
          },
          {
            id: 'rec-trans-cp2-c',
            label: '["core"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['core'] },
            isCorrect: false,
            misconceptionId: 'STACK_COLLAPSE',
            divergenceSummary:
              'You predicted only the base case value; both suspended frames ran line 6 as the stack unwound.',
          },
        ],
        whyCheck: {
          question: 'Why does `2` end up on the outside of `[2:[1:core]]`?',
          choices: [
            {
              id: 'w2',
              text: 'Because `wrap(2)` ran first, so its `"[2:..."` prefix was built on the way down before `wrap(1)` was called.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: 'Because `wrap(2)` waits at the bottom of the stack and wraps `inner` last.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
  },
];
