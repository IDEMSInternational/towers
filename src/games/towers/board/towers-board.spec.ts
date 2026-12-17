import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TowersMode } from '../input';
import { TowersMove, applyMove } from '../moves';
import { TowersState } from '../state';
import { TowersHint } from '../tutorial';
import { TowersBoard } from './towers-board';

/** A 4×4 board, all clues empty, with a given 1 in the top-left corner and a 2 next to it. */
function startState(): TowersState {
  const givens = new Uint8Array(16);
  givens[0] = 1;
  const cells = givens.slice();
  cells[1] = 2;
  return {
    w: 4,
    h: 4,
    clues: new Int32Array(16),
    givens,
    cells,
    tentative: new Uint8Array(16),
    possibilities: new Uint16Array(16),
    completed: false,
    cheated: false,
  };
}

@Component({
  imports: [TowersBoard],
  template: `
    <towers-board
      [state]="state()"
      [mode]="mode()"
      [numberFirst]="numberFirst()"
      [hint]="hint()"
      [(height)]="height"
      (move)="played($event)"
    />
  `,
})
class BoardHost {
  readonly state = signal(startState());
  readonly mode = signal<TowersMode>('height');
  readonly numberFirst = signal(false);
  readonly hint = signal<TowersHint | null>(null);
  readonly height = signal(1);
  readonly moves: TowersMove[] = [];

  played(move: TowersMove): void {
    this.moves.push(move);
    this.state.set(applyMove(this.state(), move) ?? this.state());
  }
}

/** The board: choosing a square, then a height, or (number first) the other way round. */
describe('TowersBoard', () => {
  let fixture: ComponentFixture<BoardHost>;
  const host = () => fixture.componentInstance;
  const element = () => fixture.nativeElement as HTMLElement;
  const svg = () => element().querySelector('svg.board-svg') as SVGSVGElement;

  /** Taps the square at (x, y): with no screen matrix, screen positions are board positions. */
  const tap = async (x: number, y: number) => {
    for (const type of ['pointerdown', 'pointerup']) {
      svg().dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientX: x + 0.5, clientY: y + 0.5, button: 0 }),
      );
    }
    await fixture.whenStable();
  };
  const press = async (height: number) => {
    const choice = element().querySelectorAll('.board-palette .choice')[height - 1];
    choice.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
  };
  const selected = () => {
    const rect = element().querySelector('.board-selected');
    return rect && [Number(rect.getAttribute('x')) - 0.06, Number(rect.getAttribute('y')) - 0.06];
  };
  const marked = () =>
    Array.from(element().querySelectorAll('.board-palette .choice'))
      .map((c, i) => (c.classList.contains('picked') ? i + 1 : 0))
      .filter((n) => n);

  beforeEach(async () => {
    fixture = TestBed.createComponent(BoardHost);
    await fixture.whenStable();
    Object.assign(svg(), { getScreenCTM: () => null, setPointerCapture: () => {} });
  });

  it('chooses a square, then the palette enters heights into it', async () => {
    expect(selected()).toBeNull();
    expect(marked()).toEqual([]); // nothing chosen yet

    await tap(2, 1);
    expect(selected()).toEqual([2, 1]);
    expect(host().moves).toEqual([]); // choosing isn't a move
    await press(3);
    expect(host().moves).toEqual([{ kind: 'set', at: { x: 2, y: 1 }, value: 3 }]);
    expect(selected()).toEqual([2, 1]);
    expect(marked()).toEqual([3]); // the square's height
    await press(3); // the same height again empties it
    expect(host().state().cells[1 * 4 + 2]).toBe(0);
    expect(selected()).toEqual([2, 1]); // still chosen
  });

  it('lets the square go when tapped again or off the grid, and never chooses a given one', async () => {
    await tap(2, 1);
    await tap(2, 1);
    expect(selected()).toBeNull();
    await tap(3, 3);
    await tap(-1, 2); // on a clue
    expect(selected()).toBeNull();
    await tap(0, 0); // given
    expect(selected()).toBeNull();
    await press(2);
    expect(host().moves).toEqual([]);
  });

  it('shows and toggles the possibilities of the chosen square', async () => {
    host().mode.set('possibilities');
    await tap(3, 2);
    await press(4);
    await press(1);
    expect(marked()).toEqual([1, 4]);
    await press(4);
    expect(marked()).toEqual([1]);
    expect(host().moves.map((m) => m.kind)).toEqual(['possibility', 'possibility', 'possibility']);
  });

  it('enters a hypothesis height while thinking', async () => {
    host().mode.set('thinking');
    await tap(3, 2);
    await press(2);
    expect(host().moves).toEqual([{ kind: 'set', at: { x: 3, y: 2 }, value: 2, tentative: true }]);
    expect(element().querySelector('.board-hypothesis')?.textContent?.trim()).toBe('2');
  });

  it('lets the chosen square go for a new puzzle', async () => {
    await tap(2, 1);
    host().state.set(startState()); // a new puzzle (its own givens)
    await fixture.whenStable();
    expect(selected()).toBeNull();
  });

  it('number first: picks a height, then taps give it, without choosing squares', async () => {
    host().numberFirst.set(true);
    await fixture.whenStable();
    await press(3);
    expect(host().height()).toBe(3);
    expect(marked()).toEqual([3]);
    await tap(2, 1);
    expect(selected()).toBeNull();
    expect(host().moves).toEqual([{ kind: 'set', at: { x: 2, y: 1 }, value: 3 }]);
  });

  it('points the tutorial at the square, then at the height once the square is chosen', async () => {
    const finger = () => {
      const circle = element().querySelector('circle.board-finger')!;
      return [Number(circle.getAttribute('cx')), Number(circle.getAttribute('cy'))];
    };
    host().hint.set({ square: { x: 2, y: 3 }, pick: 4 });
    await fixture.whenStable();
    expect(finger()).toEqual([2.5, 3.5]);
    await tap(2, 3);
    expect(finger()[1]).toBeGreaterThan(4); // under the grid, in the palette
    await press(4);
    expect(host().moves).toEqual([{ kind: 'set', at: { x: 2, y: 3 }, value: 4 }]);
  });
});
