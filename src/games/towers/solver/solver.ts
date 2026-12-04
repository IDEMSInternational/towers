import { LatinLevels, LatinRules, LatinSolver, latinSolve } from '@studio/engine/algorithms/latin';
import { clueLine } from '../description';
import { EASY, HARD, MEDIUM, UNREASONABLE } from '../params';

/*
 * The Towers solver, ported exactly from towers.c: the clue deductions
 * (the original's Easy and Hard rules) added to the shared Latin-square
 * solver. The difficulty numbers are the original's: Easy 0, Hard 1 (the
 * app's Medium), Extreme 2 (the app's Hard), Unreasonable 3 (guessing).
 */

/** Which difficulty unlocks each of the shared Latin-square rules (as towers.c). */
const LEVELS: LatinLevels = {
  simple: EASY,
  set0: MEDIUM,
  set1: HARD,
  forcing: HARD,
  recursive: UNREASONABLE,
};

/** What the clue rules work with during one solve (the original's solver_ctx). */
interface Context {
  readonly w: number;
  /** 4w clues, 0 for none (see clueLine). */
  readonly clues: Int32Array;
  /** Whether the one-off "facing clues" rule has run. */
  started: boolean;
  readonly iscratch: Int32Array;
  readonly dscratch: Int32Array;
}

/**
 * Where a clue's line starts and steps in the solver's cube, which is
 * indexed x * w + y (the original's CSTARTSTEP): the clue's line seen as
 * the transposed grid's line.
 */
function cubeLine(clue: number, w: number): { start: number; step: number } {
  return clueLine((clue + 2 * w) % (4 * w), w);
}

/**
 * Easy clue rules: facing clues adding up to w + 1 place the tallest
 * tower; a clue nearly met by the tallest towers already placed rules out
 * low heights next to it; and a clue of k rules out the tallest heights
 * from the first squares of its line (the tallest from the first k - 1,
 * and so on).
 */
function solverEasy(solver: LatinSolver, ctx: Context): number {
  const { w, clues, dscratch } = ctx;
  const cube = solver.cube;
  let ret = 0;

  if (!ctx.started) {
    ctx.started = true;
    for (let c = 0; c < 3 * w; c = c === w - 1 ? 2 * w : c + 1) {
      const c2 = c + w;
      if (clues[c] && clues[c2] && clues[c] + clues[c2] === w + 1) {
        const { start, step } = clueLine(c, w);
        const cline = cubeLine(c, w);
        const pos = start + (clues[c] - 1) * step;
        const cpos = cline.start + (clues[c] - 1) * cline.step;
        if (cube[cpos * w + w - 1]) {
          solver.place(pos % w, Math.floor(pos / w), w);
          ret = 1;
        } else {
          ret = -1;
        }
      }
    }
    if (ret) return ret;
  }

  for (let c = 0; c < 4 * w; c++) {
    const clue = clues[c];
    if (!clue) continue;
    const { start, step } = clueLine(c, w);
    const cline = cubeLine(c, w);

    // Where each height is along the line (w if not placed yet).
    for (let i = 0; i < w; i++) dscratch[i] = w;
    for (let i = 0; i < w; i++) {
      const height = solver.grid[start + i * step];
      if (height) dscratch[height - 1] = i;
    }

    let n = 0;
    let furthest = w;
    for (let i = w; i >= 1; i--) {
      if (dscratch[i - 1] === w) break;
      if (dscratch[i - 1] < furthest) {
        furthest = dscratch[i - 1];
        n++;
      }
    }
    if (clue === n + 1 && furthest > 1) {
      let j = furthest - 1;
      for (let i = 1; i <= w && j > 0; i++) {
        if (dscratch[i - 1] < w && dscratch[i - 1] >= furthest) continue;
        j--;
        if (cube[cline.start * w + i - 1]) {
          cube[cline.start * w + i - 1] = 0;
          ret = 1;
        }
      }
    }
    if (ret) return ret;

    let i = 0;
    for (let height = w; height > 0; height--) {
      if (dscratch[height - 1] < w) {
        let m = height + 1;
        while (m < w && !(dscratch[m] < dscratch[height - 1])) m++;
        if (m < w) continue; // hidden behind a taller tower: doesn't count
      }
      for (let j = 0; j < clue - i - 1; j++) {
        const at = (cline.start + j * cline.step) * w + height - 1;
        if (cube[at]) {
          cube[at] = 0;
          ret = 1;
        }
      }
      i++;
    }
  }
  return ret;
}

