import { useState } from 'react';
import {
  ArrowRight,
  Grid2X2,
  Home,
  Music,
  Play,
  RotateCcw,
  Star,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TOTAL_LEVELS } from '../game/levels';
import { formatTime } from '../game/pipes';
import type { LevelBlueprint, SettingsData } from '../game/types';
import { PipeSvg } from './PipeSvg';

interface BackdropProps {
  children: React.ReactNode;
  onClose?: () => void;
}

function ModalShell({ children, onClose }: BackdropProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0D2742]/45 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="modal-pop relative w-full max-w-md rounded-3xl bg-white border-2 border-[#DCE9F7] shadow-[0_14px_0_#A6C2DF,0_28px_60px_-14px_rgba(12,39,66,0.42)] p-6 sm:p-7 text-[#143252]">
        {children}
      </div>
    </div>
  );
}

/* ---------------- VICTORY / LEVEL COMPLETE ---------------- */

interface VictoryModalProps {
  level: LevelBlueprint;
  moves: number;
  elapsedSeconds: number;
  starsEarned: number;
  bestStars: number;
  onNextLevel: () => void;
  onReplay: () => void;
  onLevelSelect: () => void;
}

export function VictoryModal({
  level,
  moves,
  elapsedSeconds,
  starsEarned,
  bestStars,
  onNextLevel,
  onReplay,
  onLevelSelect,
}: VictoryModalProps) {
  const isFinalLevel = level.id >= TOTAL_LEVELS;

  return (
    <ModalShell>
      <div className="flex flex-col items-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-2">
          <Trophy className="w-7 h-7" />
        </div>

        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#143252]">
          {isFinalLevel ? 'Pipe Master!' : 'Level Complete'}
        </h2>
        <p className="text-sm font-semibold text-[#48698A] mt-0.5 tabular-nums">
          Level {level.id} · {level.size} × {level.size} Grid
        </p>

        {/* Animated 3-star reveal */}
        <div className="flex items-center justify-center gap-3 my-5" aria-label={`${starsEarned} of 3 stars earned`}>
          {[1, 2, 3].map((n) => {
            const lit = n <= starsEarned;
            return (
              <div
                key={n}
                className={`${n === 2 ? '-translate-y-2.5 scale-110' : ''} ${lit ? 'star-pop' : ''}`}
                style={{ animationDelay: `${n * 130}ms` }}
              >
                <Star
                  className={`w-12 h-12 sm:w-14 sm:h-14 ${
                    lit
                      ? 'text-amber-400 fill-amber-400 drop-shadow-[0_4px_0_rgba(180,83,9,0.4)]'
                      : 'text-[#C8DAEC] fill-[#EEF4FA]'
                  }`}
                />
              </div>
            );
          })}
        </div>

        {/* Clean tabular summary row */}
        <div className="w-full grid grid-cols-3 gap-2 py-3 px-2 rounded-2xl bg-[#F2F7FD] border border-[#DCE9F7] mb-5">
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-bold text-[#5E7FA0]">Moves</span>
            <span className="font-display text-lg font-extrabold text-[#143252] tabular-nums">
              {moves}
            </span>
            <span className="text-[10px] font-semibold text-[#6F8EAC] tabular-nums">
              3★ ≤ {level.parMoves3}
            </span>
          </div>
          <div className="flex flex-col items-center border-x border-[#DCE9F7]">
            <span className="text-[11px] font-bold text-[#5E7FA0]">Time</span>
            <span className="font-display text-lg font-extrabold text-[#143252] tabular-nums">
              {formatTime(elapsedSeconds)}
            </span>
            <span className="text-[10px] font-semibold text-[#6F8EAC] tabular-nums">
              3★ ≤ {formatTime(level.parTime3)}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[11px] font-bold text-[#5E7FA0]">Best</span>
            <span className="font-display text-lg font-extrabold text-amber-600 tabular-nums">
              {bestStars} / 3
            </span>
            <span className="text-[10px] font-semibold text-[#6F8EAC]">Stars</span>
          </div>
        </div>

        {/* Primary & secondary actions */}
        <div className="w-full space-y-2.5">
          {!isFinalLevel ? (
            <button
              type="button"
              onClick={onNextLevel}
              className="btn-tactile-emerald w-full py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 text-base font-extrabold whitespace-nowrap"
            >
              <span>Next Level</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onLevelSelect}
              className="btn-tactile-amber w-full py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 text-base font-extrabold whitespace-nowrap"
            >
              <Grid2X2 className="w-5 h-5" />
              <span>All 30 Levels</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="btn-tactile-surface py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Replay</span>
            </button>
            <button
              type="button"
              onClick={onLevelSelect}
              className="btn-tactile-surface py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
            >
              <Grid2X2 className="w-4 h-4" />
              <span>Levels</span>
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------- PAUSE ---------------- */

interface PauseModalProps {
  levelId: number;
  settings: SettingsData;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onResume: () => void;
  onRestart: () => void;
  onLevelSelect: () => void;
  onHome: () => void;
}

export function PauseModal({
  levelId,
  settings,
  onToggleSound,
  onToggleMusic,
  onResume,
  onRestart,
  onLevelSelect,
  onHome,
}: PauseModalProps) {
  return (
    <ModalShell onClose={onResume}>
      <button
        type="button"
        onClick={onResume}
        aria-label="Close pause menu"
        className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center text-[#5A7B9C] hover:bg-[#EFF5FC]"
      >
        <X className="w-5 h-5" />
      </button>

      <div className="text-center mb-5">
        <h2 className="font-display text-2xl font-extrabold text-[#143252]">Paused</h2>
        <p className="text-sm font-semibold text-[#48698A] mt-0.5 tabular-nums">
          Level {levelId}
        </p>
      </div>

      {/* Inline quick audio toggles */}
      <div className="grid grid-cols-2 gap-2.5 mb-5">
        <button
          type="button"
          onClick={onToggleSound}
          className={`py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 text-sm font-bold border transition-colors ${
            settings.soundEnabled
              ? 'bg-[#E8F7FE] border-[#7CD4FA] text-[#006B99]'
              : 'bg-[#F4F7FB] border-[#D3E0EE] text-[#647D99]'
          }`}
        >
          {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          <span>Sound {settings.soundEnabled ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleMusic}
          className={`py-2.5 px-3 rounded-xl flex items-center justify-center gap-2 text-sm font-bold border transition-colors ${
            settings.musicEnabled
              ? 'bg-[#E8F7FE] border-[#7CD4FA] text-[#006B99]'
              : 'bg-[#F4F7FB] border-[#D3E0EE] text-[#647D99]'
          }`}
        >
          <Music className="w-4 h-4" />
          <span>Music {settings.musicEnabled ? 'On' : 'Off'}</span>
        </button>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onResume}
          className="btn-tactile-primary w-full py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 text-base font-extrabold whitespace-nowrap"
        >
          <Play className="w-5 h-5 fill-current" />
          <span>Resume</span>
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="btn-tactile-surface w-full py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-bold whitespace-nowrap"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restart Level</span>
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onLevelSelect}
            className="btn-tactile-surface py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
          >
            <Grid2X2 className="w-4 h-4" />
            <span>Levels</span>
          </button>
          <button
            type="button"
            onClick={onHome}
            className="btn-tactile-surface py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 text-sm font-bold whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>Home</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ---------------- SETTINGS ---------------- */

interface SettingsModalProps {
  settings: SettingsData;
  onToggleSound: () => void;
  onToggleMusic: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onToggleSound,
  onToggleMusic,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  return (
    <ModalShell onClose={onClose}>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close settings"
        className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center text-[#5A7B9C] hover:bg-[#EFF5FC]"
      >
        <X className="w-5 h-5" />
      </button>

      <h2 className="font-display text-2xl font-extrabold text-[#143252] text-center mb-5">
        Settings
      </h2>

      <div className="space-y-3 mb-6">
        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F2F7FD] border border-[#DCE9F7]">
          <div className="flex items-center gap-3">
            {settings.soundEnabled ? (
              <Volume2 className="w-5 h-5 text-[#0088C2]" />
            ) : (
              <VolumeX className="w-5 h-5 text-[#7591AD]" />
            )}
            <div className="text-left">
              <div className="font-display font-bold text-sm text-[#143252]">Sound Effects</div>
              <div className="text-xs text-[#5B7B9C]">Pipe clicks, water splashes & chimes</div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={onToggleSound}
            className={`relative w-13 h-7 rounded-full transition-colors shrink-0 ${
              settings.soundEnabled ? 'bg-[#00A8E8]' : 'bg-[#BACDE0]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                settings.soundEnabled ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-between p-3.5 rounded-2xl bg-[#F2F7FD] border border-[#DCE9F7]">
          <div className="flex items-center gap-3">
            <Music className={`w-5 h-5 ${settings.musicEnabled ? 'text-[#0088C2]' : 'text-[#7591AD]'}`} />
            <div className="text-left">
              <div className="font-display font-bold text-sm text-[#143252]">Music</div>
              <div className="text-xs text-[#5B7B9C]">Calm procedural background melody</div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.musicEnabled}
            onClick={onToggleMusic}
            className={`relative w-13 h-7 rounded-full transition-colors shrink-0 ${
              settings.musicEnabled ? 'bg-[#00A8E8]' : 'bg-[#BACDE0]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                settings.musicEnabled ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      <div className="pt-4 border-t border-[#DCE9F7] space-y-3">
        {!confirmingReset ? (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="w-full py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-bold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset Saved Progress</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="btn-tactile-surface flex-1 py-2.5 px-3 rounded-xl text-sm font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmingReset(false);
              }}
              className="flex-1 py-2.5 px-3 rounded-xl text-sm font-bold text-white bg-rose-500 border border-rose-600 shadow-[0_3px_0_#BE123C] active:translate-y-0.5"
            >
              Confirm Reset
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="btn-tactile-primary w-full py-3 rounded-2xl text-base font-extrabold"
        >
          Done
        </button>
      </div>
    </ModalShell>
  );
}

/* ---------------- HOW TO PLAY ---------------- */

interface HowToPlayModalProps {
  onClose: () => void;
  onStartPlay: () => void;
}

export function HowToPlayModal({ onClose, onStartPlay }: HowToPlayModalProps) {
  const [demoRot, setDemoRot] = useState(1);
  const demoConnected = demoRot % 2 === 0;

  return (
    <ModalShell onClose={onClose}>
      <button
        type="button"
        onClick={onClose}
        aria-label="Close instructions"
        className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center text-[#5A7B9C] hover:bg-[#EFF5FC]"
      >
        <X className="w-5 h-5" />
      </button>

      <h2 className="font-display text-2xl font-extrabold text-[#143252] text-center mb-4">
        How to Play
      </h2>

      {/* Interactive mini demo: tap the middle straight pipe to connect */}
      <div className="rounded-2xl bg-[#E8F4FF] border border-[#C6E0FA] p-4 mb-4 flex flex-col items-center">
        <div className="flex items-center justify-center w-full max-w-[230px]">
          <div className="w-[74px] h-[74px] rounded-l-xl overflow-hidden pipe-tile-wet shrink-0">
            <PipeSvg type="straight" isWet={true} isWinning={demoConnected} isSolved={demoConnected} />
          </div>
          <button
            type="button"
            onClick={() => setDemoRot((r) => r + 1)}
            aria-label="Tap to rotate demo pipe"
            className={`w-[74px] h-[74px] p-0 overflow-hidden shrink-0 ${
              demoConnected ? 'pipe-tile-wet' : 'pipe-tile'
            }`}
          >
            <div
              className="pipe-rotor w-full h-full"
              style={{ transform: `rotate(${demoRot * 90}deg)` }}
            >
              <PipeSvg
                type="straight"
                isWet={demoConnected}
                isWinning={demoConnected}
                isSolved={demoConnected}
              />
            </div>
          </button>
          <div
            className={`w-[74px] h-[74px] rounded-r-xl overflow-hidden shrink-0 ${
              demoConnected ? 'pipe-tile-wet' : 'pipe-tile'
            }`}
          >
            <PipeSvg
              type="straight"
              isWet={demoConnected}
              isWinning={demoConnected}
              isSolved={demoConnected}
            />
          </div>
        </div>
        <p className="text-xs font-bold text-[#1A507A] mt-2.5">
          {demoConnected
            ? 'Connected! Water flows straight through.'
            : 'Tap the middle pipe to turn it 90° clockwise.'}
        </p>
      </div>

      <ol className="space-y-2.5 text-sm text-[#355678] mb-5">
        <li className="flex gap-2.5">
          <span className="font-display font-extrabold text-[#0088C2] shrink-0">1.</span>
          <span>Tap or click any pipe tile to rotate it 90° clockwise.</span>
        </li>
        <li className="flex gap-2.5">
          <span className="font-display font-extrabold text-[#0088C2] shrink-0">2.</span>
          <span>Connect the red water source to the green turbine basin with an unbroken path.</span>
        </li>
        <li className="flex gap-2.5">
          <span className="font-display font-extrabold text-[#0088C2] shrink-0">3.</span>
          <span>Finish with fewer moves and faster time to earn up to 3 golden stars.</span>
        </li>
        <li className="flex gap-2.5">
          <span className="font-display font-extrabold text-[#0088C2] shrink-0">4.</span>
          <span>Need a nudge? Tap Hint to lock a key pipe into its correct position.</span>
        </li>
      </ol>

      <button
        type="button"
        onClick={onStartPlay}
        className="btn-tactile-primary w-full py-3 rounded-2xl text-base font-extrabold flex items-center justify-center gap-2"
      >
        <Play className="w-5 h-5 fill-current" />
        <span>Start Playing</span>
      </button>
    </ModalShell>
  );
}
