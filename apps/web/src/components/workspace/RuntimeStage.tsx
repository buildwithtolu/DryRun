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

function getAddrClass(tag: string): string {
  return ADDR_CLASS_BY_TAG[tag] ?? 'addr-cobalt';
}

function getAddrStroke(tag: string): string {
  return STROKE_BY_TAG[tag] ?? '#1d4ed8';
}

function renderValueRef(ref: ValueRef, envLabelById: Map<string, string>) {
  if (ref.kind === 'primitive') {
    return <span>{ref.display}</span>;
  }
  if (ref.kind === 'heap-ref') {
    return <span className={`address-pill ${getAddrClass(ref.addressTag)}`}>{ref.addressTag}</span>;
  }
  const envLabel = ref.closureEnvId ? envLabelById.get(ref.closureEnvId) ?? ref.closureEnvId : null;
  return (
    <span className="mono-pill is-code">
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
      const y2 = targetRect.top + 16 - base.top;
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
    <div className="runtime-block">
      <div className="runtime-block-head">
        <span className="label-tiny">Heap Objects &amp; Pointers</span>
        <span className="label-muted">Matching @0x tags share the same object</span>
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
              strokeOpacity={0.75}
            />
          ))}
        </svg>

        <div className="heap-vars-rail">
          <span className="label-muted">Stack References</span>
          {stackLocals.length === 0 ? (
            <span className="empty-state">(Stack empty)</span>
          ) : (
            stackLocals.map((item) => (
              <div
                key={`${item.frameName}-${item.name}`}
                className="heap-var-row"
                data-heap-src={item.ref.heapId}
                data-heap-tag={item.ref.addressTag}
              >
                <span>{item.name}</span>
                <span className={`address-pill ${getAddrClass(item.ref.addressTag)}`}>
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
              <div className="heap-card-head">
                <span className="heap-card-label">{obj.label}</span>
                <div className="badge-row">
                  {obj.mutatedOnStep && <span className="mono-pill is-vermilion">Mutated</span>}
                  <span className={`address-pill ${getAddrClass(obj.addressTag)}`}>
                    {obj.addressTag}
                  </span>
                </div>
              </div>
              <div className="heap-entries-inline">
                {Object.entries(obj.entries).map(([k, val]) => (
                  <div key={k} className="heap-entry-chip">
                    <span style={{ color: 'var(--ink-secondary)' }}>{k}:</span>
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
  const { activeChallenge, currentSnapshot } = useSessionStore();
  const visible = new Set(activeChallenge.visiblePanels);
  const framesTopDown = [...currentSnapshot.callStack].reverse();
  const envLabelById = new Map(currentSnapshot.closureEnvs.map((e) => [e.id, e.label]));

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
    <section className="runtime-stage" aria-label="Runtime Machine State">
      {visible.has('stack') && (
        <div className="runtime-block">
          <div className="runtime-block-head">
            <span className="label-tiny">Call Stack</span>
            <span className="label-muted">
              {framesTopDown.length} frame{framesTopDown.length === 1 ? '' : 's'} &middot; top runs active line
            </span>
          </div>

          {framesTopDown.length === 0 ? (
            <div className="empty-state">(Call Stack Empty)</div>
          ) : (
            <div className="stack-list">
              {framesTopDown.map((frame, idx) => (
                <div
                  key={frame.id}
                  className={`stack-card ${
                    frame.status === 'active'
                      ? 'is-active'
                      : frame.status === 'returning'
                        ? 'is-returning'
                        : 'is-suspended'
                  }`}
                >
                  <div className="frame-top">
                    <span className="frame-name">{frame.name}</span>
                    <div className="badge-row">
                      {idx === 0 && <span className="mono-pill is-vermilion">Top</span>}
                      {frame.origin && frame.origin !== 'call-stack' && (
                        <span className="mono-pill">From {frame.origin}</span>
                      )}
                      <span
                        className={`mono-pill ${
                          frame.status === 'returning' ? 'is-green' : ''
                        }`}
                      >
                        {frame.status}
                      </span>
                      {frame.returnValue !== undefined && (
                        <span className="mono-pill is-green is-code">
                          &rarr; Returning: {frame.returnValue}
                        </span>
                      )}
                    </div>
                  </div>

                  {Object.keys(frame.locals).length > 0 && (
                    <div className="locals-row">
                      {Object.entries(frame.locals).map(([k, v]) => (
                        <span key={k} className="local-chip">
                          <span style={{ color: 'var(--ink-muted)' }}>{k}:</span>
                          {renderValueRef(v, envLabelById)}
                        </span>
                      ))}
                    </div>
                  )}

                  {frame.pendingAfterReturn && (
                    <div className="pending-strip">
                      Waiting after return: {frame.pendingAfterReturn}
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
        <div className="runtime-block">
          <div className="runtime-block-head">
            <span className="label-tiny">Closure Scope Bindings</span>
            <span className="label-muted">Variables remembered by inner functions</span>
          </div>

          {currentSnapshot.closureEnvs.length === 0 ? (
            <div className="empty-state">(No active closure environments)</div>
          ) : (
            <div className="closure-grid">
              {currentSnapshot.closureEnvs.map((env) => (
                <div
                  key={env.id}
                  className={`closure-card ${env.shared ? 'is-shared' : ''}`}
                >
                  <div className="heap-card-head">
                    <span className="heap-card-label">{env.label}</span>
                    <span className={`mono-pill ${env.shared ? 'is-vermilion' : ''}`}>
                      {env.shared ? 'Shared' : 'Isolated'}
                    </span>
                  </div>
                  <div className="heap-entries-inline">
                    {Object.entries(env.bindings).map(([k, v]) => (
                      <div key={k} className="heap-entry-chip">
                        <span style={{ color: 'var(--ink-secondary)' }}>{k}:</span>
                        <strong>{v}</strong>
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
        <div className="runtime-block">
          <div className="runtime-block-head">
            <span className="label-tiny">Event Loop Queues</span>
            <span className="label-muted">Call Stack &rarr; 1. Microtasks &rarr; 2. Macrotasks</span>
          </div>

          <div className="queues-grid">
            <div className="queue-box">
              <div className="heap-card-head">
                <span className="heap-card-label">1. Microtask Queue</span>
                <span className="mono-pill is-vermilion">Drains All First</span>
              </div>
              {currentSnapshot.microtaskQueue.length === 0 ? (
                <div className="empty-state">(Queue Empty)</div>
              ) : (
                currentSnapshot.microtaskQueue.map((task) => (
                  <div key={task.id} className="queue-task">
                    <span>{task.label}</span>
                    <span style={{ color: 'var(--ink-muted)' }}>L{task.sourceLine}</span>
                  </div>
                ))
              )}
            </div>

            <div className="queue-box">
              <div className="heap-card-head">
                <span className="heap-card-label">2. Macrotask Queue</span>
                <span className="mono-pill">Runs Next One</span>
              </div>
              {currentSnapshot.macrotaskQueue.length === 0 ? (
                <div className="empty-state">(Queue Empty)</div>
              ) : (
                currentSnapshot.macrotaskQueue.map((task) => (
                  <div key={task.id} className="queue-task">
                    <span>{task.label}</span>
                    <span style={{ color: 'var(--ink-muted)' }}>L{task.sourceLine}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {visible.has('console') && (
        <div className="runtime-block">
          <div className="runtime-block-head">
            <span className="label-tiny">Console Output Timeline</span>
            <span className="label-muted">{currentSnapshot.consoleOutput.length} Logged</span>
          </div>

          {currentSnapshot.consoleOutput.length === 0 ? (
            <div className="empty-state">(No console output yet)</div>
          ) : (
            <div className="console-list">
              {currentSnapshot.consoleOutput.map((entry, idx) => (
                <span key={`${idx}-${entry}`} className="console-item">
                  <span style={{ color: 'var(--ink-muted)', fontSize: 10 }}>#{idx + 1}</span>
                  <span>{JSON.stringify(entry)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