/**
 * Hard clue rule: for one clue at a time, goes through every way of
 * filling its line that the possibilities allow and that meets the clue,
 * and rules out any height that none of them puts in a square.
 */
function solverHard(solver: LatinSolver, ctx: Context): number {
  const { w, clues, iscratch, dscratch } = ctx;
  const cube = solver.cube;

  for (let c = 0; c < 4 * w; c++) {
    const clue = clues[c];
    if (!clue) continue;
    const { start, step } = cubeLine(c, w);

    iscratch.fill(0, 0, w);
    let i = 0;
    dscratch[0] = 0;
    let best = 0;
    let n = 0;
    let bitmap = 0;

    const dropBack = () => {
      bitmap &= ~(1 << dscratch[i]);
      if (dscratch[i] === best) {
        n--;
        best = 0;
        for (let j = 0; j < i; j++) if (best < dscratch[j]) best = dscratch[j];
      }
    };

    while (true) {
      if (i < w) {
        const limit = n === clue ? best : w;
        const pos = start + step * i;
        let j = dscratch[i] + 1;
        for (; j <= limit; j++) {
          if (bitmap & (1 << j)) continue;
          if (!cube[pos * w + j - 1]) continue;
          break;
        }
        if (j > limit) {
          i--;
          if (i < 0) break;
          dropBack();
        } else {
          bitmap |= 1 << j;
          dscratch[i++] = j;
          if (j > best) {
            best = j;
            n++;
          }
          dscratch[i] = 0;
        }
      } else {
        if (n === clue) {
          for (let j = 0; j < w; j++) iscratch[j] |= 1 << dscratch[j];
        }
        i--;
        dropBack();
      }
    }

    let ret = 0;
    for (let k = 0; k < w; k++) {
      const pos = start + step * k;
      for (let j = 1; j <= w; j++) {
        if (cube[pos * w + j - 1] && !(iscratch[k] & (1 << j))) {
          cube[pos * w + j - 1] = 0;
          ret = 1;
        }
      }
      // Back to easier rules as soon as this clue gives something.
      if (ret) return ret;
    }
  }
  return 0;
}

/** Whether a finished grid meets every clue (the original's towers_valid). */
function valid(solver: LatinSolver, ctx: Context): boolean {
  const { w, clues } = ctx;
  for (let c = 0; c < 4 * w; c++) {
    const clue = clues[c];
    if (!clue) continue;
    const { start, step } = clueLine(c, w);
    let n = 0;
    let best = 0;
    for (let i = 0; i < w; i++) {
      if (solver.grid[start + i * step] > best) {
        best = solver.grid[start + i * step];
        n++;
      }
    }
    if (n !== clue) return false;
  }
  return true;
}

/**
 * Solves `grid` (given heights, 0 for empty) in place with rules up to
 * `maxdiff`, as the original's solver(): returns the hardest difficulty
 * needed, or LATIN_IMPOSSIBLE, LATIN_AMBIGUOUS or LATIN_UNFINISHED.
 */
export function solve(w: number, clues: Int32Array, grid: Uint8Array, maxdiff: number): number {
  const context: Context = {
    w,
    clues,
    started: false,
    iscratch: new Int32Array(w),
    dscratch: new Int32Array(w + 1),
  };
  const rules: LatinRules<Context> = {
    userSolvers: [solverEasy, solverHard, null, null],
    valid,
    context,
  };
  return latinSolve(grid, w, maxdiff, LEVELS, rules);
}
