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
          state(): { w: number; givens: Uint8Array; marks: Uint16Array };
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

  it('has a Thinking switch whose pencil marks can be kept or discarded', async () => {
    const { fixture, app, element } = await freePlay();
    const buttons = () =>
      Array.from(element.querySelectorAll('.thinking button')).map((b) => b.textContent?.trim());

    expect(buttons()).toEqual([]); // Keep and Discard appear only while thinking
    (element.querySelector('.thinking input[role="switch"]') as HTMLInputElement).click();
    await fixture.whenStable();
    expect(buttons()).toEqual(['Keep', 'Discard']);

    const state = app.screens.play()!.state();
    const free = state.givens.indexOf(0);
    const at = { x: free % state.w, y: Math.floor(free / state.w) };
    app.screens.play()!.move({ kind: 'mark', at, value: 2 });
    app.screens.play()!.move({ kind: 'mark', at, value: 3 });
    await fixture.whenStable();
    expect(
      Array.from(element.querySelectorAll('towers-board .mark')).map((m) => m.textContent?.trim()),
    ).toEqual(['2', '3']);

    (element.querySelectorAll('.thinking button')[1] as HTMLButtonElement).click(); // Discard
    await fixture.whenStable();
    expect(element.querySelector('towers-board .mark')).toBeNull();
  });

  it('has a palette of heights under the board, the picked one remembered', async () => {
    const { fixture, app, element } = await freePlay();
    const w = app.screens.play()!.state().w;
    const choices = () =>
      Array.from(element.querySelectorAll('towers-board .board-palette .choice'));

    expect(choices().map((c) => c.getAttribute('aria-label'))).toEqual(
      Array.from({ length: w }, (_, i) => `Height ${i + 1}`),
    );
    expect(choices()[0].getAttribute('aria-checked')).toBe('true');

    choices()[2].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(choices()[2].getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('towers.height')).toBe('3');
  });
});
