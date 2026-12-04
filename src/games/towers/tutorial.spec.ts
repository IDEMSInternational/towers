import { LATIN_UNFINISHED } from '@studio/engine/algorithms/latin';
import { TutorialRun } from '@studio/engine/tutorial';
import { decodeDescription, encodeDescription, visibleCount } from './description';
import { EASY } from './params';
import { solve } from './solver/solver';
import { towersGame as game } from './towers-game';
import { towersTutorial as tutorial } from './tutorial';

const SOLUTION = '2143432114323214';

describe('Towers tutorial', () => {
  it('uses a puzzle whose clues match its one solution', () => {
    const initial = game.newGame(tutorial.params, tutorial.description);
    const solve = game.solve(initial);
    expect(solve).toEqual({ kind: 'solve', solution: SOLUTION });
    expect(game.applyMove(initial, solve!)!.completed).toBe(true);
    const grid = Uint8Array.from(SOLUTION, Number);
    expect(Array.from(initial.clues)).toEqual(
      Array.from({ length: 16 }, (_, c) => visibleCount(grid, c, 4)),
    );
    // The description is written as the original would write it.
    expect(encodeDescription(4, decodeDescription(4, tutorial.description))).toBe(
      tutorial.description,
    );
  });

  it('can be played through from start to finish', () => {
    const run = new TutorialRun(game, tutorial);
    const set = (x: number, y: number, value: number) =>
      run.move({ kind: 'set', at: { x, y }, value });

    // 1: 4 is picked; the square next to the clue of 1 gets it. Other moves are ignored.
    expect(run.hint).toEqual({ square: { x: 0, y: 1 }, clue: 9 });
    expect(set(0, 1, 3)).toBe('refused');
    expect(set(1, 0, 4)).toBe('refused');
    expect(set(0, 1, 4)).toBe('step-done');
    expect(run.next()).toBe(true);

    // 2: the clue of 4: pick 1 (the board points at it) and tap next to the clue, then the 3.
    expect(run.hint).toEqual({ square: { x: 3, y: 1 }, clue: 13, pick: 1 });
    expect(set(1, 1, 1)).toBe('refused');
    expect(set(3, 1, 1)).toBe('applied');
    expect(run.hint).toEqual({ square: { x: 1, y: 1 }, clue: 13, pick: 3 });
    expect(set(1, 1, 3)).toBe('step-done');
    expect(run.next()).toBe(true);

    // 3: the first column (outlined) lacks a 1: pick 1, then tap the square.
    expect(run.hint).toEqual({ square: { x: 0, y: 2 }, column: 0, pick: 1 });
    expect(set(0, 2, 1)).toBe('step-done');
    expect(run.next()).toBe(true);

    // 4: finish freely: seven squares are left.
    expect(run.hint).toBeUndefined();
    expect(run.state.cells.filter((c) => c === 0).length).toBe(7);
    let result = '';
    for (let i = 0; i < 16; i++) {
      if (run.state.cells[i] === 0) result = set(i % 4, Math.floor(i / 4), Number(SOLUTION[i]));
    }
    expect(result).toBe('step-done');
    expect(run.next()).toBe(false);
  });

  it('leaves a finish that needs the clues, not just rows and columns', () => {
    const run = new TutorialRun(game, tutorial);
    for (const [x, y, value] of [
      [0, 1, 4],
      [3, 1, 1],
      [1, 1, 3],
      [0, 2, 1],
    ]) {
      if (run.move({ kind: 'set', at: { x, y }, value }) === 'step-done') run.next();
    }
    expect(run.state.cells.filter((c) => c === 0).length).toBe(7);
    const left = run.state.cells;
    // Without clues, rows and columns get stuck...
    expect(solve(4, new Int32Array(16), left.slice(), EASY)).toBe(LATIN_UNFINISHED);
    // ...with them, the easiest rules finish it.
    expect(solve(4, run.state.clues, left.slice(), EASY)).toBe(EASY);
  });
});
