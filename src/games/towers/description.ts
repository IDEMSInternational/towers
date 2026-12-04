/**
 * Text form of a puzzle, compatible with the original collection: the 4w
 * clues separated by "/" (empty for no clue), in the order of `clueLine`,
 * then optionally "," and the given heights in reading order, where a
 * letter skips empty squares ("a" one, ... "z" 26) and "_" separates two
 * heights next to each other.
 * Example: "2/1//3/.../1,b3a2_4c" for a puzzle with some heights given.
 */

export interface Puzzle {
  /** 4w clues, 0 for none: across the top, across the bottom, down the left, down the right. */
  readonly clues: Int32Array;
  /** The given heights, indexed y * w + x, 0 for an empty square. */
  readonly givens: Uint8Array;
}

/**
 * The squares a clue looks along, as in the original's STARTSTEP: the
 * first square (next to the clue) and the step to the next one, in grid
 * indices y * w + x.
 */
export function clueLine(clue: number, w: number): { start: number; step: number } {
  if (clue < w) return { start: clue, step: w };
  if (clue < 2 * w) return { start: (w - 1) * w + (clue - w), step: -w };
  if (clue < 3 * w) return { start: w * (clue - 2 * w), step: 1 };
  return { start: w * (clue - 3 * w) + (w - 1), step: -1 };
}

/** Where a clue is drawn, as in the original's CLUEPOS: x or y is -1 or w, outside the grid. */
export function cluePosition(clue: number, w: number): { x: number; y: number } {
  if (clue < w) return { x: clue, y: -1 };
  if (clue < 2 * w) return { x: clue - w, y: w };
  if (clue < 3 * w) return { x: -1, y: clue - 2 * w };
  return { x: w, y: clue - 3 * w };
}

/** How many towers are seen along a line of heights: each one taller than all before it. */
export function visibleCount(grid: ArrayLike<number>, clue: number, w: number): number {
  const { start, step } = clueLine(clue, w);
  let seen = 0;
  let best = 0;
  for (let j = 0; j < w; j++) {
    const height = grid[start + j * step];
    if (height > best) {
      best = height;
      seen++;
    }
  }
  return seen;
}

export function encodeDescription(w: number, puzzle: Puzzle): string {
  let text = Array.from(puzzle.clues, (c) => (c ? String(c) : '')).join('/');
  const { givens } = puzzle;
  if (!givens.some((g) => g)) return text;

  text += ',';
  let run = 0;
  for (let i = 0; i <= givens.length; i++) {
    const n = i < givens.length ? givens[i] : -1;
    if (!n) {
      run++;
      continue;
    }
    if (run) {
      while (run > 0) {
        const thisRun = Math.min(run, 26);
        text += String.fromCharCode(96 + thisRun);
        run -= thisRun;
      }
    } else if (i > 0 && n > 0) {
      text += '_';
    }
    if (n > 0) text += String(n);
    run = 0;
  }
  return text;
}

/** Returns an error message, or null if `text` describes a puzzle of side w (validate_desc). */
export function validateDescription(w: number, text: string): string | null {
  const a = w * w;
  let p = 0;
  const digitsAt = (): string => /^\d*/.exec(text.slice(p))![0];

  for (let i = 0; i < 4 * w; i++) {
    if (p >= text.length) return 'Too few clues for grid size';
    if (i > 0) {
      if (text[p] !== '/') return 'Expected commas between clues';
      p++;
    }
    const digits = digitsAt();
    if (digits) {
      const clue = parseInt(digits, 10);
      p += digits.length;
      if (clue <= 0 || clue > w) return 'Clue number out of range';
    }
  }
  if (text[p] === '/') return 'Too many clues for grid size';

  if (text[p] === ',') {
    let squares = 0;
    p++;
    while (p < text.length) {
      const c = text[p++];
      if (c >= 'a' && c <= 'z') {
        squares += c.charCodeAt(0) - 96;
      } else if (c === '_') {
        // nothing
      } else if (c > '0' && c <= '9') {
        p--;
        const digits = digitsAt();
        const value = parseInt(digits, 10);
        if (value < 1 || value > w) return 'Out-of-range number in grid description';
        squares++;
        p += digits.length;
      } else {
        return 'Invalid character in game description';
      }
    }
    if (squares < a) return 'Not enough data to fill grid';
    if (squares > a) return 'Too much data to fit in grid';
  }

  if (p < text.length) return 'Rubbish at end of game description';
  return null;
}

/** Decodes a valid description. */
export function decodeDescription(w: number, text: string): Puzzle {
  const error = validateDescription(w, text);
  if (error) throw new Error(error);
  const [clueText, gridText] = text.split(',');
  const clues = Int32Array.from(clueText.split('/'), (c) => (c ? parseInt(c, 10) : 0));
  const givens = new Uint8Array(w * w);
  if (gridText !== undefined) {
    let pos = 0;
    for (const token of gridText.match(/[a-z]|_|\d+/g) ?? []) {
      if (token === '_') continue;
      if (token >= 'a' && token <= 'z') pos += token.charCodeAt(0) - 96;
      else givens[pos++] = parseInt(token, 10);
    }
  }
  return { clues, givens };
}
