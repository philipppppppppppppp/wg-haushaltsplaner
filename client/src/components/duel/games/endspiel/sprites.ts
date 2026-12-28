/* Figuren mit fester Kennung, damit eine gezogene Figur gleitet statt zu springen. */
export interface Sprite {
  id: number;
  piece: number;
  square: number;
}

export const spritesOf = (board: readonly number[]): Sprite[] =>
  board.flatMap((piece, square) => (piece ? [{ id: square, piece, square }] : []));

/**
 * Nach dem Zug von `from` nach `to`: Geschlagene Figuren verschwinden, bei der Rochade zieht der
 * Turm mit, beim Umwandeln bekommt der Bauer seine neue Gestalt.
 */
export function moveSprites(
  sprites: readonly Sprite[],
  after: readonly number[],
  from: number,
  to: number,
): Sprite[] {
  const taken = new Set(sprites.map((sprite) => sprite.square));
  return sprites.flatMap((sprite) => {
    if (sprite.square === from) return [{ ...sprite, square: to, piece: after[to]! }];
    if (sprite.square !== to && after[sprite.square] === sprite.piece) return [sprite];
    // Weg vom Feld, aber nicht geschlagen: Die Figur steht jetzt auf einem freien Feld (Turm).
    const landed = after.findIndex(
      (piece, square) => square !== to && piece === sprite.piece && !taken.has(square),
    );
    return landed < 0 ? [] : [{ ...sprite, square: landed }];
  });
}
