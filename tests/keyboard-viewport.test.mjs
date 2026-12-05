import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { focusedFieldScrollDelta, keyboardObscuresViewport } from '../src/lib/keyboard-viewport.ts';
test('keyboard contraction hides the dock and blur or dismissal restores it', () => {
  assert.equal(keyboardObscuresViewport(780, 480, 1, true, false), true);
  assert.equal(keyboardObscuresViewport(780, 480, 1, false, true), false);
  assert.equal(keyboardObscuresViewport(780, 780, 1, true, true), false);
  assert.equal(keyboardObscuresViewport(780, 720, 1, true, false), false);
  assert.equal(keyboardObscuresViewport(780, 480, 1.5, true, false), false);
  assert.equal(keyboardObscuresViewport(780, 480, 1, false, false), false);
});
test('workflow dock uses the shared keyboard viewport hook and is hidden only in mobile theme', () => {
  const read = path => readFileSync(new URL('../'+path, import.meta.url),'utf8');
  const tabs = read('src/components/WorkflowTabs.tsx');
  const hook = read('src/hooks/useKeyboardViewport.ts');
  const theme = read('src/styles/desert-glass.css');
  assert.ok(tabs.includes('data-keyboard-open={keyboardOpen}'));
  assert.ok(hook.includes("viewport?.addEventListener('resize', onResize)"));
  assert.ok(hook.includes("viewport?.removeEventListener('resize', onResize)"));
  assert.ok(theme.includes('.tabs[data-keyboard-open="true"] { visibility: hidden; pointer-events: none; }'));
});

test('numeric entry scrolls only enough to expose the active input', () => {
  assert.equal(focusedFieldScrollDelta(180, 230, 100, 300), 0);
  assert.equal(focusedFieldScrollDelta(380, 430, 100, 300), 46);
  assert.equal(focusedFieldScrollDelta(90, 130, 100, 300), -26);
  assert.equal(focusedFieldScrollDelta(100, 120, 0, 20), 0);
});
test('mobile workflow navigation is anchored to the screen bottom, not offset as a floating dock', () => {
  const theme = readFileSync(new URL('../src/styles/desert-glass.css', import.meta.url), 'utf8');
  assert.match(theme, /\.tabs \{ position: fixed; z-index: 100; left: 0; right: 0;\s*bottom: 0;/);
  assert.match(theme, /calc\(6px \+ env\(safe-area-inset-bottom\)\)/);
});
