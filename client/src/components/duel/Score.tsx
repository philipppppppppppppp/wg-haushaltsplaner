/* Ein Ergebnis in groß: „412 Punkte“. */
export function Score({ points }: { points: number }) {
  return (
    <p className="wg-score">
      <b>{points}</b> {points === 1 ? 'Punkt' : 'Punkte'}
    </p>
  );
}
