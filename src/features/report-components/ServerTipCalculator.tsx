import { bartenderTipPreview, runnerTipPreview, tipToSalesRatio } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { formattedRate } from '@/lib/support-rates';

interface ServerTipCalculatorProps {
  server: ServerReport;
  drinks: DrinkPreset[];
  runnerAbsent?: boolean;
  bartenderAbsent?: boolean;
  runnerRate: string;
  includeCaviar?: boolean;
  bartenderRate: string;
}

/** A quiet receipt-style summary, not five competing metric cards. */
export const ServerTipCalculator = ({ server, drinks, runnerRate, bartenderRate, runnerAbsent = false, bartenderAbsent = false, includeCaviar = false }: ServerTipCalculatorProps) => {
  let runner: ReturnType<typeof runnerTipPreview> | null = null;
  let bar: ReturnType<typeof bartenderTipPreview> | null = null;
  try {
    runner = runnerTipPreview(server.signatureQty, server.cocktailFoodSales, runnerRate, includeCaviar ? server.caviarQty ?? '' : '0', server.signatureUpgradeQty);
  } catch {
    // Settlement validation surfaces invalid inputs.
  }
  try {
    bar = bartenderTipPreview(server, drinks, bartenderRate);
  } catch {
    // Settlement validation surfaces invalid inputs.
  }

  const lines = [
    { label: 'Card tips / sales', value: tipToSalesRatio(server.reportedTips, server.netSales) },
    { label: includeCaviar ? 'Tea & caviar · $30 × 3% each' : 'Signature tea · $30 × 3% each', value: runnerAbsent ? '$0.00' : runner ? usd(runner.signatureCents) : 'Check entry' },
    { label: `Cocktail food · ${formattedRate(runnerRate)}`, value: runnerAbsent ? '$0.00' : runner ? usd(runner.cocktailFoodCents) : 'Check entry' },
    { label: 'Food runner', value: runnerAbsent ? 'Not working' : runner ? usd(runner.totalCents) : 'Check entry', key: true },
    { label: `Bartender · ${formattedRate(bartenderRate)}`, value: bartenderAbsent ? 'Not working' : bar ? usd(bar.tipoutCents) : 'Check entry', key: true,
      detail: bar
        ? `${usd(bar.liquorCents)} liquor − ${usd(bar.excludedCents)} excluded = ${usd(bar.eligibleCents)} eligible`
        : 'Liquor less excluded drinks' },
  ];

  return (
    <section className="server-tip-preview" aria-label="Server tipout summary">
      <div className="server-tip-preview-heading">
        <h3>Estimated tipouts</h3>
        <small>From this report</small>
      </div>
      <dl className="server-tip-preview-list">
        {lines.map(line => (
          <div key={line.label} className={line.key ? 'server-tip-line is-key' : 'server-tip-line'}>
            <dt>{line.label}{line.detail && <small>{line.detail}</small>}</dt>
            <dd>{line.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
