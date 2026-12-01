/** Static labels and field metadata. Financial formulas live in lib/settlement.ts. */
export const APP_TEXT = {
  eyebrow: 'Tea Service · MVP',
  title: 'Tipout Studio',
  heroEyebrow: 'NIGHTLY SETTLEMENT',
  heroTitle: 'Fair payouts, zero guesswork.',
  heroDescription: "Calculate support tipouts, keep payouts whole, and reconcile every server's final take-home.",
  footer: 'Local-first MVP. No login, payment processing, or server connection. Verify calculations with one real POS report before using at work.',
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
  { key: 'cocktailFoodSales', label: 'Cocktail food sales', inputMode: 'decimal', placeholder: '0.00', adornment: '
  { key: 'liquorSales', label: 'Total liquor sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { key: 'signatureQty', label: 'Signature tea item quantity', inputMode: 'numeric', placeholder: '0' },
  { key: 'hours', label: 'Server shift hours (optional split)', inputMode: 'decimal' },
];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  busser: '(Number of bussers + 1)% of net sales, split equally.',
  runner: '$0.30 per signature item plus 5% of cocktail food sales.',
  bartender: '5% of eligible liquor sales, distributed across eligible bartenders.',
  host: '1% of net sales. Split equally unless Divide by hours is enabled.',
};

export const ADD_ROLE_LABELS: Record<Role, string> = {
  busser: 'busser',
  runner: 'food runner',
  bartender: 'bartender',
  host: 'host',
};
 },
  { key: 'cocktailFoodQty', label: 'Cocktail food item quantity', inputMode: 'numeric', placeholder: '0' },
  { key: 'liquorSales', label: 'Total liquor sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { key: 'signatureQty', label: 'Signature tea item quantity', inputMode: 'numeric', placeholder: '0' },
  { key: 'hours', label: 'Server shift hours (optional split)', inputMode: 'decimal' },
];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  busser: '(Number of bussers + 1)% of net sales, split equally.',
  runner: '$0.30 per signature item plus 5% of cocktail food sales.',
  bartender: '5% of eligible liquor sales, distributed across eligible bartenders.',
  host: '1% of net sales. Split equally unless Divide by hours is enabled.',
};

export const ADD_ROLE_LABELS: Record<Role, string> = {
  busser: 'busser',
  runner: 'food runner',
  bartender: 'bartender',
  host: 'host',
};
