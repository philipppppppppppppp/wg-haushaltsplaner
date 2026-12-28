import type { Piece } from 'spiele/setzkasten';
import { pieceArea, stoneStyle, type Area } from './geometry';

interface StoneProps {
  area: Area;
  column: number;
  row: number;
  material: number;
  className?: string;
}

export function Stone({ area, column, row, material, className }: StoneProps) {
  return (
    <span
      className={className ? `wg-stein ${className}` : 'wg-stein'}
      style={stoneStyle(area, column, row, material)}
    />
  );
}

/** Die Steine eines Teils in seiner eigenen Fläche (Ablage und am Finger). */
export function PieceStones({ piece }: { piece: Piece }) {
  const area = pieceArea(piece.width, piece.height);
  return piece.cells.map(([x, y]) => (
    <Stone key={`${x}-${y}`} area={area} column={x} row={y} material={piece.material} />
  ));
}
