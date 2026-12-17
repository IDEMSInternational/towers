import { Point, squareAt } from '@studio/engine/geometry';
import { TowersMove } from './moves';
import { TowersState } from './state';

/** What a tap enters: a height, a hypothesis height (Thinking), or a possibility. */
export type TowersMode = 'height' | 'thinking' | 'possibilities';

/**
 * The move that enters height `value` into the square at `at`, or null if
 * there is none: a height, or emptying the square if it has that height
 * already; while thinking, a hypothesis height, in or out again; with
 * Possibilities on, a possibility, in or out again. Given squares can't
 * change, and thinking and possibilities leave squares with an ordinary
 * height alone.
 */
export function entryMove(
  state: TowersState,
  at: Point,
  value: number,
  mode: TowersMode,
): TowersMove | null {
  const i = at.y * state.w + at.x;
  if (state.givens[i]) return null;
  const height = state.cells[i];
  const tentative = state.tentative[i] > 0;
  switch (mode) {
    case 'thinking':
      if (height && !tentative) return null;
      return { kind: 'set', at, value: height === value ? 0 : value, tentative: true };
    case 'possibilities':
      if (height && !tentative) return null;
      return { kind: 'possibility', at, value };
    default:
      return { kind: 'set', at, value: height === value && !tentative ? 0 : value };
  }
}

/**
 * One touch on the board, which acts on the square where it starts, when
 * the finger lifts (wherever it has moved). Square first (the usual way),
 * it chooses that square, and the palette under the board then enters a
 * height into it. Number first, it enters the height picked in the
 * palette (see entryMove). Positions are in squares.
 */
export class TowersTouch {
  private readonly state: TowersState;
  private readonly picked: number;
  private readonly mode: TowersMode;
  /** The square the touch acts on. */
  readonly square: Point;
  /** False for a touch that starts off the grid (on a clue, or by the palette). */
  private readonly onGrid: boolean;

  /** `picked`: the height a tap gives, number first (1..w). `mode`: what it enters. */
  constructor(
    state: TowersState,
    start: Point,
    { picked = 1, mode = 'height' as TowersMode } = {},
  ) {
    this.state = state;
    this.picked = picked;
    this.mode = mode;
    this.square = squareAt(state, start.x, start.y);
    this.onGrid = start.x >= 0 && start.y >= 0 && start.x < state.w && start.y < state.h;
  }

  /** Follows the finger: only where it starts counts. */
  moveTo(_at: Point): void {}

  /** Number first: the move this touch makes when released, or null if it does nothing. */
  finish(): TowersMove | null {
    return this.onGrid ? entryMove(this.state, this.square, this.picked, this.mode) : null;
  }

  /** Square first: the square this touch chooses, or null (off the grid, or a given square). */
  chosen(): Point | null {
    const { x, y } = this.square;
    return this.onGrid && !this.state.givens[y * this.state.w + x] ? this.square : null;
  }
}

/** The heights a player can pick, as the palette under the board shows them. */
export function pickable(w: number): { value: number; label: string }[] {
  return Array.from({ length: w }, (_, i) => ({ value: i + 1, label: `Height ${i + 1}` }));
}
