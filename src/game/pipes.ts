import type { Direction, FlowAnalysis, LevelBlueprint, PipeType, RuntimeTile } from './types';

/** Base open edge directions when rotation step = 0 */
export const BASE_CONNECTIONS: Record<PipeType, readonly Direction[]> = {
  straight: [1, 3],       // Right, Left
  curve: [1, 2],          // Right, Bottom
  tee: [0, 1, 2],         // Top, Right, Bottom
  cross: [0, 1, 2, 3],    // Top, Right, Bottom, Left
};

/** Direction delta offsets [dRow, dCol] matching 0=Top, 1=Right, 2=Bottom, 3=Left */
export const DIR_DELTAS: Record<Direction, readonly [number, number]> = {
  0: [-1, 0],
  1: [0, 1],
  2: [1, 0],
  3: [0, -1],
};

export function coordKey(row: number, col: number): string {
  return `${row},${col}`;
}

export function oppositeDir(dir: Direction): Direction {
  return ((dir + 2) % 4) as Direction;
}

/** Convert monotonic visual degrees into canonical rotation step 0..3 */
export function normalizeRot(rotOrDeg: number, isDegrees = false): number {
  const steps = isDegrees ? Math.round(rotOrDeg / 90) : rotOrDeg;
  return ((steps % 4) + 4) % 4;
}

/** Return the open edges of a pipe type at a given rotation step (0..3) */
export function getOpenEdges(type: PipeType, rotStep: number): Direction[] {
  const rot = normalizeRot(rotStep);
  return BASE_CONNECTIONS[type].map((dir) => ((dir + rot) % 4) as Direction);
}

/** True if two rotations of the same pipe produce identical open connections */
export function isOrientationEquivalent(type: PipeType, rotA: number, rotB: number): boolean {
  const a = normalizeRot(rotA);
  const b = normalizeRot(rotB);
  if (type === 'cross') return true;
  if (type === 'straight') return (a % 2) === (b % 2);
  return a === b;
}

/**
 * Exact minimum clockwise 90° clicks to rotate from `currentRot` to an
 * orientation equivalent to `targetRot`.
 */
export function clicksToMatch(type: PipeType, currentRot: number, targetRot: number): number {
  const cur = normalizeRot(currentRot);
  const target = normalizeRot(targetRot);
  if (type === 'cross') return 0;
  if (type === 'straight') {
    return (cur % 2) === (target % 2) ? 0 : 1;
  }
  return (target - cur + 4) % 4;
}

/** Returns true if a tile's current open edges match a required bitmask of directions */
export function edgesMatchMask(type: PipeType, rotStep: number, mask: Set<Direction>): boolean {
  const edges = getOpenEdges(type, rotStep);
  if (edges.length !== mask.size) return false;
  return edges.every((e) => mask.has(e));
}

/** Determine exact PipeType and solutionRot for a set of required edge directions */
export function pipeFromDirections(dirs: Direction[]): { type: PipeType; solutionRot: number } {
  const unique = Array.from(new Set(dirs)).sort((a, b) => a - b) as Direction[];
  const mask = new Set<Direction>(unique);

  if (unique.length === 4) {
    return { type: 'cross', solutionRot: 0 };
  }
  if (unique.length === 3) {
    for (let r = 0; r < 4; r++) {
      if (edgesMatchMask('tee', r, mask)) {
        return { type: 'tee', solutionRot: r };
      }
    }
  }
  if (unique.length === 2) {
    const [a, b] = unique;
    if ((b - a) === 2) {
      return { type: 'straight', solutionRot: a === 0 ? 1 : 0 };
    }
    for (let r = 0; r < 4; r++) {
      if (edgesMatchMask('curve', r, mask)) {
        return { type: 'curve', solutionRot: r };
      }
    }
  }

  // Fallback for single-edge cells (should not happen on main path)
  return { type: 'straight', solutionRot: unique[0] === 0 || unique[0] === 2 ? 1 : 0 };
}

