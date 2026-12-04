import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keyboardObscuresViewport } from '../src/lib/keyboard-viewport.ts';
test('keyboard contraction hides the dock and dismissal restores it even if input remains focused', () => {
  assert.equal(keyboardObscuresViewport(780, 480, 1, true, false), true);
  assert.equal(keyboardObscuresViewport(780, 480, 1, false, true), true);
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
  assert.ok(hook.includes("viewport?.addEventListener('resize', update)"));
  assert.ok(hook.includes("viewport?.removeEventListener('resize', update)"));
  assert.ok(theme.includes('.tabs[data-keyboard-open="true"] { visibility: hidden; pointer-events: none; }'));
});
