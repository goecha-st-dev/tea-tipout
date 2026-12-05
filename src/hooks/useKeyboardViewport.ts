import { useEffect, useState } from 'react';
import { focusedFieldScrollDelta, keyboardObscuresViewport } from '@/lib/keyboard-viewport';

const isKeyboardField = (element: Element | null): boolean => {
  if (element instanceof HTMLTextAreaElement) return !element.readOnly && !element.disabled;
  if (element instanceof HTMLInputElement) {
    return !element.readOnly && !element.disabled && element.inputMode !== 'none' &&
      ['text', 'number', 'email', 'search', 'tel', 'url', 'password'].includes(element.type);
  }
  return element instanceof HTMLElement && element.isContentEditable;
};

/** Follow the visual viewport rather than repositioning the fixed dock above iOS keyboards. */
export function useKeyboardViewport(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    const mobile = window.matchMedia('(max-width: 640px)');
    let width = window.innerWidth;
    let baseline = Math.max(window.innerHeight, viewport?.height ?? 0);
    let wasOpen = false;
    let frame = 0;
    let fieldFrame = 0;
    const revealNumericField = () => {
      cancelAnimationFrame(fieldFrame);
      fieldFrame = requestAnimationFrame(() => {
        const input = document.activeElement;
        if (!viewport || !mobile.matches || Math.abs(viewport.scale - 1) >= .05 ||
            !keyboardObscuresViewport(Math.max(baseline, window.innerHeight), viewport.height, viewport.scale, true, false) ||
            !(input instanceof HTMLInputElement) || !input.matches('main [data-entry-field]') ||
            !['numeric', 'decimal'].includes(input.inputMode) || !input.getClientRects().length ||
            input.disabled || input.readOnly) return;
        const rect = input.getBoundingClientRect();
        const delta = focusedFieldScrollDelta(rect.top, rect.bottom, viewport.offsetTop, viewport.height);
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
      });
    };
    const update = () => {
      const editing = isKeyboardField(document.activeElement) && document.hasFocus() &&
        !!document.activeElement?.getClientRects().length;
      const height = viewport?.height ?? window.innerHeight;
      const scale = viewport?.scale ?? 1;
      if (width !== window.innerWidth) {
        width = window.innerWidth;
        baseline = Math.max(window.innerHeight, height);
        wasOpen = false;
      }
      if (!editing && !wasOpen && Math.abs(scale - 1) < .05) baseline = Math.max(window.innerHeight, height);
      const next = mobile.matches && (viewport
        ? keyboardObscuresViewport(Math.max(baseline, window.innerHeight), height, scale, editing, wasOpen)
        : editing);
      if (next !== wasOpen) { wasOpen = next; setOpen(next); }
    };
    const onResize = () => { update(); revealNumericField(); };
    const afterFocus = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(onResize);
    };
    viewport?.addEventListener('resize', onResize);
    document.addEventListener('input', revealNumericField);
    viewport?.addEventListener('scroll', update);
    window.addEventListener('pageshow', update);
    window.addEventListener('blur', afterFocus);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('resize', update);
    document.addEventListener('focusin', afterFocus);
    document.addEventListener('focusout', afterFocus);
    update();
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(fieldFrame);
      viewport?.removeEventListener('resize', onResize);
      document.removeEventListener('input', revealNumericField);
      viewport?.removeEventListener('scroll', update);
      window.removeEventListener('pageshow', update);
      window.removeEventListener('blur', afterFocus);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('resize', update);
      document.removeEventListener('focusin', afterFocus);
      document.removeEventListener('focusout', afterFocus);
    };
  }, []);
  return open;
}
