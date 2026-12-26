import { useMemo } from 'react';
import { coordKey } from '../game/pipes';
import type { FlowAnalysis, LevelBlueprint, RuntimeTile } from '../game/types';
import { PipeSvg } from './PipeSvg';
import { ValveNode } from './ValveNode';

interface GameBoardProps {
  level: LevelBlueprint;
  tiles: RuntimeTile[][];
  flow: FlowAnalysis;
  /** True during the victorious water surge animation before the modal opens */
  isCelebrating: boolean;
  /** Tile currently focused via keyboard arrows (optional) */
  focusedCoord: { row: number; col: number } | null;
  onRotateTile: (row: number, col: number) => void;
  disabled?: boolean;
}

const SPLASH_DROPLETS = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = 34 + (i % 3) * 18;
  return {
    id: i,
    dx: `${Math.round(Math.cos(angle) * dist)}px`,
    dy: `${Math.round(Math.sin(angle) * dist)}px`,
    size: 7 + (i % 3) * 3,
    delay: `${(i % 4) * 45}ms`,
  };
});

/**
 * Responsive tactile puzzle board with outer Source Valve and Exit Basin
 * perfectly aligned to the start/end rows or columns across 4x4 through 8x8 grids.
 */
export function GameBoard({
  level,
  tiles,
  flow,
  isCelebrating,
  focusedCoord,
  onRotateTile,
  disabled = false,
}: GameBoardProps) {
  const { size, source, sourceSide, exit, exitSide } = level;

  // Build (size + 2) x (size + 2) CSS grid slots so the valve and exit sit flush outside the board
  const valveStyle = useMemo(() => {
    const r = source.row + (sourceSide === 0 ? 1 : sourceSide === 2 ? 3 : 2);
    const c = source.col + (sourceSide === 3 ? 1 : sourceSide === 1 ? 3 : 2);
    return { gridRow: r, gridColumn: c };
  }, [source, sourceSide]);

  const exitStyle = useMemo(() => {
    const r = exit.row + (exitSide === 0 ? 1 : exitSide === 2 ? 3 : 2);
    const c = exit.col + (exitSide === 3 ? 1 : exitSide === 1 ? 3 : 2);
    return { gridRow: r, gridColumn: c };
  }, [exit, exitSide]);

  // Size board smoothly for both mobile thumbs and wide desktop monitors
  const hasTopValve = sourceSide === 0 || exitSide === 0;
  const hasBottomValve = sourceSide === 2 || exitSide === 2;
  const hasLeftValve = sourceSide === 3 || exitSide === 3;
  const hasRightValve = sourceSide === 1 || exitSide === 1;

  const colTemplate = `${hasLeftValve ? '0.82fr ' : ''}repeat(${size}, 1fr)${hasRightValve ? ' 0.82fr' : ''}`;
  const rowTemplate = `${hasTopValve ? '0.82fr ' : ''}repeat(${size}, 1fr)${hasBottomValve ? ' 0.82fr' : ''}`;

  const colOffset = hasLeftValve ? 2 : 1;
  const rowOffset = hasTopValve ? 2 : 1;

  // Adjust exact row/col positions based on which outer margins are active
  const computedValvePos = {
    gridRow: sourceSide === 0 ? 1 : sourceSide === 2 ? size + rowOffset : source.row + rowOffset,
    gridColumn: sourceSide === 3 ? 1 : sourceSide === 1 ? size + colOffset : source.col + colOffset,
  };
  const computedExitPos = {
    gridRow: exitSide === 0 ? 1 : exitSide === 2 ? size + rowOffset : exit.row + rowOffset,
    gridColumn: exitSide === 3 ? 1 : exitSide === 1 ? size + colOffset : exit.col + colOffset,
  };
  void valveStyle;
  void exitStyle;

  // Calculate crisp radius scaled to grid density
  const tileRadiusClass = size <= 5 ? 'rounded-xl' : size <= 6 ? 'rounded-lg' : 'rounded-md';

  // Compute responsive square dimension so board fits seamlessly with zero scroll
  const boardMaxWidth = size <= 5 ? 520 : size === 6 ? 560 : 600;

  return (
    <div
      className="relative mx-auto select-none w-full flex items-center justify-center"
      style={{
        maxWidth: `min(94vw, calc(100dvh - 196px), ${boardMaxWidth}px)`,
      }}
    >
      <div
        className="grid w-full items-stretch justify-items-stretch relative"
        style={{
          gridTemplateColumns: colTemplate,
          gridTemplateRows: rowTemplate,
          aspectRatio: `${size + (hasLeftValve ? 0.82 : 0) + (hasRightValve ? 0.82 : 0)} / ${size + (hasTopValve ? 0.82 : 0) + (hasBottomValve ? 0.82 : 0)}`,
        }}
      >
        {/* Source Valve attached flush to start tile */}
        <div
          style={computedValvePos}
          className="relative z-20 flex items-center justify-center pointer-events-none"
        >
          <ValveNode kind="source" side={sourceSide} active={flow.filled.size > 0 || isCelebrating} />
        </div>

        {/* Exit Basin attached flush to end tile */}
        <div
          style={computedExitPos}
          className="relative z-20 flex items-center justify-center pointer-events-none"
        >
          <ValveNode kind="exit" side={exitSide} active={flow.exitReached || isCelebrating} />
          {/* Celebratory water droplet splash when connected */}
          {isCelebrating && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {SPLASH_DROPLETS.map((d) => (
                <span
                  key={d.id}
                  className="splash-droplet absolute rounded-full bg-cyan-300 border border-white shadow-sm"
                  style={
                    {
                      width: `${d.size}px`,
                      height: `${d.size}px`,
                      '--dx': d.dx,
                      '--dy': d.dy,
                      animationDelay: d.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* Main tactile ceramic tray framing the playable grid flush with valves */}
        <div
          className="board-tray rounded-xl sm:rounded-2xl p-0 grid relative z-10 overflow-hidden"
          style={{
            gridRow: `${rowOffset} / span ${size}`,
            gridColumn: `${colOffset} / span ${size}`,
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {tiles.map((row, r) =>
            row.map((tile, c) => {
              const key = coordKey(r, c);
              const isWet = flow.filled.has(key);
              const isWinning = flow.winningPath.has(key);
              const tileDepth = flow.depth.get(key) ?? 0;
              const isFocused = focusedCoord?.row === r && focusedCoord?.col === c;
              const isStart = r === source.row && c === source.col;
              const isEnd = r === exit.row && c === exit.col;

              const stateClass = tile.hintLocked
                ? 'pipe-tile-hint'
                : isWet
                  ? 'pipe-tile-wet'
                  : 'pipe-tile';

              return (
                <button
                  key={key}
                  type="button"
                  disabled={disabled || isCelebrating}
                  onClick={() => onRotateTile(r, c)}
                  aria-label={`Pipe tile row ${r + 1}, column ${c + 1}${tile.hintLocked ? ', locked by hint' : ''}`}
                  className={`relative w-full h-full p-0 overflow-hidden ${tileRadiusClass} ${stateClass} ${
                    isFocused ? 'ring-3 ring-[#0077B6] ring-inset z-20' : 'z-10'
                  } ${isCelebrating && isWinning ? 'tile-surge' : ''}`}
                  style={
                    isCelebrating && isWinning
                      ? { animationDelay: `${Math.min(tileDepth * 42, 650)}ms` }
                      : undefined
                  }
                >
                  {/* Subtle recessed corner guide marks on start and end cells */}
                  {isStart && !isWet && (
                    <span
                      className="pointer-events-none absolute inset-1 rounded-md border border-dashed border-rose-400/50"
                      aria-hidden="true"
                    />
                  )}
                  {isEnd && !isWinning && (
                    <span
                      className="pointer-events-none absolute inset-1 rounded-md border border-dashed border-emerald-500/55"
                      aria-hidden="true"
                    />
                  )}

                  {/* Soft golden pulse on freshly hinted tile */}
                  {tile.justHinted && (
                    <span
                      className="hint-ring pointer-events-none absolute inset-0 rounded-lg border-2 border-amber-400 bg-amber-300/20 z-20"
                      aria-hidden="true"
                    />
                  )}

                  {/* Rotating pipe SVG wrapper */}
                  <div
                    className="pipe-rotor w-full h-full flex items-center justify-center"
                    style={{ transform: `rotate(${tile.visualRotation}deg)` }}
                  >
                    <PipeSvg
                      type={tile.type}
                      isWet={isWet}
                      isWinning={isWinning}
                      isSolved={flow.exitReached || isCelebrating}
                      hintLocked={false}
                    />
                  </div>

                  {/* Crisp non-rotating brass check badge when locked by Hint */}
                  {tile.hintLocked && (
                    <span
                      className="pointer-events-none absolute top-1 right-1 w-4 h-4 rounded-full bg-amber-400 border border-amber-700 flex items-center justify-center shadow-sm z-30"
                      aria-hidden="true"
                    >
                      <svg viewBox="0 0 12 12" className="w-2.5 h-2.5">
                        <path
                          d="M 2.5 6.2 L 5 8.6 L 9.5 3.6"
                          fill="none"
                          stroke="#78350F"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
