import { Point } from '@studio/engine/geometry';
import { Tutorial } from '@studio/engine/tutorial';
import { TowersMove } from './moves';
import { EASY, TowersParams } from './params';
import { TowersState } from './state';

/** Guidance on the board: a square to tap, the clue the step is about, and an optional note. */
export interface TowersHint {
  square: Point;
  /** The clue the step talks about (an index into the clues), outlined on the board. */
  clue?: number;
  /** A column the step talks about, outlined on the board. */
  column?: number;
  note?: string;
  /**
   * A height to pick under the board first, if it isn't picked yet: the
   * board then points at it in the palette, and at the square once it is.
   */
  pick?: number;
}

/** The height picked when the tutorial starts. */
export const TUTORIAL_START_HEIGHT = 4;

/**
 * The tutorial puzzle, 4×4 (· empty), with every clue. After the guided
 * steps, seven squares are left, and rows and columns alone can't finish
 * them: they need the clues, using the idea taught first (the 4 stands
 * next to a clue of 1).
 *
 *          2 3 1 2
 *       2  2 · · 3  2
 *       1  · · 2 ·  4      step 1: next to the 1 on the left, the 4
 *       2  · · 3 ·  3      step 2: the 4 on the right sees 1, 2, 3, 4: the 1, then the 3
 *       2  3 · · ·  1      step 3: the first column lacks a 1
 *          2 2 3 1
 *
 * Solution: 2143 / 4321 / 1432 / 3214.
 */
const DESCRIPTION = '2/3/1/2/2/2/3/1/2/1/2/2/2/4/3/1,2b3b2c3a3c';

/** The clue of 1 left of the second row, and the square next to it: 4. */
const CLUE_ONE = 9;
const BESIDE_ONE: Point = { x: 0, y: 1 };
/** The clue of 4 right of the second row, and the row's two missing heights: 1 next to it, then 3. */
const CLUE_FOUR = 13;
const RISING: { square: Point; height: number }[] = [
  { square: { x: 3, y: 1 }, height: 1 },
  { square: { x: 1, y: 1 }, height: 3 },
];
/** The square the first column lacks: 1. */
const COLUMN_LACKS: Point = { x: 0, y: 2 };

const heightAt = (state: TowersState, p: Point) => state.cells[p.y * state.w + p.x];
const sets = (move: TowersMove, at: Point, value: number) =>
  move.kind === 'set' && move.at.x === at.x && move.at.y === at.y && move.value === value;

/**
 * Teaches by doing, one action per step: a clue of 1 (the tallest tower
 * next to it), a clue of 4 (the towers rise 1, 2, 3, 4), a column lacking
 * one height, then finishing the puzzle alone with the clues.
 */
export const towersTutorial: Tutorial<TowersParams, TowersState, TowersMove, TowersHint> = {
  params: { w: 4, difficulty: EASY },
  description: DESCRIPTION,
  steps: [
    {
      text:
        'Fill every row and column with the heights 1 to 4, once each. A clue counts the ' +
        'towers you can see from it: taller towers hide shorter ones. This clue sees just ' +
        'one, so the 4 is next to it: tap the square.',
      hint: { square: BESIDE_ONE, clue: CLUE_ONE },
      expect: (move) => sets(move, BESIDE_ONE, 4),
      done: (state) => heightAt(state, BESIDE_ONE) === 4,
    },
    {
      text:
        'This clue sees all 4 towers, so they rise 1, 2, 3, 4 from it. Pick 1 and tap the ' +
        'square next to the clue, then pick 3 for the square that’s left.',
      hint: (state) => {
        const next = RISING.find((r) => heightAt(state, r.square) !== r.height);
        return next && { square: next.square, clue: CLUE_FOUR, pick: next.height };
      },
      expect: (move) => RISING.some((r) => sets(move, r.square, r.height)),
      done: (state) => RISING.every((r) => heightAt(state, r.square) === r.height),
    },
    {
      text: 'This column has 2, 4 and 3, so it lacks a 1: pick 1, then tap the empty square.',
      hint: { square: COLUMN_LACKS, column: COLUMN_LACKS.x, pick: 1 },
      expect: (move) => sets(move, COLUMN_LACKS, 1),
      done: (state) => heightAt(state, COLUMN_LACKS) === 1,
    },
    {
      text: 'Now finish the puzzle. Use the clues too: a 4 stands next to every 1.',
      done: (state) => state.completed,
    },
  ],
};
