import { Point } from '@studio/engine/geometry';
import { TowersState, isSolved } from './state';

export type TowersMove =
  /** Give a square a height (1..w), or empty it (0); its marks go. */
  | { kind: 'set'; at: Point; value: number }
  /** Thinking mode: pencil a height into an empty square, or take it out again. */
  | { kind: 'mark'; at: Point; value: number }
  /** Thinking mode: give each square with a single mark that height; other marks stay. */
  | { kind: 'keep-thoughts' }
  /** Thinking mode: take out every mark. */
  | { kind: 'discard-thoughts' }
  /** Replace everything with the solution, one digit per square (marks the game as cheated). */
  | { kind: 'solve'; solution: string };

/** Whether `marks` (a square's bits) holds exactly one height, and which. */
export function singleMark(marks: number): number {
  if (!marks || marks & (marks - 1)) return 0;
  return Math.log2(marks);
}

/** Applies a move, returning a new state, or null if the move is invalid or changes nothing. */
export function applyMove(state: TowersState, move: TowersMove): TowersState | null {
  const { w, givens } = state;
  const cells = state.cells.slice();
  const marks = state.marks.slice();

  switch (move.kind) {
    case 'set':
    case 'mark': {
      const { x, y } = move.at;
      if (!(Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < w && y < w)) {
        return null;
      }
      const i = y * w + x;
      const value = move.value;
      if (givens[i] || !(Number.isInteger(value) && value >= 0 && value <= w)) return null;
      if (move.kind === 'set') {
        if (cells[i] === value && !marks[i]) return null;
        cells[i] = value;
        marks[i] = 0;
      } else {
        if (cells[i] || value === 0) return null;
        marks[i] ^= 1 << value;
      }
      break;
    }
    case 'keep-thoughts': {
      let changed = false;
      marks.forEach((m, i) => {
        const height = singleMark(m);
        if (height) {
          cells[i] = height;
          marks[i] = 0;
          changed = true;
        }
      });
      if (!changed) return null;
      break;
    }
    case 'discard-thoughts':
      if (!marks.some((m) => m)) return null;
      marks.fill(0);
      break;
    case 'solve': {
      const digits = move.solution;
      if (digits.length !== w * w || !/^[1-9]*$/.test(digits)) return null;
      for (let i = 0; i < w * w; i++) cells[i] = Number(digits[i]);
      marks.fill(0);
      break;
    }
  }

  const next = { ...state, cells, marks };
  return {
    ...next,
    completed: state.completed || isSolved(next),
    cheated: state.cheated || move.kind === 'solve',
  };
}
