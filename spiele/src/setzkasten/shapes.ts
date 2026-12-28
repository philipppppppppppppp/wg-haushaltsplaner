/** Die Teile des Setzkastens. Gedreht wird nicht: Jede Drehung ist ein eigenes Teil. */

/** [Spalte, Zeile] relativ zur linken oberen Ecke des Teils. */
export type Cell = readonly [column: number, row: number];

export interface Shape {
  readonly id: string;
  /** Je größer, desto häufiger. */
  readonly weight: number;
  readonly cells: readonly Cell[];
  readonly width: number;
  readonly height: number;
}

/** Zeilenbild, „#“ ist ein Stein. */
function shape(id: string, weight: number, ...rows: string[]): Shape {
  const cells = rows.flatMap((line, row) =>
    [...line].flatMap((mark, column): Cell[] => (mark === '#' ? [[column, row]] : [])),
  );
  return { id, weight, cells, width: rows[0]!.length, height: rows.length };
}

export const SHAPES: readonly Shape[] = [
  shape('dot', 4, '#'),
  shape('i2h', 6, '##'),
  shape('i2v', 6, '#', '#'),
  shape('i3h', 6, '###'),
  shape('i3v', 6, '#', '#', '#'),
  shape('i4h', 4, '####'),
  shape('i4v', 4, '#', '#', '#', '#'),
  shape('i5h', 2, '#####'),
  shape('i5v', 2, '#', '#', '#', '#', '#'),
  shape('o2', 6, '##', '##'),
  shape('o3', 2, '###', '###', '###'),
  shape('r2x3', 3, '##', '##', '##'),
  shape('r3x2', 3, '###', '###'),
  shape('l3a', 4, '#.', '##'),
  shape('l3b', 4, '.#', '##'),
  shape('l3c', 4, '##', '#.'),
  shape('l3d', 4, '##', '.#'),
  shape('l5a', 2, '#..', '#..', '###'),
  shape('l5b', 2, '..#', '..#', '###'),
  shape('l5c', 2, '###', '#..', '#..'),
  shape('l5d', 2, '###', '..#', '..#'),
  shape('t4a', 3, '###', '.#.'),
  shape('t4b', 3, '.#.', '###'),
  shape('t4c', 3, '#.', '##', '#.'),
  shape('t4d', 3, '.#', '##', '.#'),
  shape('sh', 3, '.##', '##.'),
  shape('sv', 3, '#.', '##', '.#'),
  shape('zh', 3, '##.', '.##'),
  shape('zv', 3, '.#', '##', '#.'),
];
