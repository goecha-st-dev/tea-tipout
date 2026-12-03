import { ArrowRight, ChevronDown, ReceiptText, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { SectionCard } from '@/components/ui/section-card';
import { REPORT_FIELDS } from '@/config/ui';
import { cents, usd } from '@/lib/money';
import { CocktailExclusions } from './CocktailExclusions';
import { ServerTipCalculator } from './ServerTipCalculator';

interface ServerReportCardProps {
  server: ServerReport;
  index: number;
  drinks: DrinkPreset[];
  canRemove: boolean;
  expanded: boolean;
  onToggle: () => void;
  onNext?: () => void;
  splitByHours: boolean;
  runnerRate: string;
  bartenderRate: string;
  onRemove: () => void;
  onFieldChange: (field: ServerFieldKey, value: string) => void;
  onClearSavedExclusions: () => void;
  onExcludedChange: (
    drinkId: string,
    value: string,
    field: 'excludedSales' | 'excludedQuantities'
  ) => void;
}

const previewMoney = (value: string): string => {
  if (!value.trim()) return '—';
  try {
    return usd(cents(value));
  } catch {
    return 'Check entry';
  }
};

export const ServerReportCard = ({
  server,
  index,
  drinks,
  canRemove,
  expanded,
  onToggle,
  onNext,
  splitByHours,
  runnerRate,
  bartenderRate,
  onRemove,
  onFieldChange,
  onClearSavedExclusions,
  onExcludedChange,
}: ServerReportCardProps) => {
  const contentId = useId();

  return (
    <SectionCard
      title={server.name.trim() || `Server ${index + 1} report`}
      description="Enter figures from this server's POS report."
      icon={ReceiptText}
      action={
        <div className="server-card-actions">
          <Button
            variant="outline"
            className="server-card-toggle"
            aria-expanded={expanded}
            aria-controls={contentId}
            aria-label={`${expanded ? 'Close' : 'Edit'} ${server.name.trim() || `Server ${index + 1}`} report`}
            onClick={onToggle}
          >
            {expanded ? 'Close' : 'Edit'}
            <ChevronDown
              className={expanded ? 'server-chevron expanded' : 'server-chevron'}
              size={16}
              aria-hidden="true"
            />
          </Button>
          <Button
            variant="ghost"
            aria-label={`Remove ${server.name || `Server ${index + 1}`}`}
            disabled={!canRemove}
            onClick={onRemove}
          >
            <Trash2 size={17} aria-hidden="true" />
          </Button>
        </div>
      }
    >
      <div className="server-card-glance" aria-label="Reported totals">
        <div>
          <span>Card tips</span>
          <strong>{previewMoney(server.reportedTips)}</strong>
        </div>
        <div>
          <span>Net sales</span>
          <strong>{previewMoney(server.netSales)}</strong>
        </div>
      </div>
      <div id={contentId} className="server-card-body" data-mobile-open={expanded}>
        <Form className="form-grid" aria-label={`Server ${index + 1} POS report`}>
          {REPORT_FIELDS
            .filter(({ key }) => key !== 'hours' || splitByHours)
            .map(({ key, label, ...fieldProps }) => (
              <Field
                key={key}
                label={label}
                value={server[key]}
                {...fieldProps}
                onChange={event => onFieldChange(key, event.target.value)}
              />
            ))}
        </Form>
        <CocktailExclusions
          server={server}
          drinks={drinks}
          serverIndex={index}
          onEdit={onExcludedChange}
          onClearSavedExclusions={onClearSavedExclusions}
        />
        <ServerTipCalculator
          server={server}
          drinks={drinks}
          runnerRate={runnerRate}
          bartenderRate={bartenderRate}
        />
        {onNext && (
          <Button className="server-next-button" onClick={onNext}>
            Next server <ArrowRight size={16} aria-hidden="true" />
          </Button>
        )}
      </div>
    </SectionCard>
  );
};
