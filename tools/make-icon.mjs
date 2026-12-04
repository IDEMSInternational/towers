// Draws Towers' app icon: the top-left corner of a board, with its clues
// above and to the left and a 2×2 block of heights (2 and 3 given, two 4s
// the player's), a correct corner of a 4×4 puzzle: both clues of 1 have
// the 4 next to them. In the game's own colours.
//
// Usage: node tools/make-icon.mjs   (then: npm run app-images)
import { resolve } from 'node:path';
import { makeAppIcon } from '../games-common-core/tools/make-app-icon.mjs';

// Colours from theme.scss and towers-board.scss.
const BOARD = '#fffdf8';
const GRID = '#d9d3c5';
const INK = '#22252b';
const MUTED = '#6b6f78';
const ACCENT = '#2a7f86';
const FONT = `font-family="system-ui, 'Segoe UI', Roboto, sans-serif" text-anchor="middle" dominant-baseline="middle"`;

/** A number centred in its square, as on the board. */
function text(x, y, n, fill, size, weight) {
  return `<text x="${x}" y="${y}" ${FONT} font-size="${size}" font-weight="${weight}" fill="${fill}">${n}</text>`;
}

/** The icon in board units, centred on the 2×2 block's top-left square's corner area. */
function svg(zoomOut) {
  const half = 1.45 * zoomOut;
  const [cx, cy] = [0.5, 0.5];
  const lines = [];
  for (let i = 0; i <= 5; i++) {
    lines.push(`<line x1="${i}" y1="0" x2="${i}" y2="5"/>`, `<line x1="0" y1="${i}" x2="5" y2="${i}"/>`);
  }
  const clue = (x, y, n) => text(x, y, n, MUTED, 0.5, 700);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx - half} ${cy - half} ${2 * half} ${2 * half}">
  <rect x="-5" y="-5" width="11" height="11" fill="${BOARD}"/>
  <g stroke="${GRID}" stroke-width="0.025">${lines.join('')}</g>
  ${clue(0.5, -0.46, 3)}${clue(1.5, -0.46, 1)}${clue(-0.46, 0.54, 2)}${clue(-0.46, 1.54, 1)}
  ${text(0.5, 0.54, 2, INK, 0.62, 800)}${text(1.5, 0.54, 4, ACCENT, 0.62, 600)}
  ${text(0.5, 1.54, 4, ACCENT, 0.62, 600)}${text(1.5, 1.54, 3, INK, 0.62, 800)}
</svg>`;
}

makeAppIcon(resolve(import.meta.dirname, '..'), svg, BOARD);
