import { useRef } from 'react';
import { ArrowLeft, Lock, Star } from 'lucide-react';
import { TOTAL_LEVELS, getAllLevels } from '../game/levels';
import { countTotalStars } from '../game/storage';
import type { LevelBlueprint, ProgressData } from '../game/types';
import { NativeAdSlot } from './NativeAdSlot';

interface LevelSelectProps {
  progress: ProgressData;
  onSelectLevel: (levelId: number) => void;
  onBack: () => void;
}

const GROUP_DEFS: Array<{
  title: string;
  sizeLabel: string;
  min: number;
  max: number;
}> = [
  { title: 'Starter', sizeLabel: '4 × 4', min: 1, max: 4 },
  { title: 'Flow', sizeLabel: '5 × 5', min: 5, max: 10 },
  { title: 'Builder', sizeLabel: '6 × 6', min: 11, max: 17 },
  { title: 'Tactician', sizeLabel: '7 × 7', min: 18, max: 24 },
  { title: 'Master', sizeLabel: '8 × 8', min: 25, max: 30 },
];

export function LevelSelect({ progress, onSelectLevel, onBack }: LevelSelectProps) {
  const levels = getAllLevels();
  const totalStars = countTotalStars(progress);
  const maxStars = TOTAL_LEVELS * 3;
  const scrollRef = useRef<HTMLElement | null>(null);

  return (
    <div className="h-dvh w-full flex flex-col overflow-hidden">
      {/* Compact single-row header */}
      <header className="shrink-0 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-4 pb-3 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="btn-tactile-surface rounded-xl px-3.5 py-2 flex items-center gap-2 text-sm font-bold whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#143252] whitespace-nowrap">
          Select Level
        </h1>

        <div className="flex items-center gap-1.5 text-sm font-bold text-[#143252] tabular-nums whitespace-nowrap shrink-0">
          <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
          <span>
            {totalStars} / {maxStars}
          </span>
        </div>
      </header>

      {/* Scrollable grid grouped by board size */}
      <main ref={scrollRef} className="flex-1 overflow-y-auto px-4 sm:px-6 pb-8">
        <div className="w-full max-w-4xl mx-auto space-y-6 pt-2">
          {GROUP_DEFS.map((group) => {
            const groupLevels = levels.filter(
              (lv: LevelBlueprint) => lv.id >= group.min && lv.id <= group.max
            );

            return (
              <section key={group.title} aria-label={`${group.title} levels`}>
                <div className="flex items-baseline justify-between mb-3 px-0.5 border-b border-[#143252]/10 pb-1.5">
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-[#143252]">
                    {group.title}
                  </h2>
                  <span className="text-xs sm:text-sm font-semibold text-[#48698A] tabular-nums">
                    {group.sizeLabel} Grid
                  </span>
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5 sm:gap-3">
                  {groupLevels.map((lv) => {
                    const isUnlocked = lv.id <= progress.unlockedLevel;
                    const record = progress.records[lv.id];
                    const stars = record?.bestStars ?? 0;
                    const isCurrentNext = isUnlocked && stars === 0;

                    return (
                      <button
                        key={lv.id}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => onSelectLevel(lv.id)}
                        aria-label={
                          isUnlocked
                            ? `Play level ${lv.id}, ${lv.size} by ${lv.size}, ${stars} of 3 stars`
                            : `Level ${lv.id} locked`
                        }
                        className={`relative rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-center gap-1.5 min-h-[76px] sm:min-h-[84px] transition-transform ${
                          !isUnlocked
                            ? 'bg-[#DCE8F5]/75 border border-[#C3D5EA] text-[#7D97B3] cursor-not-allowed'
                            : isCurrentNext
                              ? 'btn-tactile-primary'
                              : 'btn-tactile-surface'
                        }`}
                      >
                        {isUnlocked ? (
                          <>
                            <span className="font-display text-lg sm:text-xl font-extrabold leading-none tabular-nums">
                              {lv.id}
                            </span>
                            <div className="flex items-center gap-0.5" aria-hidden="true">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-3.5 h-3.5 ${
                                    n <= stars
                                      ? 'text-amber-400 fill-amber-400 drop-shadow-[0_1px_0_rgba(146,64,14,0.45)]'
                                      : isCurrentNext
                                        ? 'text-white/40 fill-white/15'
                                        : 'text-[#B5CAE0] fill-[#E6EFF8]'
                                  }`}
                                />
                              ))}
                            </div>
                          </>
                        ) : (
                          <>
                            <Lock className="w-5 h-5 text-[#88A2BD]" aria-hidden="true" />
                            <span className="font-display text-xs font-bold tabular-nums text-[#7D97B3]">
                              {lv.id}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>

                {group.title === 'Flow' && (
                  <div className="mt-5">
                    <NativeAdSlot
                      feedId="level-select-native"
                      slotKey="after-flow-group"
                      scrollContainerRef={scrollRef}
                    />
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}
