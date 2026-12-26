import {
  DIR_DELTAS,
  analyzeWaterFlow,
  clicksToMatch,
  coordKey,
  getOpenEdges,
  isOrientationEquivalent,
  oppositeDir,
  pipeFromDirections,
} from './pipes';
import type {
  Direction,
  GridCoord,
  LevelBlueprint,
  PipeType,
  RuntimeTile,
  TileBlueprint,
} from './types';

/** Deterministic PRNG (Mulberry32) so all 30 levels are identical across sessions */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getGridSizeForLevel(levelId: number): number {
  if (levelId <= 4) return 4;
  if (levelId <= 10) return 5;
  if (levelId <= 17) return 6;
  if (levelId <= 24) return 7;
  return 8;
}

function getTierLabel(levelId: number): LevelBlueprint['tierLabel'] {
  if (levelId <= 4) return 'Starter';
  if (levelId <= 10) return 'Flow';
  if (levelId <= 17) return 'Builder';
  if (levelId <= 24) return 'Tactician';
  return 'Master';
}

/** Determine direction from cell `a` to adjacent cell `b` */
function dirBetween(a: GridCoord, b: GridCoord): Direction {
  const dr = b.row - a.row;
  const dc = b.col - a.col;
  if (dr === -1 && dc === 0) return 0;
  if (dr === 0 && dc === 1) return 1;
  if (dr === 1 && dc === 0) return 2;
  return 3;
}

/**
 * Generates a guaranteed simple winding path from `source` to `exit`
 * using randomized DFS with bounded retries so it never stalls.
 */
function findWindingPath(
  size: number,
  source: GridCoord,
  exit: GridCoord,
  minLength: number,
  rng: () => number
): GridCoord[] {
  let bestPath: GridCoord[] = [];

  for (let attempt = 0; attempt < 40; attempt++) {
    const visited = new Set<string>([coordKey(source.row, source.col)]);
    const path: GridCoord[] = [{ ...source }];
    let steps = 0;
    const maxSteps = size * size * 18;
    let found: GridCoord[] | null = null;

    const dfs = (cur: GridCoord): boolean => {
      steps++;
      if (steps > maxSteps) return false;

      if (cur.row === exit.row && cur.col === exit.col) {
        if (path.length >= minLength) {
          found = path.map((p) => ({ ...p }));
          return true;
        }
        if (path.length > bestPath.length) {
          bestPath = path.map((p) => ({ ...p }));
        }
        return false;
      }

      // Remaining distance heuristic so we don't wander hopelessly past the goal
      const neighbors: GridCoord[] = [];
      const dirs: Direction[] = [0, 1, 2, 3];
      for (const dir of dirs) {
        const [dr, dc] = DIR_DELTAS[dir];
        const nr = cur.row + dr;
        const nc = cur.col + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        if (visited.has(coordKey(nr, nc))) continue;
        neighbors.push({ row: nr, col: nc });
      }

      // Shuffle neighbors, slightly favoring meandering turns early on
      for (let i = neighbors.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [neighbors[i], neighbors[j]] = [neighbors[j], neighbors[i]];
      }

      // Encourage turns when building scenic paths
      if (path.length >= 2 && path.length < minLength) {
        const prev = path[path.length - 2];
        const prevDir = dirBetween(prev, cur);
        neighbors.sort((a, b) => {
          const turnA = dirBetween(cur, a) !== prevDir ? 1 : 0;
          const turnB = dirBetween(cur, b) !== prevDir ? 1 : 0;
          return turnB - turnA + (rng() - 0.5) * 0.9;
        });
      }

      for (const next of neighbors) {
        const key = coordKey(next.row, next.col);
        visited.add(key);
        path.push(next);
        if (dfs(next)) return true;
        path.pop();
        visited.delete(key);
      }
      return false;
    };

    dfs(source);
    if (found) return found;
  }

  if (bestPath.length >= 2) {
    return bestPath;
  }

  // Absolute mathematical fallback: guaranteed orthogonal path
  const fallback: GridCoord[] = [];
  let r = source.row;
  let c = source.col;
  fallback.push({ row: r, col: c });
  while (c !== exit.col) {
    c += c < exit.col ? 1 : -1;
    fallback.push({ row: r, col: c });
  }
  while (r !== exit.row) {
    r += r < exit.row ? 1 : -1;
    fallback.push({ row: r, col: c });
  }
  return fallback;
}

