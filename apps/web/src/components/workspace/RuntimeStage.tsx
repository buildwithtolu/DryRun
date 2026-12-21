import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { HeapObject, ValueRef } from '@dryrun/engine';
import { useSessionStore } from '../../store/useSessionStore';

const ADDR_CLASS_BY_TAG: Record<string, string> = {
  '@0x1A': 'addr-cobalt',
  '@0x1B': 'addr-plum',
  '@0x2A': 'addr-teal',
  '@0x2C': 'addr-teal',
  '@0x2D': 'addr-ochre',
  '@0x3A': 'addr-ochre',
  '@0x3D': 'addr-ochre',
  '@0x3B': 'addr-rose',
  '@0x3E': 'addr-rose',
};

const STROKE_BY_TAG: Record<string, string> = {
  '@0x1A': '#1d4ed8',
  '@0x1B': '#6d28d9',
  '@0x2A': '#0f766e',
  '@0x2C': '#0f766e',
  '@0x2D': '#9a3412',
  '@0x3A': '#9a3412',
  '@0x3D': '#9a3412',
  '@0x3B': '#c42b1c',
  '@0x3E': '#c42b1c',
};

const FRAME_STATUS_TEXT: Record<string, string> = {
  active: 'Active',
  suspended: 'Waiting',
  returning: 'Returning',
};

function getAddrClass(tag: string): string {
  return ADDR_CLASS_BY_TAG[tag] ?? 'addr-cobalt';
}

function getAddrStroke(tag: string): string {
  return STROKE_BY_TAG[tag] ?? '#1d4ed8';
}

function renderValueRef(ref: ValueRef, envLabelById: Map<string, string>) {
  if (ref.kind === 'primitive') {
    return <span className="mono">{ref.display}</span>;
  }
  if (ref.kind === 'heap-ref') {
    return <span className={`address-tag ${getAddrClass(ref.addressTag)}`}>{ref.addressTag}</span>;
  }
  const envLabel = ref.closureEnvId ? envLabelById.get(ref.closureEnvId) ?? ref.closureEnvId : null;
  return (
    <span className="fn-ref-chip">
      {ref.label}
      {envLabel ? ` → ${envLabel}` : ''}
    </span>
  );
}

interface ConnectorLine {
  key: string;
  d: string;
  stroke: string;
}

