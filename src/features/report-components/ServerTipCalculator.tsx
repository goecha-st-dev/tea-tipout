import { tipToSalesRatio, runnerTipPreview } from '@/lib/analytics';
import { usd } from '@/lib/money';

interface ServerTipCalculatorProps {
  server: ServerReport;
}

export const ServerTipCalculator = ({ server }: ServerTipCalculatorProps) => {
  let breakdown: ReturnType<typeof runnerTipPreview> | null = null;
  try {
    breakdown = runnerTipPreview(server.signatureQty, server.cocktailFoodSales);
  } catch {
    // Invalid entries are reported by the settlement validation.
  }

  return (
    <section className="server-tip-preview" aria-label="Live tip and quantity calculator">
      <div className="server-tip-preview-heading">
        <h3>Tip-to-sales & quantity calculator</h3>
        <small>Live preview from this report</small>
      </div>
      <div className="server-tip-preview-grid">
        <div className="server-tip-metric">
          <span>Card tips ÷ net sales</span>
          <strong>{tipToSalesRatio(server.reportedTips, server.netSales)}</strong>
        </div>
        <div className="server-tip-metric">
          <span>Signature qty × $0.30</span>
          <strong>{breakdown ? usd(breakdown.signatureCents) : 'Check entry'}</strong>
        </div>
        <div className="server-tip-metric">
          <span>Cocktail food sales × 5%</span>
          <strong>{breakdown ? usd(breakdown.cocktailFoodCents) : 'Check entry'}</strong>
        </div>
        <div className="server-tip-metric total">
          <span>Food runner tipout</span>
          <strong>{breakdown ? usd(breakdown.totalCents) : 'Check entry'}</strong>
        </div>
      </div>
    </section>
  );
};
