import type { Challenge } from '../types';

const CLO_DIAG_CODE = `const fns = [];
for (var i = 0; i < 3; i++) {
  fns.push(() => i);
}

const first = fns[0]();
const last = fns[2]();

console.log(first);
console.log(last);`;

const CLO_DIAG_PERTURB_CODE = `const fns = [];
for (let i = 0; i < 3; i++) {
  fns.push(() => i);
}

const first = fns[0]();
const last = fns[2]();

console.log(first);
console.log(last);`;

const CLO_TRANSFER_CODE = `let offset = 10;
function makeAdder(step) {
  let total = 0;
  return () => {
    total += step;
    return total + offset;
  };
}
const a = makeAdder(1);
const b = makeAdder(5);
offset = 100;
console.log(a());
console.log(b());`;

export const closuresChallenges: Challenge[] = [
  {
    id: 'clo-diag',
    conceptId: 'closures',
    role: 'diagnostic',
    pairId: 'pair-closures',
    title: 'Shared Loop Binding (`var` vs. Lexical Closure)',
    subtitle: 'Observe whether closures capture a frozen number or a live variable binding.',
    code: CLO_DIAG_CODE,
    expectedFinalConsole: ['3', '3'],
    verificationProbes: { first: 3, last: 3, i: 3 },
    visiblePanels: ['stack', 'closures', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 2,
        annotation: 'Initialize loop counter var i = 0.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              fns: { kind: 'primitive', display: '[]' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '0' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 3,
        annotation: 'Iteration 0: push arrow function () => i into fns.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              'fns[0]': { kind: 'function-ref', label: '() => i', closureEnvId: 'loop-env' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '0' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 2,
        line: 3,
        annotation: 'Iterations 1 & 2: push remaining arrow functions into fns.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              'fns[0]': { kind: 'function-ref', label: '() => i', closureEnvId: 'loop-env' },
              'fns[1]': { kind: 'function-ref', label: '() => i', closureEnvId: 'loop-env' },
              'fns[2]': { kind: 'function-ref', label: '() => i', closureEnvId: 'loop-env' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '2' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 3,
        line: 6,
        annotation: 'Loop terminates when i increments to 3; shared Loop Env now holds i = 3.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              'fns[0]': { kind: 'function-ref', label: '() => i', closureEnvId: 'loop-env' },
              'fns[2]': { kind: 'function-ref', label: '() => i', closureEnvId: 'loop-env' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '3' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 4,
        line: 6,
        annotation: 'fns[0]() executes and reads live Loop Env binding i -> returns 3.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'suspended',
            origin: 'call-stack',
            locals: {
              first: { kind: 'primitive', display: '3' },
            },
          },
          {
            id: 'fn0',
            name: 'fns[0]()',
            status: 'returning',
            origin: 'call-stack',
            locals: {},
            returnValue: '3',
          },
        ],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '3' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 5,
        line: 7,
        annotation: 'fns[2]() reads the same shared Loop Env binding i -> returns 3.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'suspended',
            origin: 'call-stack',
            locals: {
              first: { kind: 'primitive', display: '3' },
              last: { kind: 'primitive', display: '3' },
            },
          },
          {
            id: 'fn2',
            name: 'fns[2]()',
            status: 'returning',
            origin: 'call-stack',
            locals: {},
            returnValue: '3',
          },
        ],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '3' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 6,
        line: 10,
        annotation: 'Console logs first (3) and last (3); stack empties.',
        callStack: [],
        heap: [],
        closureEnvs: [
          {
            id: 'loop-env',
            label: 'Loop Env (var i)',
            bindings: { i: '3' },
            shared: true,
          },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['3', '3'],
      },
    ],
    checkpoints: [
      {
        id: 'clo-diag-cp1',
        gateBeforeStepIndex: 3,
        prompt: 'The `for (var i = ...)` loop is about to run its final `i++` and exit. What value of `i` does `fns[0]` see in its closure binding?',
        focusPanel: 'closures',
        consolidationNote: '`var i` shares a single binding across all 3 callbacks, now holding exit value `3`.',
        options: [
          {
            id: 'clo-diag-cp1-a',
            label: '3',
            ghostDelta: { kind: 'closure-binding', envId: 'loop-env', binding: 'i', predictedDisplay: '3' },
            isCorrect: true,
            divergenceSummary: 'All three closures reference the single `var i` binding, which exited the loop at 3.',
          },
          {
            id: 'clo-diag-cp1-b',
            label: '0',
            ghostDelta: { kind: 'closure-binding', envId: 'loop-env', binding: 'i', predictedDisplay: '0' },
            isCorrect: false,
            misconceptionId: 'DEFINITION_SNAPSHOT',
            divergenceSummary:
              'You predicted 0, assuming the arrow function froze the value at creation time; closures capture live variable bindings.',
          },
          {
            id: 'clo-diag-cp1-c',
            label: '2',
            ghostDelta: { kind: 'closure-binding', envId: 'loop-env', binding: 'i', predictedDisplay: '2' },
            isCorrect: false,
            misconceptionId: 'SHARED_LOOP_BINDING',
            divergenceSummary:
              'You predicted 2, overlooking the final `i++` that made `i < 3` false and left the shared `var i` binding at 3.',
          },
        ],
        whyCheck: {
          question: 'Why does `fns[0]` see `3` instead of `0` after the loop ends?',
          choices: [
            {
              id: 'w1',
              text: '`var i` creates one shared binding updated by `i++` until `3`, and closures read it live when called.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because `fns.push(() => i)` overwrites previously pushed callbacks in `fns` on each iteration with the latest `i`.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'clo-diag-cp2',
        gateBeforeStepIndex: 6,
        prompt: 'Lines 9–10 log `first` (`fns[0]()`) and `last` (`fns[2]()`). What prints to the console?',
        focusPanel: 'console',
        consolidationNote: 'Every callback reads the same live `var i` binding at call time -> `["3", "3"]`.',
        options: [
          {
            id: 'clo-diag-cp2-b',
            label: '["0", "2"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['0', '2'] },
            isCorrect: false,
            misconceptionId: 'SHARED_LOOP_BINDING',
            divergenceSummary:
              'You predicted ["0", "2"], which only happens with per-iteration `let i` bindings, not shared `var i`.',
          },
          {
            id: 'clo-diag-cp2-c',
            label: '["0", "0"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['0', '0'] },
            isCorrect: false,
            misconceptionId: 'DEFINITION_SNAPSHOT',
            divergenceSummary: 'Neither closure froze the initial value 0.',
          },
          {
            id: 'clo-diag-cp2-a',
            label: '["3", "3"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['3', '3'] },
            isCorrect: true,
            divergenceSummary: 'Both fns[0]() and fns[2]() dereference the shared Loop Env where i is 3.',
          },
        ],
        whyCheck: {
          question: 'How would changing `var i` to `let i` fix `["3", "3"]` into `["0", "2"]`?',
          choices: [
            {
              id: 'w2',
              text: '`let` turns closures into frozen numeric constants at push time.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: '`let` creates a fresh per-iteration binding so each pushed callback closes over its own `i`.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
    perturbVariant: {
      label: 'Change `var i` to `let i`',
      code: CLO_DIAG_PERTURB_CODE,
      expectedFinalConsole: ['0', '2'],
      verificationProbes: { first: 0, last: 2 },
      steps: [
        {
          stepIndex: 0,
          line: 3,
          annotation: 'let i allocates 3 distinct per-iteration lexical bindings: i=0, i=1, i=2.',
          callStack: [
            {
              id: 'pmain',
              name: 'main()',
              status: 'active',
              origin: 'call-stack',
              locals: {
                'fns[0]': { kind: 'function-ref', label: '() => i', closureEnvId: 'iter-0' },
                'fns[1]': { kind: 'function-ref', label: '() => i', closureEnvId: 'iter-1' },
                'fns[2]': { kind: 'function-ref', label: '() => i', closureEnvId: 'iter-2' },
              },
            },
          ],
          heap: [],
          closureEnvs: [
            { id: 'iter-0', label: 'Iter 0 Env (let i)', bindings: { i: '0' }, shared: false },
            { id: 'iter-1', label: 'Iter 1 Env (let i)', bindings: { i: '1' }, shared: false },
            { id: 'iter-2', label: 'Iter 2 Env (let i)', bindings: { i: '2' }, shared: false },
          ],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: [],
        },
        {
          stepIndex: 1,
          line: 10,
          annotation: 'fns[0]() reads Iter 0 (0) and fns[2]() reads Iter 2 (2).',
          callStack: [],
          heap: [],
          closureEnvs: [
            { id: 'iter-0', label: 'Iter 0 Env (let i)', bindings: { i: '0' }, shared: false },
            { id: 'iter-1', label: 'Iter 1 Env (let i)', bindings: { i: '1' }, shared: false },
            { id: 'iter-2', label: 'Iter 2 Env (let i)', bindings: { i: '2' }, shared: false },
          ],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: ['0', '2'],
        },
      ],
      takeaway:
        'Switching `var` to `let` splits one shared Loop Env into three isolated per-iteration closure environments.',
    },
  },
  {
    id: 'clo-transfer',
    conceptId: 'closures',
    role: 'transfer-probe',
    pairId: 'pair-closures',
    title: 'Shared Outer State vs. Isolated Factory Environments',
    subtitle: 'Unseen Transfer Probe: separate per-call factory locals from shared outer bindings.',
    code: CLO_TRANSFER_CODE,
    expectedFinalConsole: ['101', '105'],
    verificationProbes: { offset: 100 },
    visiblePanels: ['stack', 'closures', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 9,
        annotation: 'makeAdder(1) allocates Env A (step=1, total=0), while referencing shared Outer Env (offset=10).',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'function-ref', label: 'adderA()', closureEnvId: 'env-a' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          { id: 'env-outer', label: 'Outer Scope (shared)', bindings: { offset: '10' }, shared: true },
          { id: 'env-a', label: 'makeAdder(1) Env', bindings: { step: '1', total: '0' }, shared: false },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 10,
        annotation: 'makeAdder(5) allocates a separate Env B (step=5, total=0); both still link to Outer Env.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'function-ref', label: 'adderA()', closureEnvId: 'env-a' },
              b: { kind: 'function-ref', label: 'adderB()', closureEnvId: 'env-b' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          { id: 'env-outer', label: 'Outer Scope (shared)', bindings: { offset: '10' }, shared: true },
          { id: 'env-a', label: 'makeAdder(1) Env', bindings: { step: '1', total: '0' }, shared: false },
          { id: 'env-b', label: 'makeAdder(5) Env', bindings: { step: '5', total: '0' }, shared: false },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 2,
        line: 11,
        annotation: 'offset = 100 updates the live Outer Scope binding BEFORE either adder is invoked.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'function-ref', label: 'adderA()', closureEnvId: 'env-a' },
              b: { kind: 'function-ref', label: 'adderB()', closureEnvId: 'env-b' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          { id: 'env-outer', label: 'Outer Scope (shared)', bindings: { offset: '100' }, shared: true },
          { id: 'env-a', label: 'makeAdder(1) Env', bindings: { step: '1', total: '0' }, shared: false },
          { id: 'env-b', label: 'makeAdder(5) Env', bindings: { step: '5', total: '0' }, shared: false },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 3,
        line: 12,
        annotation: 'a() increments Env A total (0 -> 1) and reads live offset (100) -> logs "101".',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'function-ref', label: 'adderA()', closureEnvId: 'env-a' },
              b: { kind: 'function-ref', label: 'adderB()', closureEnvId: 'env-b' },
            },
          },
        ],
        heap: [],
        closureEnvs: [
          { id: 'env-outer', label: 'Outer Scope (shared)', bindings: { offset: '100' }, shared: true },
          { id: 'env-a', label: 'makeAdder(1) Env', bindings: { step: '1', total: '1' }, shared: false },
          { id: 'env-b', label: 'makeAdder(5) Env', bindings: { step: '5', total: '0' }, shared: false },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['101'],
      },
      {
        stepIndex: 4,
        line: 13,
        annotation: 'b() increments its own isolated Env B total (0 -> 5) + live offset (100) -> logs "105".',
        callStack: [],
        heap: [],
        closureEnvs: [
          { id: 'env-outer', label: 'Outer Scope (shared)', bindings: { offset: '100' }, shared: true },
          { id: 'env-a', label: 'makeAdder(1) Env', bindings: { step: '1', total: '1' }, shared: false },
          { id: 'env-b', label: 'makeAdder(5) Env', bindings: { step: '5', total: '5' }, shared: false },
        ],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['101', '105'],
      },
    ],
    checkpoints: [
      {
        id: 'clo-trans-cp1',
        gateBeforeStepIndex: 3,
        prompt: '`offset` changed to `100` on line 11. When `console.log(a())` runs on line 12, what prints?',
        focusPanel: 'console',
        consolidationNote: 'Closures read live outer bindings (`offset = 100`), not the `10` present when `makeAdder(1)` ran.',
        options: [
          {
            id: 'clo-trans-cp1-b',
            label: '["11"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['11'] },
            isCorrect: false,
            misconceptionId: 'DEFINITION_SNAPSHOT',
            divergenceSummary:
              'You predicted 11, assuming `offset = 10` froze when `a` was created; closures read the live outer `offset` (100).',
          },
          {
            id: 'clo-trans-cp1-a',
            label: '["101"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['101'] },
            isCorrect: true,
            divergenceSummary: 'a() computes 1 + live offset 100 = 101.',
          },
          {
            id: 'clo-trans-cp1-c',
            label: '["106"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['106'] },
            isCorrect: false,
            misconceptionId: 'ISOLATED_COUNTER_CONFUSION',
            divergenceSummary:
              'You predicted 106, assuming makeAdder(5) overwrote a’s `step`; each makeAdder call has its own isolated env.',
          },
        ],
        whyCheck: {
          question: 'Why did `a()` use `offset = 100` instead of `10`?',
          choices: [
            {
              id: 'w1',
              text: 'Because `a` keeps a live reference to the outer `offset` variable, reading its current value (`100`) at call time.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because `makeAdder` re-runs lines 1–3 automatically every time `offset` changes.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'clo-trans-cp2',
        gateBeforeStepIndex: 4,
        prompt: 'Now line 13 runs `console.log(b())`. What is the complete console output?',
        focusPanel: 'console',
        consolidationNote: 'Outer `offset` is shared, while `total` & `step` belong separately to each `makeAdder` invocation.',
        options: [
          {
            id: 'clo-trans-cp2-a',
            label: '["101", "105"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['101', '105'] },
            isCorrect: true,
            divergenceSummary: 'Env B has its own total (0 -> 5) while sharing live offset (100).',
          },
          {
            id: 'clo-trans-cp2-b',
            label: '["101", "106"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['101', '106'] },
            isCorrect: false,
            misconceptionId: 'ISOLATED_COUNTER_CONFUSION',
            divergenceSummary:
              'You predicted 106 (1 + 5 + 100), conflating separate `makeAdder` local environments (`total`) with shared outer `offset`.',
          },
          {
            id: 'clo-trans-cp2-c',
            label: '["101", "15"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['101', '15'] },
            isCorrect: false,
            misconceptionId: 'DEFINITION_SNAPSHOT',
            divergenceSummary: 'b also reads live outer `offset = 100` rather than a frozen 10.',
          },
        ],
        whyCheck: {
          question: 'Which bindings are shared between `a()` and `b()`, and which are isolated?',
          choices: [
            {
              id: 'w2',
              text: 'Every variable inside `makeAdder` is global once two closures exist.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: 'Outer `offset` is shared (`100`), while `total` and `step` are isolated per `makeAdder()` call.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
  },
];
