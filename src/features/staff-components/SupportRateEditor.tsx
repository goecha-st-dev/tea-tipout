import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { roleName } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { formattedRate, supportRateBasisPoints } from '@/lib/support-rates';

interface SupportRateEditorProps {
  role: Role;
  percentage: string;
  defaultPercentage: string;
  hasOverride: boolean;
  baseCents?: number;
  baseLabel?: string;
  compact?: boolean;
  liveRate?: boolean;
  onPercentageChange: (percentage: string) => void;
  onApplyPercentage?: (percentage: string) => void;
  onResetPercentage: () => void;
}

/** Single validated rate editor shared by Support and Settings. */
export const SupportRateEditor = ({
  role, percentage, defaultPercentage, hasOverride,
  baseCents, baseLabel, compact = false, liveRate = false, onPercentageChange, onApplyPercentage, onResetPercentage,
}: SupportRateEditorProps) => {
  let invalid = false;
  try {
    supportRateBasisPoints(percentage);
  } catch {
    invalid = true;
  }

  return (
    <Form className={compact ? 'support-rate-settings support-rate-settings--compact' : 'support-rate-settings'}
      aria-label={`${roleName[role]} tipout percentage`}>
      <Field
        label={`${roleName[role]} ${liveRate ? "tipout rate" : "configured rate"}`}
        adornment="%"
        inputMode="decimal"
        value={percentage}
        placeholder={defaultPercentage}
        hint={`Default: ${formattedRate(defaultPercentage)}${role === 'busser' ? ' (number of bussers + 1%)' : ''}.${liveRate ? ' Apply to calculate payouts.' : ''}`}
        onFocus={event => event.currentTarget.select()}
        onChange={event => onPercentageChange(event.target.value)}
        onBlur={event => {
          if (!onApplyPercentage && !event.target.value.trim()) onResetPercentage();
        }}
        aria-invalid={invalid}
      />
      {baseCents !== undefined && baseLabel && (
        <div className="support-rate-context">
          <span>{baseLabel}</span>
          <strong>{usd(baseCents)}</strong>
          {role === 'runner' && <small>Plus $0.30 per signature tea item (unchanged)</small>}
          <small>Current percentage: {formattedRate(percentage)}</small>
        </div>
      )}
      <div className="support-rate-actions">
        {onApplyPercentage && (
          <Button size="sm" disabled={invalid} onClick={() => onApplyPercentage(percentage)}>
            Apply percentage
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onResetPercentage} disabled={!hasOverride}>
          Reset to default
        </Button>
      </div>
    </Form>
  );
};
