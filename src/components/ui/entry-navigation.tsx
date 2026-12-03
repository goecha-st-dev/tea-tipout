import { useEffect, useState, type RefObject } from 'react';
import { ChevronUp, ChevronDown, Keyboard } from 'lucide-react';
import { adjacentField, isEntryControl, type EntryControl } from '@/lib/field-navigation';
import './entry-navigation.css';

export function EntryNavigation({ root }: { root: RefObject<HTMLElement | null> }) {
  const [active, setActive] = useState<EntryControl | null>(null);
  const [position, setPosition] = useState(0);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const scope = root.current;
    if (!scope) return;
    const sync = () => {
      const node = document.activeElement;
      setActive(isEntryControl(node) && scope.contains(node) ? node : null);
    };
    const handleEnter = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.key !== 'Enter' ||
          event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
          !isEntryControl(event.target) || !(event.target instanceof HTMLInputElement)) return;
      if (['date', 'time', 'month', 'week', 'datetime-local'].includes(event.target.type)) return;
      event.preventDefault();
      const next = adjacentField(scope, event.target, 1);
      if (next) next.focus(); else event.target.blur();
    };
    const handleViewport = () => {
      const viewport = window.visualViewport;
      setPosition(viewport ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0);
    };
    const observer = new MutationObserver(() => {
      sync();
      setRevision(value => value + 1);
    });
    observer.observe(scope, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['disabled', 'hidden', 'open', 'data-mobile-active', 'data-mobile-open', 'data-expanded'] });
    scope.addEventListener('focusin', sync);
    document.addEventListener('focusin', sync);
    document.addEventListener('focusout', sync);
    scope.addEventListener('keydown', handleEnter);
    window.visualViewport?.addEventListener('resize', handleViewport);
    window.visualViewport?.addEventListener('scroll', handleViewport);
    handleViewport(); sync();
    return () => {
      observer.disconnect();
      scope.removeEventListener('focusin', sync);
      document.removeEventListener('focusin', sync);
      document.removeEventListener('focusout', sync);
      scope.removeEventListener('keydown', handleEnter);
      window.visualViewport?.removeEventListener('resize', handleViewport);
      window.visualViewport?.removeEventListener('scroll', handleViewport);
    };
  }, [root]);
  // Re-evaluate when conditional controls appear or disappear.
  void revision;
  const scope = root.current;
  if (!scope || !active || !active.isConnected) return null;
  const previous = adjacentField(scope, active, -1);
  const next = adjacentField(scope, active, 1);
  return <div className="entry-navigation no-print" style={{ bottom: position }}
    role="group" aria-label="Keyboard field navigation">
    <button type="button" disabled={!previous} onPointerDown={event => event.preventDefault()} onClick={() => previous?.focus()} aria-label="Previous field"><ChevronUp size={20} aria-hidden="true" /><span>Previous</span></button>
    <button type="button" disabled={!next} onPointerDown={event => event.preventDefault()} onClick={() => next?.focus()} aria-label="Next field"><ChevronDown size={20} aria-hidden="true" /><span>Next</span></button>
    <button type="button" onPointerDown={event => event.preventDefault()} onClick={() => active.blur()} aria-label="Dismiss keyboard"><Keyboard size={19} aria-hidden="true" /><span>Done</span></button>
  </div>;
}
