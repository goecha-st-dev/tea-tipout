interface MetricProps {
  label: string;
  value: string;
  detail?: string;
  featured?: boolean;
}

export const Metric = ({ label, value, detail, featured = false }: MetricProps) => (
  <div className={featured ? 'metric featured' : 'metric'}>
    <span>{label}</span>
    <strong>{value}</strong>
    {detail && <small className="metric-detail">{detail}</small>}
  </div>
);
