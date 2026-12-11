import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { BoardFinger } from '@studio/container/board-finger';
import { placeLabel } from '@studio/container/board-label';
import { BoardLabelView } from '@studio/container/board-label-view';
import { BoardPalette, paletteLayout } from '@studio/container/board-palette';
import { BoardPointer } from '@studio/container/board-pointer';
import { cluePosition } from '../description';
import { TowersTouch, pickable } from '../input';
import { TowersMove } from '../moves';
import { TowersState, findMistakes } from '../state';
import { TowersHint } from '../tutorial';

/**
 * Board for Towers, drawn as SVG in square units: the grid from (0, 0) to
 * (w, w), its clues one square outside it all round, and the palette of
 * heights under the bottom clues. Emits moves; never changes state itself.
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
  /** Thinking mode: taps pencil in small marks. */
  readonly thinking = input(false);
  /** Show mistakes: repeated heights, and clues already broken, in red. */
  readonly showMistakes = input(false);
  /** The height a tap gives, picked in the palette under the grid. */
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

  /** The board with its clues all round, which the palette goes under. */
  protected readonly framed = computed(() => ({ w: this.state().w + 2, h: this.state().w + 2 }));
  protected readonly pickable = computed(() => pickable(this.state().w));
  private readonly palette = computed(() => paletteLayout(this.framed(), this.pickable().length));

  protected readonly viewBox = computed(() => {
    const { w } = this.framed();
    return `-1.1 -1.1 ${w + 0.2} ${w + this.palette().height + 0.2}`;
  });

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
    const squares = Array.from(state.cells, (height, i) => ({
      x: i % w,
      y: Math.floor(i / w),
      height,
      given: state.givens[i] > 0,
      repeated: !!mistakes?.repeated.has(i),
      marks: height ? [] : marksOf(state.marks[i], w),
    }));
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
    if (hint.pick !== undefined && hint.pick !== this.height()) {
      const slot = this.palette().slots[hint.pick - 1];
      // The palette is laid out from the clues' corner, one square up and left of the grid's.
      const tap = { x: slot.x + slot.size / 2 - 1, y: slot.y + slot.size / 2 - 1 };
      return { square: null, pick: hint.pick, tap, clue, column };
    }
    if (!hint.square) return null;
    const tap = { x: hint.square.x + 0.5, y: hint.square.y + 0.5 };
    return { square: hint.square, pick: null, tap, clue, column };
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
      (at) =>
        new TowersTouch(this.state(), at, { picked: this.height(), thinking: this.thinking() }),
    );
  }

  protected onPointerMove(event: PointerEvent): void {
    this.pointer.move(event);
  }

  protected onPointerUp(event: PointerEvent): void {
    const move = this.pointer.up(event)?.finish();
    if (move) this.move.emit(move);
  }

  protected cancelTouch(): void {
    this.pointer.cancel();
  }
}

/**
 * A square's pencil marks, in order, three to a row: each row centred across
 * the square and the rows centred down it, so a lone mark sits in the middle
 * (positions in the square, 0 to 1).
 */
function marksOf(bits: number, w: number): { n: number; x: number; y: number }[] {
  const numbers: number[] = [];
  for (let n = 1; n <= w; n++) if (bits & (1 << n)) numbers.push(n);
  const rows = Math.ceil(numbers.length / 3);
  return numbers.map((n, i) => {
    const row = Math.floor(i / 3);
    const inRow = Math.min(3, numbers.length - row * 3);
    return { n, x: 0.5 + ((i % 3) - (inRow - 1) / 2) * 0.3, y: 0.5 + (row - (rows - 1) / 2) * 0.3 };
  });
}
