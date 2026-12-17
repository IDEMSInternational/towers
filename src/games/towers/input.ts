import { Point, squareAt } from '@studio/engine/geometry';
import { TowersMove } from './moves';
import { TowersState } from './state';

/** What a tap enters: a height, a hypothesis height (Thinking), or a possibility. */
export type TowersMode = 'height' | 'thinking' | 'possibilities';

/**
 * One touch on the board, which acts on the square where it starts, when
 * the finger lifts (wherever it has moved): a tap gives the square the
 * height picked under the board, or empties it if it already has that
 * height. Given squares can't be changed. Positions are in squares.
 *
 * While thinking, a tap enters the picked height as part of the
 * hypothesis, or takes it out again if the square has it already. With
 * Possibilities on, a tap notes the picked height in the square as a
 * small number, or takes it out again; a square can hold several. Both
 * leave squares with an ordinary height alone.
 */
export class TowersTouch {
  private readonly state: TowersState;
  private readonly picked: number;
  private readonly mode: TowersMode;
  /** The square the touch acts on. */
  readonly square: Point;
  /** False for a touch that starts off the grid (on a clue, or by the palette). */
  private readonly onGrid: boolean;

  /** `picked`: the height a tap gives (1..w). `mode`: what a tap enters. */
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

  /** The move this touch makes when released, or null if it does nothing. */
  finish(): TowersMove | null {
    if (!this.onGrid) return null;
    const at = this.square;
    const i = at.y * this.state.w + at.x;
    if (this.state.givens[i]) return null;
    const height = this.state.cells[i];
    const tentative = this.state.tentative[i] > 0;
    const value = this.picked;
    switch (this.mode) {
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
}

/** The heights a player can pick, as the palette under the board shows them. */
export function pickable(w: number): { value: number; label: string }[] {
  return Array.from({ length: w }, (_, i) => ({ value: i + 1, label: `Height ${i + 1}` }));
}
