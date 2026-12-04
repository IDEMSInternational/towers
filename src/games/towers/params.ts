import { DailySchedule } from '@studio/engine/daily';
import { CustomField, Preset } from '@studio/engine/puzzle-game';

/**
 * Difficulties: the original's Easy, Hard and Extreme, named Easy, Medium
 * and Hard here. Easy needs only simple deductions from the clues and
 * single candidates; Medium also works through every way a clue can be
 * met, and sets of squares sharing their possible heights; Hard also uses
 * sets of one height across rows and columns, and forcing chains. The
 * original's Unreasonable, which needs guessing, isn't offered; its solver
 * level (with guessing) is still used by Solve.
 */
export const EASY = 0;
export const MEDIUM = 1;
export const HARD = 2;
export const UNREASONABLE = 3;
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];

/** The original's letters for its difficulties in game IDs: Easy, Hard, Extreme, Unreasonable. */
const DIFFICULTY_LETTERS = 'ehxu';

/** Smallest and largest grid sides offered to players (the original allows 3 to 9). */
const MIN_SIDE = 4;
const MAX_SIDE = 9;

export interface TowersParams {
  /** The grid's side: heights run from 1 to w. */
  w: number;
  difficulty: number;
}

export function defaultParams(): TowersParams {
  return { w: 5, difficulty: EASY };
}

export function presets(): Preset<TowersParams>[] {
  return [4, 5, 6, 7].map((n) => ({
    name: `${n}×${n}`,
    params: { w: n, difficulty: EASY },
  }));
}

/**
 * Whether a puzzle takes long to make: above Easy, 8×8 takes around a
 * second and 9×9 several on a PC (the original is just as slow there), so
 * the app shows a spinner first. That's why they're custom sizes only, not
 * in the size menu, the Ladder or the daily puzzles.
 */
export function slowToGenerate(params: TowersParams): boolean {
  return params.w >= 8 && params.difficulty > EASY;
}

export function customFields(params: TowersParams): CustomField[] {
  return [{ key: 'w', label: 'Size', min: MIN_SIDE, max: MAX_SIDE, value: params.w }];
}

export function customParams(values: Readonly<Record<string, number>>): TowersParams {
  return { w: values['w'], difficulty: EASY };
}

/**
 * The daily puzzles' sizes, Monday to Sunday, growing through the week.
 * Each level is the difficulty of the same name (Towers has three, so the
 * levels match them): Easy 4×4 to 6×6, Medium 5×5 to 7×7 and Hard 6×6 to
 * 7×7 (8×8 Hard is slow to make, see slowToGenerate). Beat the clock uses the same sizes. Changing this changes the daily
 * puzzles for everyone (see daily.ts in the engine).
 */
// prettier-ignore
const DAILY_SIZES = [
  [4, 4, 5, 5, 5, 6, 6],
  [5, 5, 6, 6, 6, 7, 7],
  [6, 6, 6, 7, 7, 7, 7],
];

export const daily: DailySchedule<TowersParams> = {
  firstDay: '2026-12-04',
  levels: DAILY_SIZES.map((week, difficulty) => week.map((w) => ({ w, difficulty }))),
};

/** Text form, the original's full one: "5de". */
export function encodeParams(params: TowersParams): string {
  return `${params.w}d${DIFFICULTY_LETTERS[params.difficulty] ?? '?'}`;
}

/**
 * Reads the text form as the original does, starting from the original's
 * default puzzle (5×5, Easy), so that a short form such as "6" means the
 * same puzzle as there.
 */
export function decodeParams(text: string): TowersParams {
  const params = defaultParams();
  const match = /^\d*/.exec(text)![0];
  params.w = parseInt(match, 10) || 0;
  const rest = text.slice(match.length);
  if (rest.startsWith('d')) {
    const letter = rest[1];
    const difficulty = letter ? DIFFICULTY_LETTERS.indexOf(letter) : -1;
    params.difficulty = difficulty < 0 ? DIFFICULTY_LETTERS.length + 1 : difficulty; // invalid
  }
  return params;
}

/**
 * Turns down sizes outside 4 to 9 (the original also allows 3) and the
 * original's Unreasonable difficulty, which needs guessing.
 */
export function validateParams(params: TowersParams): string | null {
  if (!(params.w >= MIN_SIDE && params.w <= MAX_SIDE)) {
    return `Grid size must be between ${MIN_SIDE} and ${MAX_SIDE}`;
  }
  if (params.difficulty === UNREASONABLE) return 'Unreasonable puzzles are not supported';
  if (!(params.difficulty >= EASY && params.difficulty <= HARD)) return 'Unknown difficulty rating';
  return null;
}
