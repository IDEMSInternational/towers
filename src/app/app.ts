import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { PuzzleHome } from '@studio/container/puzzle-home/puzzle-home';
import { PuzzleNotice } from '@studio/container/puzzle-notice/puzzle-notice';
import { PuzzleScreens } from '@studio/container/puzzle-screens';
import { PuzzleShell } from '@studio/container/puzzle-shell/puzzle-shell';
import { PuzzleStage } from '@studio/container/puzzle-stage/puzzle-stage';
import { PuzzleSplash } from '@studio/container/puzzle-splash/puzzle-splash';
import { PuzzleSwitch } from '@studio/container/puzzle-switch/puzzle-switch';
import { PuzzleThinking } from '@studio/container/puzzle-thinking/puzzle-thinking';
import { PuzzleTutorial } from '@studio/container/puzzle-tutorial/puzzle-tutorial';
import { readStored, storedSetting, writeStored } from '@studio/container/stored-setting';
import { hasThoughts } from '@studio/engine/thoughts';
import { TowersBoard } from '../games/towers/board/towers-board';
import { TowersMode } from '../games/towers/input';
import { towersGame } from '../games/towers/towers-game';
import { towersTutorial } from '../games/towers/tutorial';

import { version } from '../../package.json';

/** Where the height picked number first is kept. */
const HEIGHT_KEY = `${towersGame.id}.height`;

@Component({
  selector: 'app-root',
  imports: [
    PuzzleHome,
    PuzzleNotice,
    PuzzleShell,
    PuzzleStage,
    PuzzleSplash,
    PuzzleSwitch,
    PuzzleThinking,
    PuzzleTutorial,
    TowersBoard,
  ],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly game = towersGame;
  /** Home page, daily puzzles, Beat the clock, timed play and the tutorial. */
  protected readonly screens = new PuzzleScreens(towersGame, towersTutorial, version);

  /**
   * Number first: pick a height under the board, then tap squares, instead
   * of a square, then its height. Remembered on the device.
   */
  protected readonly numberFirst = storedSetting(`${towersGame.id}.numberFirst`);
  /**
   * Number first: the height a tap gives, picked under the board;
   * remembered on the device (the board brings it down to the grid's size
   * if it's larger).
   */
  protected readonly height = signal(Number(readStored(HEIGHT_KEY)) || 1);

  constructor() {
    effect(() => writeStored(HEIGHT_KEY, String(this.height())));
  }

  /** Thinking: taps try out heights, a hypothesis to keep or discard. */
  protected readonly thinking = signal(false);
  /** Possibilities: taps note small numbers, several to a square. */
  protected readonly possibilities = signal(false);
  /** What a tap on the board enters. */
  protected readonly mode = computed<TowersMode>(() =>
    this.thinking() ? 'thinking' : this.possibilities() ? 'possibilities' : 'height',
  );
  protected readonly hasThoughts = computed(() =>
    hasThoughts(this.screens.play()?.state().tentative ?? []),
  );
}
