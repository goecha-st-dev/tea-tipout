import { toast } from 'sonner';
import { confirmAction } from '@/lib/confirmation';
import { useState } from 'react';
import { ArrowLeft, Download, FileJson, FileSpreadsheet, FileText, Image, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { settlementCsv } from '@/lib/storage';
import { outletBackup } from '@/lib/outlets';
import { settlementPdf } from '@/lib/pdf-export';
import { settlementPng } from '@/lib/image-export';
import { settlementSummaryLines } from '@/lib/settlement-report';
import { shareFile, sharePlainText, type ExportResult } from '@/lib/share-export';
import './export-panel.css';

interface ExportPanelProps {
  state: ServiceState;
  result: Settlement;
  history: SavedSettlement[];
  onClose: () => void;
}

type ExportAction = {
  label: string;
  detail: string;
  icon: typeof Share2;
  requiresSettlement?: boolean;
  privateBackup?: boolean;
  run: () => Promise<ExportResult>;
};

const exportStatus: Record<ExportResult, string> = {
  shared: 'Sharing opened on your device.',
  downloaded: 'File downloaded. Check your browser downloads or Files.',
  copied: 'Summary copied. Paste it into Messages or another app.',
  cancelled: '',
};

/** One export surface reused from More and Settlement. No per-screen file logic. */
export const ExportPanel = ({ state, result, history, onClose }: ExportPanelProps) => {
  const [busy, setBusy] = useState(false);
  const valid = result.errors.length === 0;
  const basename = `tea-tipout-${state.date}`;

  const options: ExportAction[] = [
    {
      label: 'Share JSON backup',
      detail: 'Entire service and local history · Unencrypted private data',
      icon: FileJson,
      privateBackup: true,
      run: () => shareFile(
          `${basename}-backup.json`,
          JSON.stringify(outletBackup(state, history), null, 2),
          'application/json',
        ),
    },
    {
      label: 'Share CSV spreadsheet',
      detail: 'All checkout amounts, support payouts, sales and rates',
      icon: FileSpreadsheet,
      requiresSettlement: true,
      run: () => shareFile(`${basename}.csv`, settlementCsv(state, result), 'text/csv'),
    },
    {
      label: 'Share PDF report',
      detail: 'Full printable settlement, instructions and totals',
      icon: FileText,
      requiresSettlement: true,
      run: () => shareFile(`${basename}.pdf`, settlementPdf(state, result), 'application/pdf'),
    },
    {
      label: 'Share image to Photos',
      detail: 'PNG snapshot · Choose Save Image / Photos if offered by iPhone',
      icon: Image,
      requiresSettlement: true,
      run: () => shareFile(`${basename}.png`, settlementPng(state, result), 'image/png'),
    },
    {
      label: 'Send as text',
      detail: 'Readable summary for Messages, email or Notes',
      icon: Share2,
      requiresSettlement: true,
      run: () => sharePlainText(`Tipout Studio ${state.date}`, settlementSummaryLines(state, result).join('\n'), `${basename}-summary.txt`),
    },
  ];

  const perform = async (action: ExportAction) => {
    if (busy) return;
    setBusy(true);
    const pending = toast.loading('Preparing export…');
    try {
      // Each builder is synchronous until navigator.share starts: iOS requires direct user activation.
      const outcome = await action.run();
      if (outcome === 'cancelled') toast.dismiss(pending);
      else toast.success(exportStatus[outcome], { id: pending });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not prepare the export.', { id: pending });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="export-workspace" aria-label="Share and export">
      <div className="export-heading">
        <div>
          <span className="eyebrow">Save or send</span>
          <h2>Share & Export</h2>
        </div>
        <Button variant="outline" size="sm" onClick={onClose}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </Button>
      </div>
      <p className="export-intro">
        On iPhone, Share opens your device's available choices, such as Messages, AirDrop or Save to Files.
        Each exported file gets a unique version so earlier exports are not overwritten. Exports are created on this device and are not encrypted. Share only with trusted recipients. The JSON backup includes all saved history.
      </p>
      <div className="export-options">
        {options.map(action => (
          <Button
            key={action.label}
            variant="outline"
            className="export-option"
            disabled={busy || (!!action.requiresSettlement && !valid)}
            onClick={() => {
              if (action.privateBackup) {
                void confirmAction('This unencrypted JSON contains employee names, financial records and all saved services. Share only with trusted recipients.', {
                  title: 'Share private backup?', confirmLabel: 'Share backup', intent: 'normal',
                  onConfirm: () => { void perform(action); },
                });
              } else void perform(action);
            }}
          >
            <action.icon size={23} strokeWidth={1.6} aria-hidden="true" />
            <span>
              <strong>{action.label}</strong>
              <small>{action.detail}</small>
            </span>
            <Download size={17} className="export-option-end" aria-hidden="true" />
          </Button>
        ))}
      </div>
      {!valid && <p className="export-notice" role="status">
        Finish resolving the report issues to export financial results. JSON backup remains available.
      </p>}
      <p className="export-print">
        The separate Print / PDF button on Settlement still prints the full on-screen report.
      </p>
    </div>
  );
};
