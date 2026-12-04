import { Point } from '@studio/engine/geometry';
import { Tutorial } from '@studio/engine/tutorial';
import { TowersMove } from './moves';
import { EASY, TowersParams } from './params';
import { TowersState } from './state';

/** Guidance on the board: a square to tap, with an optional note. */
export interface TowersHint {
  square: Point;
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
 * The tutorial puzzle, 4×4 (· empty), with every clue. Most heights are
 * given, so that after the guided steps only three squares are left, each
 * the one height its row or column still lacks.
 *
 *          4 3 2 1
 *       4  · · 3 4  1      step 2: the 4 on the left sees all four: 1 first
 *       3  2 · 4 1  2      step 3: the row lacks a 3
 *       2  3 4 · ·  2
 *       1  · 1 2 3  2      step 1: the 1 on the left sees one tower: 4
 *          1 2 2 2
 */
const DESCRIPTION = '4/3/2/1/1/2/2/2/4/3/2/1/1/2/2/2,b3_4_2a4_1_3_4c1_2_3';

/** Next to a clue of 1: the tallest tower, 4. */
const BESIDE_ONE: Point = { x: 0, y: 3 };
/** Next to a clue of 4: the shortest, 1 (the towers rise 1, 2, 3, 4). */
const BESIDE_FOUR: Point = { x: 0, y: 0 };
/** The height its row lacks: 3. */
const ROW_LACKS: Point = { x: 1, y: 1 };

const heightAt = (state: TowersState, p: Point) => state.cells[p.y * state.w + p.x];
const sets = (move: TowersMove, at: Point, value: number) =>
  move.kind === 'set' && move.at.x === at.x && move.at.y === at.y && move.value === value;

/**
 * Teaches by doing, one action per step: a clue of 1 (the tallest tower
 * next to it), a clue as big as the grid (the towers rise one by one),
 * a row lacking one height, then finishing the puzzle alone.
 */
export const towersTutorial: Tutorial<TowersParams, TowersState, TowersMove, TowersHint> = {
  params: { w: 4, difficulty: EASY },
  description: DESCRIPTION,
  steps: [
    {
      text:
        'Fill the grid with towers of heights 1 to 4, each height once in every row and ' +
        'column. A clue counts the towers seen from there: taller ones hide those behind. ' +
        'This 1 sees one tower, so the tallest stands next to it: tap the square to give it 4.',
      hint: { square: BESIDE_ONE },
      expect: (move) => sets(move, BESIDE_ONE, 4),
      done: (state) => heightAt(state, BESIDE_ONE) === 4,
    },
    {
      text:
        'This 4 sees all four towers, so they rise 1, 2, 3, 4 from it. Pick 1 below the ' +
        'board, then tap the first square.',
      hint: { square: BESIDE_FOUR, pick: 1 },
      expect: (move) => sets(move, BESIDE_FOUR, 1),
      done: (state) => heightAt(state, BESIDE_FOUR) === 1,
    },
    {
      text: 'This row has 2, 4 and 1, so it lacks a 3. Pick 3, then tap the empty square.',
      hint: { square: ROW_LACKS, pick: 3 },
      expect: (move) => sets(move, ROW_LACKS, 3),
      done: (state) => heightAt(state, ROW_LACKS) === 3,
    },
    {
      text:
        'Now finish the puzzle yourself. Each empty square is the one height its row or ' +
        'column lacks.',
      done: (state) => state.completed,
    },
  ],
};
