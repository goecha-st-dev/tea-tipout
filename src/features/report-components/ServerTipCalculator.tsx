import { bartenderTipPreview, runnerTipPreview, tipToSalesRatio } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { formattedRate } from '@/lib/support-rates';

interface ServerTipCalculatorProps {
  server: ServerReport;
  drinks: DrinkPreset[];
  runnerRate: string;
  bartenderRate: string;
}

export const ServerTipCalculator = ({ server, drinks, runnerRate, bartenderRate }: ServerTipCalculatorProps) => {
  let runner: ReturnType<typeof runnerTipPreview> | null = null;
  let bar: ReturnType<typeof bartenderTipPreview> | null = null;
  try {
    runner = runnerTipPreview(server.signatureQty, server.cocktailFoodSales, runnerRate);
  } catch {
    // Invalid inputs are reported by settlement validation.
  }
  try {
    bar = bartenderTipPreview(server, drinks, bartenderRate);
  } catch {
    // Invalid inputs are reported by settlement validation.
  }

  return (
    <section className="server-tip-preview" aria-label="Server tipout summary">
      <div className="server-tip-preview-heading">
        <h3>Server tipout summary</h3>
        <small>Calculated from this report</small>
      </div>
      <div className="server-tip-preview-grid">
        <div className="server-tip-metric">
          <span>Card tips ÷ net sales</span>
          <strong>{tipToSalesRatio(server.reportedTips, server.netSales)}</strong>
        </div>
        <div className="server-tip-metric">
          <span>Signature qty × $0.30</span>
          <strong>{runner ? usd(runner.signatureCents) : 'Check entry'}</strong>
        </div>
        <div className="server-tip-metric">
          <span>Cocktail food sales × {formattedRate(runnerRate)}</span>
          <strong>{runner ? usd(runner.cocktailFoodCents) : 'Check entry'}</strong>
        </div>
        <div className="server-tip-metric total">
          <span>Food runner tipout</span>
          <strong>{runner ? usd(runner.totalCents) : 'Check entry'}</strong>
        </div>
        <div className="server-tip-metric total">
          <span>Bar tipout · {formattedRate(bartenderRate)}</span>
          <strong>{bar ? usd(bar.tipoutCents) : 'Check entry'}</strong>
          <small>
            {bar
              ? `${usd(bar.liquorCents)} liquor − ${usd(bar.excludedCents)} excluded = ${usd(bar.eligibleCents)} eligible`
              : 'Liquor sales less excluded cocktails'}
          </small>
        </div>
      </div>
    </section>
  );
};
