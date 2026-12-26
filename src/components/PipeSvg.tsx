import type { PipeType } from '../game/types';

interface PipeSvgProps {
  type: PipeType;
  /** True when water currently fills this pipe */
  isWet: boolean;
  /** True when this tile is part of the final completed source-to-exit path */
  isWinning: boolean;
  /** True when water has surged out the exit (speeds up flow shimmer) */
  isSolved: boolean;
  /** True when locked in correct orientation by Hint */
  hintLocked?: boolean;
  /** Extra SVG class */
  className?: string;
}

/**
 * High-craft SVG renderer for the four pipe shapes at base rotation = 0:
 * - straight: Left <-> Right
 * - curve:    Right <-> Bottom
 * - tee:      Top <-> Right <-> Bottom
 * - cross:    Top <-> Right <-> Bottom <-> Left
 *
 * ViewBox 0..100 lets open collars sit flush on tile borders so connected
 * pipes join seamlessly into one continuous pipeline.
 */
export function PipeSvg({
  type,
  isWet,
  isWinning,
  isSolved,
  hintLocked = false,
  className = '',
}: PipeSvgProps) {
  const outerStroke = isWinning ? '#0077A8' : isWet ? '#0F6C99' : '#4E6682';
  const bodyStroke = isWinning ? '#10B5F0' : isWet ? '#27A5DE' : '#8BA2BC';
  const waterStroke = isWinning ? '#00D4FF' : '#24C7FF';
  const waterHighlight = isWinning ? '#E0FAFF' : '#B8F3FF';
  const collarFill = isWinning ? '#F9C74F' : isWet ? '#E8B84E' : '#CFA049';
  const collarStroke = isWinning ? '#A67213' : '#8A631D';
  const collarShine = '#FFF0B8';

  const flowClass = isSolved
    ? 'water-flow-stream-fast'
    : isWet
      ? 'water-flow-stream'
      : '';

  // Base stroke path definitions in 0..100 space
  const renderPaths = () => {
    switch (type) {
      case 'straight':
        return (
          <>
            <path d="M 0 50 L 100 50" stroke={outerStroke} strokeWidth={40} strokeLinecap="butt" fill="none" />
            <path d="M 0 50 L 100 50" stroke={bodyStroke} strokeWidth={32} strokeLinecap="butt" fill="none" />
            <path d="M 0 42 L 100 42" stroke="rgba(255,255,255,0.42)" strokeWidth={6} strokeLinecap="butt" fill="none" />
            {isWet && (
              <>
                <path d="M 0 50 L 100 50" stroke={waterStroke} strokeWidth={18} strokeLinecap="butt" fill="none" />
                <path d="M 0 50 L 100 50" stroke={waterHighlight} strokeWidth={7} strokeLinecap="round" fill="none" className={flowClass} />
              </>
            )}
            {!isWet && (
              <path d="M 0 50 L 100 50" stroke="rgba(35, 58, 86, 0.24)" strokeWidth={12} strokeLinecap="butt" fill="none" />
            )}
            {/* End flange collars */}
            {renderCollarLeft()}
            {renderCollarRight()}
          </>
        );

      case 'curve':
        // Right (100,50) <-> Bottom (50,100) using smooth 50-radius arc
        return (
          <>
            <path d="M 100 50 A 50 50 0 0 0 50 100" stroke={outerStroke} strokeWidth={40} strokeLinecap="butt" fill="none" />
            <path d="M 100 50 A 50 50 0 0 0 50 100" stroke={bodyStroke} strokeWidth={32} strokeLinecap="butt" fill="none" />
            <path d="M 100 42 A 58 58 0 0 0 42 100" stroke="rgba(255,255,255,0.38)" strokeWidth={5.5} strokeLinecap="butt" fill="none" />
            {isWet ? (
              <>
                <path d="M 100 50 A 50 50 0 0 0 50 100" stroke={waterStroke} strokeWidth={18} strokeLinecap="butt" fill="none" />
                <path d="M 100 50 A 50 50 0 0 0 50 100" stroke={waterHighlight} strokeWidth={7} strokeLinecap="round" fill="none" className={flowClass} />
              </>
            ) : (
              <path d="M 100 50 A 50 50 0 0 0 50 100" stroke="rgba(35, 58, 86, 0.24)" strokeWidth={12} strokeLinecap="butt" fill="none" />
            )}
            {renderCollarRight()}
            {renderCollarBottom()}
          </>
        );

      case 'tee':
        // Top (50,0) <-> Right (100,50) <-> Bottom (50,100)
        return (
          <>
            <path d="M 50 0 L 50 100 M 50 50 L 100 50" stroke={outerStroke} strokeWidth={40} strokeLinecap="butt" fill="none" />
            <path d="M 50 0 L 50 100 M 50 50 L 100 50" stroke={bodyStroke} strokeWidth={32} strokeLinecap="butt" fill="none" />
            <path d="M 42 0 L 42 100" stroke="rgba(255,255,255,0.35)" strokeWidth={5} fill="none" />
            <path d="M 52 42 L 100 42" stroke="rgba(255,255,255,0.35)" strokeWidth={5} fill="none" />
            {isWet ? (
              <>
                <path d="M 50 0 L 50 100 M 50 50 L 100 50" stroke={waterStroke} strokeWidth={18} strokeLinecap="round" fill="none" />
                <path d="M 50 0 L 50 100 M 50 50 L 100 50" stroke={waterHighlight} strokeWidth={7} strokeLinecap="round" fill="none" className={flowClass} />
              </>
            ) : (
              <path d="M 50 0 L 50 100 M 50 50 L 100 50" stroke="rgba(35, 58, 86, 0.24)" strokeWidth={12} strokeLinecap="round" fill="none" />
            )}
            {/* Center hub ring for tactile hardware look */}
            <circle cx={50} cy={50} r={14} fill={isWet ? '#008FC7' : '#6A839E'} opacity={0.35} />
            {renderCollarTop()}
            {renderCollarRight()}
            {renderCollarBottom()}
          </>
        );

      case 'cross':
        // All 4 directions with a subtle layered overpass center hub
        return (
          <>
            <path d="M 50 0 L 50 100 M 0 50 L 100 50" stroke={outerStroke} strokeWidth={40} strokeLinecap="butt" fill="none" />
            <path d="M 50 0 L 50 100 M 0 50 L 100 50" stroke={bodyStroke} strokeWidth={32} strokeLinecap="butt" fill="none" />
            <path d="M 42 0 L 42 100" stroke="rgba(255,255,255,0.3)" strokeWidth={5} fill="none" />
            <path d="M 0 42 L 100 42" stroke="rgba(255,255,255,0.3)" strokeWidth={5} fill="none" />
            {isWet ? (
              <>
                <path d="M 50 0 L 50 100 M 0 50 L 100 50" stroke={waterStroke} strokeWidth={18} strokeLinecap="round" fill="none" />
                <path d="M 50 0 L 50 100 M 0 50 L 100 50" stroke={waterHighlight} strokeWidth={7} strokeLinecap="round" fill="none" className={flowClass} />
              </>
            ) : (
              <path d="M 50 0 L 50 100 M 0 50 L 100 50" stroke="rgba(35, 58, 86, 0.24)" strokeWidth={12} strokeLinecap="round" fill="none" />
            )}
            <circle cx={50} cy={50} r={19} fill="none" stroke={outerStroke} strokeWidth={2.5} opacity={0.45} />
            <circle cx={50} cy={50} r={12} fill={isWet ? '#00A8E8' : '#7C96B2'} opacity={0.4} />
            {renderCollarTop()}
            {renderCollarRight()}
            {renderCollarBottom()}
            {renderCollarLeft()}
          </>
        );
    }
  };

  const renderCollarTop = () => (
    <g>
      <rect x={25} y={-1} width={50} height={9.5} rx={3} fill={collarFill} stroke={collarStroke} strokeWidth={2} />
      <rect x={28} y={1.5} width={16} height={2.5} rx={1.2} fill={collarShine} opacity={0.8} />
    </g>
  );

  const renderCollarBottom = () => (
    <g>
      <rect x={25} y={91.5} width={50} height={9.5} rx={3} fill={collarFill} stroke={collarStroke} strokeWidth={2} />
      <rect x={28} y={94} width={16} height={2.5} rx={1.2} fill={collarShine} opacity={0.8} />
    </g>
  );

  const renderCollarLeft = () => (
    <g>
      <rect x={-1} y={25} width={9.5} height={50} rx={3} fill={collarFill} stroke={collarStroke} strokeWidth={2} />
      <rect x={1.5} y={28} width={2.5} height={16} rx={1.2} fill={collarShine} opacity={0.8} />
    </g>
  );

  const renderCollarRight = () => (
    <g>
      <rect x={91.5} y={25} width={9.5} height={50} rx={3} fill={collarFill} stroke={collarStroke} strokeWidth={2} />
      <rect x={94} y={28} width={2.5} height={16} rx={1.2} fill={collarShine} opacity={0.8} />
    </g>
  );

  return (
    <svg
      viewBox="0 0 100 100"
      className={`block w-full h-full overflow-visible ${className}`}
      aria-hidden="true"
    >
      {renderPaths()}
      {hintLocked && (
        <g>
          <circle cx={50} cy={50} r={10.5} fill="#FFF7D6" stroke="#D97706" strokeWidth={2.5} />
          <path
            d="M 45.5 50.5 L 48.8 53.6 L 55 46.8"
            fill="none"
            stroke="#B45309"
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
