import { ArrowRight, ChevronDown, ReceiptText, RotateCcw, Trash2 } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { SectionCard } from '@/components/ui/section-card';
import { cents, usd } from '@/lib/money';
import { CocktailExclusions } from './CocktailExclusions';
import { ServerTipCalculator } from './ServerTipCalculator';
import { ServerReportFields } from './ServerReportFields';

interface ServerReportCardProps {
  server: ServerReport;
  index: number;
  drinks: DrinkPreset[];
  expanded: boolean;
  onToggle: () => void;
  onNext?: () => void;
  splitByHours: boolean;
  runnerAbsent?: boolean;
  bartenderAbsent?: boolean;
  runnerRate: string;
  includeCaviar?: boolean;
  bartenderRate: string;
  onRemove: () => void;
  onClearReport: () => void;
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
  expanded,
  onToggle,
  onNext,
  splitByHours,
  runnerRate,
  includeCaviar,
  bartenderRate,
  runnerAbsent,
  bartenderAbsent,
  onRemove,
  onClearReport,
  onFieldChange,
  onClearSavedExclusions,
  onExcludedChange,
}: ServerReportCardProps) => {
  const contentId = useId();

  return (
    <SectionCard
      title={server.name.trim() || `Server ${index + 1}`}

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
        <ServerReportFields
          server={server}
          index={index}
          splitByHours={splitByHours}
          onFieldChange={onFieldChange}
        />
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
          runnerAbsent={runnerAbsent}
          bartenderAbsent={bartenderAbsent}
          runnerRate={runnerRate}
          includeCaviar={includeCaviar}
          bartenderRate={bartenderRate}
        />
        <Button variant="outline" size="sm" className="no-print" onClick={onClearReport}>
          <RotateCcw size={16} aria-hidden="true" /> Clear report
        </Button>
        {onNext && (
          <Button className="server-next-button" onClick={onNext}>
            Next server <ArrowRight size={16} aria-hidden="true" />
          </Button>
        )}
      </div>
    </SectionCard>
  );
};
