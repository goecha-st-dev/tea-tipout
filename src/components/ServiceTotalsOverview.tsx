import { BeeMotif, TeapotMotif } from '@/components/TeaMotif';
import { OVERVIEW_METRICS } from '@/config/ui';
import { supportToServerTipsRatio } from '@/lib/analytics';
import { usd } from '@/lib/money';
import { Metric } from '@/components/ui/metric';

interface ServiceTotalsOverviewProps {
  totals: Settlement['totals'];
}

/** One compact, reusable summary sourced from the settlement's cent-accurate totals. */
export const ServiceTotalsOverview = ({ totals }: ServiceTotalsOverviewProps) => (
  <section className="service-totals-overview no-print" aria-labelledby="service-totals-heading">
    <div className="service-totals-heading">
      <div>
        <span className="service-totals-eyebrow">Afternoon tea · Live totals</span>
        <h2 id="service-totals-heading">Service overview</h2>
        <p>Combined figures from every server report.</p>
      </div>
      <div className="service-totals-art" aria-hidden="true">
        <BeeMotif className="service-totals-bee" />
        <TeapotMotif className="service-totals-teapot" />
      </div>
    </div>
    <div className="service-totals-grid">
      {OVERVIEW_METRICS.map(({ key, label, featured }) => (
        <Metric
          key={key}
          label={label}
          value={usd(key === 'serverPoolCents'
            ? Math.max(0, totals[key])
            : totals[key])}
          featured={featured}
        />
      ))}
    </div>
    <p className="service-totals-footnote">
      Support payouts represent {supportToServerTipsRatio(totals.supportCents, totals.tipsCents)} of reported card tips.
    </p>
  </section>
);
