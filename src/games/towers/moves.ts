import { Point } from '@studio/engine/geometry';
import { discardThoughts, keepThoughts, togglePossibility } from '@studio/engine/thoughts';
import { TowersState, isSolved } from './state';

export type TowersMove =
  /**
   * Give a square a height (1..w), or empty it (0). A height entered while
   * thinking is `tentative`: part of the hypothesis, its possibilities
   * staying; any other height takes its square's possibilities away.
   */
  | { kind: 'set'; at: Point; value: number; tentative?: boolean }
  /** Possibilities: note a height in a square, or take it out again. */
  | { kind: 'possibility'; at: Point; value: number }
  /** Thinking: the hypothesis held; its heights become ordinary ones. */
  | { kind: 'keep-hypothesis' }
  /** Thinking: the hypothesis failed; its heights go. */
  | { kind: 'discard-hypothesis' }
  /** Replace everything with the solution, one digit per square (marks the game as cheated). */
  | { kind: 'solve'; solution: string }
  /**
   * Moves of the first Thinking mode (a game saved by Towers 0.1.0 replays
   * them): a pencil mark in or out (now a possibility), single marks kept
   * as heights, every mark taken out.
   */
  | { kind: 'mark'; at: Point; value: number }
  | { kind: 'keep-thoughts' }
  | { kind: 'discard-thoughts' };

/** Whether `bits` (a square's possibilities) holds exactly one height, and which. */
function singlePossibility(bits: number): number {
  if (!bits || bits & (bits - 1)) return 0;
  return Math.log2(bits);
}

/** Applies a move, returning a new state, or null if the move is invalid or changes nothing. */
export function applyMove(state: TowersState, move: TowersMove): TowersState | null {
  const { w, givens } = state;
  const cells = state.cells.slice();
  const tentative = state.tentative.slice();
  const possibilities = state.possibilities.slice();

  switch (move.kind) {
    case 'set':
    case 'possibility':
    case 'mark': {
      const { x, y } = move.at;
      if (!(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < w && y < w)) {
        return null;
      }
      const i = y * w + x;
      const value = move.value;
      if (givens[i] || !(Number.isInteger(value) && value >= 0 && value <= w)) return null;
      // A height that isn't a hypothesis one: thinking and possibilities leave it alone.
      const settled = cells[i] > 0 && !tentative[i];
      if (move.kind === 'set') {
        const t = move.tentative && value ? 1 : 0;
        if (move.tentative && settled) return null;
        if (cells[i] === value && tentative[i] === t && !(value && !t && possibilities[i])) {
          return null;
        }
        cells[i] = value;
        tentative[i] = t;
        if (value && !t) possibilities[i] = 0;
      } else {
        if (settled || value === 0) return null;
        possibilities[i] = togglePossibility(possibilities[i], value);
      }
      break;
    }
    case 'keep-hypothesis':
      tentative.forEach((t, i) => t && (possibilities[i] = 0));
      if (!keepThoughts(tentative)) return null;
      break;
    case 'discard-hypothesis':
      if (!discardThoughts(cells, tentative, 0)) return null;
      break;
    case 'keep-thoughts': {
      let changed = false;
      possibilities.forEach((bits, i) => {
        const height = singlePossibility(bits);
        if (height && !cells[i]) {
          cells[i] = height;
          possibilities[i] = 0;
          changed = true;
        }
      });
      if (!changed) return null;
      break;
    }
    case 'discard-thoughts':
      if (!possibilities.some((bits) => bits)) return null;
      possibilities.fill(0);
      break;
    case 'solve': {
      const digits = move.solution;
      if (digits.length !== w * w || !/^[1-9]*$/.test(digits)) return null;
      for (let i = 0; i < w * w; i++) cells[i] = Number(digits[i]);
      tentative.fill(0);
      possibilities.fill(0);
      break;
    }
  }

  const next = { ...state, cells, tentative, possibilities };
  return {
    ...next,
    completed: state.completed || isSolved(next),
    cheated: state.cheated || move.kind === 'solve',
  };
}
