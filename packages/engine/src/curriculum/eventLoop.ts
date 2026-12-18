import type { Challenge } from '../types';

const ASYNC_DIAG_CODE = `console.log("A");

setTimeout(() => {
  console.log("B");
}, 0);

Promise.resolve().then(() => {
  console.log("C");
});

console.log("D");`;

const ASYNC_DIAG_PERTURB_CODE = `console.log("A");

setTimeout(() => {
  console.log("B");
}, 0);

setTimeout(() => {
  console.log("C");
}, 0);

console.log("D");`;

const ASYNC_TRANSFER_CODE = `async function fetchStep() {
  console.log("1:start");
  await Promise.resolve();
  console.log("2:after-await");
}

setTimeout(() => console.log("3:timer"), 0);
fetchStep();
console.log("4:sync-end");`;

export const eventLoopChallenges: Challenge[] = [
  {
    id: 'async-diag',
    conceptId: 'event-loop',
    role: 'diagnostic',
    pairId: 'pair-event-loop',
    title: 'Call Stack vs. Microtask vs. Macrotask Queue',
    subtitle: 'Predict how JavaScript drains synchronous code, Promises, and 0ms timers.',
    code: ASYNC_DIAG_CODE,
    expectedFinalConsole: ['A', 'D', 'C', 'B'],
    visiblePanels: ['stack', 'queues', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 1,
        annotation: 'Synchronous script starts: console.log("A") runs immediately.',
        callStack: [{ id: 'script', name: 'script', status: 'active', origin: 'call-stack', locals: {} }],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['A'],
      },
      {
        stepIndex: 1,
        line: 3,
        annotation: 'setTimeout(..., 0) registers callback in the Macrotask Queue and returns immediately.',
        callStack: [{ id: 'script', name: 'script', status: 'active', origin: 'call-stack', locals: {} }],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('B')", sourceLine: 3 }],
        consoleOutput: ['A'],
      },
      {
        stepIndex: 2,
        line: 7,
        annotation: 'Promise.resolve().then(...) enqueues callback into the high-priority Microtask Queue.',
        callStack: [{ id: 'script', name: 'script', status: 'active', origin: 'call-stack', locals: {} }],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [{ id: 'm1', label: "Promise.then -> log('C')", sourceLine: 7 }],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('B')", sourceLine: 3 }],
        consoleOutput: ['A'],
      },
      {
        stepIndex: 3,
        line: 11,
        annotation: 'Synchronous line 11 runs BEFORE any queued callbacks: logs "D" and empties Call Stack.',
        callStack: [],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [{ id: 'm1', label: "Promise.then -> log('C')", sourceLine: 7 }],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('B')", sourceLine: 3 }],
        consoleOutput: ['A', 'D'],
      },
      {
        stepIndex: 4,
        line: 8,
        annotation: 'Call Stack is empty -> Event Loop drains Microtask Queue FIRST: runs Promise.then -> log("C").',
        callStack: [
          {
            id: 'f-micro',
            name: "Promise.then -> log('C')",
            status: 'active',
            origin: 'microtask',
            locals: {},
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('B')", sourceLine: 3 }],
        consoleOutput: ['A', 'D', 'C'],
      },
      {
        stepIndex: 5,
        line: 4,
        annotation: 'Microtask Queue is empty -> Event Loop dequeues Macrotask setTimeout -> log("B").',
        callStack: [
          {
            id: 'f-macro',
            name: "setTimeout -> log('B')",
            status: 'active',
            origin: 'macrotask',
            locals: {},
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['A', 'D', 'C', 'B'],
      },
      {
        stepIndex: 6,
        line: 5,
        annotation: 'All queues and Call Stack are empty; execution complete.',
        callStack: [],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['A', 'D', 'C', 'B'],
      },
    ],
    checkpoints: [
      {
        id: 'async-diag-cp1',
        gateBeforeStepIndex: 3,
        prompt: 'Both `setTimeout(..., 0)` and `Promise.then()` have been scheduled. What is the console output as line 11 (`"D"`) finishes?',
        focusPanel: 'console',
        consolidationNote: 'Queued callbacks never preempt the active synchronous call stack.',
        options: [
          {
            id: 'async-diag-cp1-b',
            label: '["A", "B"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['A', 'B'] },
            isCorrect: false,
            misconceptionId: 'ZERO_DELAY_IMMEDIATE',
            divergenceSummary:
              'You predicted "B" printed immediately; `0ms` still pushes to the Macrotask Queue behind synchronous code.',
          },
          {
            id: 'async-diag-cp1-c',
            label: '["A", "C"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['A', 'C'] },
            isCorrect: false,
            misconceptionId: 'SYNC_OVER_ASYNC',
            divergenceSummary:
              'You predicted "C" printed inline; even already-resolved `.then()` callbacks defer until the stack empties.',
          },
          {
            id: 'async-diag-cp1-a',
            label: '["A", "D"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['A', 'D'] },
            isCorrect: true,
            divergenceSummary: 'Both async callbacks wait in queues while synchronous line 11 prints "D".',
          },
        ],
        whyCheck: {
          question: 'Why did `"D"` print before `"B"` and `"C"` even though `setTimeout` had `0ms` and `Promise` was already resolved?',
          choices: [
            {
              id: 'w2',
              text: 'Because JavaScript always executes all `console.log` statements at the top level first regardless of syntax.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: 'Because the Event Loop never checks Microtask or Macrotask queues until the synchronous Call Stack is empty.',
              isCorrect: true,
            },
          ],
        },
      },
      {
        id: 'async-diag-cp2',
        gateBeforeStepIndex: 4,
        prompt: 'The Call Stack is now empty. Both `setTimeout("B")` and `Promise.then("C")` are waiting. Which runs NEXT?',
        focusPanel: 'queues',
        consolidationNote: 'Microtask Queue always drains completely before the next Macrotask runs.',
        options: [
          {
            id: 'async-diag-cp2-b',
            label: "Macrotask: setTimeout -> log('B')",
            ghostDelta: {
              kind: 'queue-next',
              predictedSource: 'macrotask',
              predictedLabel: "setTimeout -> log('B')",
            },
            isCorrect: false,
            misconceptionId: 'MACRO_BEFORE_MICRO',
            divergenceSummary:
              'You predicted setTimeout ran first because it was registered earlier; Microtasks strictly outrank Macrotasks.',
          },
          {
            id: 'async-diag-cp2-a',
            label: "Microtask: Promise.then -> log('C')",
            ghostDelta: {
              kind: 'queue-next',
              predictedSource: 'microtask',
              predictedLabel: "Promise.then -> log('C')",
            },
            isCorrect: true,
            divergenceSummary: 'The Event Loop empties the entire Microtask Queue before taking a Macrotask.',
          },
          {
            id: 'async-diag-cp2-c',
            label: 'Call Stack: script',
            ghostDelta: {
              kind: 'queue-next',
              predictedSource: 'call-stack',
              predictedLabel: 'script',
            },
            isCorrect: false,
            misconceptionId: 'SYNC_OVER_ASYNC',
            divergenceSummary: 'The top-level synchronous script already finished at line 11.',
          },
        ],
        whyCheck: {
          question: 'Why did `Promise.then` beat `setTimeout(..., 0)` even though `setTimeout` was called on an earlier line?',
          choices: [
            {
              id: 'w1',
              text: 'Microtask Queue has strict priority over the Macrotask Queue once the Call Stack clears.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because `setTimeout(..., 0)` enforces a mandatory 4ms delay, whereas `Promise.then` runs in the same Macrotask Queue at 0ms.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'async-diag-cp3',
        gateBeforeStepIndex: 6,
        prompt: 'Once both queues finish draining, what is the final console output sequence?',
        focusPanel: 'console',
        consolidationNote: 'Stack (`A`, `D`) -> Microtask (`C`) -> Macrotask (`B`).',
        options: [
          {
            id: 'async-diag-cp3-a',
            label: '["A", "D", "C", "B"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['A', 'D', 'C', 'B'] },
            isCorrect: true,
            divergenceSummary: 'Sync A, D run first; Microtask C runs next; Macrotask B runs last.',
          },
          {
            id: 'async-diag-cp3-b',
            label: '["A", "D", "B", "C"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['A', 'D', 'B', 'C'] },
            isCorrect: false,
            misconceptionId: 'MACRO_BEFORE_MICRO',
            divergenceSummary:
              'You reversed B and C, putting the Macrotask timer ahead of the Promise Microtask.',
          },
          {
            id: 'async-diag-cp3-c',
            label: '["A", "B", "C", "D"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['A', 'B', 'C', 'D'] },
            isCorrect: false,
            misconceptionId: 'SYNC_OVER_ASYNC',
            divergenceSummary: 'You read top-to-bottom as if callbacks executed synchronously.',
          },
        ],
        whyCheck: {
          question: 'What is the Event Loop’s strict execution priority order?',
          choices: [
            {
              id: 'w2',
              text: '1) Run 0ms timers -> 2) Drain Call Stack -> 3) Run Promises.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: '1) Drain Call Stack -> 2) Drain all Microtasks -> 3) Run next Macrotask.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
    perturbVariant: {
      label: 'Change `Promise.then()` to a second `setTimeout(..., 0)`',
      code: ASYNC_DIAG_PERTURB_CODE,
      expectedFinalConsole: ['A', 'D', 'B', 'C'],
      steps: [
        {
          stepIndex: 0,
          line: 11,
          annotation: 'Both B and C are now in the SAME Macrotask Queue; sync A and D finish first.',
          callStack: [],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [
            { id: 'pt1', label: "setTimeout -> log('B')", sourceLine: 3 },
            { id: 'pt2', label: "setTimeout -> log('C')", sourceLine: 7 },
          ],
          consoleOutput: ['A', 'D'],
        },
        {
          stepIndex: 1,
          line: 4,
          annotation: 'Macrotask Queue drains FIFO: "B" executes before "C".',
          callStack: [
            { id: 'pf1', name: "setTimeout -> log('B')", status: 'active', origin: 'macrotask', locals: {} },
          ],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [{ id: 'pt2', label: "setTimeout -> log('C')", sourceLine: 7 }],
          consoleOutput: ['A', 'D', 'B'],
        },
        {
          stepIndex: 2,
          line: 8,
          annotation: 'Second Macrotask logs "C"; final output flips to ["A", "D", "B", "C"].',
          callStack: [],
          heap: [],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: ['A', 'D', 'B', 'C'],
        },
      ],
      takeaway:
        'Moving "C" from a Promise to setTimeout moves it from the Microtask Queue to behind "B" in the Macrotask Queue.',
    },
  },
  {
    id: 'async-transfer',
    conceptId: 'event-loop',
    role: 'transfer-probe',
    pairId: 'pair-event-loop',
    title: 'How `async / await` Maps Onto the Microtask Queue',
    subtitle: 'Unseen Transfer Probe: trace an `await` suspension alongside a `0ms` timer.',
    code: ASYNC_TRANSFER_CODE,
    expectedFinalConsole: ['1:start', '4:sync-end', '2:after-await', '3:timer'],
    visiblePanels: ['stack', 'queues', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 7,
        annotation: 'setTimeout queues Macrotask "3:timer" and returns immediately.',
        callStack: [{ id: 'script', name: 'script', status: 'active', origin: 'call-stack', locals: {} }],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('3:timer')", sourceLine: 7 }],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 2,
        annotation: 'fetchStep() starts synchronously and logs "1:start" BEFORE hitting await.',
        callStack: [
          { id: 'script', name: 'script', status: 'suspended', origin: 'call-stack', locals: {} },
          { id: 'fetch', name: 'fetchStep()', status: 'active', origin: 'call-stack', locals: {} },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('3:timer')", sourceLine: 7 }],
        consoleOutput: ['1:start'],
      },
      {
        stepIndex: 2,
        line: 3,
        annotation: 'Line 3 executes: await Promise.resolve() inside fetchStep().',
        callStack: [{ id: 'script', name: 'script', status: 'active', origin: 'call-stack', locals: {} }],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [{ id: 'm1', label: "await resume -> log('2:after-await')", sourceLine: 4 }],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('3:timer')", sourceLine: 7 }],
        consoleOutput: ['1:start'],
      },
      {
        stepIndex: 3,
        line: 9,
        annotation: 'Caller script runs line 9 ("4:sync-end") synchronously, then empties the Call Stack.',
        callStack: [],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [{ id: 'm1', label: "await resume -> log('2:after-await')", sourceLine: 4 }],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('3:timer')", sourceLine: 7 }],
        consoleOutput: ['1:start', '4:sync-end'],
      },
      {
        stepIndex: 4,
        line: 4,
        annotation: 'Call Stack is empty -> Microtask Queue drains first, resuming fetchStep() after await -> "2:after-await".',
        callStack: [
          {
            id: 'f-await',
            name: "await resume -> log('2:after-await')",
            status: 'active',
            origin: 'microtask',
            locals: {},
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('3:timer')", sourceLine: 7 }],
        consoleOutput: ['1:start', '4:sync-end', '2:after-await'],
      },
      {
        stepIndex: 5,
        line: 7,
        annotation: 'Microtask Queue is empty -> Macrotask "3:timer" executes.',
        callStack: [
          {
            id: 'f-timer',
            name: "setTimeout -> log('3:timer')",
            status: 'active',
            origin: 'macrotask',
            locals: {},
          },
        ],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['1:start', '4:sync-end', '2:after-await', '3:timer'],
      },
      {
        stepIndex: 6,
        line: 9,
        annotation: 'All stacks and queues empty; execution complete.',
        callStack: [],
        heap: [],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['1:start', '4:sync-end', '2:after-await', '3:timer'],
      },
    ],
    checkpoints: [
      {
        id: 'async-trans-cp1',
        gateBeforeStepIndex: 3,
        prompt: '`fetchStep()` hit `await Promise.resolve()` on line 3. What is in the console as line 9 finishes?',
        focusPanel: 'console',
        consolidationNote: '`await` yields control back to synchronous `script` and queues the rest of `fetchStep()` as a Microtask.',
        options: [
          {
            id: 'async-trans-cp1-b',
            label: '["1:start", "2:after-await"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['1:start', '2:after-await'] },
            isCorrect: false,
            misconceptionId: 'SYNC_OVER_ASYNC',
            divergenceSummary:
              'You predicted `2:after-await` ran synchronously; `await` ALWAYS defers the remainder of the async function into a Microtask.',
          },
          {
            id: 'async-trans-cp1-a',
            label: '["1:start", "4:sync-end"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['1:start', '4:sync-end'] },
            isCorrect: true,
            divergenceSummary: 'await paused fetchStep() after "1:start", letting synchronous "4:sync-end" run next.',
          },
          {
            id: 'async-trans-cp1-c',
            label: '["1:start", "3:timer"]',
            ghostDelta: { kind: 'console-next', predictedOutput: ['1:start', '3:timer'] },
            isCorrect: false,
            misconceptionId: 'ZERO_DELAY_IMMEDIATE',
            divergenceSummary: 'The 0ms timer is still waiting in the Macrotask Queue behind synchronous line 9.',
          },
        ],
        whyCheck: {
          question: 'Why did `"4:sync-end"` print before `"2:after-await"` even though `Promise.resolve()` was already fulfilled?',
          choices: [
            {
              id: 'w1',
              text: '`await` always schedules the rest of the `async` function on the Microtask Queue, yielding back to synchronous callers.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because calling `fetchStep()` without `await` pushes the entire function body to the end of the file.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'async-trans-cp2',
        gateBeforeStepIndex: 4,
        prompt: 'The Call Stack is empty after `"4:sync-end"`. Which queued task executes NEXT?',
        focusPanel: 'queues',
        consolidationNote: 'Post-`await` continuations live in the Microtask Queue and therefore outrank `setTimeout`.',
        options: [
          {
            id: 'async-trans-cp2-b',
            label: "Macrotask: setTimeout -> log('3:timer')",
            ghostDelta: {
              kind: 'queue-next',
              predictedSource: 'macrotask',
              predictedLabel: "setTimeout -> log('3:timer')",
            },
            isCorrect: false,
            misconceptionId: 'MACRO_BEFORE_MICRO',
            divergenceSummary:
              'You predicted the earlier `setTimeout` ran first; `await` continuations are Microtasks and preempt Macrotasks.',
          },
          {
            id: 'async-trans-cp2-c',
            label: 'Call Stack: fetchStep() resumes inline',
            ghostDelta: {
              kind: 'queue-next',
              predictedSource: 'call-stack',
              predictedLabel: 'fetchStep()',
            },
            isCorrect: false,
            misconceptionId: 'SYNC_OVER_ASYNC',
            divergenceSummary: 'fetchStep() already yielded off the synchronous Call Stack at line 3.',
          },
          {
            id: 'async-trans-cp2-a',
            label: "Microtask: await resume -> log('2:after-await')",
            ghostDelta: {
              kind: 'queue-next',
              predictedSource: 'microtask',
              predictedLabel: "await resume -> log('2:after-await')",
            },
            isCorrect: true,
            divergenceSummary: 'The post-await continuation is a Microtask and drains before the Macrotask timer.',
          },
        ],
        whyCheck: {
          question: 'Why did `"2:after-await"` run before `"3:timer"`?',
          choices: [
            {
              id: 'w2',
              text: 'Because functions declared with `async` always take priority over `setTimeout`, regardless of queues.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: '`await` resumes via the Microtask Queue, which always empties before Macrotasks (`setTimeout`) run.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
  },
];
