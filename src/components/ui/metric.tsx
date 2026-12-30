interface MetricProps {
  label: string;
  value: string;
  detail?: string;
  valueSuffix?: string;
  featured?: boolean;
}

export const Metric = ({ label, value, detail, valueSuffix, featured = false }: MetricProps) => (
  <div className={featured ? 'metric featured' : 'metric'}>
    <span>{label}</span>
    <strong>{value}{valueSuffix && <> <small className="metric-value-suffix">{valueSuffix}</small></>}</strong>
    {detail && <small className="metric-detail">{detail}</small>}
  </div>
);
