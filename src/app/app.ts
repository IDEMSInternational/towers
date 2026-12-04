import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  signal,
  untracked,
} from '@angular/core';
import { PuzzleHome } from '@studio/container/puzzle-home/puzzle-home';
import { PuzzleNotice } from '@studio/container/puzzle-notice/puzzle-notice';
import { PuzzleScreens } from '@studio/container/puzzle-screens';
import { PuzzleShell } from '@studio/container/puzzle-shell/puzzle-shell';
import { PuzzleStage } from '@studio/container/puzzle-stage/puzzle-stage';
import { PuzzleSplash } from '@studio/container/puzzle-splash/puzzle-splash';
import { PuzzleSwitch } from '@studio/container/puzzle-switch/puzzle-switch';
import { PuzzleTutorial } from '@studio/container/puzzle-tutorial/puzzle-tutorial';
import { readStored, writeStored } from '@studio/container/stored-setting';
import { TowersBoard } from '../games/towers/board/towers-board';
import { towersGame } from '../games/towers/towers-game';
import { TUTORIAL_START_HEIGHT, towersTutorial } from '../games/towers/tutorial';

import { version } from '../../package.json';

/** Where the picked height is kept. */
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
    PuzzleTutorial,
    TowersBoard,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly game = towersGame;
  /** Home page, daily puzzles, Beat the clock, timed play and the tutorial. */
  protected readonly screens = new PuzzleScreens(towersGame, towersTutorial, version);

  /**
   * The height a tap gives, picked under the board; remembered on the
   * device (the board brings it down to the grid's size if it's larger).
   */
  protected readonly height = signal(Number(readStored(HEIGHT_KEY)) || 1);
  /** The tutorial's picked height, the same at the start of every tutorial. */
  protected readonly tutorialHeight = signal(TUTORIAL_START_HEIGHT);

  constructor() {
    effect(() => writeStored(HEIGHT_KEY, String(this.height())));
    effect(() => {
      if (this.screens.tutorial()) untracked(() => this.tutorialHeight.set(TUTORIAL_START_HEIGHT));
    });
  }

  /** Thinking mode: taps pencil in small marks, several to a square. */
  protected readonly thinking = signal(false);
  protected readonly hasThoughts = computed(
    () =>
      this.screens
        .play()
        ?.state()
        .marks.some((m) => m > 0) ?? false,
  );

  /** Ends the hypothesis: keep single marks as heights, or take every mark out. */
  protected resolveThoughts(keep: boolean): void {
    this.screens.play()?.move({ kind: keep ? 'keep-thoughts' : 'discard-thoughts' });
  }
}
