import type { GhostComparison, GhostDelta, PanelId, RuntimeSnapshot, ValueRef } from './types';

function formatValueRef(ref: ValueRef | undefined): string {
  if (!ref) return 'undefined';
  if (ref.kind === 'primitive') return ref.display;
  if (ref.kind === 'heap-ref') return ref.addressTag;
  return `fn ${ref.label}`;
}

function formatConsoleList(items: string[]): string {
  return items.length === 0 ? '(empty)' : `[${items.map((x) => JSON.stringify(x)).join(', ')}]`;
}

export function computeGhostComparison(
  delta: GhostDelta,
  actualSnapshot: RuntimeSnapshot,
  focusPanel: PanelId
): GhostComparison {
  switch (delta.kind) {
    case 'console-next': {
      const predictedDisplay = formatConsoleList(delta.predictedOutput);
      const actualDisplay = formatConsoleList(actualSnapshot.consoleOutput);
      return {
        focusPanel,
        deltaKind: delta.kind,
        targetLabel: 'Console Output',
        predictedDisplay,
        actualDisplay,
        matched: predictedDisplay === actualDisplay,
      };
    }

    case 'heap-field': {
      const obj = actualSnapshot.heap.find((h) => h.id === delta.heapId);
      const fieldVal = obj ? formatValueRef(obj.entries[delta.field]) : 'missing-object';
      const objLabel = obj ? `${obj.addressTag}.${delta.field}` : `${delta.heapId}.${delta.field}`;
      return {
        focusPanel,
        deltaKind: delta.kind,
        targetLabel: `Heap ${objLabel}`,
        predictedDisplay: delta.predictedDisplay,
        actualDisplay: fieldVal,
        matched: delta.predictedDisplay === fieldVal,
      };
    }

    case 'stack-next': {
      const topFrame = actualSnapshot.callStack[actualSnapshot.callStack.length - 1];
      const actualTop = topFrame ? topFrame.name : 'STACK_EMPTY';
      return {
        focusPanel,
        deltaKind: delta.kind,
        targetLabel: 'Active Top Stack Frame',
        predictedDisplay:
          delta.predictedTopFrame === 'STACK_EMPTY' ? '(Stack Empty)' : delta.predictedTopFrame,
        actualDisplay: actualTop === 'STACK_EMPTY' ? '(Stack Empty)' : actualTop,
        matched: delta.predictedTopFrame === actualTop,
      };
    }

    case 'queue-next': {
      const topStack = actualSnapshot.callStack[actualSnapshot.callStack.length - 1];
      const actualDisplay = topStack
        ? `${topStack.origin ?? 'call-stack'}: ${topStack.name}`
        : actualSnapshot.microtaskQueue[0]
          ? `microtask: ${actualSnapshot.microtaskQueue[0].label}`
          : actualSnapshot.macrotaskQueue[0]
            ? `macrotask: ${actualSnapshot.macrotaskQueue[0].label}`
            : actualSnapshot.annotation;

      const predictedDisplay = `${delta.predictedSource}: ${delta.predictedLabel}`;
      return {
        focusPanel,
        deltaKind: delta.kind,
        targetLabel: 'Event Loop Next Execution',
        predictedDisplay,
        actualDisplay,
        matched: predictedDisplay === actualDisplay,
      };
    }

    case 'closure-binding': {
      const env = actualSnapshot.closureEnvs.find((e) => e.id === delta.envId);
      const actualVal = env ? (env.bindings[delta.binding] ?? 'undefined') : 'missing-env';
      const envLabel = env ? `${env.label} -> ${delta.binding}` : `${delta.envId}.${delta.binding}`;
      return {
        focusPanel,
        deltaKind: delta.kind,
        targetLabel: `Closure ${envLabel}`,
        predictedDisplay: delta.predictedDisplay,
        actualDisplay: actualVal,
        matched: delta.predictedDisplay === actualVal,
      };
    }

    case 'return-value': {
      const frame =
        actualSnapshot.callStack.find((f) => f.name === delta.frameName) ??
        actualSnapshot.callStack[actualSnapshot.callStack.length - 1];
      const actualRet = frame?.returnValue ?? 'none';
      return {
        focusPanel,
        deltaKind: delta.kind,
        targetLabel: `Return from ${delta.frameName}`,
        predictedDisplay: delta.predictedReturn,
        actualDisplay: actualRet,
        matched: delta.predictedReturn === actualRet,
      };
    }
  }
}
