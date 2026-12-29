import { Metric } from '@/components/ui/metric';
import { OVERVIEW_METRICS } from '@/config/ui';
import { serviceTipSalesRatios, supportToServerTipsRatio } from '@/lib/analytics';
import { usd } from '@/lib/money';

interface ServiceTotalsOverviewProps {
  result: Settlement;
  reports: readonly ServerReport[];
}

/** Live totals supplied by the single settlement calculation, not recalculated here. */
export const ServiceTotalsOverview = ({ result, reports }: ServiceTotalsOverviewProps) => {
  const { totals } = result;
  const { gross, net } = serviceTipSalesRatios(result, reports);
  const salesDetail = (ratio: string) => ratio.endsWith('%') ? `${ratio} of sales` : 'Rate unavailable';
  const details: Partial<Record<(typeof OVERVIEW_METRICS)[number]['key'], string>> = {
    tipsCents: salesDetail(gross),
    supportCents: `${supportToServerTipsRatio(totals.supportCents, totals.tipsCents)} of card tips`,
    serverPoolCents: salesDetail(net),
  };
  return (
  <section className="service-totals-overview no-print" aria-labelledby="service-totals-heading" aria-live="polite" aria-atomic="true">
    <h2 id="service-totals-heading" className="sr-only">Service totals</h2>
    <div className="service-totals-grid">
      {OVERVIEW_METRICS.map(({ key, label, featured }) => (
        <Metric
          key={key}
          label={label}
          value={usd(totals[key])}
          detail={details[key]}
          featured={featured}
        />
      ))}
    </div>
  </section>
  );
};