/**
 * Breadth-First Search water flow simulation from the outer source valve.
 * Returns every wet tile, BFS distance for staggered fill animation,
 * whether the exit is reached, and the shortest winning path.
 */
export function analyzeWaterFlow(
  level: LevelBlueprint,
  tiles: RuntimeTile[][]
): FlowAnalysis {
  const { size, source, sourceSide, exit, exitSide } = level;
  const filled = new Set<string>();
  const depth = new Map<string, number>();
  const parent = new Map<string, string | null>();
  const winningPath = new Set<string>();

  const startTile = tiles[source.row]?.[source.col];
  if (!startTile) {
    return { filled, depth, maxDepth: 0, exitReached: false, winningPath };
  }

  const startRot = normalizeRot(startTile.visualRotation, true);
  const startEdges = getOpenEdges(startTile.type, startRot);

  // Water can only enter the board if the start tile opens toward the source faucet
  if (!startEdges.includes(sourceSide)) {
    return { filled, depth, maxDepth: 0, exitReached: false, winningPath };
  }

  const queue: Array<{ row: number; col: number; dist: number }> = [
    { row: source.row, col: source.col, dist: 0 },
  ];
  const startKey = coordKey(source.row, source.col);
  filled.add(startKey);
  depth.set(startKey, 0);
  parent.set(startKey, null);

  let maxDepth = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    const tile = tiles[current.row][current.col];
    const curRot = normalizeRot(tile.visualRotation, true);
    const curEdges = getOpenEdges(tile.type, curRot);
    const curKey = coordKey(current.row, current.col);

    for (const dir of curEdges) {
      const [dr, dc] = DIR_DELTAS[dir];
      const nr = current.row + dr;
      const nc = current.col + dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;

      const nextKey = coordKey(nr, nc);
      if (filled.has(nextKey)) continue;

      const nextTile = tiles[nr][nc];
      const nextRot = normalizeRot(nextTile.visualRotation, true);
      const nextEdges = getOpenEdges(nextTile.type, nextRot);

      // Adjacent tiles connect only when both open toward each other
      if (nextEdges.includes(oppositeDir(dir))) {
        const nextDist = current.dist + 1;
        filled.add(nextKey);
        depth.set(nextKey, nextDist);
        parent.set(nextKey, curKey);
        if (nextDist > maxDepth) maxDepth = nextDist;
        queue.push({ row: nr, col: nc, dist: nextDist });
      }
    }
  }

  const exitKey = coordKey(exit.row, exit.col);
  let exitReached = false;

  if (filled.has(exitKey)) {
    const exitTile = tiles[exit.row][exit.col];
    const exitRot = normalizeRot(exitTile.visualRotation, true);
    const exitEdges = getOpenEdges(exitTile.type, exitRot);
    if (exitEdges.includes(exitSide)) {
      exitReached = true;
      // Backtrack shortest connected path for victory highlight
      let trace: string | null = exitKey;
      while (trace !== null) {
        winningPath.add(trace);
        trace = parent.get(trace) ?? null;
      }
    }
  }

  return { filled, depth, maxDepth, exitReached, winningPath };
}

/** Calculate star rating (1 to 3) based on both moves and elapsed time */
export function calculateStars(
  level: LevelBlueprint,
  moves: number,
  elapsedSeconds: number
): number {
  const meetsMoves3 = moves <= level.parMoves3;
  const meetsTime3 = elapsedSeconds <= level.parTime3;
  const meetsMoves2 = moves <= level.parMoves2;
  const meetsTime2 = elapsedSeconds <= level.parTime2;

  if (meetsMoves3 && meetsTime3) return 3;
  if ((meetsMoves3 && meetsTime2) || (meetsMoves2 && meetsTime3) || (meetsMoves2 && meetsTime2)) {
    return 2;
  }
  return 1;
}

/** Format seconds into MM:SS */
export function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
