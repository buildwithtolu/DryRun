import type { MisconceptionId, MisconceptionMeta } from './types';

export const MISCONCEPTIONS: Record<MisconceptionId, MisconceptionMeta> = {
  STACK_COLLAPSE: {
    id: 'STACK_COLLAPSE',
    conceptId: 'recursion',
    title: 'Call-Stack Collapse (Forward-Loop Fallacy)',
    shortTag: 'Stack Collapse',
    brokenBelief:
      'Assumes hitting the recursive base case immediately terminates the entire function call chain like breaking out of a loop.',
    runtimeRule:
      'Returning from a base case only pops the top stack frame; every suspended caller frame resumes right after its recursive call.',
    evidenceSource: 'OCR A-Level Computer Science (H446 Paper 2, 2023–2024 Examiners’ Reports)',
  },
  POST_CALL_BLINDNESS: {
    id: 'POST_CALL_BLINDNESS',
    conceptId: 'recursion',
    title: 'Post-Recursion Unwind Blindness',
    shortTag: 'Unwind Order',
    brokenBelief:
      'Assumes statements placed after a recursive call execute in top-down call order (n, n-1, ... 1) rather than LIFO unwind order (1, 2, ... n).',
    runtimeRule:
      'The call stack is Last-In, First-Out (LIFO): deepest frames finish first, so post-call work executes from the innermost frame outward.',
    evidenceSource: 'OCR A-Level CS H446 & r/learnprogramming recursion mental-model threads',
  },
  BASE_CASE_OVERWRITE: {
    id: 'BASE_CASE_OVERWRITE',
    conceptId: 'recursion',
    title: 'Shared Local Variable Overwrite',
    shortTag: 'Frame Isolation',
    brokenBelief:
      'Assumes decrementing or modifying parameter n in a deeper recursive call overwrites n inside earlier caller frames.',
    runtimeRule:
      'Each function invocation allocates its own isolated stack frame with independent local parameters and variables.',
    evidenceSource: 'AP Computer Science A Chief Reader Reports & CS1 recursion diagnostics',
  },
  COPY_ON_ASSIGN: {
    id: 'COPY_ON_ASSIGN',
    conceptId: 'references',
    title: 'Copy-on-Assign Object Illusion',
    shortTag: 'Copy on Assign',
    brokenBelief:
      'Assumes `const b = a` duplicates the object in memory so mutating `b.prop` leaves `a.prop` untouched.',
    runtimeRule:
      'Assigning an object variable copies only its heap reference (address tag), creating two aliases pointing to the exact same heap object.',
    evidenceSource: 'Stack Overflow ("Is Java pass-by-reference or pass-by-value?", 7.7k+ votes) & AP CSA',
  },
  REASSIGN_MUTATES_ORIGIN: {
    id: 'REASSIGN_MUTATES_ORIGIN',
    conceptId: 'references',
    title: 'Reassignment-Wipes-Original Confusion',
    shortTag: 'Reassign vs. Mutate',
    brokenBelief:
      'Assumes reassigning an alias variable or parameter (`b = { ... }`) overwrites the original object that `a` still references.',
    runtimeRule:
      'Rebinding a variable (`b = newObj`) only redirects `b`’s pointer to a new heap address; `a` continues pointing to the original heap object.',
    evidenceSource: 'Stack Overflow reference/value semantics threads & AP CSA object state reports',
  },
  SHALLOW_CLONE_ILLUSION: {
    id: 'SHALLOW_CLONE_ILLUSION',
    conceptId: 'references',
    title: 'Shallow-Spread Deep-Copy Illusion',
    shortTag: 'Shallow Clone',
    brokenBelief:
      'Assumes object spread (`{ ...a }`) recursively clones nested sub-objects so mutating `c.meta.rank` cannot affect `a.meta.rank`.',
    runtimeRule:
      'Object spread copies only top-level properties; nested object fields still copy heap references unless deep-cloned (`structuredClone`).',
    evidenceSource: 'r/learnprogramming & Stack Overflow shallow vs. deep copy bugs',
  },
  DEFINITION_SNAPSHOT: {
    id: 'DEFINITION_SNAPSHOT',
    conceptId: 'closures',
    title: 'Definition-Time Value Snapshot Illusion',
    shortTag: 'Frozen Snapshot',
    brokenBelief:
      'Assumes a closure freezes the numeric/primitive value a variable held at the exact moment the inner function was created.',
    runtimeRule:
      'Closures capture a live reference to the surrounding lexical environment binding, reading the variable’s current value when invoked.',
    evidenceSource: 'Stack Overflow ("How do JavaScript closures work?", 1.6M+ views)',
  },
  SHARED_LOOP_BINDING: {
    id: 'SHARED_LOOP_BINDING',
    conceptId: 'closures',
    title: 'Shared Loop Binding Blindness (`var` vs. `let`)',
    shortTag: 'Shared Binding',
    brokenBelief:
      'Assumes callbacks pushed inside a `for (var i = ...)` loop each remember their own iteration number (0, 1, 2).',
    runtimeRule:
      '`var` creates a single function-scoped binding shared across all loop iterations; by the time deferred callbacks run, that binding holds the post-loop exit value.',
    evidenceSource: 'Stack Overflow ("JavaScript closure inside loops", 3.2k+ votes)',
  },
  ISOLATED_COUNTER_CONFUSION: {
    id: 'ISOLATED_COUNTER_CONFUSION',
    conceptId: 'closures',
    title: 'Factory Environment Conflation',
    shortTag: 'Lexical Scope Split',
    brokenBelief:
      'Confuses per-call factory locals (isolated per `makeCounter()` call) with module/outer bindings shared across every created closure.',
    runtimeRule:
      'Each call to an outer factory allocates a fresh lexical environment for its own locals, while variables declared outside the factory remain shared.',
    evidenceSource: 'CS StackExchange & r/learnprogramming lexical environment discussions',
  },
  SYNC_OVER_ASYNC: {
    id: 'SYNC_OVER_ASYNC',
    conceptId: 'event-loop',
    title: 'Top-to-Bottom Synchronous Execution Assumption',
    shortTag: 'Sync Top-Down',
    brokenBelief:
      'Reads code strictly line-by-line from top to bottom, expecting callbacks inside `setTimeout` or `.then()` to execute before lines below them.',
    runtimeRule:
      'Asynchronous callbacks never preempt synchronous execution; the current synchronous call stack must drain to completion first.',
    evidenceSource: 'Stack Overflow ("How do I return the response from an asynchronous call?", 2.2M+ views)',
  },
  ZERO_DELAY_IMMEDIATE: {
    id: 'ZERO_DELAY_IMMEDIATE',
    conceptId: 'event-loop',
    title: 'Zero-Millisecond Immediate-Run Illusion',
    shortTag: '0ms != Now',
    brokenBelief:
      'Assumes `setTimeout(fn, 0)` runs `fn` instantaneously in place because the delay is 0 milliseconds.',
    runtimeRule:
      '`0ms` is the minimum delay before queuing a macrotask; `fn` still waits until the synchronous stack and all pending microtasks finish.',
    evidenceSource: 'Stack Overflow event loop & setTimeout(0) canonical threads',
  },
  MACRO_BEFORE_MICRO: {
    id: 'MACRO_BEFORE_MICRO',
    conceptId: 'event-loop',
    title: 'Macrotask-Before-Microtask Queue Inversion',
    shortTag: 'Queue Priority',
    brokenBelief:
      'Assumes queued tasks run strictly in registration order (FIFO across all async APIs), so an earlier `setTimeout(..., 0)` runs before a later `Promise.then()` or post-`await` continuation.',
    runtimeRule:
      'After the synchronous call stack empties, the Event Loop drains the entire Microtask Queue (`Promise.then`, continuations after `await`) before dequeuing a single Macrotask (`setTimeout`).',
    evidenceSource: 'WHATWG HTML Event Loop Spec & Stack Overflow microtask vs. macrotask threads',
  },
};

export function getMisconceptionMeta(id: MisconceptionId): MisconceptionMeta {
  return MISCONCEPTIONS[id];
}
