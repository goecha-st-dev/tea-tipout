import { TeapotMotif } from '@/components/TeaMotif';
import { Metric } from '@/components/ui/metric';
import { OVERVIEW_METRICS } from '@/config/ui';
import { supportToServerTipsRatio } from '@/lib/analytics';
import { usd } from '@/lib/money';

interface ServiceTotalsOverviewProps {
  totals: Settlement['totals'];
}

/** Displays the settlement's existing, cent-accurate totals without recalculation. */
export const ServiceTotalsOverview = ({ totals }: ServiceTotalsOverviewProps) => (
  <section className="service-totals-overview no-print" aria-labelledby="service-totals-heading">
    <div className="service-totals-heading">
      <div>
        <span className="service-totals-eyebrow">Afternoon tea · At a glance</span>
        <h2 id="service-totals-heading">Service totals</h2>
      </div>
      <TeapotMotif className="service-totals-teapot" aria-hidden="true" />
    </div>
    <div className="service-totals-grid">
      {OVERVIEW_METRICS.map(({ key, label, featured }) => (
        <Metric key={key} label={label} value={usd(totals[key])} featured={featured} />
      ))}
    </div>
    <p className="service-totals-footnote">
      Support payouts: {supportToServerTipsRatio(totals.supportCents, totals.tipsCents)} of reported card tips.
    </p>
  </section>
);
