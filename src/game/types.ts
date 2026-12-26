export type PipeType = 'straight' | 'curve' | 'tee' | 'cross';

/**
 * Clockwise edge indices:
 * 0 = Top (North), 1 = Right (East), 2 = Bottom (South), 3 = Left (West)
 */
export type Direction = 0 | 1 | 2 | 3;

export type GameScreen = 'HOME' | 'LEVEL_SELECT' | 'PLAYING';

export type ActiveModal = 'NONE' | 'PAUSE' | 'VICTORY' | 'SETTINGS' | 'HOW_TO_PLAY';

export interface GridCoord {
  row: number;
  col: number;
}

export interface TileBlueprint {
  row: number;
  col: number;
  type: PipeType;
  /** Correct rotation step (0..3) that satisfies the guaranteed solution path */
  solutionRot: number;
  /** Starting scrambled rotation step (0..3) */
  initialRot: number;
  /** True if this tile belongs to the generated winning path */
  onSolutionPath: boolean;
}

export interface LevelBlueprint {
  id: number;
  size: number;
  source: GridCoord;
  sourceSide: Direction;
  exit: GridCoord;
  exitSide: Direction;
  tiles: TileBlueprint[][];
  /** Exact ordered coordinates of the generated winning path */
  solutionPath: GridCoord[];
  /** Minimum clockwise 90° clicks needed along the solution path from initialRot */
  optimalMoves: number;
  /** Move threshold for 3 stars */
  parMoves3: number;
  /** Move threshold for 2 stars */
  parMoves2: number;
  /** Time threshold (seconds) for 3 stars */
  parTime3: number;
  /** Time threshold (seconds) for 2 stars */
  parTime2: number;
  /** Short descriptive difficulty label */
  tierLabel: 'Starter' | 'Flow' | 'Builder' | 'Tactician' | 'Master';
}

export interface RuntimeTile {
  row: number;
  col: number;
  type: PipeType;
  solutionRot: number;
  initialRot: number;
  onSolutionPath: boolean;
  /** Monotonically increasing degrees so CSS rotation always turns clockwise */
  visualRotation: number;
  /** True when a player locked this tile in its solved orientation with Hint */
  hintLocked: boolean;
  /** Briefly true to highlight the hinted tile */
  justHinted: boolean;
}

export interface FlowAnalysis {
  /** Keys of all tiles reachable by water from the source valve ("row,col") */
  filled: Set<string>;
  /** Shortest step distance from the source tile (for animated fill cascade) */
  depth: Map<string, number>;
  /** Maximum depth among filled tiles */
  maxDepth: number;
  /** True if water reaches the exit tile AND exits out of exitSide */
  exitReached: boolean;
  /** Keys of tiles forming the winning path from source to exit (when solved) */
  winningPath: Set<string>;
}

export interface LevelRecord {
  bestStars: number;
  bestMoves: number;
  bestTime: number;
}

export interface ProgressData {
  unlockedLevel: number;
  records: Record<number, LevelRecord>;
}

export interface SettingsData {
  soundEnabled: boolean;
  musicEnabled: boolean;
}
