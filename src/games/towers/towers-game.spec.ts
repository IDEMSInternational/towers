import { RandomState } from '@studio/engine/random/random-state';
import {
  clueLine,
  decodeDescription,
  encodeDescription,
  validateDescription,
  visibleCount,
} from './description';
import { TowersTouch, pickable } from './input';
import { TowersMove, applyMove } from './moves';
import {
  EASY,
  HARD,
  MEDIUM,
  customParams,
  decodeParams,
  encodeParams,
  presets,
  slowToGenerate,
  validateParams,
} from './params';
import { TowersState, findMistakes, isSolved } from './state';
import { towersGame } from './towers-game';

/** A 4×4 solution, and its clues (top, bottom, left, right). */
const SOLUTION = ['1234', '2341', '3412', '4123'];
const CLUES = Int32Array.from([4, 3, 2, 1, 1, 2, 2, 2, 4, 3, 2, 1, 1, 2, 2, 2]);

/** A 4×4 state with SOLUTION's clues, from rows of heights ("." for empty), none of them given. */
function stateOf(...rows: string[]): TowersState {
  const cells = Uint8Array.from(rows.join(''), (c) => (c === '.' ? 0 : Number(c)));
  return {
    w: 4,
    h: 4,
    clues: CLUES,
    givens: new Uint8Array(16),
    cells,
    tentative: new Uint8Array(16),
    possibilities: new Uint16Array(16),
    completed: false,
    cheated: false,
  };
}

describe('Towers params', () => {
  it('reads and writes the original game IDs', () => {
    expect(decodeParams('5de')).toEqual({ w: 5, difficulty: EASY });
    expect(decodeParams('6dh')).toEqual({ w: 6, difficulty: MEDIUM });
    expect(decodeParams('7dx')).toEqual({ w: 7, difficulty: HARD });
    expect(decodeParams('6')).toEqual({ w: 6, difficulty: EASY }); // the original's default
    expect(encodeParams({ w: 8, difficulty: HARD })).toBe('8dx');
  });

  it('turns down sizes outside 4 to 9, Unreasonable and unknown difficulties', () => {
    expect(validateParams(decodeParams('9dx'))).toBeNull();
    expect(validateParams(decodeParams('4de'))).toBeNull();
    expect(validateParams(decodeParams('3de'))).toMatch(/between 4 and 9/);
    expect(validateParams(decodeParams('10de'))).toMatch(/between 4 and 9/);
    expect(validateParams(decodeParams('6du'))).toMatch(/Unreasonable/);
    expect(validateParams(decodeParams('6dq'))).toMatch(/difficulty/);
    expect(validateParams(decodeParams('6d'))).toMatch(/difficulty/);
    expect(validateParams(customParams({ w: 9 }))).toBeNull();
  });

  it('offers 4×4 to 7×7 in the menu, and finds 8×8 and 9×9 above Easy slow to make', () => {
    expect(presets().map((p) => p.name)).toEqual(['4×4', '5×5', '6×6', '7×7']);
    expect(slowToGenerate({ w: 9, difficulty: EASY })).toBe(false);
    expect(slowToGenerate({ w: 7, difficulty: HARD })).toBe(false);
    expect(slowToGenerate({ w: 8, difficulty: MEDIUM })).toBe(true);
    expect(slowToGenerate({ w: 9, difficulty: HARD })).toBe(true);
  });
});

