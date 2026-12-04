import { Point, squareAt } from '@studio/engine/geometry';
import { TowersMove } from './moves';
import { TowersState } from './state';

/**
 * One touch on the board, which acts on the square where it starts, when
 * the finger lifts (wherever it has moved): a tap gives the square the
 * height picked under the board, or empties it if it already has that
 * height. Given squares can't be changed. Positions are in squares.
 *
 * In thinking mode, a tap pencils the picked height into an empty square
 * as a small mark, or takes it out again; a square can hold several.
 * Squares with a height are protected while thinking.
 */
export class TowersTouch {
  private readonly state: TowersState;
  private readonly picked: number;
  private readonly thinking: boolean;
  /** The square the touch acts on. */
  readonly square: Point;
  /** False for a touch that starts off the grid (on a clue, or by the palette). */
  private readonly onGrid: boolean;

  /** `picked`: the height a tap gives (1..w). `thinking`: thinking mode. */
  constructor(state: TowersState, start: Point, { picked = 1, thinking = false } = {}) {
    this.state = state;
    this.picked = picked;
    this.thinking = thinking;
    this.square = squareAt(state, start.x, start.y);
    this.onGrid = start.x >= 0 && start.y >= 0 && start.x < state.w && start.y < state.h;
  }

  /** Follows the finger: only where it starts counts. */
  moveTo(_at: Point): void {}

  /** The move this touch makes when released, or null if it does nothing. */
  finish(): TowersMove | null {
    if (!this.onGrid) return null;
    const at = this.square;
    const i = at.y * this.state.w + at.x;
    if (this.state.givens[i]) return null;
    const height = this.state.cells[i];
    if (this.thinking) {
      return height ? null : { kind: 'mark', at, value: this.picked };
    }
    return { kind: 'set', at, value: height === this.picked ? 0 : this.picked };
  }
}

/** The heights a player can pick, as the palette under the board shows them. */
export function pickable(w: number): { value: number; label: string }[] {
  return Array.from({ length: w }, (_, i) => ({ value: i + 1, label: `Height ${i + 1}` }));
}
