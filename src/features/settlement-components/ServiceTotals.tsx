import { Fragment } from 'react';
import { roleAbsent } from '@/lib/attendance';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { rolePayoutPool } from '@/lib/support-payout-edits';
import { effectiveSupportRate, supportToServerTipsRatio } from '@/lib/analytics';
import { roleName, ROLE_ORDER } from '@/lib/defaults';
import { usd } from '@/lib/money';
import { activeSupportRate, formattedRate, signatureRunnerSalesCents } from '@/lib/support-rates';

interface ServiceTotalsProps {
  state: ServiceState;
  result: Settlement;
  onChange: (state: ServiceState) => void;
}

export const ServiceTotals = ({ state, result }: ServiceTotalsProps) => {
  const t = result.totals;
  const rate = (role: Role) => formattedRate(activeSupportRate(state, role));
  const signatureRunnerCents = t.runnerTeaPoolCents;
  const miscEmployees = result.employees.filter(employee => employee.role === 'misc');
  const miscTotal = miscEmployees.reduce((sum, employee) => sum + employee.actualCents, 0);
  const cocktailRunnerCents = t.runnerFoodPoolCents;
  const hasOldExclusions = state.servers.some(server =>
    state.drinks.some(drink => (server.excludedSales[drink.id] ?? '').trim() !== '')
  );

  const actualByRole = Object.fromEntries(
    ROLE_ORDER.map(role => [role, result.employees
      .filter(employee => employee.role === role)
      .reduce((sum, employee) => sum + employee.actualCents, 0)])
  ) as Record<Role, number>;

  const poolByRole: Record<Role, number> = {
    busser: t.busserPoolCents,
    runner: t.runnerPoolCents,
    bartender: t.bartenderPoolCents,
    host: t.hostPoolCents,
  };

  const baseByRole: Record<Role, number> = {
    busser: t.salesCents,
    runner: t.foodCents,
    bartender: t.eligibleLiquorCents,
    host: t.salesCents,
  };
  const busserCount = state.support.filter(person => person.role === 'busser').length;
  const roleFormula: Record<Role, string> = {
    busser: `${rate('busser')} of net sales (default: ${busserCount + 1}%)`,
    runner: 'Combined tea and cocktail food tipout',
    bartender: `${rate('bartender')} of liquor sales after cocktail exclusions`,
    host: `${rate('host')} of net sales`,
  };

  return (
    <Card>
      <div className="service-totals-card" aria-label="Final daily support and sales totals">
        <CardHeader>
          <div>
            <span className="eyebrow">End of day report</span>
            <CardTitle>Daily support totals · {state.date}</CardTitle>
            <p>Daily quantities and support payouts from all server reports.</p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="daily-totals-grid">
            <section className="daily-total-section">
              <h3>A. Signature tea items</h3>
              <div className="daily-quantity-breakdown">
                <div className="daily-quantity"><span>Standard</span><strong>{t.signatureStandardQty}</strong></div>
                <div className="daily-quantity"><span>Upgraded</span><strong>{t.signatureUpgradeQty}</strong></div>
                <div className="daily-quantity"><span>Caviar service</span><strong>{t.caviarQty}</strong></div>
                <div className="daily-quantity daily-quantity-total"><span>Total signature items</span><strong>{t.signatureQty}</strong></div>
              </div>
              <div className="daily-total-lines">
                <div><span>{t.runnerTeaQty} tea &amp; caviar items × $30</span><strong>{usd(signatureRunnerSalesCents(t.runnerTeaQty))}</strong></div>
                <div className="daily-total-emphasis">
                  <span>Tea item tipout · 3%</span>
                  <strong>{usd(signatureRunnerCents)}</strong>
                </div>
              </div>
            </section>

            <section className="daily-total-section">
              <h3>B. Cocktail food sales</h3>
              <div className="daily-total-lines">
                <div><span>Total cocktail food sales</span><strong>{usd(t.foodCents)}</strong></div>
                <div><span>Food runner percentage</span><strong>{rate('runner')}</strong></div>
                <div><span>Food runner · {rate('runner')} of cocktail food sales</span><strong>{usd(cocktailRunnerCents)}</strong></div>
                <div className="daily-total-emphasis">
                  <span>Total calculated food runner tipout</span>
                  <strong>{usd(t.runnerPoolCents)}</strong>
                </div>
              </div>
            </section>

            <section className="daily-total-section">
              <h3>C. Bar and excluded cocktails</h3>
              <div className="daily-total-lines">
                <div><span>Total excluded cocktail quantity</span><strong>{t.excludedQty}</strong></div>
                <div><span>Total excluded cocktail sales</span><strong>{usd(t.excludedCents)}</strong></div>
                <div><span>Total liquor sales</span><strong>{usd(t.liquorCents)}</strong></div>
                <div><span>Eligible liquor after exclusions</span><strong>{usd(t.eligibleLiquorCents)}</strong></div>
                <div><span>Bar tipout percentage</span><strong>{rate('bartender')}</strong></div>
                <div className="daily-total-emphasis">
                  <span>Total calculated bartender tipout</span>
                  <strong>{usd(t.bartenderPoolCents)}</strong>
                </div>
              </div>
              {hasOldExclusions && (
                <p className="daily-footnote">
                  Historical dollar-only exclusions are included in sales,
                  but cannot be included in the quantity total without recorded quantities.
                </p>
              )}
            </section>

            <section className="daily-total-section daily-support-section">
              <h3>Support payout reconciliation</h3>
              <div className="daily-support-table" role="table" aria-label="Calculated and actual support tipouts">
                <div role="row" className="daily-support-header">
                  <span role="columnheader">Support role and formula</span>
                  <span role="columnheader">Calculated</span>
                  <span role="columnheader">Actual</span>
                </div>
                {ROLE_ORDER.map(role => (
                  <Fragment key={role}>
                  <div role="row">
                    <div role="cell" className="daily-support-role">
                      <strong>{roleName[role]}</strong>
                      <small>{roleAbsent(state, role) ? 'Did not work today' : roleFormula[role]}</small>
                      {!roleAbsent(state, role) && <small>Actual effective: {effectiveSupportRate(role, rolePayoutPool(state, result, role).poolCents, baseByRole[role], t.runnerTeaQty)}</small>}
                    </div>
                    <strong role="cell">{usd(poolByRole[role])}</strong>
                    <strong role="cell">{usd(actualByRole[role])}</strong>
                  </div>
                  {role === 'runner' && !roleAbsent(state, role) && <>
                    <div role="row" className="daily-support-subrow">
                      <div role="cell" className="daily-support-role">
                        <strong>Signature tea items</strong>
                        <small>{t.runnerTeaQty} items × $30 × 3%</small>
                      </div>
                      <strong role="cell">{usd(signatureRunnerCents)}</strong>
                      <span role="cell" className="daily-support-unsplit" aria-label="Included in combined actual payout">—</span>
                    </div>
                    <div role="row" className="daily-support-subrow">
                      <div role="cell" className="daily-support-role">
                        <strong>Cocktail food sales</strong>
                        <small>{rate('runner')} of {usd(t.foodCents)}</small>
                      </div>
                      <strong role="cell">{usd(cocktailRunnerCents)}</strong>
                      <span role="cell" className="daily-support-unsplit" aria-label="Included in combined actual payout">—</span>
                    </div>
                  </>}
                  </Fragment>
                ))}
                {miscEmployees.map(person => (
                  <div role="row" key={person.id}><div role="cell" className="daily-support-role"><strong>{person.name}</strong><small>{state.miscTipouts?.find(item => item.id === person.id)?.roleLabel || 'Miscellaneous'}{state.miscTipouts?.find(item => item.id === person.id)?.splitGroupId ? ' · Shared payout' : ''}</small>{state.miscTipouts?.find(item => item.id === person.id)?.description && <small className="misc-settlement-description">{state.miscTipouts.find(item => item.id === person.id)?.description}</small>}</div><strong role="cell">{usd(person.suggestedCents)}</strong><strong role="cell">{usd(person.actualCents)}</strong></div>
                ))}
                <div role="row" className="daily-support-footer">
                  <strong role="cell">Total support payouts</strong>
                  <strong role="cell">{usd(Object.values(poolByRole).reduce((sum, value) => sum + value, miscTotal))}</strong>
                  <strong role="cell">{usd(t.supportCents)}</strong>
                </div>
              </div>
              <p className="daily-footnote">
                Actual amounts and effective percentages reflect manual support overrides. Food runner actual payouts are shown as one combined total; the two detail rows break down only the calculated amount. Calculated columns use the configured formula; actual percentages reflect the adjusted pool.
              </p>
              <div className="daily-total-lines daily-settlement-lines">
                <div><span>Total net sales (all servers)</span><strong>{usd(t.salesCents)}</strong></div>
                <div><span>Total reported card tips before support tipout</span><strong>{usd(t.tipsCents)}</strong></div>
                <div><span>Support as % of reported card tips</span><strong>{supportToServerTipsRatio(t.supportCents, t.tipsCents)}</strong></div>
                <div><span>Less actual support tipouts</span><strong>−{usd(t.supportCents)}</strong></div>
                <div className="daily-total-emphasis">
                  <span>Server take-home after support tipout</span>
                  <strong>{usd(t.serverPoolCents)}</strong>
                </div>
              </div>
            </section>
          </div>
        </CardContent>
      </div>
    </Card>
  );
};