describe('Towers descriptions', () => {
  it('round-trips clues and given heights as the original writes them', () => {
    const givens = new Uint8Array(16);
    givens[0] = 1;
    givens[1] = 2;
    givens[5] = 3;
    givens[15] = 3;
    const clues = new Int32Array(16);
    clues[0] = 4;
    clues[15] = 2;
    const text = encodeDescription(4, { clues, givens });
    expect(text).toBe('4' + '/'.repeat(15) + '2,1_2c3i3');
    expect(validateDescription(4, text)).toBeNull();
    expect(decodeDescription(4, text)).toEqual({ clues, givens });
  });

  it('leaves out the grid when no height is given', () => {
    const text = encodeDescription(4, { clues: CLUES, givens: new Uint8Array(16) });
    expect(text).toBe('4/3/2/1/1/2/2/2/4/3/2/1/1/2/2/2');
    expect(decodeDescription(4, text).givens).toEqual(new Uint8Array(16));
  });

  it('turns down malformed descriptions', () => {
    const noClues = '/'.repeat(15);
    expect(validateDescription(4, '1/2/3')).toMatch(/Too few clues/);
    expect(validateDescription(4, '5' + noClues)).toMatch(/out of range/);
    expect(validateDescription(4, noClues + '/')).toMatch(/Too many clues/);
    expect(validateDescription(4, noClues + ',a')).toMatch(/Not enough/);
    expect(validateDescription(4, noClues + ',p5')).toMatch(/Out-of-range/);
    expect(validateDescription(4, noClues + ',q1')).toMatch(/Too much/);
    expect(validateDescription(4, noClues + ',p!')).toMatch(/Invalid character/);
  });

  it('counts the towers seen along each clue line', () => {
    const grid = Uint8Array.from(SOLUTION.join(''), Number);
    expect(Array.from({ length: 16 }, (_, c) => visibleCount(grid, c, 4))).toEqual(
      Array.from(CLUES),
    );
    expect(clueLine(5, 4)).toEqual({ start: 13, step: -4 }); // below column 2, looking up
  });
});

describe('Towers rules', () => {
  it('is solved only when full, with no repeats and every clue met', () => {
    expect(isSolved(stateOf(...SOLUTION))).toBe(true);
    expect(isSolved(stateOf('1234', '2341', '3412', '412.'))).toBe(false);
    // A Latin square that breaks the clues.
    expect(isSolved(stateOf('2143', '1234', '3412', '4321'))).toBe(false);
  });

  it('marks heights repeated in a row or column', () => {
    const { repeated } = findMistakes(stateOf('12.1', '.2..', '....', '....'));
    expect([...repeated].sort((a, b) => a - b)).toEqual([0, 1, 3, 5]);
  });

  it('marks a clue that the heights next to it already break', () => {
    // Top of column 1 says 4: a 4 first means only one tower seen.
    expect([...findMistakes(stateOf('4...', '....', '....', '....')).clues]).toEqual([0, 8]);
    // Left of row 1 says 4: "12" and empties isn't broken yet.
    expect(findMistakes(stateOf('12..', '....', '....', '....')).clues.size).toBe(0);
    // Left of row 4 and below column 1 say 1, but a 3 comes first (and no 4 after it).
    expect([...findMistakes(stateOf('....', '....', '....', '3...')).clues]).toEqual([4, 11]);
  });
});

