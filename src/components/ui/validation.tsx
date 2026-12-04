import { createContext, useContext, useLayoutEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from './button';
import './validation.css';

export const ValidationContext = createContext<readonly ValidationIssue[]>([]);
export function useFieldValidation(id: string): string | undefined {
  return useContext(ValidationContext).filter(issue => issue.location?.fieldId === id).map(issue => issue.message).join(' ') || undefined;
}

export function ValidationList({ issues, onFix }: { issues: readonly ValidationIssue[]; onFix: (location: ValidationLocation) => void }) {
  return <div className="validation-list">{issues.map((issue,index) =>
    <div className="validation-item" key={index}>
      <div>{issue.location && <strong>{issue.location.label}</strong>}<span>{issue.message}</span></div>
      {issue.location && <Button size="sm" variant="outline" aria-label={'Fix ' + issue.location.label} onClick={() => onFix(issue.location!)}>Fix <ArrowRight size={16} aria-hidden="true" /></Button>}
    </div>)}</div>;
}

/** Reveal the panel first, then scroll after the state update commits. */
export function useValidationJump(request: ValidationLocation | null | undefined, tab: 'reports' | 'staff', reveal: (location: ValidationLocation) => void) {
  // The request object changes on each click. The latest reveal function is only
  // needed for that click, not on every input edit.
  useLayoutEffect(() => {
    if (!request || request.tab !== tab) return;
    reveal(request);
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(request.fieldId);
      if (!target) return;
      const node = target.closest('.field') ?? target;
      target.focus({ preventScroll:true });
      node.scrollIntoView({ block:'center', behavior:'auto' });
    });
    return () => cancelAnimationFrame(frame);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request,tab]);
}

export function LocationErrors({ id }: { id: string }) {
  const error = useFieldValidation(id);
  return error ? <p className="validation-field-error">{error}</p> : null;
}
