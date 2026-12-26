import { useState } from 'react';
import type { PipeType } from '../game/types';
import { PipeSvg } from './PipeSvg';
import { ValveNode } from './ValveNode';

interface ShowcaseTile {
  type: PipeType;
  rot: number;
  wet: boolean;
}

const INITIAL_SHOWCASE: ShowcaseTile[] = [
  { type: 'curve', rot: 0, wet: false },
  { type: 'curve', rot: 0, wet: true },
  { type: 'curve', rot: 1, wet: true },
  { type: 'straight', rot: 0, wet: true },
  { type: 'tee', rot: 3, wet: true },
  { type: 'tee', rot: 3, wet: true },
  { type: 'straight', rot: 0, wet: false },
  { type: 'curve', rot: 3, wet: false },
  { type: 'curve', rot: 2, wet: false },
];

/**
 * Interactive miniature live board staged on the Home screen.
 * Tapping any tile spins it smoothly with animated water flowing across.
 */
export function TitleShowcase() {
  const [tiles, setTiles] = useState<ShowcaseTile[]>(INITIAL_SHOWCASE);

  const spin = (idx: number) => {
    setTiles((prev) =>
      prev.map((t, i) => (i === idx ? { ...t, rot: t.rot + 1 } : t))
    );
  };

  return (
    <div className="gentle-float w-full max-w-[310px] sm:max-w-[340px] mx-auto select-none">
      <div
        className="grid items-center"
        style={{
          gridTemplateColumns: '0.72fr repeat(3, 1fr) 0.72fr',
          gridTemplateRows: 'repeat(3, 1fr)',
          aspectRatio: '4.44 / 3',
        }}
      >
        <div style={{ gridRow: 2, gridColumn: 1 }} className="pointer-events-none z-20">
          <ValveNode kind="source" side={3} active={true} />
        </div>

        <div
          className="board-tray rounded-xl p-0 grid grid-cols-3 grid-rows-3 relative z-10 overflow-hidden"
          style={{ gridRow: '1 / span 3', gridColumn: '2 / span 3' }}
        >
          {tiles.map((tile, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => spin(idx)}
              aria-label="Rotate decorative preview pipe"
              className={`relative w-full h-full p-0 rounded-lg overflow-hidden ${
                tile.wet ? 'pipe-tile-wet' : 'pipe-tile'
              }`}
            >
              <div
                className="pipe-rotor w-full h-full"
                style={{ transform: `rotate(${tile.rot * 90}deg)` }}
              >
                <PipeSvg
                  type={tile.type}
                  isWet={tile.wet}
                  isWinning={idx === 3 || idx === 4 || idx === 5 ? tile.wet : false}
                  isSolved={true}
                />
              </div>
            </button>
          ))}
        </div>

        <div style={{ gridRow: 2, gridColumn: 5 }} className="pointer-events-none z-20">
          <ValveNode kind="exit" side={1} active={true} />
        </div>
      </div>
    </div>
  );
}
