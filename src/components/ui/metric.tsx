interface MetricProps {
  label: string;
  value: string;
  featured?: boolean;
}

export const Metric = ({ label, value, featured = false }: MetricProps) => (
  <div className={featured ? 'metric featured' : 'metric'}>
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);
