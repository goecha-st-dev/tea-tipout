import { Wallet } from 'lucide-react';
import { usd } from '@/lib/money';

interface MetricOverviewProps {
  result: Settlement;
}

export const MetricOverview = ({ result }: MetricOverviewProps) => (
  <>
    <div className="hero no-print">
      <div>
        <span className="hero-kicker">NIGHTLY SETTLEMENT</span>
        <h2>Fair payouts, zero guesswork.</h2>
        <p>Calculate support tipouts, keep payouts whole, and reconcile every server's final take-home.</p>
      </div>
      <div className="hero-icon"><Wallet size={30} /></div>
    </div>
    <section className="metric-grid no-print" aria-label="Settlement totals">
      <div className="metric"><span>Reported tips</span><strong>{usd(result.totals.tipsCents)}</strong></div>
      <div className="metric"><span>Actual support tipout</span><strong>{usd(result.totals.supportCents)}</strong></div>
      <div className="metric featured">
        <span>Server take-home pool</span>
        <strong>{usd(Math.max(0, result.totals.serverPoolCents))}</strong>
      </div>
    </section>
  </>
);
