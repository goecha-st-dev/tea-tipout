import type { ReactNode } from 'react';
import { ReceiptText, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WorkspaceDisclosureRoot, WorkspaceDisclosureToggle, WorkspaceDisclosurePanel } from '@/components/ui/workspace-disclosure';
import { SectionCard } from '@/components/ui/section-card';
import { cents, usd } from '@/lib/money';
import { CocktailExclusions } from './CocktailExclusions';
import { ServerTipCalculator } from './ServerTipCalculator';
import { ServerReportFields } from './ServerReportFields';
import { ReportDictation } from './ReportDictation';

interface ServerReportCardProps {
  server: ServerReport;
  index: number;
  nameField: ReactNode;
  drinks: DrinkPreset[];
  expanded: boolean;
  onToggle: () => void;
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
    <WorkspaceDisclosureRoot className="server-report-disclosure" open={expanded} onToggle={onToggle}>
    <SectionCard
      title={server.name.trim() || `Server ${index + 1}`}

      icon={ReceiptText}
      titleContent={nameField}
      action={
        <div className="server-card-actions">
          {!expanded && <WorkspaceDisclosureToggle className="server-card-toggle server-card-details-trigger disclosure-compact no-print"
            title="" open={false} toggleText="Details"
            label={`Show ${server.name.trim() || `Server ${index + 1}`} report details`} />}
          {expanded && <WorkspaceDisclosureToggle className="server-card-toggle server-card-collapse-top disclosure-compact no-print"
            title="" open={true} indicator="arrow"
            label={`Collapse ${server.name.trim() || `Server ${index + 1}`} report from top`} />}
          {expanded && <ReportDictation server={server} index={index} splitByHours={splitByHours} onFieldChange={onFieldChange} />}
          {expanded && <Button variant="ghost" size="sm" className="server-clear-action no-print" onClick={onClearReport}>
            <RotateCcw size={16} aria-hidden="true" /> Clear report
          </Button>}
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
      <WorkspaceDisclosurePanel printSafe className="server-card-body" data-mobile-open={expanded}>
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
        {expanded && <WorkspaceDisclosureToggle className="server-card-collapse no-print"
          title="Collapse" open={true} indicator="arrow"
          label={`Collapse ${server.name.trim() || `Server ${index + 1}`} report`} />}
      </WorkspaceDisclosurePanel>
    </SectionCard>
    </WorkspaceDisclosureRoot>
  );
};
