import { latinGenerate } from '@studio/engine/algorithms/latin';
import { GeneratedPuzzle } from '@studio/engine/puzzle-game';
import { RandomState } from '@studio/engine/random/random-state';
import { shuffle } from '@studio/engine/random/shuffle';
import { encodeDescription, visibleCount } from '../description';
import { EASY, MEDIUM, TowersParams } from '../params';
import { solve } from '../solver/solver';

/**
 * Generates a puzzle exactly as the original does: a random Latin square
 * is the solution, with every clue filled in; its heights are emptied one
 * by one in random order while the puzzle stays solvable at the chosen
 * difficulty, then (above Easy, which keeps every clue) its clues are
 * removed the same way. If the result is also solvable at an easier level,
 * start again.
 */
export function generateTowers(params: TowersParams, random: RandomState): GeneratedPuzzle {
  const w = params.w;
  const a = w * w;
  // As in the original: 3×3 puzzles can't be harder than its Hard (the app's Medium).
  const diff = params.difficulty > MEDIUM && w <= 3 ? MEDIUM : params.difficulty;
  const clues = new Int32Array(4 * w);

  for (;;) {
    const grid = latinGenerate(w, random);
    for (let i = 0; i < 4 * w; i++) clues[i] = visibleCount(grid, i, w);
    const solution = grid.slice();

    // Small Easy puzzles: start again unless the clues alone are enough,
    // so that puzzles with no heights given can come out.
    if (diff === EASY && w <= 5) {
      if (solve(w, clues, new Uint8Array(a), diff) > diff) continue;
    }

    const order = Array.from({ length: a }, (_, i) => i);
    shuffle(order, random);
    for (const j of order) {
      const work = grid.slice();
      work[j] = 0;
      if (solve(w, clues, work, diff) <= diff) grid[j] = 0;
    }

    if (diff > EASY) {
      const clueOrder = Array.from({ length: 4 * w }, (_, i) => i);
      shuffle(clueOrder, random);
      for (const j of clueOrder) {
        const clue = clues[j];
        clues[j] = 0;
        if (solve(w, clues, grid.slice(), diff) > diff) clues[j] = clue;
      }
    }

    if (solve(w, clues, grid.slice(), diff) !== diff) continue;

    return {
      description: encodeDescription(w, { clues, givens: grid }),
      solution: Array.from(solution).join(''),
    };
  }
}
