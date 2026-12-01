import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Form } from '@/components/ui/form';
import { supportToServerTipsRatio } from '@/lib/analytics';
import { roleName, ROLE_ORDER } from '@/lib/defaults';
import { cents, usd } from '@/lib/money';
import { activeSupportRate, formattedRate } from '@/lib/support-rates';

interface ServiceTotalsProps {
  state: ServiceState;
  result: Settlement;
  onChange: (state: ServiceState) => void;
}

const ratio = (part: number, whole: number): string =>
  whole > 0 ? `${((part / whole) * 100).toFixed(1)}%` : '—';

export const ServiceTotals = ({ state, result, onChange }: ServiceTotalsProps) => {
  const t = result.totals;
  const rate = (role: Role) => formattedRate(activeSupportRate(state, role));
  const signatureRunnerCents = t.signatureQty * 30;
  const cocktailRunnerCents = t.runnerPoolCents - signatureRunnerCents;
  const combinedFoodSales = t.signatureSalesCents + t.foodCents;
  const signaturePriceDisplay = (price: string) => {
    try { return usd(cents(price)); } catch { return 'Check price'; }
  };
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

  const busserCount = state.support.filter(person => person.role === 'busser').length;
  const roleFormula: Record<Role, string> = {
    busser: `${rate('busser')} of net sales (default: ${busserCount + 1}%)`,
    runner: `$0.30 × signature qty + ${rate('runner')} of cocktail food sales`,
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
            <p>Daily quantities, calculated sales, and support payouts from all server reports.</p>
          </div>
        </CardHeader>
        <CardContent>
          <div className="daily-totals-grid">
            <section className="daily-total-section">
              <h3>A. Signature tea items</h3>
              <div className="daily-quantity-breakdown">
                <div className="daily-quantity"><span>Total signature items</span><strong>{t.signatureQty}</strong></div>
                <div className="daily-quantity"><span>Standard</span><strong>{t.signatureStandardQty}</strong></div>
                <div className="daily-quantity"><span>Upgraded</span><strong>{t.signatureUpgradeQty}</strong></div>
              </div>
              <Form className="daily-signature-prices" aria-label="Signature tea item prices">
                <Field
                  label="Standard signature price"
                  adornment="$"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={state.signaturePrice}
                  onChange={event => onChange({ ...state, signaturePrice: event.target.value })}
                />
                <Field
                  label="Upgraded signature price"
                  adornment="$"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={state.signatureUpgradePrice}
                  hint="Full upgraded item price, not an additional charge."
                  onChange={event => onChange({ ...state, signatureUpgradePrice: event.target.value })}
                />
              </Form>
              <div className="daily-total-lines">
                <div>
                  <span>Standard sales · {t.signatureStandardQty} × {signaturePriceDisplay(state.signaturePrice)}</span>
                  <strong>{usd(t.signatureStandardSalesCents)}</strong>
                </div>
                <div>
                  <span>Upgraded sales · {t.signatureUpgradeQty} × {signaturePriceDisplay(state.signatureUpgradePrice)}</span>
                  <strong>{usd(t.signatureUpgradeSalesCents)}</strong>
                </div>
                <div className="daily-total-emphasis">
                  <span>Total signature item sales</span>
                  <strong>{usd(t.signatureSalesCents)}</strong>
                </div>
                <div>
                  <span>Food runner · {t.signatureQty} items × $0.30</span>
                  <strong>{usd(signatureRunnerCents)}</strong>
                </div>
                <div>
                  <span>Effective tipout as % of signature sales</span>
                  <strong>{ratio(signatureRunnerCents, t.signatureSalesCents)}</strong>
                </div>
              </div>
              <p className="daily-footnote">
                Food runner tipout is always $0.30 per signature item, including upgrades.
                Item prices calculate sales only.
              </p>
              {state.signatureTotalSales.trim() && !state.signaturePrice.trim() && (
                <p className="daily-footnote">
                  Previous saved sales: {signaturePriceDisplay(state.signatureTotalSales)} (reference only).
                  Enter standard and upgrade prices to calculate current sales.
                </p>
              )}
            </section>

            <section className="daily-total-section">
              <h3>B. Cocktail food items</h3>
              <div className="daily-total-lines">
                <div><span>Total cocktail food item quantity</span><strong>{t.cocktailFoodQty}</strong></div>
                <div><span>Total cocktail food sales</span><strong>{usd(t.foodCents)}</strong></div>
                <div><span>Food runner percentage</span><strong>{rate('runner')}</strong></div>
                <div><span>Food runner · {rate('runner')} of cocktail food sales</span><strong>{usd(cocktailRunnerCents)}</strong></div>
                <div><span>Combined food sales before runner tipout</span><strong>{usd(combinedFoodSales)}</strong></div>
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
                  <div role="row" key={role}>
                    <div role="cell" className="daily-support-role">
                      <strong>{roleName[role]}</strong>
                      <small>{roleFormula[role]}</small>
                    </div>
                    <strong role="cell">{usd(poolByRole[role])}</strong>
                    <strong role="cell">{usd(actualByRole[role])}</strong>
                  </div>
                ))}
                <div role="row" className="daily-support-footer">
                  <strong role="cell">Total support payouts</strong>
                  <strong role="cell">{usd(Object.values(poolByRole).reduce((sum, value) => sum + value, 0))}</strong>
                  <strong role="cell">{usd(t.supportCents)}</strong>
                </div>
              </div>
              <p className="daily-footnote">
                Actual amounts reflect manual support overrides. Differences from calculated amounts are intentional only if reviewed.
              </p>
              <div className="daily-total-lines daily-settlement-lines">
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
