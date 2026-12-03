import { TeapotMotif, BeeMotif } from '@/components/TeaMotif';
import { APP_TEXT, OVERVIEW_METRICS } from '@/config/ui';
import { usd } from '@/lib/money';
import { supportToServerTipsRatio } from '@/lib/analytics';
import { Metric } from '@/components/ui/metric';
import { PageHeading } from '@/components/ui/page-heading';

interface MetricOverviewProps {
  result: Settlement;
}

export const MetricOverview = ({ result }: MetricOverviewProps) => (
  <>
    <section className="hero no-print" aria-label="Afternoon Tea service settlement">
      <PageHeading
        eyebrow={APP_TEXT.heroEyebrow}
        eyebrowClassName="hero-kicker"
        title={APP_TEXT.heroTitle}
        description={APP_TEXT.heroDescription}
      />
      <div className="hero-art" aria-hidden="true"><BeeMotif className="hero-bee" /><TeapotMotif className="hero-teapot" /></div>
    </section>
    <section className="metric-grid no-print" aria-labelledby="metric-summary-heading">
      <h2 id="metric-summary-heading" className="sr-only">Settlement totals</h2>
      {OVERVIEW_METRICS.map(({ key, label, featured }) => (
        <Metric
          key={key}
          label={label}
          value={usd(key === 'serverPoolCents' ? Math.max(0, result.totals[key]) : result.totals[key])}
          featured={featured}
        />
      ))}
      <Metric
        label="Support as % of server tips"
        value={supportToServerTipsRatio(result.totals.supportCents, result.totals.tipsCents)}
      />
    </section>
  </>
);
