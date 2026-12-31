import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cssPath = path.resolve(__dirname, 'responsive-system.css');

test('responsive-system.css defines centralized tokens, clamp typography, breakpoints, and overflow guards', () => {
  const css = fs.readFileSync(cssPath, 'utf8');

  // Fluid spacing and typography tokens
  assert.equal(css.includes('--ns-gutter: clamp('), true);
  assert.equal(css.includes('--ns-card-pad: clamp('), true);
  assert.equal(css.includes('--ns-font-hero: clamp('), true);
  assert.equal(css.includes('--ns-font-xl: clamp('), true);
  assert.equal(css.includes('--ns-font-base: clamp('), true);

  // All 5 canonical breakpoints
  assert.equal(css.includes('@media (min-width: 1440px)'), true);
  assert.equal(css.includes('@media (min-width: 1200px) and (max-width: 1439px)'), true);
  assert.equal(css.includes('@media (min-width: 1024px) and (max-width: 1199px)'), true);
  assert.equal(css.includes('@media (min-width: 768px) and (max-width: 1023px)'), true);
  assert.equal(css.includes('@media (max-width: 767px)'), true);

  // Overflow prevention & responsive containers
  assert.equal(css.includes('min-width: 0;'), true);
  assert.equal(css.includes('minmax(min(100%,'), true);
  assert.equal(css.includes('overflow-x: auto;'), true);
  assert.equal(css.includes('overflow-wrap: anywhere;'), true);
  assert.equal(css.includes('max-height: calc(100dvh - 32px);'), true);
  assert.equal(css.includes('prefers-reduced-motion: reduce'), true);

  // Guru AI mobile drawer override (preserves desktop min(50vw, 760px) theme)
  assert.equal(css.includes('.ai-assistant-drawer'), true);
  assert.equal(css.includes('width: 100vw;'), true);

  // Wired into both root and Officer/Admin/Collector portal entries
  const mainSrc = fs.readFileSync(path.resolve(__dirname, '../main.jsx'), 'utf8');
  const officerSrc = fs.readFileSync(path.resolve(__dirname, '../features/officer/OfficerApp.jsx'), 'utf8');
  assert.equal(mainSrc.includes("./styles/responsive-system.css"), true);
  assert.equal(officerSrc.includes("../../styles/responsive-system.css"), true);
});
