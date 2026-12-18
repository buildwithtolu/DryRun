import { describe, expect, it } from 'vitest';
import { computeGhostComparison, type RuntimeSnapshot } from '@dryrun/engine';

const sampleSnapshot: RuntimeSnapshot = {
  stepIndex: 3,
  line: 6,
  annotation: 'Mutated userA.score via alias userB and queued microtask.',
  callStack: [
    {
      id: 'f1',
      name: 'main()',
      status: 'suspended',
      locals: {
        userA: { kind: 'heap-ref', heapId: 'obj1', addressTag: '@0x1A' },
      },
    },
    {
      id: 'f2',
      name: 'trace(1)',
      status: 'returning',
      locals: { n: { kind: 'primitive', display: '1' } },
      returnValue: '2',
    },
  ],
  heap: [
    {
      id: 'obj1',
      addressTag: '@0x1A',
      label: 'Object',
      entries: {
        score: { kind: 'primitive', display: '20' },
      },
      mutatedOnStep: true,
    },
  ],
  closureEnvs: [
    {
      id: 'env1',
      label: 'Loop Env (var i)',
      bindings: { i: '3' },
      shared: true,
    },
  ],
  microtaskQueue: [{ id: 'm1', label: "Promise.then -> log('C')", sourceLine: 4 }],
  macrotaskQueue: [{ id: 't1', label: "setTimeout -> log('B')", sourceLine: 3 }],
  consoleOutput: ['A', 'D'],
};

describe('computeGhostComparison (all 6 GhostDelta variants)', () => {
  it('diffs console-next accurately', () => {
    const miss = computeGhostComparison(
      { kind: 'console-next', predictedOutput: ['A', 'B'] },
      sampleSnapshot,
      'console'
    );
    expect(miss.matched).toBe(false);
    expect(miss.predictedDisplay).toBe('["A", "B"]');
    expect(miss.actualDisplay).toBe('["A", "D"]');

    const hit = computeGhostComparison(
      { kind: 'console-next', predictedOutput: ['A', 'D'] },
      sampleSnapshot,
      'console'
    );
    expect(hit.matched).toBe(true);
  });

  it('diffs heap-field accurately using addressTag label', () => {
    const miss = computeGhostComparison(
      { kind: 'heap-field', heapId: 'obj1', field: 'score', predictedDisplay: '10' },
      sampleSnapshot,
      'heap'
    );
    expect(miss.matched).toBe(false);
    expect(miss.targetLabel).toBe('Heap @0x1A.score');
    expect(miss.predictedDisplay).toBe('10');
    expect(miss.actualDisplay).toBe('20');
  });

  it('diffs stack-next active top frame and STACK_EMPTY', () => {
    const miss = computeGhostComparison(
      { kind: 'stack-next', predictedTopFrame: 'STACK_EMPTY' },
      sampleSnapshot,
      'stack'
    );
    expect(miss.matched).toBe(false);
    expect(miss.predictedDisplay).toBe('(Stack Empty)');
    expect(miss.actualDisplay).toBe('trace(1)');
  });

  it('diffs queue-next when stack is empty vs active, including dequeued microtask origin', () => {
    const emptyStackSnap: RuntimeSnapshot = {
      ...sampleSnapshot,
      callStack: [],
    };
    const miss = computeGhostComparison(
      {
        kind: 'queue-next',
        predictedSource: 'macrotask',
        predictedLabel: "setTimeout -> log('B')",
      },
      emptyStackSnap,
      'queues'
    );
    expect(miss.matched).toBe(false);
    expect(miss.actualDisplay).toBe("microtask: Promise.then -> log('C')");

    const dequeuedMicrotaskSnap: RuntimeSnapshot = {
      ...sampleSnapshot,
      callStack: [
        {
          id: 'f-micro',
          name: "Promise.then -> log('C')",
          status: 'active',
          origin: 'microtask',
          locals: {},
        },
      ],
      microtaskQueue: [],
    };
    const hit = computeGhostComparison(
      {
        kind: 'queue-next',
        predictedSource: 'microtask',
        predictedLabel: "Promise.then -> log('C')",
      },
      dequeuedMicrotaskSnap,
      'queues'
    );
    expect(hit.matched).toBe(true);
    expect(hit.actualDisplay).toBe("microtask: Promise.then -> log('C')");
  });

  it('diffs closure-binding values', () => {
    const miss = computeGhostComparison(
      { kind: 'closure-binding', envId: 'env1', binding: 'i', predictedDisplay: '0' },
      sampleSnapshot,
      'closures'
    );
    expect(miss.matched).toBe(false);
    expect(miss.actualDisplay).toBe('3');
  });

  it('diffs return-value from returning frame', () => {
    const hit = computeGhostComparison(
      { kind: 'return-value', frameName: 'trace(1)', predictedReturn: '2' },
      sampleSnapshot,
      'stack'
    );
    expect(hit.matched).toBe(true);
  });
});
