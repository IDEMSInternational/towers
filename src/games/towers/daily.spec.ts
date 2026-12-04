import { dailyPuzzle } from '@studio/engine/daily';
import { GameSession } from '@studio/engine/game-session';
import { towersGame } from './towers-game';

describe('Towers daily puzzles', () => {
  // A promise to players: everyone gets the same puzzle on the same day,
  // whatever the version. If this fails, the generator, the schedule or
  // the date rule has changed the daily puzzles.
  it.each([
    ['2026-12-07', 0, '4de:1/2/2/2/4/3/1/2/1/2/3/3/3/3/1/2'], // Monday, Easy
    ['2026-12-07', 1, '5dh:3/////2/////2///////4//4,h3p'], // Monday, Medium
    ['2026-12-07', 2, '6dx:/3/3/3///2////4/////3//2//3//2/2/3,m2q3d'], // Monday, Hard
    ['2026-12-10', 1, '6dh:/2///////3/3/3////4/1////4/3/2//,p2d2n'], // Thursday, Medium
    ['2026-12-10', 2, '7dx:3///3/4//3///2//2/3///5/3/2///3///3////3,b5x4i1_3h2a'], // Thursday, Hard
    ['2026-12-13', 0, '6de:3/4/4/2/2/1/1/2/2/4/2/4/3/3/3/3/2/1/1/2/2/3/4/4,c3l1_2n5c'], // Sunday, Easy
    ['2026-12-13', 1, '7dh:4/4/3//1////2//1/3/3/2//5////////2/3/2/3/,zb3g4i1b'], // Sunday, Medium
    ['2026-12-13', 2, '8dx:////2//4///3/2/3//2//2/4///3/4/1//4////4/2/5/2/,f3h4a1e3c2p3e1i1c'], // Sunday, Hard (an 8×8 Hard puzzle takes a few seconds)
  ])(
    '%s at level %i is always %s',
    (date, level, expected) => {
      const puzzle = dailyPuzzle('towers', towersGame.daily!, date, level)!;
      const session = new GameSession(towersGame, puzzle.params, puzzle.seed);
      expect(`${towersGame.encodeParams(session.params)}:${session.description}`).toBe(expected);
    },
    60_000,
  );

  it('numbers the puzzles from the first day, Friday 4 December 2026', () => {
    expect(dailyPuzzle('towers', towersGame.daily!, '2026-12-04', 0)?.number).toBe(1);
  });
});
