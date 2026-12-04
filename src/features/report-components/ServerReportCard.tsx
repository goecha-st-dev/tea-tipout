import type { ReactNode } from 'react';
import { ArrowRight, ReceiptText, RotateCcw, Trash2 } from 'lucide-react';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { WorkspaceDisclosureToggle } from '@/components/ui/workspace-disclosure';
import { SectionCard } from '@/components/ui/section-card';
import { cents, usd } from '@/lib/money';
import { CocktailExclusions } from './CocktailExclusions';
import { ServerTipCalculator } from './ServerTipCalculator';
import { ServerReportFields } from './ServerReportFields';

interface ServerReportCardProps {
  server: ServerReport;
  index: number;
  nameField: ReactNode;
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
  nameField,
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
  return (
    <Collapsible className="server-report-disclosure" open={expanded} onOpenChange={next => { if (next !== expanded) onToggle(); }}>
    <SectionCard
      title={server.name.trim() || `Server ${index + 1}`}

      icon={ReceiptText}
      action={
        <div className="server-card-actions">
          <WorkspaceDisclosureToggle className="server-card-toggle disclosure-compact no-print"
            title={expanded ? 'Close' : 'Edit'} open={expanded}
            label={`${expanded ? 'Close' : 'Edit'} ${server.name.trim() || `Server ${index + 1}`} report`} />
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
      <CollapsibleContent keepMounted hidden={false} className="server-card-body" data-mobile-open={expanded}>
        <ServerReportFields
          server={server}
          index={index}
          nameField={nameField}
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
      </CollapsibleContent>
    </SectionCard>
    </Collapsible>
  );
};
