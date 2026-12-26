import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Grid2X2,
  HelpCircle,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Star,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GameBoard } from './components/GameBoard';
import { LevelSelect } from './components/LevelSelect';
import {
  HowToPlayModal,
  PauseModal,
  SettingsModal,
  VictoryModal,
} from './components/Modals';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TitleShowcase } from './components/TitleShowcase';
import {
  hideBannerAd,
  initializeAdMob,
  maybeShowInterstitialAfterLevel,
  showBannerAd,
  showRewardedAdForHints,
  syncAdMobMuted,
} from './game/admob';
import { audio } from './game/audio';
import {
  TOTAL_LEVELS,
  createInitialRuntimeBoard,
  getLevelById,
} from './game/levels';
import {
  analyzeWaterFlow,
  calculateStars,
  clicksToMatch,
  formatTime,
  isOrientationEquivalent,
  normalizeRot,
} from './game/pipes';
import {
  clearProgress,
  countCompletedLevels,
  countTotalStars,
  loadProgress,
  loadSettings,
  saveProgress,
  saveSettings,
} from './game/storage';
import type {
  ActiveModal,
  GameScreen,
  LevelBlueprint,
  ProgressData,
  RuntimeTile,
  SettingsData,
} from './game/types';

const HINTS_PER_LEVEL = 3;

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('HOME');
  const [modal, setModal] = useState<ActiveModal>('NONE');
  const [progress, setProgress] = useState<ProgressData>(() => loadProgress());
  const [settings, setSettings] = useState<SettingsData>(() => loadSettings());

  const [currentLevelId, setCurrentLevelId] = useState<number>(() => {
    const saved = loadProgress();
    // Resume at the highest unlocked uncompleted level, or level 1
    for (let id = 1; id <= saved.unlockedLevel; id++) {
      if (!saved.records[id] || saved.records[id].bestStars < 1) {
        return id;
      }
    }
    return Math.min(TOTAL_LEVELS, saved.unlockedLevel);
  });

  const currentLevel: LevelBlueprint = useMemo(
    () => getLevelById(currentLevelId),
    [currentLevelId]
  );

  const [tiles, setTiles] = useState<RuntimeTile[][]>(() =>
    createInitialRuntimeBoard(getLevelById(currentLevelId))
  );
  const [moves, setMoves] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(HINTS_PER_LEVEL);
  const [isCelebrating, setIsCelebrating] = useState(false);
  const [lastStarsEarned, setLastStarsEarned] = useState(1);
  const [focusedCoord, setFocusedCoord] = useState<{ row: number; col: number } | null>(null);
  const [nativeBannerActive, setNativeBannerActive] = useState(false);
  const [adNotice, setAdNotice] = useState<string | null>(null);

  const celebrationTimerRef = useRef<number | null>(null);
  const hintFlashTimerRef = useRef<number | null>(null);
  const adNoticeTimerRef = useRef<number | null>(null);
  const prevFilledCountRef = useRef<number>(0);

  // Sync audio preferences with the procedural Web Audio engine & AdMob SDK
  useEffect(() => {
    audio.setSoundEnabled(settings.soundEnabled);
    audio.setMusicEnabled(settings.musicEnabled);
    void syncAdMobMuted(!settings.soundEnabled);
  }, [settings.soundEnabled, settings.musicEnabled]);

  // Initialize native Google AdMob SDK once (safe no-op on web browsers)
  useEffect(() => {
    void initializeAdMob();
    return () => {
      void hideBannerAd();
    };
  }, []);

  // Show native adaptive bottom banner only while playing so Home stays clean
  useEffect(() => {
    let active = true;
    if (screen === 'PLAYING') {
      void showBannerAd().then((shown) => {
        if (active) setNativeBannerActive(shown);
      });
    } else {
      void hideBannerAd().then(() => {
        if (active) setNativeBannerActive(false);
      });
    }
    return () => {
      active = false;
    };
  }, [screen]);

  // Unlock Web Audio cleanly on first user gesture
  useEffect(() => {
    const unlockOnce = () => {
      audio.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { once: true });
    window.addEventListener('keydown', unlockOnce, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
    };
  }, []);

  // Cleanup any active timers on unmount
  useEffect(() => {
    return () => {
      if (celebrationTimerRef.current !== null) {
        window.clearTimeout(celebrationTimerRef.current);
      }
      if (hintFlashTimerRef.current !== null) {
        window.clearTimeout(hintFlashTimerRef.current);
      }
      if (adNoticeTimerRef.current !== null) {
        window.clearTimeout(adNoticeTimerRef.current);
      }
    };
  }, []);

  const showTempAdNotice = useCallback((message: string) => {
    setAdNotice(message);
    if (adNoticeTimerRef.current !== null) {
      window.clearTimeout(adNoticeTimerRef.current);
    }
    adNoticeTimerRef.current = window.setTimeout(() => {
      setAdNotice(null);
    }, 2800);
  }, []);

  const clearActionTimers = useCallback(() => {
    if (celebrationTimerRef.current !== null) {
      window.clearTimeout(celebrationTimerRef.current);
      celebrationTimerRef.current = null;
    }
    if (hintFlashTimerRef.current !== null) {
      window.clearTimeout(hintFlashTimerRef.current);
      hintFlashTimerRef.current = null;
    }
  }, []);

  // Compute real-time water flow across the board
  const flow = useMemo(
    () => analyzeWaterFlow(currentLevel, tiles),
    [currentLevel, tiles]
  );

  // Live star tier estimate shown quietly in the HUD
  const liveStars = useMemo(
    () => calculateStars(currentLevel, moves, elapsedSeconds),
    [currentLevel, moves, elapsedSeconds]
  );

  // Level timer: ticks strictly while actively playing and not paused/celebrating
  useEffect(() => {
    if (screen !== 'PLAYING' || modal !== 'NONE' || isCelebrating) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, modal, isCelebrating]);

  // Load or reset a specific level
  const loadLevel = useCallback(
    (levelId: number) => {
      clearActionTimers();
      const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelId));
      const lv = getLevelById(clamped);
      const initialBoard = createInitialRuntimeBoard(lv);
      const initialFlow = analyzeWaterFlow(lv, initialBoard);
      prevFilledCountRef.current = initialFlow.filled.size;

      setCurrentLevelId(clamped);
      setTiles(initialBoard);
      setMoves(0);
      setElapsedSeconds(0);
      setHintsLeft(HINTS_PER_LEVEL);
      setIsCelebrating(false);
      setFocusedCoord(null);
      setModal('NONE');
      setScreen('PLAYING');
    },
    [clearActionTimers]
  );

  // Handle completing a level: animate water surge then show Victory modal & persist progress
  const triggerLevelComplete = useCallback(
    (finalMoves: number, finalSeconds: number, flowDepth: number) => {
      setIsCelebrating(true);
      audio.playVictory();

      const earned = calculateStars(currentLevel, finalMoves, finalSeconds);
      setLastStarsEarned(earned);

      setProgress((prev) => {
        const existing = prev.records[currentLevel.id];
        const nextBestStars = Math.max(existing?.bestStars ?? 0, earned);
        const nextBestMoves = existing
          ? Math.min(existing.bestMoves, finalMoves)
          : finalMoves;
        const nextBestTime = existing
          ? Math.min(existing.bestTime, finalSeconds)
          : finalSeconds;
        const nextUnlocked = Math.min(
          TOTAL_LEVELS,
          Math.max(prev.unlockedLevel, currentLevel.id + 1)
        );
        const updated: ProgressData = {
          unlockedLevel: nextUnlocked,
          records: {
            ...prev.records,
            [currentLevel.id]: {
              bestStars: nextBestStars,
              bestMoves: nextBestMoves,
              bestTime: nextBestTime,
            },
          },
        };
        saveProgress(updated);
        return updated;
      });

      const surgeDurationMs = Math.min(1350, Math.max(850, 620 + flowDepth * 48));
      celebrationTimerRef.current = window.setTimeout(() => {
        setIsCelebrating(false);
        setModal('VICTORY');
        // Play ascending star sparkle notes in sync with CSS star pops
        for (let i = 0; i < earned; i++) {
          window.setTimeout(() => audio.playStar(i), 150 + i * 140);
        }
      }, surgeDurationMs);
    },
    [currentLevel]
  );

  // Rotate a tile 90° clockwise
  const handleRotateTile = useCallback(
    (row: number, col: number) => {
      if (screen !== 'PLAYING' || modal !== 'NONE' || isCelebrating) return;

      const targetTile = tiles[row]?.[col];
      if (!targetTile || targetTile.hintLocked) return;

      audio.unlock();
      audio.playRotate();

      const nextTiles = tiles.map((rArr, r) =>
        r === row
          ? rArr.map((t, c) =>
              c === col
                ? {
                    ...t,
                    visualRotation: t.visualRotation + 90,
                    justHinted: false,
                  }
                : t
            )
          : rArr
      );

      const nextMoves = moves + 1;
      const nextFlow = analyzeWaterFlow(currentLevel, nextTiles);

      setTiles(nextTiles);
      setMoves(nextMoves);

      if (nextFlow.exitReached) {
        prevFilledCountRef.current = nextFlow.filled.size;
        triggerLevelComplete(nextMoves, elapsedSeconds, nextFlow.maxDepth);
        return;
      }

      if (nextFlow.filled.size > prevFilledCountRef.current) {
        audio.playWaterExtend(nextFlow.maxDepth);
      }
      prevFilledCountRef.current = nextFlow.filled.size;
    },
    [
      screen,
      modal,
      isCelebrating,
      tiles,
      moves,
      currentLevel,
      elapsedSeconds,
      triggerLevelComplete,
    ]
  );

  // Use a Hint — or watch a rewarded AdMob video for +2 extra hints when empty
  const handleHint = useCallback(() => {
    if (screen !== 'PLAYING' || modal !== 'NONE' || isCelebrating) {
      return;
    }

    audio.unlock();

    if (hintsLeft <= 0) {
      void showRewardedAdForHints().then((result) => {
        if (result === 'rewarded') {
          setHintsLeft((h) => h + 2);
          audio.playHint();
          showTempAdNotice('+2 Hints added!');
        } else if (result === 'unavailable') {
          audio.playClick();
          showTempAdNotice('Rewarded ads run in the Android APK build.');
        }
      });
      return;
    }

    // Prioritize the earliest misaligned tile along the solution path from source to exit
    const candidate = currentLevel.solutionPath.find((coord) => {
      const tile = tiles[coord.row][coord.col];
      if (tile.hintLocked || tile.type === 'cross') return false;
      const curRot = normalizeRot(tile.visualRotation, true);
      return !isOrientationEquivalent(tile.type, curRot, tile.solutionRot);
    });

    if (!candidate) {
      // Every path tile is already aligned; fallback to locking nothing and notifying softly
      audio.playClick();
      return;
    }

    const tile = tiles[candidate.row][candidate.col];
    const curRot = normalizeRot(tile.visualRotation, true);
    const neededClicks = clicksToMatch(tile.type, curRot, tile.solutionRot);
    const nextVisualRot = tile.visualRotation + Math.max(1, neededClicks) * 90;

    const nextTiles = tiles.map((rArr, r) =>
      rArr.map((t, c) => {
        if (r === candidate.row && c === candidate.col) {
          return {
            ...t,
            visualRotation: nextVisualRot,
            hintLocked: true,
            justHinted: true,
          };
        }
        return { ...t, justHinted: false };
      })
    );

    const nextMoves = moves + 1;
    const nextFlow = analyzeWaterFlow(currentLevel, nextTiles);

    setTiles(nextTiles);
    setMoves(nextMoves);
    setHintsLeft((h) => Math.max(0, h - 1));
    setFocusedCoord({ row: candidate.row, col: candidate.col });
    audio.playHint();

    if (hintFlashTimerRef.current !== null) {
      window.clearTimeout(hintFlashTimerRef.current);
    }
    hintFlashTimerRef.current = window.setTimeout(() => {
      setTiles((prev) =>
        prev.map((rArr) => rArr.map((t) => (t.justHinted ? { ...t, justHinted: false } : t)))
      );
    }, 1150);

    if (nextFlow.exitReached) {
      prevFilledCountRef.current = nextFlow.filled.size;
      triggerLevelComplete(nextMoves, elapsedSeconds, nextFlow.maxDepth);
    } else {
      prevFilledCountRef.current = nextFlow.filled.size;
    }
  }, [
    screen,
    modal,
    isCelebrating,
    hintsLeft,
    currentLevel,
    tiles,
    moves,
    elapsedSeconds,
    triggerLevelComplete,
    showTempAdNotice,
  ]);

  const handleRestart = useCallback(() => {
    audio.unlock();
    audio.playClick();
    loadLevel(currentLevelId);
  }, [currentLevelId, loadLevel]);

  const handleToggleSound = useCallback(() => {
    audio.unlock();
    setSettings((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveSettings(next);
      if (next.soundEnabled) {
        audio.setSoundEnabled(true);
        audio.playClick();
      }
      return next;
    });
  }, []);

  const handleToggleMusic = useCallback(() => {
    audio.unlock();
    setSettings((prev) => {
      const next = { ...prev, musicEnabled: !prev.musicEnabled };
      saveSettings(next);
      audio.playClick();
      return next;
    });
  }, []);

  const handleResetProgress = useCallback(() => {
    audio.playClick();
    const fresh = clearProgress();
    setProgress(fresh);
    setCurrentLevelId(1);
    setTiles(createInitialRuntimeBoard(getLevelById(1)));
  }, []);

  // Keyboard shortcuts for snappy desktop play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen === 'HOME' && modal === 'NONE') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          audio.unlock();
          audio.playClick();
          loadLevel(currentLevelId);
        }
        return;
      }

      if (e.key === 'Escape') {
        if (modal !== 'NONE' && modal !== 'VICTORY') {
          audio.playClick();
          setModal('NONE');
        } else if (screen === 'PLAYING' && modal === 'NONE' && !isCelebrating) {
          audio.playClick();
          setModal('PAUSE');
        } else if (screen === 'LEVEL_SELECT' && modal === 'NONE') {
          audio.playClick();
          setScreen('HOME');
        }
        return;
      }

      if (e.key === 'm' || e.key === 'M') {
        handleToggleSound();
        return;
      }

      if (screen !== 'PLAYING' || modal !== 'NONE' || isCelebrating) return;

      if (e.key === 'p' || e.key === 'P') {
        audio.playClick();
        setModal('PAUSE');
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        handleRestart();
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        handleHint();
        return;
      }

      // Optional arrow key cursor navigation + Space/Enter to rotate
      const maxIdx = currentLevel.size - 1;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        setFocusedCoord((prev) => {
          const cur = prev ?? { row: 0, col: 0 };
          if (e.key === 'ArrowUp') return { row: Math.max(0, cur.row - 1), col: cur.col };
          if (e.key === 'ArrowDown') return { row: Math.min(maxIdx, cur.row + 1), col: cur.col };
          if (e.key === 'ArrowLeft') return { row: cur.row, col: Math.max(0, cur.col - 1) };
          return { row: cur.row, col: Math.min(maxIdx, cur.col + 1) };
        });
        return;
      }

      if ((e.key === ' ' || e.key === 'Enter') && focusedCoord) {
        e.preventDefault();
        handleRotateTile(focusedCoord.row, focusedCoord.col);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    modal,
    isCelebrating,
    currentLevelId,
    currentLevel.size,
    focusedCoord,
    loadLevel,
    handleRestart,
    handleHint,
    handleRotateTile,
    handleToggleSound,
  ]);

  const totalStars = countTotalStars(progress);
  const completedCount = countCompletedLevels(progress);
  const currentBestStars = progress.records[currentLevel.id]?.bestStars ?? 0;

  return (
    <div className="workshop-grid-bg h-dvh w-full overflow-hidden flex flex-col">
      {/* ==================== HOME SCREEN ==================== */}
      {screen === 'HOME' && (
        <main className="flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-6 flex flex-col justify-center">
          <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-12 items-center">
            {/* Left column: Bespoke SVG Logo Lockup & Primary Controls */}
            <div className="flex flex-col items-center lg:items-start text-center lg:text-left">
              {/* Custom inline SVG Pipe Master emblem & uploaded app icon */}
              <div className="mb-3 select-none flex flex-col sm:flex-row items-center lg:items-center gap-3.5 sm:gap-4">
                <div className="w-20 h-20 sm:w-22 sm:h-22 shrink-0 rounded-[23%] overflow-hidden shadow-[0_8px_20px_-6px_rgba(14,41,72,0.45),0_3px_0_rgba(14,41,72,0.18)] bg-[#142347]">
                  <img
                    src="/assets/aistudio/Gemini_Generated_Image_d043fafed691e33f_5f6ec44b.jpeg"
                    alt="Pipe Master icon"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover scale-[1.03]"
                  />
                </div>
                <svg
                  viewBox="0 0 380 96"
                  className="w-[260px] sm:w-[320px] h-auto block drop-shadow-[0_4px_0_rgba(15,62,107,0.14)]"
                  role="img"
                  aria-label="Pipe Master"
                >
                  {/* Decorative horizontal brass & aqua pipe accent bar */}
                  <rect x="6" y="74" width="368" height="14" rx="7" fill="#0F6C99" />
                  <rect x="10" y="77" width="360" height="8" rx="4" fill="#24C7FF" />
                  <path
                    d="M 16 81 L 364 81"
                    stroke="#D8F8FF"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    className="water-flow-stream"
                  />
                  {/* Brass collar end caps */}
                  <rect x="2" y="70" width="12" height="22" rx="4" fill="#E8B84E" stroke="#8A631D" strokeWidth="2.2" />
                  <rect x="366" y="70" width="12" height="22" rx="4" fill="#E8B84E" stroke="#8A631D" strokeWidth="2.2" />
                  {/* Clean bold geometric wordmark */}
                  <text
                    x="190"
                    y="54"
                    textAnchor="middle"
                    fontFamily="Avenir Next Rounded, Nunito, Trebuchet MS, system-ui, sans-serif"
                    fontWeight="900"
                    fontSize="54"
                    letterSpacing="-1.2"
                    fill="#143252"
                    stroke="#FFFFFF"
                    strokeWidth="8"
                    paintOrder="stroke"
                  >
                    Pipe <tspan fill="#0095D5">Master</tspan>
                  </text>
                </svg>
              </div>

              <p className="text-sm sm:text-base font-medium text-[#3F6183] max-w-md mb-4">
                Rotate pipes to guide crystal-clear water from the valve to the basin across 30 handcrafted puzzles.
              </p>

              {/* Quiet unboxed progress summary */}
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#355A80] tabular-nums mb-6">
                <span>
                  {completedCount} / {TOTAL_LEVELS} Levels
                </span>
                <span aria-hidden="true" className="text-[#88A5C2]">
                  ·
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                  {totalStars} / {TOTAL_LEVELS * 3} Stars
                </span>
              </div>

              {/* Primary CTA + Secondary Menu Buttons */}
              <div className="w-full max-w-xs sm:max-w-sm space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playClick();
                    loadLevel(currentLevelId);
                  }}
                  className="btn-tactile-amber w-full py-4 px-6 rounded-2xl flex items-center justify-center gap-2.5 text-lg font-extrabold whitespace-nowrap"
                >
                  <Play className="w-6 h-6 fill-current" />
                  <span>
                    {completedCount > 0 ? `Play Level ${currentLevelId}` : 'Play'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playClick();
                    setScreen('LEVEL_SELECT');
                  }}
                  className="btn-tactile-primary w-full py-3 px-5 rounded-2xl flex items-center justify-center gap-2 text-base font-bold whitespace-nowrap"
                >
                  <Grid2X2 className="w-5 h-5" />
                  <span>Level Select</span>
                </button>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playClick();
                      setModal('SETTINGS');
                    }}
                    className="btn-tactile-surface py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
                  >
                    <Settings className="w-4 h-4" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playClick();
                      setModal('HOW_TO_PLAY');
                    }}
                    className="btn-tactile-surface py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
                  >
                    <HelpCircle className="w-4 h-4" />
                    <span>How to Play</span>
                  </button>
                </div>

                <PWAInstallButton />
              </div>

              {/* Single quiet control-hint line */}
              <p className="text-[11px] sm:text-xs font-semibold text-[#5E7FA0] mt-5 tracking-wide">
                Tap pipe to rotate · Esc Pause · H Hint · R Restart
              </p>
            </div>

            {/* Right column: Live Interactive 3x3 Flowing Showcase */}
            <div className="hidden sm:flex flex-col items-center justify-center">
              <TitleShowcase />
              <span className="text-xs font-semibold text-[#5B7D9F] mt-3">
                Tap any preview pipe to test rotation
              </span>
            </div>
          </div>
        </main>
      )}

      {/* ==================== LEVEL SELECT SCREEN ==================== */}
      {screen === 'LEVEL_SELECT' && (
        <LevelSelect
          progress={progress}
          onSelectLevel={(id) => {
            audio.unlock();
            audio.playClick();
            loadLevel(id);
          }}
          onBack={() => {
            audio.playClick();
            setScreen('HOME');
          }}
        />
      )}

      {/* ==================== ACTIVE PLAY SCREEN ==================== */}
      {screen === 'PLAYING' && (
        <div className="h-dvh w-full flex flex-col justify-between overflow-hidden">
          {/* Compact top HUD (fits comfortably under 15% mobile height cap) */}
          <header className="shrink-0 w-full max-w-3xl mx-auto px-3 sm:px-5 pt-2.5 pb-1.5 flex items-center justify-between gap-2">
            {/* Left: Levels button + Level & grid label */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  audio.playClick();
                  setScreen('LEVEL_SELECT');
                }}
                aria-label="Back to level select"
                className="btn-tactile-surface w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              >
                <Grid2X2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
              <div className="flex flex-col leading-tight min-w-0">
                <span className="font-display text-sm sm:text-base font-extrabold text-[#143252] tabular-nums whitespace-nowrap">
                  Level {currentLevel.id}
                </span>
                <span className="text-[11px] font-semibold text-[#557697] tabular-nums whitespace-nowrap">
                  {currentLevel.size}×{currentLevel.size} · {currentLevel.tierLabel}
                </span>
              </div>
            </div>

            {/* Center: Moves · Timer · Live Star Tier (clean unboxed text) */}
            <div className="flex items-center gap-2.5 sm:gap-4 text-xs sm:text-sm font-bold text-[#143252] tabular-nums">
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[10px] font-semibold text-[#5F80A1]">Moves</span>
                <span className="font-display text-sm sm:text-base font-extrabold">{moves}</span>
              </div>
              <span aria-hidden="true" className="h-6 w-px bg-[#143252]/12" />
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[10px] font-semibold text-[#5F80A1]">Time</span>
                <span className="font-display text-sm sm:text-base font-extrabold">
                  {formatTime(elapsedSeconds)}
                </span>
              </div>
              <span aria-hidden="true" className="hidden sm:block h-6 w-px bg-[#143252]/12" />
              <div
                className="hidden sm:flex items-center gap-0.5"
                title={`3★ target: ≤${currentLevel.parMoves3} moves & ≤${formatTime(currentLevel.parTime3)}`}
                aria-label={`Current pace: ${liveStars} stars`}
              >
                {[1, 2, 3].map((n) => (
                  <Star
                    key={n}
                    className={`w-4 h-4 transition-colors ${
                      n <= liveStars
                        ? 'text-amber-500 fill-amber-400'
                        : 'text-[#BCCFE2] fill-[#E8F0F8]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Right: Sound toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="btn-tactile-surface w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#0082BA]" />
                ) : (
                  <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-[#7591AD]" />
                )}
              </button>
            </div>
          </header>

          {/* Center unobstructed board stage */}
          <main className="flex-1 flex flex-col items-center justify-center px-2 sm:px-4 min-h-0">
            <GameBoard
              level={currentLevel}
              tiles={tiles}
              flow={flow}
              isCelebrating={isCelebrating}
              focusedCoord={focusedCoord}
              onRotateTile={handleRotateTile}
              disabled={modal !== 'NONE'}
            />

            {/* Subtle live status text while celebrating, showing ad notice, or displaying 3★ target */}
            <div className="h-6 mt-2 flex items-center justify-center">
              {adNotice ? (
                <span className="font-display text-xs sm:text-sm font-bold text-amber-700">
                  {adNotice}
                </span>
              ) : isCelebrating ? (
                <span className="font-display text-sm font-extrabold text-[#0080B5]">
                  Flow connected!
                </span>
              ) : (
                <span className="text-[11px] sm:text-xs font-semibold text-[#5A7B9C] tabular-nums">
                  3★ Target: ≤ {currentLevel.parMoves3} moves · ≤ {formatTime(currentLevel.parTime3)}
                </span>
              )}
            </div>
          </main>

          {/* Compact bottom thumb-friendly control bar (leaves space when native AdMob banner is active) */}
          <footer
            className={`shrink-0 w-full max-w-md mx-auto px-3 sm:px-5 pt-1 ${
              nativeBannerActive ? 'pb-16' : 'pb-3'
            }`}
          >
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={isCelebrating}
                onClick={handleHint}
                className="btn-tactile-surface py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
              >
                <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                <span>{hintsLeft > 0 ? `Hint · ${hintsLeft}` : '+2 Hints'}</span>
              </button>

              <button
                type="button"
                disabled={isCelebrating}
                onClick={handleRestart}
                className="btn-tactile-surface py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 text-[#0082BA] shrink-0" />
                <span>Restart</span>
              </button>

              <button
                type="button"
                disabled={isCelebrating}
                onClick={() => {
                  audio.playClick();
                  setModal('PAUSE');
                }}
                className="btn-tactile-surface py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
              >
                <Pause className="w-4 h-4 text-[#143252] shrink-0" />
                <span>Pause</span>
              </button>
            </div>
          </footer>
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      {modal === 'VICTORY' && (
        <VictoryModal
          level={currentLevel}
          moves={moves}
          elapsedSeconds={elapsedSeconds}
          starsEarned={lastStarsEarned}
          bestStars={Math.max(currentBestStars, lastStarsEarned)}
          onNextLevel={() => {
            audio.playClick();
            void maybeShowInterstitialAfterLevel().finally(() => {
              loadLevel(currentLevel.id + 1);
            });
          }}
          onReplay={() => {
            audio.playClick();
            loadLevel(currentLevel.id);
          }}
          onLevelSelect={() => {
            audio.playClick();
            setModal('NONE');
            setScreen('LEVEL_SELECT');
          }}
        />
      )}

      {modal === 'PAUSE' && (
        <PauseModal
          levelId={currentLevel.id}
          settings={settings}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onResume={() => {
            audio.playClick();
            setModal('NONE');
          }}
          onRestart={handleRestart}
          onLevelSelect={() => {
            audio.playClick();
            setModal('NONE');
            setScreen('LEVEL_SELECT');
          }}
          onHome={() => {
            audio.playClick();
            clearActionTimers();
            setModal('NONE');
            setScreen('HOME');
          }}
        />
      )}

      {modal === 'SETTINGS' && (
        <SettingsModal
          settings={settings}
          onToggleSound={handleToggleSound}
          onToggleMusic={handleToggleMusic}
          onResetProgress={handleResetProgress}
          onClose={() => {
            audio.playClick();
            setModal('NONE');
          }}
        />
      )}

      {modal === 'HOW_TO_PLAY' && (
        <HowToPlayModal
          onClose={() => {
            audio.playClick();
            setModal('NONE');
          }}
          onStartPlay={() => {
            audio.unlock();
            audio.playClick();
            loadLevel(currentLevelId);
          }}
        />
      )}
    </div>
  );
}
