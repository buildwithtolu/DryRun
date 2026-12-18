import type { Challenge } from '../types';

const REF_DIAG_CODE = `const a = { score: 10, meta: { rank: 1 } };
let b = a;
const c = { ...a };

b.score = 20;
b = { score: 0, meta: { rank: 5 } };
c.meta.rank = 99;

console.log(a.score);
console.log(a.meta.rank);`;

const REF_DIAG_PERTURB_CODE = `const a = { score: 10, meta: { rank: 1 } };
let b = a;
const c = structuredClone(a);

b.score = 20;
b = { score: 0, meta: { rank: 5 } };
c.meta.rank = 99;

console.log(a.score);
console.log(a.meta.rank);`;

const REF_TRANSFER_CODE = `function upgrade(profile) {
  profile.tier = "pro";
  profile.limits.max = 50;
  profile = { tier: "free", limits: { max: 5 } };
}

const acct = { tier: "basic", limits: { max: 10 } };
const copy = { ...acct };
upgrade(copy);
console.log(acct.tier);
console.log(acct.limits.max);`;

export const referencesChallenges: Challenge[] = [
  {
    id: 'ref-diag',
    conceptId: 'references',
    role: 'diagnostic',
    pairId: 'pair-references',
    title: 'Aliasing, Reassignment & Shallow Spread',
    subtitle: 'Distinguish mutating a shared heap object from redirecting a variable pointer.',
    code: REF_DIAG_CODE,
    expectedFinalConsole: ['20', '99'],
    verificationProbes: {
      'a.score': 20,
      'b.score': 0,
      'a.meta.rank': 99,
      'c.meta.rank': 99,
    },
    visiblePanels: ['stack', 'heap', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 1,
        annotation: 'Line 1 executes: const a = { score: 10, meta: { rank: 1 } }.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: { a: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' } },
          },
        ],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Nested meta',
            entries: { rank: { kind: 'primitive', display: '1' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 2,
        annotation: 'Line 2 executes: let b = a.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              b: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
            },
          },
        ],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a, b)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Nested meta',
            entries: { rank: { kind: 'primitive', display: '1' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 2,
        line: 3,
        annotation: 'Line 3 executes: const c = { ...a }.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              b: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              c: { kind: 'heap-ref', heapId: 'objC', addressTag: '@0x2C' },
            },
          },
        ],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a, b)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objC',
            addressTag: '@0x2C',
            label: 'Object (c)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Object (meta)',
            entries: { rank: { kind: 'primitive', display: '1' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 3,
        line: 5,
        annotation: 'b.score = 20 mutates @0x1A in place; a.score now reads 20.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              b: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              c: { kind: 'heap-ref', heapId: 'objC', addressTag: '@0x2C' },
            },
          },
        ],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a, b)',
            mutatedOnStep: true,
            entries: {
              score: { kind: 'primitive', display: '20' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objC',
            addressTag: '@0x2C',
            label: 'Object (c)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Object (meta)',
            entries: { rank: { kind: 'primitive', display: '1' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 4,
        line: 6,
        annotation: 'b = { ... } redirects b to a brand-new @0x3D; a stays on @0x1A (score = 20).',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              b: { kind: 'heap-ref', heapId: 'objBNew', addressTag: '@0x3D' },
              c: { kind: 'heap-ref', heapId: 'objC', addressTag: '@0x2C' },
            },
          },
        ],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a)',
            entries: {
              score: { kind: 'primitive', display: '20' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objC',
            addressTag: '@0x2C',
            label: 'Object (c)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objBNew',
            addressTag: '@0x3D',
            label: 'New Object (b)',
            mutatedOnStep: true,
            entries: {
              score: { kind: 'primitive', display: '0' },
              meta: { kind: 'heap-ref', heapId: 'objBMeta', addressTag: '@0x3E' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Object (meta)',
            entries: { rank: { kind: 'primitive', display: '1' } },
          },
          {
            id: 'objBMeta',
            addressTag: '@0x3E',
            label: 'Nested meta (b)',
            entries: { rank: { kind: 'primitive', display: '5' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 5,
        line: 7,
        annotation: 'c.meta.rank = 99 mutates shared @0x1B; both c.meta and a.meta observe 99.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              a: { kind: 'heap-ref', heapId: 'objA', addressTag: '@0x1A' },
              b: { kind: 'heap-ref', heapId: 'objBNew', addressTag: '@0x3D' },
              c: { kind: 'heap-ref', heapId: 'objC', addressTag: '@0x2C' },
            },
          },
        ],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a)',
            entries: {
              score: { kind: 'primitive', display: '20' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objC',
            addressTag: '@0x2C',
            label: 'Shallow Clone (c)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objBNew',
            addressTag: '@0x3D',
            label: 'New Object (b)',
            entries: {
              score: { kind: 'primitive', display: '0' },
              meta: { kind: 'heap-ref', heapId: 'objBMeta', addressTag: '@0x3E' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Shared Nested meta (a, c)',
            mutatedOnStep: true,
            entries: { rank: { kind: 'primitive', display: '99' } },
          },
          {
            id: 'objBMeta',
            addressTag: '@0x3E',
            label: 'Nested meta (b)',
            entries: { rank: { kind: 'primitive', display: '5' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 6,
        line: 10,
        annotation: 'Log a.score (20) and a.meta.rank (99); program finishes.',
        callStack: [],
        heap: [
          {
            id: 'objA',
            addressTag: '@0x1A',
            label: 'Object (a)',
            entries: {
              score: { kind: 'primitive', display: '20' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objC',
            addressTag: '@0x2C',
            label: 'Shallow Clone (c)',
            entries: {
              score: { kind: 'primitive', display: '10' },
              meta: { kind: 'heap-ref', heapId: 'objMeta', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objBNew',
            addressTag: '@0x3D',
            label: 'New Object (b)',
            entries: {
              score: { kind: 'primitive', display: '0' },
              meta: { kind: 'heap-ref', heapId: 'objBMeta', addressTag: '@0x3E' },
            },
          },
          {
            id: 'objMeta',
            addressTag: '@0x1B',
            label: 'Shared Nested meta (a, c)',
            entries: { rank: { kind: 'primitive', display: '99' } },
          },
          {
            id: 'objBMeta',
            addressTag: '@0x3E',
            label: 'Nested meta (b)',
            entries: { rank: { kind: 'primitive', display: '5' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['20', '99'],
      },
    ],
    checkpoints: [
      {
        id: 'ref-diag-cp1',
        gateBeforeStepIndex: 3,
        prompt: 'Line 5 runs `b.score = 20`. What is `a.score` at heap `@0x1A`?',
        focusPanel: 'heap',
        consolidationNote: '`let b = a` copied the heap pointer `@0x1A`, so both variables point at the same object.',
        options: [
          {
            id: 'ref-diag-cp1-b',
            label: '10',
            ghostDelta: { kind: 'heap-field', heapId: 'objA', field: 'score', predictedDisplay: '10' },
            isCorrect: false,
            misconceptionId: 'COPY_ON_ASSIGN',
            divergenceSummary:
              'You predicted a.score stayed 10, assuming b = a cloned the object; object assignment copies only the reference.',
          },
          {
            id: 'ref-diag-cp1-a',
            label: '20',
            ghostDelta: { kind: 'heap-field', heapId: 'objA', field: 'score', predictedDisplay: '20' },
            isCorrect: true,
            divergenceSummary: 'a and b hold the same @0x1A reference, so b.score = 20 mutates a.score.',
          },
        ],
        whyCheck: {
          question: 'Why did changing `b.score` also change `a.score`?',
          choices: [
            {
              id: 'w2',
              text: 'Because `let b = a` permanently links variable names `b` and `a` together, so even reassigning `b` later overwrites `a`.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: 'Because `let b = a` copied only the memory address `@0x1A`, not the object itself.',
              isCorrect: true,
            },
          ],
        },
      },
      {
        id: 'ref-diag-cp2',
        gateBeforeStepIndex: 4,
        prompt: 'Line 6 runs `b = { score: 0, meta: { rank: 5 } }`. Now what is `a.score`?',
        focusPanel: 'heap',
        consolidationNote: 'Reassigning `b = ...` redirects only `b`’s pointer; `a` still points to `@0x1A`.',
        options: [
          {
            id: 'ref-diag-cp2-a',
            label: '20',
            ghostDelta: { kind: 'heap-field', heapId: 'objA', field: 'score', predictedDisplay: '20' },
            isCorrect: true,
            divergenceSummary: 'Reassigning b only moves b’s pointer to @0x3D; @0x1A is untouched.',
          },
          {
            id: 'ref-diag-cp2-b',
            label: '0',
            ghostDelta: { kind: 'heap-field', heapId: 'objA', field: 'score', predictedDisplay: '0' },
            isCorrect: false,
            misconceptionId: 'REASSIGN_MUTATES_ORIGIN',
            divergenceSummary:
              'You predicted a.score became 0, confusing variable reassignment (`b = ...`) with object mutation (`b.score = ...`).',
          },
          {
            id: 'ref-diag-cp2-c',
            label: '10',
            ghostDelta: { kind: 'heap-field', heapId: 'objA', field: 'score', predictedDisplay: '10' },
            isCorrect: false,
            misconceptionId: 'COPY_ON_ASSIGN',
            divergenceSummary: 'Object @0x1A already holds score 20 from line 5 and was not reset.',
          },
        ],
        whyCheck: {
          question: 'What is the difference between `b.score = 20` and `b = { score: 0 }`?',
          choices: [
            {
              id: 'w1',
              text: '`b.score = 20` mutates the shared object at `@0x1A`; `b = { ... }` points `b` to a brand-new object.',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Both operations overwrite `@0x1A`, except `{ ... }` clears nested properties.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'ref-diag-cp3',
        gateBeforeStepIndex: 5,
        prompt: 'Line 7 runs `c.meta.rank = 99`. What is `a.meta.rank` at `@0x1B`?',
        focusPanel: 'heap',
        consolidationNote: 'Object spread `{ ...a }` is shallow: nested `meta` still shares `@0x1B`.',
        options: [
          {
            id: 'ref-diag-cp3-b',
            label: '1',
            ghostDelta: { kind: 'heap-field', heapId: 'objMeta', field: 'rank', predictedDisplay: '1' },
            isCorrect: false,
            misconceptionId: 'SHALLOW_CLONE_ILLUSION',
            divergenceSummary:
              'You predicted a.meta.rank stayed 1, assuming `{ ...a }` deep-copied nested objects; spread only copies 1 level deep.',
          },
          {
            id: 'ref-diag-cp3-c',
            label: '5',
            ghostDelta: { kind: 'heap-field', heapId: 'objMeta', field: 'rank', predictedDisplay: '5' },
            isCorrect: false,
            misconceptionId: 'REASSIGN_MUTATES_ORIGIN',
            divergenceSummary: 'b now points to an independent @0x3E object and does not affect @0x1B.',
          },
          {
            id: 'ref-diag-cp3-a',
            label: '99',
            ghostDelta: { kind: 'heap-field', heapId: 'objMeta', field: 'rank', predictedDisplay: '99' },
            isCorrect: true,
            divergenceSummary: 'Spread only copied top-level keys; c.meta and a.meta share @0x1B.',
          },
        ],
        whyCheck: {
          question: 'Why did mutating `c.meta.rank` change `a.meta.rank` even though `c = { ...a }` created `@0x2C`?',
          choices: [
            {
              id: 'w2',
              text: 'Because `const` prevents `c` from creating new nested heap objects.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: '`{ ...a }` only creates a new outer shell (`@0x2C`); `c.meta` still copied the pointer `@0x1B`.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
    perturbVariant: {
      label: 'Swap `{ ...a }` for `structuredClone(a)`',
      code: REF_DIAG_PERTURB_CODE,
      expectedFinalConsole: ['20', '1'],
      verificationProbes: {
        'a.score': 20,
        'a.meta.rank': 1,
        'c.meta.rank': 99,
      },
      steps: [
        {
          stepIndex: 0,
          line: 3,
          annotation: 'structuredClone(a) recursively allocates a separate nested @0x2D for c.meta!',
          callStack: [
            {
              id: 'pmain',
              name: 'main()',
              status: 'active',
              origin: 'call-stack',
              locals: {
                a: { kind: 'heap-ref', heapId: 'pA', addressTag: '@0x1A' },
                b: { kind: 'heap-ref', heapId: 'pA', addressTag: '@0x1A' },
                c: { kind: 'heap-ref', heapId: 'pC', addressTag: '@0x2C' },
              },
            },
          ],
          heap: [
            {
              id: 'pA',
              addressTag: '@0x1A',
              label: 'Object (a, b)',
              entries: {
                score: { kind: 'primitive', display: '10' },
                meta: { kind: 'heap-ref', heapId: 'pMetaA', addressTag: '@0x1B' },
              },
            },
            {
              id: 'pC',
              addressTag: '@0x2C',
              label: 'Deep Clone (c)',
              entries: {
                score: { kind: 'primitive', display: '10' },
                meta: { kind: 'heap-ref', heapId: 'pMetaC', addressTag: '@0x2D' },
              },
            },
            {
              id: 'pMetaA',
              addressTag: '@0x1B',
              label: 'Nested meta (a)',
              entries: { rank: { kind: 'primitive', display: '1' } },
            },
            {
              id: 'pMetaC',
              addressTag: '@0x2D',
              label: 'Cloned meta (c)',
              mutatedOnStep: true,
              entries: { rank: { kind: 'primitive', display: '1' } },
            },
          ],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: [],
        },
        {
          stepIndex: 1,
          line: 7,
          annotation: 'c.meta.rank = 99 mutates only @0x2D; a.meta (@0x1B) remains 1.',
          callStack: [
            {
              id: 'pmain',
              name: 'main()',
              status: 'active',
              origin: 'call-stack',
              locals: {
                a: { kind: 'heap-ref', heapId: 'pA', addressTag: '@0x1A' },
                b: { kind: 'heap-ref', heapId: 'pB', addressTag: '@0x3D' },
                c: { kind: 'heap-ref', heapId: 'pC', addressTag: '@0x2C' },
              },
            },
          ],
          heap: [
            {
              id: 'pA',
              addressTag: '@0x1A',
              label: 'Object (a)',
              entries: {
                score: { kind: 'primitive', display: '20' },
                meta: { kind: 'heap-ref', heapId: 'pMetaA', addressTag: '@0x1B' },
              },
            },
            {
              id: 'pC',
              addressTag: '@0x2C',
              label: 'Deep Clone (c)',
              entries: {
                score: { kind: 'primitive', display: '10' },
                meta: { kind: 'heap-ref', heapId: 'pMetaC', addressTag: '@0x2D' },
              },
            },
            {
              id: 'pB',
              addressTag: '@0x3D',
              label: 'New Object (b)',
              entries: {
                score: { kind: 'primitive', display: '0' },
                meta: { kind: 'heap-ref', heapId: 'pMetaB', addressTag: '@0x3E' },
              },
            },
            {
              id: 'pMetaA',
              addressTag: '@0x1B',
              label: 'Nested meta (a)',
              entries: { rank: { kind: 'primitive', display: '1' } },
            },
            {
              id: 'pMetaC',
              addressTag: '@0x2D',
              label: 'Cloned meta (c)',
              mutatedOnStep: true,
              entries: { rank: { kind: 'primitive', display: '99' } },
            },
            {
              id: 'pMetaB',
              addressTag: '@0x3E',
              label: 'Nested meta (b)',
              entries: { rank: { kind: 'primitive', display: '5' } },
            },
          ],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: [],
        },
        {
          stepIndex: 2,
          line: 10,
          annotation: 'Final output changes from [20, 99] to [20, 1].',
          callStack: [],
          heap: [
            {
              id: 'pA',
              addressTag: '@0x1A',
              label: 'Object (a)',
              entries: {
                score: { kind: 'primitive', display: '20' },
                meta: { kind: 'heap-ref', heapId: 'pMetaA', addressTag: '@0x1B' },
              },
            },
            {
              id: 'pC',
              addressTag: '@0x2C',
              label: 'Deep Clone (c)',
              entries: {
                score: { kind: 'primitive', display: '10' },
                meta: { kind: 'heap-ref', heapId: 'pMetaC', addressTag: '@0x2D' },
              },
            },
            {
              id: 'pB',
              addressTag: '@0x3D',
              label: 'New Object (b)',
              entries: {
                score: { kind: 'primitive', display: '0' },
                meta: { kind: 'heap-ref', heapId: 'pMetaB', addressTag: '@0x3E' },
              },
            },
            {
              id: 'pMetaA',
              addressTag: '@0x1B',
              label: 'Nested meta (a)',
              entries: { rank: { kind: 'primitive', display: '1' } },
            },
            {
              id: 'pMetaC',
              addressTag: '@0x2D',
              label: 'Cloned meta (c)',
              entries: { rank: { kind: 'primitive', display: '99' } },
            },
            {
              id: 'pMetaB',
              addressTag: '@0x3E',
              label: 'Nested meta (b)',
              entries: { rank: { kind: 'primitive', display: '5' } },
            },
          ],
          closureEnvs: [],
          microtaskQueue: [],
          macrotaskQueue: [],
          consoleOutput: ['20', '1'],
        },
      ],
      takeaway:
        'structuredClone severs the hidden nested pointer arrow (@0x1B vs @0x2D), isolating c.meta from a.meta.',
    },
  },
  {
    id: 'ref-transfer',
    conceptId: 'references',
    role: 'transfer-probe',
    pairId: 'pair-references',
    title: 'Pass-by-Value Reference in Function Calls',
    subtitle: 'Unseen Transfer Probe: trace shallow aliasing & parameter reassignment across a function boundary.',
    code: REF_TRANSFER_CODE,
    expectedFinalConsole: ['basic', '50'],
    verificationProbes: {
      'acct.tier': 'basic',
      'acct.limits.max': 50,
      'copy.tier': 'pro',
    },
    visiblePanels: ['stack', 'heap', 'console'],
    steps: [
      {
        stepIndex: 0,
        line: 8,
        annotation: 'Initialize acct (@0x1A) and const copy = { ...acct } (@0x2A).',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'active',
            origin: 'call-stack',
            locals: {
              acct: { kind: 'heap-ref', heapId: 'objAcct', addressTag: '@0x1A' },
              copy: { kind: 'heap-ref', heapId: 'objCopy', addressTag: '@0x2A' },
            },
          },
        ],
        heap: [
          {
            id: 'objAcct',
            addressTag: '@0x1A',
            label: 'Object (acct)',
            entries: {
              tier: { kind: 'primitive', display: '"basic"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objCopy',
            addressTag: '@0x2A',
            label: 'Object (copy)',
            entries: {
              tier: { kind: 'primitive', display: '"basic"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objLimits',
            addressTag: '@0x1B',
            label: 'Object (limits)',
            entries: { max: { kind: 'primitive', display: '10' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 1,
        line: 2,
        annotation: 'upgrade(copy) sets profile.tier = "pro" on @0x2A.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'suspended',
            origin: 'call-stack',
            locals: {
              acct: { kind: 'heap-ref', heapId: 'objAcct', addressTag: '@0x1A' },
              copy: { kind: 'heap-ref', heapId: 'objCopy', addressTag: '@0x2A' },
            },
          },
          {
            id: 'upg',
            name: 'upgrade(profile)',
            status: 'active',
            origin: 'call-stack',
            locals: {
              profile: { kind: 'heap-ref', heapId: 'objCopy', addressTag: '@0x2A' },
            },
          },
        ],
        heap: [
          {
            id: 'objAcct',
            addressTag: '@0x1A',
            label: 'Object (acct)',
            entries: {
              tier: { kind: 'primitive', display: '"basic"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objCopy',
            addressTag: '@0x2A',
            label: 'Object (copy, profile)',
            mutatedOnStep: true,
            entries: {
              tier: { kind: 'primitive', display: '"pro"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objLimits',
            addressTag: '@0x1B',
            label: 'Object (limits)',
            entries: { max: { kind: 'primitive', display: '10' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 2,
        line: 3,
        annotation: 'profile.limits.max = 50 mutates shared @0x1B, affecting acct.limits.max too.',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'suspended',
            origin: 'call-stack',
            locals: {
              acct: { kind: 'heap-ref', heapId: 'objAcct', addressTag: '@0x1A' },
              copy: { kind: 'heap-ref', heapId: 'objCopy', addressTag: '@0x2A' },
            },
          },
          {
            id: 'upg',
            name: 'upgrade(profile)',
            status: 'active',
            origin: 'call-stack',
            locals: {
              profile: { kind: 'heap-ref', heapId: 'objCopy', addressTag: '@0x2A' },
            },
          },
        ],
        heap: [
          {
            id: 'objAcct',
            addressTag: '@0x1A',
            label: 'Object (acct)',
            entries: {
              tier: { kind: 'primitive', display: '"basic"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objCopy',
            addressTag: '@0x2A',
            label: 'Object (copy, profile)',
            entries: {
              tier: { kind: 'primitive', display: '"pro"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objLimits',
            addressTag: '@0x1B',
            label: 'Shared limits',
            mutatedOnStep: true,
            entries: { max: { kind: 'primitive', display: '50' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 3,
        line: 4,
        annotation: 'profile = { tier: "free" } rebinds local parameter `profile` to @0x3A; `copy` stays on @0x2A ("pro").',
        callStack: [
          {
            id: 'main',
            name: 'main()',
            status: 'suspended',
            origin: 'call-stack',
            locals: {
              acct: { kind: 'heap-ref', heapId: 'objAcct', addressTag: '@0x1A' },
              copy: { kind: 'heap-ref', heapId: 'objCopy', addressTag: '@0x2A' },
            },
          },
          {
            id: 'upg',
            name: 'upgrade(profile)',
            status: 'returning',
            origin: 'call-stack',
            locals: {
              profile: { kind: 'heap-ref', heapId: 'objFree', addressTag: '@0x3A' },
            },
            returnValue: 'undefined',
          },
        ],
        heap: [
          {
            id: 'objAcct',
            addressTag: '@0x1A',
            label: 'Object (acct)',
            entries: {
              tier: { kind: 'primitive', display: '"basic"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objCopy',
            addressTag: '@0x2A',
            label: 'Shallow Copy (copy)',
            entries: {
              tier: { kind: 'primitive', display: '"pro"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objLimits',
            addressTag: '@0x1B',
            label: 'Shared limits',
            entries: { max: { kind: 'primitive', display: '50' } },
          },
          {
            id: 'objFree',
            addressTag: '@0x3A',
            label: 'Local Reassign (profile)',
            mutatedOnStep: true,
            entries: {
              tier: { kind: 'primitive', display: '"free"' },
              limits: { kind: 'heap-ref', heapId: 'objFreeLimits', addressTag: '@0x3B' },
            },
          },
          {
            id: 'objFreeLimits',
            addressTag: '@0x3B',
            label: 'Local limits',
            entries: { max: { kind: 'primitive', display: '5' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: [],
      },
      {
        stepIndex: 4,
        line: 11,
        annotation: 'upgrade() pops; console logs acct.tier ("basic") and acct.limits.max (50).',
        callStack: [],
        heap: [
          {
            id: 'objAcct',
            addressTag: '@0x1A',
            label: 'Object (acct)',
            entries: {
              tier: { kind: 'primitive', display: '"basic"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objCopy',
            addressTag: '@0x2A',
            label: 'Shallow Copy (copy)',
            entries: {
              tier: { kind: 'primitive', display: '"pro"' },
              limits: { kind: 'heap-ref', heapId: 'objLimits', addressTag: '@0x1B' },
            },
          },
          {
            id: 'objLimits',
            addressTag: '@0x1B',
            label: 'Shared limits',
            entries: { max: { kind: 'primitive', display: '50' } },
          },
        ],
        closureEnvs: [],
        microtaskQueue: [],
        macrotaskQueue: [],
        consoleOutput: ['basic', '50'],
      },
    ],
    checkpoints: [
      {
        id: 'ref-trans-cp1',
        gateBeforeStepIndex: 2,
        prompt: 'Inside `upgrade(copy)`, line 3 runs `profile.limits.max = 50`. What is `acct.limits.max` at `@0x1B`?',
        focusPanel: 'heap',
        consolidationNote: 'Shallow `{ ...acct }` left `limits` pointing to the same `@0x1B` object.',
        options: [
          {
            id: 'ref-trans-cp1-b',
            label: '10',
            ghostDelta: { kind: 'heap-field', heapId: 'objLimits', field: 'max', predictedDisplay: '10' },
            isCorrect: false,
            misconceptionId: 'SHALLOW_CLONE_ILLUSION',
            divergenceSummary:
              'You predicted 10, forgetting that `{ ...acct }` only shallow-copies top-level fields and still shares `limits`.',
          },
          {
            id: 'ref-trans-cp1-a',
            label: '50',
            ghostDelta: { kind: 'heap-field', heapId: 'objLimits', field: 'max', predictedDisplay: '50' },
            isCorrect: true,
            divergenceSummary: 'copy.limits and acct.limits still share @0x1B.',
          },
          {
            id: 'ref-trans-cp1-c',
            label: '5',
            ghostDelta: { kind: 'heap-field', heapId: 'objLimits', field: 'max', predictedDisplay: '5' },
            isCorrect: false,
            misconceptionId: 'REASSIGN_MUTATES_ORIGIN',
            divergenceSummary: 'Line 3 sets max = 50 directly on @0x1B before line 4 even runs.',
          },
        ],
        whyCheck: {
          question: 'Why could `upgrade(copy)` change `acct.limits.max` even though `copy` was spread from `acct`?',
          choices: [
            {
              id: 'w1',
              text: '`{ ...acct }` only created a new outer `copy` shell; `copy.limits` still pointed to `acct.limits` (`@0x1B`).',
              isCorrect: true,
            },
            {
              id: 'w2',
              text: 'Because calling a function passes every variable in scope by reference.',
              isCorrect: false,
            },
          ],
        },
      },
      {
        id: 'ref-trans-cp2',
        gateBeforeStepIndex: 3,
        prompt: 'Line 4 runs `profile = { tier: "free", ... }`. What is `copy.tier` at `@0x2A` afterward?',
        focusPanel: 'heap',
        consolidationNote: 'Function parameters hold a copy of the reference; reassigning `profile` never redirects `copy`.',
        options: [
          {
            id: 'ref-trans-cp2-b',
            label: '"free"',
            ghostDelta: { kind: 'heap-field', heapId: 'objCopy', field: 'tier', predictedDisplay: '"free"' },
            isCorrect: false,
            misconceptionId: 'REASSIGN_MUTATES_ORIGIN',
            divergenceSummary:
              'You predicted "free", assuming parameter reassignment overwrote caller variable `copy`, but it only rebound local `profile`.',
          },
          {
            id: 'ref-trans-cp2-c',
            label: '"basic"',
            ghostDelta: { kind: 'heap-field', heapId: 'objCopy', field: 'tier', predictedDisplay: '"basic"' },
            isCorrect: false,
            misconceptionId: 'COPY_ON_ASSIGN',
            divergenceSummary:
              'You predicted "basic", forgetting line 2 mutated @0x2A in place before line 4 reassigned `profile`.',
          },
          {
            id: 'ref-trans-cp2-a',
            label: '"pro"',
            ghostDelta: { kind: 'heap-field', heapId: 'objCopy', field: 'tier', predictedDisplay: '"pro"' },
            isCorrect: true,
            divergenceSummary: 'Line 4 only redirects local parameter `profile` to @0x3A; `copy` stays on @0x2A.',
          },
        ],
        whyCheck: {
          question: 'Why did `profile.tier = "pro"` affect `copy.tier` while `profile = { tier: "free" }` did not?',
          choices: [
            {
              id: 'w2',
              text: 'Because passing `copy` into `upgrade` binds `profile` directly to `copy`, except `const copy` blocked the second assignment.',
              isCorrect: false,
            },
            {
              id: 'w1',
              text: 'Property mutation modifies the shared `@0x2A` heap object; parameter reassignment only changes local `profile`.',
              isCorrect: true,
            },
          ],
        },
      },
    ],
  },
];
