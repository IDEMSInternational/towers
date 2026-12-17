import { TestBed } from '@angular/core/testing';
import { App } from './app';

/**
 * Towers in the shared app. The shared screens' own tests are in
 * games-common-core, beside the code in src/container, and run with these.
 */
describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    history.replaceState(null, ''); // the home page
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  /** The app in free play, past the first-launch tutorial. */
  async function freePlay() {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance as unknown as {
      screens: {
        endTutorial(): void;
        openFreePlay(): void;
        play(): {
          move(m: unknown): void;
          state(): { w: number; givens: Uint8Array };
        };
      };
    };
    app.screens.endTutorial();
    app.screens.openFreePlay();
    await fixture.whenStable();
    return { fixture, app, element: fixture.nativeElement as HTMLElement };
  }

  it('renders a Towers board, with its clues, inside the puzzle shell', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Towers');
    expect(element.querySelector('towers-board svg')).toBeTruthy();
    expect(element.querySelectorAll('towers-board .clue').length).toBeGreaterThan(0);
    expect(element.querySelector('puzzle-splash img')?.getAttribute('src')).toBe(
      'studio/idems-games-logo.jpg',
    );
  });

  it('has Possibilities and Thinking switches, a hypothesis kept or discarded', async () => {
    const { fixture, app, element } = await freePlay();
    const buttons = () =>
      Array.from(element.querySelectorAll('puzzle-thinking button')).map((b) =>
        b.textContent?.trim(),
      );
    const texts = (selector: string) =>
      Array.from(element.querySelectorAll(`towers-board ${selector}`)).map((t) =>
        t.textContent?.trim(),
      );
    const toggle = async (name: string) => {
      (element.querySelector(`puzzle-switch.${name} input`) as HTMLInputElement).click();
      await fixture.whenStable();
    };
    const state = app.screens.play()!.state();
    const free = state.givens.indexOf(0);
    const at = { x: free % state.w, y: Math.floor(free / state.w) };

    expect(buttons()).toEqual([]); // Keep and Discard appear only while thinking
    await toggle('possibilities');
    app.screens.play()!.move({ kind: 'possibility', at, value: 3 });
    app.screens.play()!.move({ kind: 'possibility', at, value: 1 });
    await fixture.whenStable();
    expect(texts('.board-possibility')).toEqual(['1', '3']);

    await toggle('thinking');
    expect(buttons()).toEqual(['Keep', 'Discard']);
    app.screens.play()!.move({ kind: 'set', at, value: 2, tentative: true });
    await fixture.whenStable();
    expect(texts('.board-hypothesis')).toEqual(['2']);
    expect(texts('.board-possibility')).toEqual(['1', '3']); // still there

    (element.querySelectorAll('puzzle-thinking button')[1] as HTMLButtonElement).click(); // Discard
    await fixture.whenStable();
    expect(texts('.board-hypothesis')).toEqual([]);
    expect(texts('.board-possibility')).toEqual(['1', '3']);

    app.screens.play()!.move({ kind: 'set', at, value: 2, tentative: true });
    await fixture.whenStable();
    (element.querySelectorAll('puzzle-thinking button')[0] as HTMLButtonElement).click(); // Keep
    await fixture.whenStable();
    expect(texts('.board-hypothesis')).toEqual([]);
    expect(texts('.board-possibility')).toEqual([]); // a height replaces them
  });

  it('has a palette of heights under the board, for the square chosen first', async () => {
    const { app, element } = await freePlay();
    const w = app.screens.play()!.state().w;
    const choices = () =>
      Array.from(element.querySelectorAll('towers-board .board-palette .choice'));
    expect(choices().map((c) => c.getAttribute('aria-label'))).toEqual(
      Array.from({ length: w }, (_, i) => `Height ${i + 1}`),
    );
    expect(choices().map((c) => c.getAttribute('role'))).toEqual(Array(w).fill('button'));
    // The switches under the board, in order (Show mistakes is the shared one).
    expect(
      Array.from(element.querySelectorAll('puzzle-switch'), (s) => s.textContent?.trim()),
    ).toEqual(['Possibilities', 'Thinking', 'Number first', 'Show mistakes']);
  });

  it('plays number first when the switch is on, the switch and picked height remembered', async () => {
    const { fixture, element } = await freePlay();
    const choices = () =>
      Array.from(element.querySelectorAll('towers-board .board-palette .choice'));
    (element.querySelector('puzzle-switch.number-first input') as HTMLInputElement).click();
    await fixture.whenStable();
    expect(localStorage.getItem('towers.numberFirst')).toBe('1');
    expect(choices()[0].getAttribute('aria-checked')).toBe('true');

    choices()[2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(choices()[2].getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('towers.height')).toBe('3');
  });
});
