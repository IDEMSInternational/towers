import { TutorialRun } from '@studio/engine/tutorial';
import { decodeDescription, encodeDescription, visibleCount } from './description';
import { towersGame as game } from './towers-game';
import { towersTutorial as tutorial } from './tutorial';

describe('Towers tutorial', () => {
  it('uses a puzzle whose clues match its one solution', () => {
    const initial = game.newGame(tutorial.params, tutorial.description);
    const solve = game.solve(initial);
    expect(solve).toEqual({ kind: 'solve', solution: '1234234134124123' });
    expect(game.applyMove(initial, solve!)!.completed).toBe(true);
    const solution = Uint8Array.from('1234234134124123', Number);
    expect(Array.from(initial.clues)).toEqual(
      Array.from({ length: 16 }, (_, c) => visibleCount(solution, c, 4)),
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

    // 1: 4 is picked; the square next to the 1 gets it. Other moves are ignored.
    expect(run.hint).toEqual({ square: { x: 0, y: 3 } });
    expect(set(0, 3, 3)).toBe('refused');
    expect(set(1, 0, 4)).toBe('refused');
    expect(set(0, 3, 4)).toBe('step-done');
    expect(run.next()).toBe(true);

    // 2: pick 1 (the board points at it in the palette), then tap the square next to the 4.
    expect(run.hint).toEqual({ square: { x: 0, y: 0 }, pick: 1 });
    expect(set(0, 0, 1)).toBe('step-done');
    expect(run.next()).toBe(true);

    // 3: pick 3, then tap the square its row lacks.
    expect(run.hint).toEqual({ square: { x: 1, y: 1 }, pick: 3 });
    expect(set(1, 1, 3)).toBe('step-done');
    expect(run.next()).toBe(true);

    // 4: finish freely: three squares are left.
    expect(run.hint).toBeUndefined();
    expect(run.state.cells.filter((c) => c === 0).length).toBe(3);
    const solution = '1234234134124123';
    let result = '';
    for (let i = 0; i < 16; i++) {
      if (run.state.cells[i] === 0) result = set(i % 4, Math.floor(i / 4), Number(solution[i]));
    }
    expect(result).toBe('step-done');
    expect(run.next()).toBe(false);
  });
});