describe('Towers moves', () => {
  const params = decodeParams('5de');
  const puzzle = towersGame.generate(params, new RandomState('42'));
  const start = towersGame.newGame(params, puzzle.description);
  const free = start.givens.findIndex((g) => !g);
  const at = (i: number) => ({ x: i % 5, y: Math.floor(i / 5) });
  const play = (state: TowersState, move: TowersMove) => applyMove(state, move)!;

  it('sets and empties heights, but never a given one', () => {
    const set = play(start, { kind: 'set', at: at(free), value: 3 });
    expect(set.cells[free]).toBe(3);
    expect(applyMove(set, { kind: 'set', at: at(free), value: 3 })).toBeNull();
    expect(play(set, { kind: 'set', at: at(free), value: 0 }).cells[free]).toBe(0);
    expect(applyMove(start, { kind: 'set', at: at(free), value: 6 })).toBeNull();
    const given = start.givens.findIndex((g) => g > 0);
    if (given >= 0) expect(applyMove(start, { kind: 'set', at: at(given), value: 1 })).toBeNull();
  });

  it('notes possibilities in and out, and a height replaces them', () => {
    let state = play(start, { kind: 'possibility', at: at(free), value: 2 });
    state = play(state, { kind: 'possibility', at: at(free), value: 4 });
    expect(state.possibilities[free]).toBe((1 << 2) | (1 << 4));
    state = play(state, { kind: 'possibility', at: at(free), value: 2 });
    expect(state.possibilities[free]).toBe(1 << 4);
    state = play(state, { kind: 'set', at: at(free), value: 1 });
    expect(state.possibilities[free]).toBe(0);
    expect(applyMove(state, { kind: 'possibility', at: at(free), value: 2 })).toBeNull();
  });

  it('counts a hypothesis height like any other, its possibilities staying', () => {
    let state = play(start, { kind: 'possibility', at: at(free), value: 2 });
    state = play(state, { kind: 'set', at: at(free), value: 3, tentative: true });
    expect([state.cells[free], state.tentative[free]]).toEqual([3, 1]);
    expect(state.possibilities[free]).toBe(1 << 2);
    // Possibilities can still change under a hypothesis, but not under a height.
    state = play(state, { kind: 'possibility', at: at(free), value: 5 });
    expect(state.possibilities[free]).toBe((1 << 2) | (1 << 5));
    const settled = play(start, { kind: 'set', at: at(free), value: 3 });
    expect(applyMove(settled, { kind: 'set', at: at(free), value: 4, tentative: true })).toBeNull();
    // Taken out again.
    state = play(state, { kind: 'set', at: at(free), value: 0, tentative: true });
    expect([state.cells[free], state.tentative[free]]).toEqual([0, 0]);
  });

  it('keeps a hypothesis as heights, or discards it, leaving possibilities elsewhere', () => {
    const other = start.givens.findIndex((g, i) => !g && i !== free);
    let state = play(start, { kind: 'possibility', at: at(free), value: 2 });
    state = play(state, { kind: 'possibility', at: at(other), value: 1 });
    state = play(state, { kind: 'set', at: at(free), value: 3, tentative: true });

    const kept = play(state, { kind: 'keep-hypothesis' });
    expect([kept.cells[free], kept.tentative[free], kept.possibilities[free]]).toEqual([3, 0, 0]);
    expect(kept.possibilities[other]).toBe(1 << 1);
    expect(applyMove(kept, { kind: 'keep-hypothesis' })).toBeNull();

    const discarded = play(state, { kind: 'discard-hypothesis' });
    expect([discarded.cells[free], discarded.tentative[free]]).toEqual([0, 0]);
    expect(discarded.possibilities[free]).toBe(1 << 2);
    expect(discarded.possibilities[other]).toBe(1 << 1);
    expect(applyMove(discarded, { kind: 'discard-hypothesis' })).toBeNull();
  });

  it("replays a game saved with the first Thinking mode's marks", () => {
    const other = start.givens.findIndex((g, i) => !g && i !== free);
    let state = play(start, { kind: 'mark', at: at(free), value: 2 });
    state = play(state, { kind: 'mark', at: at(other), value: 1 });
    state = play(state, { kind: 'mark', at: at(other), value: 3 });
    expect(state.possibilities[other]).toBe((1 << 1) | (1 << 3));
    const kept = play(state, { kind: 'keep-thoughts' }); // single marks became heights
    expect([kept.cells[free], kept.tentative[free]]).toEqual([2, 0]);
    expect(kept.possibilities[other]).toBe((1 << 1) | (1 << 3));
    const discarded = play(kept, { kind: 'discard-thoughts' }); // every mark went
    expect(discarded.possibilities.every((bits) => bits === 0)).toBe(true);
  });

  it('solves, marking the game as cheated', () => {
    const solved = play(start, towersGame.solve!(start)!);
    expect(Array.from(solved.cells).join('')).toBe(puzzle.solution);
    expect(solved.completed && solved.cheated).toBe(true);
  });

  it('completes when the player fills in the solution', () => {
    let state = start;
    for (let i = 0; i < 25; i++) {
      if (!start.givens[i]) {
        state = play(state, { kind: 'set', at: at(i), value: Number(puzzle.solution![i]) });
      }
    }
    expect(state.completed).toBe(true);
    expect(state.cheated).toBe(false);
  });
});

