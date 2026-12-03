import { Metric } from '@/components/ui/metric';
import { OVERVIEW_METRICS } from '@/config/ui';
import { supportToServerTipsRatio } from '@/lib/analytics';
import { usd } from '@/lib/money';

interface ServiceTotalsOverviewProps {
  totals: Settlement['totals'];
}

/** Live totals supplied by the single settlement calculation, not recalculated here. */
export const ServiceTotalsOverview = ({ totals }: ServiceTotalsOverviewProps) => (
  <section className="service-totals-overview no-print" aria-labelledby="service-totals-heading" aria-live="polite" aria-atomic="true">
    <h2 id="service-totals-heading" className="sr-only">Service totals</h2>
    <div className="service-totals-grid">
      {OVERVIEW_METRICS.map(({ key, label, featured }) => (
        <Metric
          key={key}
          label={label}
          value={usd(totals[key])}
          detail={key === 'supportCents'
            ? `${supportToServerTipsRatio(totals.supportCents, totals.tipsCents)} of card tips`
            : undefined}
          featured={featured}
        />
      ))}
    </div>
  </section>
);
