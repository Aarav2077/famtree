import { useMemo, useRef, useState } from 'react';
import { Bell, Maximize2, Minus, Plus } from 'lucide-react';
import type { FamPerson, FamTreeDoc } from '../types/famtree';

interface TreeCanvasProps {
  tree: FamTreeDoc;
  selectedPersonId: string | null;
  onSelectPerson: (personId: string) => void;
}

export function TreeCanvas({
  tree,
  selectedPersonId,
  onSelectPerson,
}: TreeCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 120 });
  const [scale, setScale] = useState(1);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });

  const peopleList = useMemo(() => Object.values(tree.people), [tree.people]);
  const unionsList = useMemo(() => Object.values(tree.unions), [tree.unions]);

  const lodMode: 'full' | 'compact' | 'macro' =
    scale >= 0.65 ? 'full' : scale >= 0.25 ? 'compact' : 'macro';

  const visiblePeople = useMemo(() => {
    const halfW = (typeof window !== 'undefined' ? window.innerWidth : 1400) / 2 + 280;
    const halfH = (typeof window !== 'undefined' ? window.innerHeight : 900) / 2 + 240;

    return peopleList.filter((p) => {
      const screenX = p.x * scale + pan.x;
      const screenY = p.y * scale + pan.y;
      return Math.abs(screenX) <= halfW && Math.abs(screenY) <= halfH;
    });
  }, [peopleList, pan, scale]);

  const generations = useMemo(() => {
    const gens = new Set(peopleList.map((p) => p.generation));
    return Array.from(gens).sort((a, b) => a - b);
  }, [peopleList]);

  function handleWheel(e: React.WheelEvent) {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setScale((prev) => Math.min(2.2, Math.max(0.05, Number((prev * factor).toFixed(3)))));
  }

  function handleMouseDown(e: React.MouseEvent) {
    if ((e.target as HTMLElement).closest('[data-person-node="true"]')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (!dragging) return;
    setPan({ x: e.clientX - dragStart.current.x, y: e.clientY - dragStart.current.y });
  }

  function handleMouseUp() {
    setDragging(false);
  }

  function zoomToFit() {
    if (peopleList.length === 0) return;
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    for (const p of peopleList) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const width = Math.max(400, maxX - minX + 320);
    const height = Math.max(300, maxY - minY + 320);
    const nextScale = Math.min(
      1,
      Math.max(0.06, Math.min(window.innerWidth / width, window.innerHeight / height) * 0.82)
    );
    const midX = (minX + maxX) / 2;
    const midY = (minY + maxY) / 2;
    setScale(nextScale);
    setPan({ x: -midX * nextScale, y: -midY * nextScale });
  }

  function jumpToGeneration(gen: number) {
    const sample = peopleList.find((p) => p.generation === gen);
    if (!sample) return;
    setPan({ x: -sample.x * scale, y: -sample.y * scale });
  }

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className="relative h-full w-full overflow-hidden"
      style={{ cursor: dragging ? 'grabbing' : 'grab' }}
    >
      {/* Generational Timeline Scrubber */}
      {generations.length > 1 && (
        <div
          className="absolute top-24 bottom-24 left-4 z-20 flex flex-col justify-between rounded-full border px-2 py-3 text-[10px] shadow-xs backdrop-blur-md"
          style={{
            background: 'var(--bg-drawer)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          <button
            onClick={() => jumpToGeneration(generations[0])}
            className="cursor-pointer font-medium hover:underline"
            title="Jump to earliest generation"
          >
            Gen {generations[0]}
          </button>
          <div className="mx-auto my-2 w-px flex-1" style={{ background: 'var(--border-subtle)' }} />
          <button
            onClick={() => jumpToGeneration(generations[generations.length - 1])}
            className="cursor-pointer font-medium hover:underline"
            title="Jump to latest generation"
          >
            Gen {generations[generations.length - 1]}
          </button>
        </div>
      )}

      {/* Transform Layer */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: '0 0',
        }}
      >
        <svg
          width={1}
          height={1}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '1px',
            height: '1px',
            overflow: 'visible',
          }}
        >
          {unionsList.map((u) => {
            const p1 = tree.people[u.partner1Id];
            const p2 = u.partner2Id ? tree.people[u.partner2Id] : undefined;
            if (!p1) return null;

            const midX = p2 ? (p1.x + p2.x) / 2 : p1.x;
            const midY = p1.y;
            const children = peopleList.filter((c) => c.parentUnionId === u.id);

            return (
              <g key={u.id}>
                {p2 && (
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="var(--accent, #86ab97)"
                    strokeWidth={2.5 / Math.max(scale, 0.25)}
                    strokeOpacity={0.85}
                  />
                )}
                {children.map((child) => {
                  const controlY = (midY + child.y) / 2;
                  const d = `M ${midX} ${midY} C ${midX} ${controlY}, ${child.x} ${controlY}, ${child.x} ${child.y}`;
                  return (
                    <path
                      key={child.id}
                      d={d}
                      fill="none"
                      stroke="var(--edge-default, var(--accent, #86ab97))"
                      strokeWidth={2.5 / Math.max(scale, 0.2)}
                      strokeOpacity={0.85}
                    />
                  );
                })}
              </g>
            );
          })}
        </svg>

        {visiblePeople.map((person: FamPerson) => {
          const isSelected = person.id === selectedPersonId;

          if (lodMode === 'macro') {
            return (
              <button
                key={person.id}
                data-person-node="true"
                onClick={() => onSelectPerson(person.id)}
                style={{
                  position: 'absolute',
                  left: person.x - 16,
                  top: person.y - 16,
                  width: 32,
                  height: 32,
                  background: isSelected ? 'var(--accent)' : 'var(--bg-card)',
                  borderColor: 'var(--accent)',
                }}
                className="pointer-events-auto cursor-pointer rounded-full border-2 shadow-xs"
                title={`${person.firstName} ${person.lastName} (Gen ${person.generation})`}
              />
            );
          }

          if (lodMode === 'compact') {
            return (
              <button
                key={person.id}
                data-person-node="true"
                onClick={() => onSelectPerson(person.id)}
                style={{
                  position: 'absolute',
                  left: person.x - 85,
                  top: person.y - 22,
                  width: 170,
                  background: 'var(--bg-card)',
                  borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                className="pointer-events-auto cursor-pointer truncate rounded-full border px-3 py-1.5 text-center text-xs font-medium shadow-xs"
              >
                {person.firstName} {person.lastName}
              </button>
            );
          }

          return (
            <button
              key={person.id}
              data-person-node="true"
              onClick={() => onSelectPerson(person.id)}
              style={{
                position: 'absolute',
                left: person.x - 105,
                top: person.y - 44,
                width: 210,
                background: 'var(--bg-card)',
                borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
                boxShadow: isSelected ? '0 0 0 3px var(--accent-soft)' : undefined,
              }}
              className="pointer-events-auto flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-left shadow-sm transition-shadow hover:shadow-md"
            >
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {person.firstName[0]}
                {person.lastName?.[0] || ''}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p
                    className="truncate text-sm font-semibold"
                    style={{ fontFamily: "'Newsreader', serif" }}
                  >
                    {person.firstName} {person.lastName}
                  </p>
                  {person.notifyBirthday && person.isLiving && (
                    <Bell className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
                  )}
                </div>
                <p className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {person.birthDate ? `b. ${person.birthDate}` : `Gen ${person.generation}`}
                  {!person.isLiving && person.deathDate ? ` – ${person.deathDate}` : ''}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Floating Navigation Dock */}
      <div
        className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border px-3 py-1.5 shadow-md backdrop-blur-md"
        style={{ background: 'var(--bg-drawer)', borderColor: 'var(--border-subtle)' }}
      >
        <button
          onClick={() => setScale((s) => Math.max(0.05, Number((s * 0.8).toFixed(2))))}
          className="cursor-pointer rounded-full p-1.5 hover:opacity-75"
          title="Zoom Out"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-12 text-center text-xs font-medium">
          {Math.round(scale * 100)}%
        </span>
        <button
          onClick={() => setScale((s) => Math.min(2.2, Number((s * 1.25).toFixed(2))))}
          className="cursor-pointer rounded-full p-1.5 hover:opacity-75"
          title="Zoom In"
        >
          <Plus className="h-4 w-4" />
        </button>
        <div className="h-4 w-px" style={{ background: 'var(--border-subtle)' }} />
        <button
          onClick={zoomToFit}
          className="flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium hover:opacity-80"
          title="Fit all generations in view"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>Fit All</span>
        </button>
      </div>
    </div>
  );
}