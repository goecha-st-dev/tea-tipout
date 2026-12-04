import { groupSupportPayments } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { SettlementLine } from './SettlementLine';

/** One total per recipient, with the original payment instructions retained. */
export function SupportPayoutChecklist({ assignments, outletFor }: { assignments: readonly SupportAssignment[]; outletFor: (id: string) => string | undefined }) {
  return (
    <div className="settlement-payout-grid">
      {groupSupportPayments(assignments).map(group => (
        <div key={group.employeeId} className="settlement-payout-person">
          <div className="settlement-payout settlement-payout-person-header">
            <div>
              <strong>{group.employeeName}</strong>
              <small>{group.role}{group.role === 'bartender' ? ` · Outlet: ${outletFor(group.employeeId) || 'Not selected'}` : ''}{group.payments.length === 1 ? ` · paid by ${group.payments[0]!.serverName}` : ''}</small>
            </div>
            <strong aria-label={`Total payout ${usd(group.totalCents)}`}>{usd(group.totalCents)}</strong>
          </div>
          {group.payments.length > 1 && (
            <div className="summary-lines settlement-payout-breakdown">
              {group.payments.map((payment, index) => (
                <SettlementLine key={`${payment.serverId}-${index}`} label={`Paid by ${payment.serverName}`} amountCents={payment.cents} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