function HeapMemoryPanel({
  heap,
  stackLocals,
  envLabelById,
}: {
  heap: HeapObject[];
  stackLocals: Array<{ frameName: string; name: string; ref: Extract<ValueRef, { kind: 'heap-ref' }> }>;
  envLabelById: Map<string, string>;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [connectors, setConnectors] = useState<ConnectorLine[]>([]);

  const computeLines = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const base = container.getBoundingClientRect();
    if (base.width === 0) return;

    const targets = new Map<string, DOMRect>();
    container.querySelectorAll<HTMLElement>('[data-heap-target]').forEach((el) => {
      const id = el.dataset.heapTarget;
      if (id) targets.set(id, el.getBoundingClientRect());
    });

    const lines: ConnectorLine[] = [];
    container.querySelectorAll<HTMLElement>('[data-heap-src]').forEach((el, idx) => {
      const targetId = el.dataset.heapSrc;
      const tag = el.dataset.heapTag ?? '@0x1A';
      if (!targetId) return;
      const targetRect = targets.get(targetId);
      if (!targetRect) return;

      const srcRect = el.getBoundingClientRect();
      const x1 = srcRect.right - base.left;
      const y1 = srcRect.top + srcRect.height / 2 - base.top;
      const x2 = targetRect.left - base.left;
      const y2 = targetRect.top + 18 - base.top;
      const dx = Math.max(18, Math.abs(x2 - x1) * 0.45);
      lines.push({
        key: `${targetId}-${idx}`,
        d: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
        stroke: getAddrStroke(tag),
      });
    });

    setConnectors(lines);
  }, []);

  useLayoutEffect(() => {
    computeLines();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => computeLines());
    observer.observe(container);
    return () => observer.disconnect();
  }, [computeLines, heap, stackLocals]);

  return (
    <div className="evidence-group">
      <div className="evidence-head">
        <h2 className="evidence-title">Heap memory and pointers</h2>
        <span className="evidence-meta">Matching tags share an object</span>
      </div>

      <div className="heap-map" ref={containerRef}>
        <svg className="heap-svg-overlay" aria-hidden="true">
          {connectors.map((c) => (
            <path
              key={c.key}
              d={c.d}
              fill="none"
              stroke={c.stroke}
              strokeWidth={1.6}
              strokeOpacity={0.7}
            />
          ))}
        </svg>

        <div className="heap-vars-rail">
          <span className="evidence-subhead">Variables</span>
          {stackLocals.length === 0 ? (
            <span className="empty-note">No active pointers</span>
          ) : (
            stackLocals.map((item) => (
              <div
                key={`${item.frameName}-${item.name}`}
                className="heap-var-row"
                data-heap-src={item.ref.heapId}
                data-heap-tag={item.ref.addressTag}
              >
                <span className="mono">{item.name}</span>
                <span className={`address-tag ${getAddrClass(item.ref.addressTag)}`}>
                  {item.ref.addressTag}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="heap-objects-stack">
          {heap.map((obj) => (
            <div
              key={obj.id}
              data-heap-target={obj.id}
              className={`heap-card ${obj.mutatedOnStep ? 'is-mutated' : ''}`}
            >
              <div className="card-head-row">
                <span className="card-title-mono">{obj.label}</span>
                <div className="card-meta-inline">
                  {obj.mutatedOnStep && <span className="state-note is-accent">Updated</span>}
                  <span className={`address-tag ${getAddrClass(obj.addressTag)}`}>
                    {obj.addressTag}
                  </span>
                </div>
              </div>
              <div className="entries-row">
                {Object.entries(obj.entries).map(([k, val]) => (
                  <div key={k} className="entry-chip">
                    <span className="entry-key">{k}:</span>
                    {renderValueRef(val, envLabelById)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RuntimeStage() {
  const { activeChallenge, currentSnapshot, runnerState, activeCheckpoint } = useSessionStore();
  const visible = new Set(activeChallenge.visiblePanels);
  const framesTopDown = [...currentSnapshot.callStack].reverse();
  const envLabelById = new Map(currentSnapshot.closureEnvs.map((e) => [e.id, e.label]));
  const isQueueGate =
    runnerState.phase === 'awaiting-prediction' && activeCheckpoint?.focusPanel === 'queues';
  const hideReturnValue =
    runnerState.phase === 'awaiting-prediction' && activeCheckpoint?.focusPanel === 'console';

  const stackHeapRefs: Array<{
    frameName: string;
    name: string;
    ref: Extract<ValueRef, { kind: 'heap-ref' }>;
  }> = [];
  for (const frame of currentSnapshot.callStack) {
    for (const [k, v] of Object.entries(frame.locals)) {
      if (v.kind === 'heap-ref') {
        stackHeapRefs.push({ frameName: frame.name, name: k, ref: v });
      }
    }
  }

  return (
    <aside className="proof-inspector" aria-label="Runtime state inspector">
      {visible.has('stack') && (
        <div className="evidence-group">
          <div className="evidence-head">
            <h2 className="evidence-title">Call stack</h2>
            <span className="evidence-meta">
              {framesTopDown.length} {framesTopDown.length === 1 ? 'frame' : 'frames'}, top executes next
            </span>
          </div>

          {framesTopDown.length === 0 ? (
            <div className="empty-note">Call stack is empty.</div>
          ) : (
            <div className="stack-list">
              {framesTopDown.map((frame, idx) => (
                <div
                  key={frame.id}
                  className={`frame-card ${
                    frame.status === 'active'
                      ? 'is-active'
                      : frame.status === 'returning'
                        ? 'is-returning'
                        : 'is-waiting'
                  }`}
                >
                  <div className="card-head-row">
                    <span className="frame-name">{frame.name}</span>
                    <div className="card-meta-inline">
                      {frame.origin && frame.origin !== 'call-stack' && (
                        <span className="state-note">From {frame.origin}</span>
                      )}
                      <span
                        className={`state-note ${
                          idx === 0 && frame.status === 'active'
                            ? 'is-accent'
                            : frame.status === 'returning'
                              ? 'is-green'
                              : ''
                        }`}
                      >
                        {FRAME_STATUS_TEXT[frame.status] ?? frame.status}
                        {frame.returnValue !== undefined && !hideReturnValue
                          ? `: ${frame.returnValue}`
                          : ''}
                      </span>
                    </div>
                  </div>

                  {Object.keys(frame.locals).length > 0 && (
                    <div className="entries-row">
                      {Object.entries(frame.locals).map(([k, v]) => (
                        <span key={k} className="entry-chip">
                          <span className="entry-key">{k} =</span>
                          {renderValueRef(v, envLabelById)}
                        </span>
                      ))}
                    </div>
                  )}

                  {frame.pendingAfterReturn && (
                    <div className="pending-note">
                      Next after return: <span className="mono">{frame.pendingAfterReturn}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {visible.has('heap') && (
        <HeapMemoryPanel
          heap={currentSnapshot.heap}
          stackLocals={stackHeapRefs}
          envLabelById={envLabelById}
        />
      )}

      {visible.has('closures') && (
        <div className="evidence-group">
          <div className="evidence-head">
            <h2 className="evidence-title">Closure scopes</h2>
            <span className="evidence-meta">Live variable bindings</span>
          </div>

          {currentSnapshot.closureEnvs.length === 0 ? (
            <div className="empty-note">No active closure scopes.</div>
          ) : (
            <div className="closure-grid">
              {currentSnapshot.closureEnvs.map((env) => (
                <div
                  key={env.id}
                  className={`closure-card ${env.shared ? 'is-shared' : ''}`}
                >
                  <div className="card-head-row">
                    <span className="card-title-mono">{env.label}</span>
                    <span className={`state-note ${env.shared ? 'is-accent' : ''}`}>
                      {env.shared ? 'Shared' : 'Isolated'}
                    </span>
                  </div>
                  <div className="entries-row">
                    {Object.entries(env.bindings).map(([k, v]) => (
                      <div key={k} className="entry-chip">
                        <span className="entry-key">{k} =</span>
                        <strong className="mono">{v}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {visible.has('queues') && (
        <div className="evidence-group">
          <div className="evidence-head">
            <h2 className="evidence-title">Event loop queues</h2>
            <span className="evidence-meta">
              {isQueueGate ? 'Compare queued callbacks' : 'Microtasks drain before macrotasks'}
            </span>
          </div>

          <div className="queues-grid">
            <div className="queue-card">
              <div className="card-head-row">
                <span className="queue-title">Microtask queue</span>
                {!isQueueGate && <span className="state-note is-accent">Runs first</span>}
              </div>
              {currentSnapshot.microtaskQueue.length === 0 ? (
                <div className="empty-note">Empty</div>
              ) : (
                currentSnapshot.microtaskQueue.map((task) => (
                  <div key={task.id} className="queue-task">
                    <span className="mono queue-label">{task.label}</span>
                    <span className="entry-key queue-line">Line {task.sourceLine}</span>
                  </div>
                ))
              )}
            </div>

            <div className="queue-card">
              <div className="card-head-row">
                <span className="queue-title">Macrotask queue</span>
                {!isQueueGate && <span className="state-note">Runs next</span>}
              </div>
              {currentSnapshot.macrotaskQueue.length === 0 ? (
                <div className="empty-note">Empty</div>
              ) : (
                currentSnapshot.macrotaskQueue.map((task) => (
                  <div key={task.id} className="queue-task">
                    <span className="mono queue-label">{task.label}</span>
                    <span className="entry-key queue-line">Line {task.sourceLine}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {visible.has('console') && (
        <div className="evidence-group">
          <div className="evidence-head">
            <h2 className="evidence-title">Console output</h2>
            <span className="evidence-meta">
              {currentSnapshot.consoleOutput.length}{' '}
              {currentSnapshot.consoleOutput.length === 1 ? 'line' : 'lines'}
            </span>
          </div>

          {currentSnapshot.consoleOutput.length === 0 ? (
            <div className="empty-note">No output logged yet.</div>
          ) : (
            <div className="console-list">
              {currentSnapshot.consoleOutput.map((entry, idx) => (
                <span key={`${idx}-${entry}`} className="console-item">
                  <span className="console-idx">{idx + 1}</span>
                  <span>{JSON.stringify(entry)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
