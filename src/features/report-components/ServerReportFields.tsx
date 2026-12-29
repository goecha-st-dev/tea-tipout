import { reportFieldId } from '@/lib/validation-targets';
import { REPORT_FIELDS, REPORT_FIELD_GROUPS } from '@/config/ui';
import { Field, MoneyField } from '@/components/ui/field';
import { toast } from 'sonner';
import { isReportedGuestCountInput } from '@/lib/guest-count';
import { Form } from '@/components/ui/form';

interface ServerReportFieldsProps {
  server: ServerReport;
  index: number;
  splitByHours: boolean;
  onFieldChange: (field: ServerFieldKey, value: string) => void;
}

/** Metadata-driven POS and tea sections using the same shared field components. */
export function ServerReportFields({
  server, index, splitByHours, onFieldChange,
}: ServerReportFieldsProps) {
  return (
    <Form className="report-fields" aria-label={`Server ${index + 1} POS report`}>
      {REPORT_FIELD_GROUPS.map(group => (
        <section key={group.id} className="report-field-section">
          <h3 className="report-section-title">{group.label}</h3>
          <div className={`entry-form-grid report-fields-grid${group.id === 'tea' ? ' report-tea-grid' : ''}`}>
            {REPORT_FIELDS
              .filter(field => field.group === group.id && field.key !== 'name' && (field.key !== 'hours' || splitByHours))
              .map(({ key, label, inputMode, placeholder, adornment }) =>
                adornment === '$' ? (
                  <MoneyField
                    key={key}
                    id={reportFieldId(server.id,key)}
                    className="report-money-field"
                    label={label}
                    value={server[key] ?? ''}
                    onValueChange={value => onFieldChange(key, value)}
                  />
                ) : (
                  <Field
                    key={key}
                    id={reportFieldId(server.id,key)}
                    label={label}
                    className={key === 'hours' ? 'report-shift-hours' : undefined}
                    onFocus={group.id === 'tea' && key !== 'hours' ? event => event.currentTarget.select() : undefined}
                    value={server[key] ?? ''}
                    inputMode={inputMode}
                    placeholder={placeholder}
                    onChange={event => {
                      const value = event.target.value;
                      if (key === 'reportedGuestCount' && !isReportedGuestCountInput(value)) {
                        toast.error('Enter a whole, non-negative guest count.');
                        return;
                      }
                      onFieldChange(key, value);
                    }}
                  />
                )
              )}
          </div>
        </section>
      ))}
    </Form>
  );
}
