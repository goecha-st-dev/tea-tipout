import { useId, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { REPORT_FIELDS } from '@/config/ui';
import { parseReportDictation } from '@/lib/report-dictation';
import { cents, usd } from '@/lib/money';
import './report-dictation.css';

interface Props {
  server: ServerReport;
  index: number;
  splitByHours: boolean;
  onFieldChange: (field: ServerFieldKey, value: string) => void;
}

/** OS keyboard dictation only. No app microphone capture or transcript storage. */
export function ReportDictation({ server, index, splitByHours, onFieldChange }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const transcriptInput = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<ServerFieldKey>('netSales');
  const [transcript, setTranscript] = useState('');
  const fields = REPORT_FIELDS.filter(field => field.key !== 'name' && (field.key !== 'hours' || splitByHours));
  const field = fields.find(item => item.key === selected);
  const kind = field?.adornment === '$' ? 'money' : selected === 'hours' ? 'hours' : 'quantity';
  const value = field ? parseReportDictation(transcript, kind) : null;
  const preview = value === null ? null : kind === 'money' ? usd(cents(value)) : value;
  const reset = () => { setTranscript(''); setSelected('netSales'); };
  const open = () => {
    reset();
    dialog.current?.showModal();
    transcriptInput.current?.focus({ preventScroll: true });
  };
  const close = () => dialog.current?.close();
  const apply = () => {
    if (!field || value === null || !dialog.current?.open) return;
    onFieldChange(field.key, value);
    close();
  };

  return <>
    <Button variant="ghost" size="sm" className="report-dictation-action no-print" aria-label="Dictate" title="Dictate" onClick={open}><Mic size={18} aria-hidden="true" /></Button>
    <dialog ref={dialog} className="report-dictation-dialog no-print" aria-labelledby={id + '-title'} onClose={reset}>
      <h3 id={id + '-title'}>Dictate · {server.name.trim() || 'Server ' + (index + 1)}</h3>
      <p>Choose a field, then tap the microphone on your phone’s text keyboard. Review the number before applying it. Dictation availability and processing depend on your device settings.</p>
      <label htmlFor={id + '-field'}>Field</label>
      <select id={id + '-field'} value={selected} onChange={event => {
        const target = fields.find(item => item.key === event.target.value);
        if (target) { setSelected(target.key); setTranscript(''); }
      }}>
        {fields.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
      </select>
      <label htmlFor={id + '-transcript'}>Spoken amount</label>
      <input ref={transcriptInput} id={id + '-transcript'} type="text" inputMode="text"
        enterKeyHint="done" autoComplete="off" maxLength={160} value={transcript}
        placeholder={kind === 'money' ? 'e.g. 1351 dollars and 17 cents' : 'e.g. sixty-four'}
        onChange={event => setTranscript(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.preventDefault(); }}
      />
      <p role="status" className="report-dictation-preview">
        {preview !== null ? 'Review: ' + preview : transcript.trim() ? 'Check the amount or enter digits.' : 'No amount entered.'}
      </p>
      <div className="report-dictation-buttons">
        <Button variant="outline" onClick={close}>Cancel</Button>
        <Button disabled={value === null} onClick={apply}>Apply value</Button>
      </div>
    </dialog>
  </>;
}
