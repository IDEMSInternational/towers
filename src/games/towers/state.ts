import { Size } from '@studio/engine/geometry';
import { clueLine } from './description';

/** A position in a game of Towers. Treated as immutable. */
export interface TowersState extends Size {
  /** 4w clues, 0 for none: across the top, across the bottom, down the left, down the right. */
  readonly clues: Int32Array;
  /** The puzzle's given heights, indexed y * w + x, 0 for none. */
  readonly givens: Uint8Array;
  /**
   * Every square's height as it stands (0 for empty): the givens plus the
   * player's, hypothesis heights included.
   */
  readonly cells: Uint8Array;
  /**
   * 1 for each height entered while thinking: part of a hypothesis the
   * player may keep or discard (engine/thoughts.ts). It counts like any
   * other height, for the rules, mistakes and solving.
   */
  readonly tentative: Uint8Array;
  /**
   * The possibilities noted in each square: bit n set for height n,
   * several per square. Only in squares without a height, or with a
   * hypothesis one.
   */
  readonly possibilities: Uint16Array;
  readonly completed: boolean;
  /** True once the player has used "Solve". */
  readonly cheated: boolean;
}

/** Rule breaks, for "Show mistakes" (as the original's check_errors). */
export interface Mistakes {
  /** Squares whose height is repeated in their row or column. */
  readonly repeated: ReadonlySet<number>;
  /** Clues (indices into `clues`) that the heights placed already break. */
  readonly clues: ReadonlySet<number>;
}

/**
 * Finds rule breaks: heights repeated in a row or column, and clues that
 * can't be met by the heights along their line. A line is only judged up
 * to its first empty square, as in the original: a clue is broken when
 * more towers are already seen than it says, when the tallest is placed
 * with fewer seen, or when as many are seen without the tallest.
 */
export function findMistakes(state: TowersState): Mistakes {
  const { w, cells, clues } = state;
  const repeated = new Set<number>();
  // Rows (squares one apart, lines w apart), then columns (the other way round).
  for (const step of [1, w]) {
    for (let line = 0; line < w; line++) {
      const start = line * (w + 1 - step);
      const squares = Array.from({ length: w }, (_, k) => start + k * step);
      for (const i of squares) {
        if (cells[i] && squares.some((j) => j !== i && cells[j] === cells[i])) repeated.add(i);
      }
    }
  }

  const broken = new Set<number>();
  for (let c = 0; c < 4 * w; c++) {
    if (!clues[c]) continue;
    const { start, step } = clueLine(c, w);
    let best = 0;
    let n = 0;
    for (let j = 0; j < w; j++) {
      const height = cells[start + j * step];
      if (!height) break;
      if (height > best) {
        best = height;
        n++;
      }
    }
    if (n > clues[c] || (best === w && n < clues[c]) || (best < w && n === clues[c])) {
      broken.add(c);
    }
  }
  return { repeated, clues: broken };
}

/** True when every square has a height, no height repeats in a line, and every clue is met. */
export function isSolved(state: TowersState): boolean {
  if (state.cells.includes(0)) return false;
  const mistakes = findMistakes(state);
  return mistakes.repeated.size === 0 && mistakes.clues.size === 0;
}
