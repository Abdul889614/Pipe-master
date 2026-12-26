import type { Direction } from '../game/types';

interface ValveNodeProps {
  kind: 'source' | 'exit';
  /** Edge of the grid this valve attaches to (e.g., 3 = Left edge, 1 = Right edge, 0 = Top, 2 = Bottom) */
  side: Direction;
  /** True when water is actively flowing through this node */
  active: boolean;
}

/**
 * Outer fixture SVG attached flush to the puzzle tray:
 * - source: Cheerful coral-brass water inlet faucet with pressure nozzle
 * - exit:   Emerald hydro-basin with a turbine flower that spins when water arrives
 */
export function ValveNode({ kind, side, active }: ValveNodeProps) {
  // Orient the base right-facing (exit) or left-pointing (source) nozzle toward the grid edge
  let rotationDeg = 0;
  if (kind === 'source') {
    // Source nozzle faces INTO the board:
    // side 3 (Left of board) -> spout points right (0deg)
    // side 0 (Top of board)  -> spout points down (90deg)
    // side 1 (Right of board)-> spout points left (180deg)
    // side 2 (Bottom)        -> spout points up (270deg)
    rotationDeg = side === 3 ? 0 : side === 0 ? 90 : side === 1 ? 180 : 270;
  } else {
    // Exit receiver sits outside the board and receives FROM the board:
    // side 1 (Right of board)-> inlet faces left (0deg)
    // side 2 (Bottom)        -> inlet faces up (90deg)
    // side 3 (Left)          -> inlet faces right (180deg)
    // side 0 (Top)           -> inlet faces down (270deg)
    rotationDeg = side === 1 ? 0 : side === 2 ? 90 : side === 3 ? 180 : 270;
  }

  return (
    <svg
      viewBox="0 0 100 100"
      className="w-full h-full block overflow-visible"
      aria-label={kind === 'source' ? 'Water source' : 'Water exit'}
    >
      <g transform={`rotate(${rotationDeg} 50 50)`}>
        {kind === 'source' ? (
          <>
            {/* Connecting spout reaching flush into the grid edge (x=100) */}
            <rect x={54} y={32} width={48} height={36} rx={4} fill="#0F6C99" />
            <rect x={54} y={36} width={48} height={28} fill="#27A5DE" />
            <rect x={54} y={42} width={48} height={16} fill="#24C7FF" />
            <path
              d="M 54 50 L 100 50"
              stroke="#E0FAFF"
              strokeWidth={6}
              strokeLinecap="round"
              className={active ? 'water-flow-stream-fast' : 'water-flow-stream'}
            />
            {/* Brass flange collar */}
            <rect x={89} y={24} width={11} height={52} rx={3} fill="#E8B84E" stroke="#8A631D" strokeWidth={2.5} />

            {/* Coral source pressure tank housing */}
            <circle cx={42} cy={50} r={32} fill="#D93855" stroke="#9B1D34" strokeWidth={3.5} />
            <circle cx={42} cy={50} r={24} fill="#FF5D78" />
            <circle cx={42} cy={50} r={17} fill="#E6F7FF" stroke="#9B1D34" strokeWidth={2} />
            {/* Iconic water droplet inside source */}
            <path
              d="M 42 36 C 42 36 33 47 33 53 C 33 58 37 62 42 62 C 47 62 51 58 51 53 C 51 47 42 36 42 36 Z"
              fill="#00A8E8"
              stroke="#006B99"
              strokeWidth={1.8}
            />
            <path d="M 38.5 52 C 38.5 49 40 46.5 40 46.5" stroke="#C8F4FF" strokeWidth={2.2} strokeLinecap="round" />

            {/* Directional arrow badge pointing into the board */}
            <polygon points="73,43 85,50 73,57" fill="#FFFFFF" opacity={0.95} />
          </>
        ) : (
          <>
            {/* Receiving spout flush with grid edge (x=0) */}
            <rect x={-2} y={32} width={48} height={36} rx={4} fill={active ? '#0F6C99' : '#4E6682'} />
            <rect x={-2} y={36} width={48} height={28} fill={active ? '#10B5F0' : '#8BA2BC'} />
            {active ? (
              <>
                <rect x={-2} y={42} width={48} height={16} fill="#00D4FF" />
                <path
                  d="M 0 50 L 46 50"
                  stroke="#E0FAFF"
                  strokeWidth={6}
                  strokeLinecap="round"
                  className="water-flow-stream-fast"
                />
              </>
            ) : (
              <rect x={-2} y={44} width={48} height={12} fill="rgba(35,58,86,0.22)" />
            )}
            {/* Brass flange collar */}
            <rect x={0} y={24} width={11} height={52} rx={3} fill={active ? '#F9C74F' : '#CFA049'} stroke="#8A631D" strokeWidth={2.5} />

            {/* Emerald catch basin housing */}
            <circle
              cx={58}
              cy={50}
              r={32}
              fill={active ? '#10B981' : '#3C8C73'}
              stroke={active ? '#066D4B' : '#255B4A'}
              strokeWidth={3.5}
            />
            <circle cx={58} cy={50} r={24} fill={active ? '#00B4D8' : '#244A5E'} stroke="#0A6650" strokeWidth={2} />

            {/* Spinning hydro turbine blades */}
            <g className={active ? 'turbine-spinning' : ''} style={{ transformOrigin: '58px 50px' }}>
              {[0, 60, 120, 180, 240, 300].map((angle) => (
                <rect
                  key={angle}
                  x={55}
                  y={30}
                  width={6}
                  height={20}
                  rx={3}
                  fill={active ? '#FFF4C4' : '#B5D3C9'}
                  transform={`rotate(${angle} 58 50)`}
                />
              ))}
              <circle cx={58} cy={50} r={8} fill={active ? '#FFB703' : '#CFA049'} stroke="#8A631D" strokeWidth={2} />
            </g>

            {/* Splash highlight ring when connected */}
            {active && (
              <circle
                cx={58}
                cy={50}
                r={36}
                fill="none"
                stroke="#7CE8FF"
                strokeWidth={3}
                opacity={0.85}
                className="hint-ring"
              />
            )}
          </>
        )}
      </g>
    </svg>
  );
}
