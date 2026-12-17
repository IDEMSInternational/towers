import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  linkedSignal,
  model,
  output,
  viewChild,
} from '@angular/core';
import { BoardFinger } from '@studio/container/board-finger';
import { placeLabel } from '@studio/container/board-label';
import { BoardLabelView } from '@studio/container/board-label-view';
import { HYPOTHESIS_AT, possibilityPlaces } from '@studio/container/board-notes';
import { BoardPalette, paletteLayout } from '@studio/container/board-palette';
import { BoardPointer } from '@studio/container/board-pointer';
import { Point } from '@studio/engine/geometry';
import { possibilitiesOf } from '@studio/engine/thoughts';
import { cluePosition } from '../description';
import { TowersMode, TowersTouch, entryMove, pickable } from '../input';
import { TowersMove } from '../moves';
import { TowersState, findMistakes } from '../state';
import { TowersHint } from '../tutorial';

/**
 * Board for Towers, drawn as SVG in square units: the grid from (0, 0) to
 * (w, w), its clues one square outside it all round, and the palette of
 * heights under the bottom clues. Emits moves; never changes state itself.
 * Square first (the usual way), a tap chooses a square and the palette
 * enters a height into it; number first, the palette picks the height a
 * tap gives.
 */
@Component({
  selector: 'towers-board',
  imports: [BoardFinger, BoardLabelView, BoardPalette],
  templateUrl: './towers-board.html',
  styleUrl: './towers-board.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TowersBoard {
  readonly state = input.required<TowersState>();
  /** Tutorial guidance: highlights a square (or a height to pick) and animates the tap. */
  readonly hint = input<TowersHint | null>(null);
  /** What a tap enters: a height, a hypothesis height (Thinking), or a possibility. */
  readonly mode = input<TowersMode>('height');
  /** Show mistakes: repeated heights, and clues already broken, in red. */
  readonly showMistakes = input(false);
  /**
   * Number first: pick a height in the palette, then tap squares. Else
   * (the usual way) tap a square, then a height.
   */
  readonly numberFirst = input(false);
  /** Number first: the height a tap gives, picked in the palette under the grid. */
  readonly height = model(1);
  readonly move = output<TowersMove>();

  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');
  /** The finger on the board. */
  private readonly pointer = new BoardPointer<TowersTouch>(() => this.svg().nativeElement);

  constructor() {
    // A height picked on a bigger grid comes down to this grid's tallest.
    effect(() => {
      const { w } = this.state();
      if (this.height() > w) this.height.set(w);
    });
  }

  /**
   * Square first: the square chosen, which the palette enters a height
   * into; none at the start of each puzzle. Tapping it again, or off the
   * grid, lets it go.
   */
  protected readonly selected = linkedSignal<Uint8Array, Point | null>({
    source: computed(() => this.state().givens), // a new puzzle only, not every move
    computation: () => null,
  });
  /** The square to outline as chosen. */
  protected readonly selectedSquare = computed(() => (this.numberFirst() ? null : this.selected()));

  /**
   * What the palette shows as on: number first, the picked height (null);
   * square first, what the chosen square holds: its possibilities while
   * noting them, else its height.
   */
  protected readonly marked = computed(() => {
    if (this.numberFirst()) return null;
    const at = this.selected();
    if (!at) return [];
    const state = this.state();
    const i = at.y * state.w + at.x;
    if (this.mode() === 'possibilities') return possibilitiesOf(state.possibilities[i]);
    return state.cells[i] ? [state.cells[i]] : [];
  });

  /** The board with its clues all round, which the palette goes under. */
  protected readonly framed = computed(() => ({ w: this.state().w + 2, h: this.state().w + 2 }));
  protected readonly pickable = computed(() => pickable(this.state().w));
  private readonly palette = computed(() => paletteLayout(this.framed(), this.pickable().length));

  protected readonly viewBox = computed(() => {
    const { w } = this.framed();
    return `-1.1 -1.1 ${w + 0.2} ${w + this.palette().height + 0.2}`;
  });

  /** Where a hypothesis height goes in its square. */
  protected readonly hypothesisAt = HYPOTHESIS_AT;

  protected readonly gridLines = computed(() => {
    const { w } = this.state();
    return Array.from({ length: w - 1 }, (_, k) => k + 1).flatMap((k) => [
      { x1: k, y1: 0, x2: k, y2: w },
      { x1: 0, y1: k, x2: w, y2: k },
    ]);
  });

  /** Everything on the board: the squares and the clues. */
  protected readonly view = computed(() => {
    const state = this.state();
    const { w } = state;
    const mistakes = this.showMistakes() ? findMistakes(state) : null;
    const squares = Array.from(state.cells, (height, i) => {
      const hypothesis = state.tentative[i] > 0;
      return {
        x: i % w,
        y: Math.floor(i / w),
        height: hypothesis ? 0 : height,
        hypothesis: hypothesis ? height : 0,
        given: state.givens[i] > 0,
        repeated: !!mistakes?.repeated.has(i),
        possibilities: possibilityPlaces(possibilitiesOf(state.possibilities[i]), w),
      };
    });
    const clues = Array.from(state.clues, (clue, c) => ({ clue, c }))
      .filter(({ clue }) => clue > 0)
      .map(({ clue, c }) => ({
        ...cluePosition(c, w),
        clue,
        broken: !!mistakes?.clues.has(c),
      }));
    return { squares, clues };
  });

  /**
   * The tutorial's guidance: the square to outline (or the height to point
   * out), where to tap, and the clue or column the step talks about,
   * outlined too.
   */
  protected readonly hintView = computed(() => {
    const hint = this.hint();
    if (!hint) return null;
    const clue = hint.clue === undefined ? null : cluePosition(hint.clue, this.state().w);
    const column = hint.column ?? null;
    const atSquare = hint.square && {
      square: hint.square,
      pick: null,
      tap: { x: hint.square.x + 0.5, y: hint.square.y + 0.5 },
      clue,
      column,
    };
    const atPick = (pick: number, square: Point | null) => {
      const slot = this.palette().slots[pick - 1];
      // The palette is laid out from the clues' corner, one square up and left of the grid's.
      const tap = { x: slot.x + slot.size / 2 - 1, y: slot.y + slot.size / 2 - 1 };
      return { square, pick, tap, clue, column };
    };
    if (this.numberFirst()) {
      if (hint.pick !== undefined && hint.pick !== this.height()) return atPick(hint.pick, null);
      return atSquare ?? null;
    }
    // Square first: the square, then (once it is chosen) the height.
    const chosen = this.selected();
    const onIt = !!chosen && chosen.x === hint.square?.x && chosen.y === hint.square?.y;
    if (onIt && hint.pick !== undefined) return atPick(hint.pick, hint.square);
    return atSquare ?? null;
  });

  /** A tutorial note about the hinted square, e.g. "Seen: 3". */
  protected readonly noteLabel = computed(() => {
    const hint = this.hint();
    if (!hint?.note || !hint.square) return null;
    const { x, y } = hint.square;
    return placeLabel(hint.note, { x, y, w: 1, h: 1 }, this.state());
  });

  protected onPointerDown(event: PointerEvent): void {
    this.pointer.down(
      event,
      (at) => new TowersTouch(this.state(), at, { picked: this.height(), mode: this.mode() }),
    );
  }

  protected onPointerMove(event: PointerEvent): void {
    this.pointer.move(event);
  }

  protected onPointerUp(event: PointerEvent): void {
    const touch = this.pointer.up(event);
    if (!touch) return;
    if (this.numberFirst()) {
      const move = touch.finish();
      if (move) this.move.emit(move);
      return;
    }
    const square = touch.chosen();
    const chosen = this.selected();
    const again = !!square && !!chosen && square.x === chosen.x && square.y === chosen.y;
    this.selected.set(again ? null : square);
  }

  /** Square first: a height pressed in the palette goes into the chosen square. */
  protected enter(value: number): void {
    const at = this.selected();
    if (this.numberFirst() || !at) return;
    const move = entryMove(this.state(), at, value, this.mode());
    if (move) this.move.emit(move);
  }

  protected cancelTouch(): void {
    this.pointer.cancel();
  }
}