describe('Towers sizes', () => {
  it.each([4, 9])('generates a %i×%i Easy puzzle that the solver finishes', (w) => {
    const params = { w, difficulty: EASY };
    const puzzle = towersGame.generate(params, new RandomState('sizes'));
    expect(towersGame.validateDescription(params, puzzle.description)).toBeNull();
    const state = towersGame.newGame(params, puzzle.description);
    expect(towersGame.solve!(state)).toEqual({ kind: 'solve', solution: puzzle.solution });
  });
});

describe('Towers taps', () => {
  const tap = (state: TowersState, x: number, y: number, options = {}) =>
    new TowersTouch(state, { x: x + 0.5, y: y + 0.5 }, options).finish();

  it('gives the picked height, or empties a square that has it', () => {
    const state = stateOf('1...', '....', '....', '....');
    expect(tap(state, 1, 0, { picked: 3 })).toEqual({ kind: 'set', at: { x: 1, y: 0 }, value: 3 });
    expect(tap(state, 0, 0, { picked: 1 })).toEqual({ kind: 'set', at: { x: 0, y: 0 }, value: 0 });
    expect(tap(state, 0, 0, { picked: 2 })).toEqual({ kind: 'set', at: { x: 0, y: 0 }, value: 2 });
  });

  it('does nothing on a given square, or off the grid (on a clue)', () => {
    const state = { ...stateOf('1...', '....', '....', '....'), givens: new Uint8Array(16) };
    state.givens[0] = 1;
    expect(tap(state, 0, 0, { picked: 2 })).toBeNull();
    expect(tap(state, -1, 0, { picked: 2 })).toBeNull();
    expect(tap(state, 0, 4, { picked: 2 })).toBeNull();
  });

  it('enters a hypothesis height while thinking, or takes it out again', () => {
    const state = applyMove(stateOf('1...', '....', '....', '....'), {
      kind: 'set',
      at: { x: 2, y: 0 },
      value: 3,
      tentative: true,
    })!;
    const thinking = { picked: 3, mode: 'thinking' as const };
    expect(tap(state, 1, 0, thinking)).toEqual({
      kind: 'set',
      at: { x: 1, y: 0 },
      value: 3,
      tentative: true,
    });
    expect(tap(state, 2, 0, thinking)).toEqual({
      kind: 'set',
      at: { x: 2, y: 0 },
      value: 0,
      tentative: true,
    });
    expect(tap(state, 0, 0, thinking)).toBeNull(); // an ordinary height
    // Without Thinking, a tap makes a hypothesis height an ordinary one.
    expect(tap(state, 2, 0, { picked: 3 })).toEqual({ kind: 'set', at: { x: 2, y: 0 }, value: 3 });
  });

  it('notes possibilities, also under a hypothesis, but not under a height', () => {
    const state = applyMove(stateOf('1...', '....', '....', '....'), {
      kind: 'set',
      at: { x: 2, y: 0 },
      value: 3,
      tentative: true,
    })!;
    const noting = { picked: 4, mode: 'possibilities' as const };
    expect(tap(state, 1, 0, noting)).toEqual({ kind: 'possibility', at: { x: 1, y: 0 }, value: 4 });
    expect(tap(state, 2, 0, noting)).toEqual({ kind: 'possibility', at: { x: 2, y: 0 }, value: 4 });
    expect(tap(state, 0, 0, noting)).toBeNull();
  });

  it('acts where the finger lands, wherever it lifts', () => {
    const touch = new TowersTouch(stateOf('....', '....', '....', '....'), { x: 2.5, y: 1.5 });
    touch.moveTo({ x: 0.2, y: 3.8 });
    expect(touch.finish()).toEqual({ kind: 'set', at: { x: 2, y: 1 }, value: 1 });
  });

  it('offers the heights 1 to the grid size in the palette', () => {
    expect(pickable(4).map((c) => c.value)).toEqual([1, 2, 3, 4]);
    expect(pickable(9)).toHaveLength(9);
  });
});
