/** Static labels and field metadata. Financial formulas live in lib/settlement.ts. */
export const APP_TEXT = {
  eyebrow: 'The Brown Palace · Afternoon Tea',
  title: 'Tipout Studio',
  heroEyebrow: 'AFTERNOON TEA · SERVICE SETTLEMENT',
  heroTitle: 'A polished finish to every service.',
  heroDescription: "Record server sales, calculate support tipouts, and review the day's totals in one place.",
} as const;

export const WORKFLOW_STEPS: ReadonlyArray<{ id: WorkflowTab; label: string }> = [
  { id: 'reports', label: '1. Reports' },
  { id: 'staff', label: '2. Support & split' },
  { id: 'settlement', label: '3. Settle' },
  { id: 'history', label: 'History' },
];

export const OVERVIEW_METRICS: ReadonlyArray<{
  key: 'tipsCents' | 'supportCents' | 'serverPoolCents';
  label: string;
  featured?: boolean;
}> = [
  { key: 'tipsCents', label: 'Reported tips' },
  { key: 'supportCents', label: 'Actual support tipout' },
  { key: 'serverPoolCents', label: 'Server take-home pool', featured: true },
];

export const REPORT_FIELDS: ReadonlyArray<{
  key: ServerFieldKey;
  label: string;
  inputMode?: 'decimal' | 'numeric';
  placeholder?: string;
  adornment?: string;
}> = [
  { key: 'name', label: 'Server name' },
  { key: 'reportedTips', label: 'Reported card tips', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { key: 'netSales', label: 'Net sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { key: 'cocktailFoodSales', label: 'Cocktail food sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { key: 'cocktailFoodQty', label: 'Cocktail food item quantity', inputMode: 'numeric', placeholder: '0' },
  { key: 'liquorSales', label: 'Total liquor sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { key: 'signatureQty', label: 'Total signature tea item quantity', inputMode: 'numeric', placeholder: '0' },
  { key: 'signatureUpgradeQty', label: 'Upgraded signature item quantity', inputMode: 'numeric', placeholder: '0' },
  { key: 'hours', label: 'Server shift hours (optional split)', inputMode: 'decimal' },
];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  busser: 'Default (number of bussers + 1)% of net sales. You can edit the percentage.',
  runner: '$0.30 per signature item plus an adjustable percentage of cocktail food sales.',
  bartender: 'Adjustable percentage of liquor sales after excluded cocktails.',
  host: 'Adjustable percentage of net sales. Split equally unless Divide by hours is enabled.',
};

export const ADD_ROLE_LABELS: Record<Role, string> = {
  busser: 'busser',
  runner: 'food runner',
  bartender: 'bartender',
  host: 'host',
};
