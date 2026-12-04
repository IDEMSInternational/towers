import { LATIN_AMBIGUOUS, LATIN_IMPOSSIBLE } from '@studio/engine/algorithms/latin';
import { Puzzle } from './description';
import { UNREASONABLE } from './params';
import { solve } from './solver/solver';

/**
 * Solves a puzzle as the original's Solve does (every rule, guessing
 * included); returns the solution, one digit per square, or null if it has
 * none or several.
 */
export function solvePuzzle(w: number, puzzle: Puzzle): string | null {
  const grid = puzzle.givens.slice();
  const result = solve(w, puzzle.clues, grid, UNREASONABLE);
  if (result === LATIN_IMPOSSIBLE || result === LATIN_AMBIGUOUS) return null;
  return Array.from(grid).join('');
}
