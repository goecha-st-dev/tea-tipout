import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { Form } from '@/components/ui/form';
import { ADD_ROLE_LABELS, ROLE_DESCRIPTIONS } from '@/config/ui';
import { roleName, ROLE_ORDER, newSupport } from '@/lib/defaults';
import { usd } from '@/lib/money';

interface StaffProps {
  state: ServiceState;
  onChange: (value: ServiceState) => void;
  result: Settlement;
}

export const Staff = ({ state, onChange, result }: StaffProps) => {
  const edit = (id: string, values: Partial<SupportEmployee>) => {
    onChange({
      ...state,
      support: state.support.map((item) =>
        item.id === id ? { ...item, ...values } : item
      ),
    });
  };

  const poolByRole: Record<Role, number> = {
    busser: result.totals.busserPoolCents,
    runner: result.totals.runnerPoolCents,
    bartender: result.totals.bartenderPoolCents,
    host: result.totals.hostPoolCents,
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Distribution settings</CardTitle>
            <p>Equal server take-home is the default. Enable the hours-based split only when needed.</p>
          </div>
        </CardHeader>
        <CardContent>
          <Form className="form-grid" aria-label="Distribution settings">
            <CheckboxField
              label="Split server take-home by hours"
              hint="Off by default. Enable only when server payouts should be proportional to hours worked."
              checked={state.serverSplit === 'hours'}
              onChange={(event) => onChange({
                ...state,
                serverSplit: event.target.checked ? 'hours' : 'equal',
              })}
            />
            <Field
              label="Churchill handoff time (reference)"
              type="time"
              value={state.handoffTime}
              hint="Record the actual changeover. Enter eligible hours below to calculate payouts."
              onChange={(event) => onChange({ ...state, handoffTime: event.target.value })}
            />
          </Form>
        </CardContent>
      </Card>

      {ROLE_ORDER.map((role) => (
        <Card key={role}>
          <CardHeader>
            <div>
              <CardTitle>{roleName[role]}</CardTitle>
              <p>{ROLE_DESCRIPTIONS[role]}</p>
            </div>
            <div className="pool-value">
              <small>Formula pool</small>
              <strong>{usd(poolByRole[role])}</strong>
            </div>
          </CardHeader>
          <CardContent>
            {state.support.filter((item) => item.role === role).map((employee) => {
              const calculated = result.employees.find((item) => item.id === employee.id);

              return (
                <div className="staff-row" key={employee.id}>
                  <Form
                    className="staff-fields"
                    aria-label={`Payout details for ${employee.name || ADD_ROLE_LABELS[role]}`}
                  >
                    <Field
                      label="Employee"
                      value={employee.name}
                      onChange={(event) => edit(employee.id, { name: event.target.value })}
                    />
                    <Field
                      label="Outlet"
                      value={employee.outlet}
                      placeholder={role === 'bartender' ? 'Ship Tavern / Churchill' : 'Tea Service'}
                      onChange={(event) => edit(employee.id, { outlet: event.target.value })}
                    />
                    <Field
                      label="Eligible hours"
                      value={employee.eligibleHours}
                      inputMode="decimal"
                      onChange={(event) => edit(employee.id, { eligibleHours: event.target.value })}
                    />
                    <Field
                      label="Manual payout ($)"
                      value={employee.override}
                      inputMode="decimal"
                      placeholder={calculated ? (calculated.suggestedCents / 100).toFixed(2) : '0.00'}
                      hint="Blank = calculated"
                      onChange={(event) => edit(employee.id, { override: event.target.value })}
                    />
                  </Form>
                  <div className="staff-total">
                    <span>Actual {calculated && employee.override.trim() ? '· overridden' : '· calculated'}</span>
                    <strong>{usd(calculated?.actualCents ?? 0)}</strong>
                    <Button
                      variant="ghost"
                      aria-label={`Remove ${employee.name}`}
                      onClick={() => onChange({
                        ...state,
                        support: state.support.filter((item) => item.id !== employee.id),
                      })}
                    >
                      <Trash2 size={16} />
                    </Button>
                  </div>
                </div>
              );
            })}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onChange({
                ...state,
                support: [
                  ...state.support,
                  newSupport(role, '', role === 'bartender' ? 'Churchill' : ''),
                ],
              })}
            >
              <Plus size={15} /> Add {ADD_ROLE_LABELS[role]}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
