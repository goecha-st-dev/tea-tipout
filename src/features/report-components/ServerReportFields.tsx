import type { ReactNode } from 'react';
import { reportFieldId } from '@/lib/validation-targets';
import { REPORT_FIELDS, REPORT_FIELD_GROUPS } from '@/config/ui';
import { Field, MoneyField } from '@/components/ui/field';
import { Form } from '@/components/ui/form';

interface ServerReportFieldsProps {
  server: ServerReport;
  index: number;
  nameField: ReactNode;
  splitByHours: boolean;
  onFieldChange: (field: ServerFieldKey, value: string) => void;
}

/** Metadata-driven POS and tea sections using the same shared field components. */
export function ServerReportFields({
  server, index, nameField, splitByHours, onFieldChange,
}: ServerReportFieldsProps) {
  return (
    <Form className="report-fields" aria-label={`Server ${index + 1} POS report`}>
      {REPORT_FIELD_GROUPS.map(group => (
        <section key={group.id} className="report-field-section">
          <h3 className="report-section-title">{group.label}</h3>
          <div className="entry-form-grid report-fields-grid">
            {REPORT_FIELDS
              .filter(field => field.group === group.id && (field.key !== 'hours' || splitByHours))
              .map(({ key, label, inputMode, placeholder, adornment }) =>
                key === 'name' ? <div key={key} className="report-field-name">{nameField}</div> : adornment === '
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
                    value={server[key] ?? ''}
                    inputMode={inputMode}
                    placeholder={placeholder}
                    onChange={event => onFieldChange(key, event.target.value)}
                  />
                )
              )}
          </div>
        </section>
      ))}
    </Form>
  );
}
 ? (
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
                    className={key === 'name' ? 'report-field-name' : undefined}
                    label={label}
                    value={server[key] ?? ''}
                    inputMode={inputMode}
                    placeholder={placeholder}
                    onChange={event => onFieldChange(key, event.target.value)}
                  />
                )
              )}
          </div>
        </section>
      ))}
    </Form>
  );
}
