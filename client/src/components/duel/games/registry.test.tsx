import { GAME_IDS } from 'spiele';
import { describe, expect, it } from 'vitest';
import { findGame, GAMES } from './registry';

describe('Spieleliste', () => {
  it('jedes Regelwerk aus spiele/ hat einen Eintrag mit Spielrahmen', () => {
    for (const id of GAME_IDS) expect(findGame(id)?.Component).toBeDefined();
    expect(GAMES.map((game) => game.id)).toEqual([...GAME_IDS, 'ssp']);
  });

  it('jeder Eintrag erklärt sich: Name, Zeile, 2 bis 4 Regeln, Foto mit Beschreibung', () => {
    for (const game of GAMES) {
      expect(game.name && game.text && game.photo && game.photoAlt).toBeTruthy();
      expect(game.rules.length).toBeGreaterThanOrEqual(2);
      expect(game.rules.length).toBeLessThanOrEqual(4);
    }
    expect(findGame('unbekannt')).toBeUndefined();
  });
});
