import { REPORT_FIELDS, REPORT_FIELD_GROUPS } from '@/config/ui';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';

interface ServerReportFieldsProps {
  server: ServerReport;
  index: number;
  splitByHours: boolean;
  onFieldChange: (field: ServerFieldKey, value: string) => void;
}

/** One metadata-driven form, grouped by how servers read their POS reports. */
export function ServerReportFields({
  server, index, splitByHours, onFieldChange,
}: ServerReportFieldsProps) {
  return (
    <Form className="report-fields" aria-label={`Server ${index + 1} POS report`}>
      {REPORT_FIELD_GROUPS.map(group => (
        <section key={group.id} className="report-field-section">
          <h3 className="report-section-title">{group.label}</h3>
          <div className="report-fields-grid">
            {REPORT_FIELDS
              .filter(field => field.group === group.id && (field.key !== 'hours' || splitByHours))
              .map(({ key, label, inputMode, placeholder, adornment }) => (
                <Field
                  key={key}
                  className={key === 'name' ? 'report-field-name' : undefined}
                  label={label}
                  value={server[key] ?? ''}
                  inputMode={inputMode}
                  placeholder={placeholder}
                  adornment={adornment}
                  money={adornment === '
                  onChange={event => onFieldChange(key, event.target.value)}
                />
              ))}
          </div>
        </section>
      ))}
    </Form>
  );
}
}
                  onValueCommit={value => onFieldChange(key, value)}
                  onChange={event => onFieldChange(key, event.target.value)}
                />
              ))}
          </div>
        </section>
      ))}
    </Form>
  );
}
