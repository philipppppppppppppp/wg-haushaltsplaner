/* Die Hand: drei Karten mit Preis, daneben die nächste, darunter das Kleingeld. */
import type { CSSProperties } from 'react';
import { CARDS, MAX_COINS, type CardId } from 'spiele/troedelschlacht';
import { SOURCES } from './images';
import type { Hud } from './party';
import type { useControls } from './useControls';

/** Mit Trennstellen, damit lange Namen auf der schmalen Karte umbrechen. */
const NAMES: Readonly<Record<CardId, string>> = {
  elefant: 'Holz\u00adelefant',
  pferd: 'Pferd',
  enten: 'Quietsche\u00adenten',
  kanone: 'Kanone',
  katze: 'Stein\u00adkatze',
  falle: 'Mause\u00adfalle',
};

/** Die sechs Fotos liegen in karten.webp: drei nebeneinander, zwei Reihen (Spalte, Reihe). */
const PHOTO: Readonly<Record<CardId, readonly [string, number]>> = {
  elefant: ['0%', 0],
  pferd: ['50%', 0],
  enten: ['100%', 0],
  kanone: ['0%', 1],
  katze: ['50%', 1],
  falle: ['100%', 1],
};

/** Den Ausschnitt rechnet spiele.css aus Spalte und Reihe, auch für flache Karten. */
const photo = (card: CardId) =>
  ({
    backgroundImage: `url(${SOURCES.karten})`,
    '--spalte': PHOTO[card][0],
    '--reihe': PHOTO[card][1],
  }) as CSSProperties;

interface Props {
  hud: Hud;
  card: ReturnType<typeof useControls>['card'];
}

function Card({ hud, card, slot }: Props & { slot: number }) {
  const id = hud.hand[slot]!;
  const { cost } = CARDS[id];
  const poor = hud.coins < cost;
  return (
    <button
      type="button"
      className={poor ? 'wg-karte is-teuer' : 'wg-karte'}
      aria-pressed={hud.slot === slot}
      {...card(slot)}
    >
      {/* Vorgelesen: „Pferd, 4 Kleingeld“; zu sehen ist der Name unter dem Foto. */}
      <span className="wg-karte__name">{NAMES[id]}</span>
      <span className="wg-karte__foto" style={photo(id)}>
        <span className="wg-sr-only">, </span>
        <span className="wg-karte__preis">{cost}</span>
        <span className="wg-sr-only"> Kleingeld{poor && ', noch nicht bezahlbar'}</span>
        {poor && (
          <span className="wg-karte__voll" style={{ '--voll': hud.exact / cost } as CSSProperties} />
        )}
      </span>
    </button>
  );
}

export function Hand({ hud, card }: Props) {
  return (
    <div className="wg-hand">
      <div className="wg-hand__karten" role="group" aria-label="Deine Karten">
        {[0, 1, 2].map((slot) => (
          <Card key={`${slot}-${hud.hand[slot]}`} hud={hud} card={card} slot={slot} />
        ))}
        <p className="wg-hand__next">
          <span className="wg-karte__foto" style={photo(hud.next)} aria-hidden="true" />
          <span className="wg-sr-only">Als Nächstes: </span>
          <span className="wg-karte__name">{NAMES[hud.next]}</span>
        </p>
      </div>
      <div className="wg-geld" role="img" aria-label={`Kleingeld: ${hud.coins} von ${MAX_COINS}`}>
        <span className="wg-geld__reihe">
          {Array.from({ length: MAX_COINS }, (_, i) => (
            <span key={i} className={i < hud.coins ? 'is-da' : undefined} />
          ))}
        </span>
        <b>{hud.coins}</b>
      </div>
    </div>
  );
}
