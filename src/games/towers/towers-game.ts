import { PuzzleGame } from '@studio/engine/puzzle-game';
import { decodeDescription, validateDescription } from './description';
import { generateTowers } from './generator/generate';
import { TowersMove, applyMove } from './moves';
import {
  DIFFICULTIES,
  TowersParams,
  customFields,
  customParams,
  daily,
  decodeParams,
  defaultParams,
  encodeParams,
  presets,
  slowToGenerate,
  validateParams,
} from './params';
import { solvePuzzle } from './solution';
import { TowersState } from './state';

/**
 * Towers (also known as Skyscrapers): fill the grid with towers of heights
 * 1 to w, each height once in every row and column, so that the clues
 * around the edge count the towers seen from that side.
 */
export const towersGame: PuzzleGame<TowersParams, TowersState, TowersMove> = {
  id: 'towers',
  name: 'Towers',

  defaultParams,
  presets,
  encodeParams,
  decodeParams,
  validateParams,
  customFields,
  customParams,

  difficulties: DIFFICULTIES,
  difficultyOf: (params) => params.difficulty,
  withDifficulty: (params, difficulty) => ({ ...params, difficulty }),

  generate: generateTowers,
  slowToGenerate,
  validateDescription: (params, description) => validateDescription(params.w, description),

  newGame(params, description) {
    const { clues, givens } = decodeDescription(params.w, description);
    return {
      w: params.w,
      h: params.w,
      clues,
      givens,
      cells: givens.slice(),
      tentative: new Uint8Array(givens.length),
      possibilities: new Uint16Array(givens.length),
      completed: false,
      cheated: false,
    };
  },

  applyMove,
  isCompleted: (state) => state.completed,
  canShowMistakes: true,
  daily,

  solve(initial, solution) {
    const answer =
      solution ?? solvePuzzle(initial.w, { clues: initial.clues, givens: initial.givens });
    return answer ? { kind: 'solve', solution: answer } : null;
  },
};