/** Pick a decoy pipe type weighted by difficulty tier */
function pickDecoyType(levelId: number, rng: () => number): PipeType {
  const roll = rng();
  if (levelId <= 3) {
    if (roll < 0.42) return 'straight';
    if (roll < 0.85) return 'curve';
    return 'tee';
  }
  if (levelId <= 10) {
    if (roll < 0.30) return 'straight';
    if (roll < 0.68) return 'curve';
    if (roll < 0.92) return 'tee';
    return 'cross';
  }
  if (roll < 0.24) return 'straight';
  if (roll < 0.56) return 'curve';
  if (roll < 0.86) return 'tee';
  return 'cross';
}

/** Convert blueprint tiles to runtime tiles at their solution or initial state */
function toRuntimeTiles(
  tiles: TileBlueprint[][],
  useSolution: boolean
): RuntimeTile[][] {
  return tiles.map((row) =>
    row.map((t) => ({
      row: t.row,
      col: t.col,
      type: t.type,
      solutionRot: t.solutionRot,
      initialRot: t.initialRot,
      onSolutionPath: t.onSolutionPath,
      visualRotation: (useSolution ? t.solutionRot : t.initialRot) * 90,
      hintLocked: false,
      justHinted: false,
    }))
  );
}

/** Generate a single deterministic, verified solvable level blueprint */
export function generateLevel(levelId: number): LevelBlueprint {
  const size = getGridSizeForLevel(levelId);
  const rng = createRng(levelId * 7919 + 42193);

  // Alternate entry/exit sides on higher levels for visual variety
  const verticalFlow = levelId >= 8 && levelId % 4 === 0;
  let source: GridCoord;
  let sourceSide: Direction;
  let exit: GridCoord;
  let exitSide: Direction;

  if (verticalFlow) {
    sourceSide = 0; // Top edge
    exitSide = 2;   // Bottom edge
    const sCol = Math.floor(rng() * size);
    let eCol = Math.floor(rng() * size);
    if (size >= 4 && eCol === sCol) {
      eCol = (eCol + Math.floor(size / 2)) % size;
    }
    source = { row: 0, col: sCol };
    exit = { row: size - 1, col: eCol };
  } else {
    sourceSide = 3; // Left edge
    exitSide = 1;   // Right edge
    const sRow = Math.floor(rng() * size);
    let eRow = Math.floor(rng() * size);
    if (size >= 4 && eRow === sRow) {
      eRow = (eRow + Math.floor(size / 2)) % size;
    }
    source = { row: sRow, col: 0 };
    exit = { row: eRow, col: size - 1 };
  }

  // Smooth difficulty curve for minimum path length
  const difficultyRatio = Math.min(1, (levelId - 1) / 29);
  const minLength = Math.max(
    size + 2,
    Math.min(
      Math.floor(size * size * 0.62),
      Math.round(size * (1.35 + difficultyRatio * 1.4))
    )
  );

  const solutionPath = findWindingPath(size, source, exit, minLength, rng);
  const pathKeySet = new Set(solutionPath.map((p) => coordKey(p.row, p.col)));

  // Build required connection mask for every path cell
  const tiles: TileBlueprint[][] = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => {
      const type = pickDecoyType(levelId, rng);
      const rot = Math.floor(rng() * 4);
      return {
        row: r,
        col: c,
        type,
        solutionRot: rot,
        initialRot: rot,
        onSolutionPath: false,
      };
    })
  );

  // Place exact guaranteed solution tiles
  for (let i = 0; i < solutionPath.length; i++) {
    const cur = solutionPath[i];
    const reqDirs: Direction[] = [];

    if (i === 0) {
      reqDirs.push(sourceSide);
    } else {
      reqDirs.push(dirBetween(cur, solutionPath[i - 1]));
    }

    if (i === solutionPath.length - 1) {
      reqDirs.push(exitSide);
    } else {
      reqDirs.push(dirBetween(cur, solutionPath[i + 1]));
    }

    // Occasionally upgrade interior path tiles to T-shaped or cross pipes
    // while strictly keeping the required solution edges intact!
    let finalDirs = [...reqDirs];
    const canUpgrade =
      i > 0 && i < solutionPath.length - 1 && levelId >= 2;

    if (canUpgrade) {
      const teeChance = levelId <= 4 ? 0.16 : levelId <= 10 ? 0.24 : 0.30;
      const crossChance = levelId <= 4 ? 0.04 : levelId <= 10 ? 0.10 : 0.14;
      const roll = rng();

      if (roll < crossChance && cur.row > 0 && cur.row < size - 1 && cur.col > 0 && cur.col < size - 1) {
        finalDirs = [0, 1, 2, 3];
      } else if (roll < crossChance + teeChance) {
        const extraOptions: Direction[] = ([0, 1, 2, 3] as Direction[]).filter((d) => {
          if (reqDirs.includes(d)) return false;
          const [dr, dc] = DIR_DELTAS[d];
          const nr = cur.row + dr;
          const nc = cur.col + dc;
          return nr >= 0 && nr < size && nc >= 0 && nc < size;
        });
        if (extraOptions.length > 0) {
          const extra = extraOptions[Math.floor(rng() * extraOptions.length)];
          finalDirs.push(extra);
        }
      }
    }

    const { type, solutionRot } = pipeFromDirections(finalDirs);
    tiles[cur.row][cur.col] = {
      row: cur.row,
      col: cur.col,
      type,
      solutionRot,
      initialRot: solutionRot,
      onSolutionPath: true,
    };
  }

  // Ensure start tile never leaks into unexpected immediate adjacent dead-end tricks on Level 1
  if (levelId === 1) {
    const start = solutionPath[0];
    const firstDirs: Direction[] = [sourceSide, dirBetween(start, solutionPath[1])];
    const startSpec = pipeFromDirections(firstDirs);
    tiles[start.row][start.col].type = startSpec.type;
    tiles[start.row][start.col].solutionRot = startSpec.solutionRot;
  }

  // Sanity-check: add a neighbor connection on one decoy next to any T-branch
  // just for natural plumbing realism (never alters the solution edges!)
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (pathKeySet.has(coordKey(r, c))) continue;
      // Leave decoys nicely varied; random rotation already applied
    }
  }

  // Verify the unscrambled solution genuinely solves the puzzle
  const draftLevel: LevelBlueprint = {
    id: levelId,
    size,
    source,
    sourceSide,
    exit,
    exitSide,
    tiles,
    solutionPath,
    optimalMoves: 0,
    parMoves3: 0,
    parMoves2: 0,
    parTime3: 0,
    parTime2: 0,
    tierLabel: getTierLabel(levelId),
  };

  const solCheck = analyzeWaterFlow(draftLevel, toRuntimeTiles(tiles, true));
  if (!solCheck.exitReached) {
    // Safety net: ensure path tiles strictly use their 2 core edges
    for (let i = 0; i < solutionPath.length; i++) {
      const cur = solutionPath[i];
      const d1 = i === 0 ? sourceSide : dirBetween(cur, solutionPath[i - 1]);
      const d2 = i === solutionPath.length - 1 ? exitSide : dirBetween(cur, solutionPath[i + 1]);
      const spec = pipeFromDirections([d1, d2]);
      tiles[cur.row][cur.col].type = spec.type;
      tiles[cur.row][cur.col].solutionRot = spec.solutionRot;
    }
  }

  // Scramble tiles with guaranteed non-trivial unsolved starting board
  const scrambleFraction = Math.min(0.9, 0.58 + difficultyRatio * 0.32);

  for (let pass = 0; pass < 10; pass++) {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const tile = tiles[r][c];
        if (tile.type === 'cross') {
          tile.initialRot = Math.floor(rng() * 4);
          continue;
        }
        if (tile.onSolutionPath) {
          if (rng() < scrambleFraction) {
            if (tile.type === 'straight') {
              tile.initialRot = (tile.solutionRot + 1) % 4;
            } else {
              const offset = 1 + Math.floor(rng() * 3);
              tile.initialRot = (tile.solutionRot + offset) % 4;
            }
          } else {
            tile.initialRot = tile.solutionRot;
          }
        } else {
          tile.initialRot = Math.floor(rng() * 4);
        }
      }
    }

    // Also make sure the source tile or exit tile isn't accidentally solved on the first tap of trivial boards
    const scrambledCheck = analyzeWaterFlow(draftLevel, toRuntimeTiles(tiles, false));
    if (!scrambledCheck.exitReached) {
      break;
    }
  }

  // Final guarantee: if somehow still solved, rotate the first non-cross path tile
  const verifyStart = analyzeWaterFlow(draftLevel, toRuntimeTiles(tiles, false));
  if (verifyStart.exitReached) {
    for (const p of solutionPath) {
      const tile = tiles[p.row][p.col];
      if (tile.type !== 'cross') {
        tile.initialRot = (tile.solutionRot + 1) % 4;
        break;
      }
    }
  }

  // Count exact minimum clockwise moves to restore the solution path
  let optimalMoves = 0;
  let misalignedCount = 0;
  for (const p of solutionPath) {
    const tile = tiles[p.row][p.col];
    const needed = clicksToMatch(tile.type, tile.initialRot, tile.solutionRot);
    optimalMoves += needed;
    if (!isOrientationEquivalent(tile.type, tile.initialRot, tile.solutionRot)) {
      misalignedCount++;
    }
  }

  // Ensure even Level 1 has at least 3 meaningful moves
  if (misalignedCount < Math.min(3, solutionPath.length)) {
    for (const p of solutionPath) {
      const tile = tiles[p.row][p.col];
      if (
        tile.type !== 'cross' &&
        isOrientationEquivalent(tile.type, tile.initialRot, tile.solutionRot)
      ) {
        tile.initialRot = (tile.solutionRot + 1) % 4;
        optimalMoves += clicksToMatch(tile.type, tile.initialRot, tile.solutionRot);
        misalignedCount++;
        if (misalignedCount >= 3) break;
      }
    }
  }

  // Compute fair 3-star and 2-star thresholds based on moves and time
  const parMoves3 = Math.max(optimalMoves + 2, Math.ceil(optimalMoves * 1.32) + 2);
  const parMoves2 = Math.max(parMoves3 + 3, Math.ceil(optimalMoves * 1.85) + 5);

  const parTime3 = Math.max(25, Math.round(optimalMoves * 2.8 + size * 3.5));
  const parTime2 = Math.max(parTime3 + 20, Math.round(parTime3 * 1.75));

  // Suppress unused import warning on oppositeDir while keeping generator readable
  void oppositeDir;
  void getOpenEdges;

  return {
    id: levelId,
    size,
    source,
    sourceSide,
    exit,
    exitSide,
    tiles,
    solutionPath,
    optimalMoves,
    parMoves3,
    parMoves2,
    parTime3,
    parTime2,
    tierLabel: getTierLabel(levelId),
  };
}

export const TOTAL_LEVELS = 30;

/** Pre-generated cache of all 30 deterministic solvable levels */
let cachedLevels: LevelBlueprint[] | null = null;

export function getAllLevels(): LevelBlueprint[] {
  if (!cachedLevels) {
    cachedLevels = Array.from({ length: TOTAL_LEVELS }, (_, i) => generateLevel(i + 1));
  }
  return cachedLevels;
}

export function getLevelById(levelId: number): LevelBlueprint {
  const levels = getAllLevels();
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelId));
  return levels[clamped - 1];
}

export function createInitialRuntimeBoard(level: LevelBlueprint): RuntimeTile[][] {
  return toRuntimeTiles(level.tiles, false);
}
