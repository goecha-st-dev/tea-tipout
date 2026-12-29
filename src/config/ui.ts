/** Static labels and field metadata. Financial formulas live in lib/settlement.ts. */
export const APP_TEXT = {
  eyebrow: 'Service · Settlement',
  title: 'Tipout Studio',
} as const;

export const WORKFLOW_STEPS: ReadonlyArray<{ id: WorkflowTab; label: string }> = [
  { id: 'reports', label: '1. Reports' },
  { id: 'staff', label: '2. Support & split' },
  { id: 'settlement', label: '3. Settle' },
  { id: 'history', label: 'History' },
];

export const OVERVIEW_METRICS: ReadonlyArray<{
  key: 'salesCents' | 'tipsCents' | 'supportCents' | 'serverPoolCents';
  label: string;
  featured?: boolean;
}> = [
  { key: 'salesCents', label: 'Total sales' },
  { key: 'tipsCents', label: 'Card tips' },
  { key: 'supportCents', label: 'Support payouts', featured: true },
  { key: 'serverPoolCents', label: 'Server take-home', featured: true },
];

export const REPORT_FIELD_GROUPS = [
  { id: 'totals', label: 'POS totals' },
  { id: 'tea', label: 'Signature tea' },
] as const;

type ReportFieldGroup = (typeof REPORT_FIELD_GROUPS)[number]['id'];

export const REPORT_FIELDS: ReadonlyArray<{
  group: ReportFieldGroup;
  key: ServerFieldKey;
  label: string;
  inputMode?: 'decimal' | 'numeric';
  placeholder?: string;
  adornment?: string;
}> = [
  { group: 'totals', key: 'name', label: 'Server name' },
  { group: 'totals', key: 'netSales', label: 'Net sales', inputMode: 'decimal', placeholder: '0.00', adornment: '
  { group: 'totals', key: 'cocktailFoodSales', label: 'Cocktail food', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { group: 'totals', key: 'liquorSales', label: 'Liquor sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { group: 'tea', key: 'signatureQty', label: 'Signature tea qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'signatureUpgradeQty', label: 'Signature upgrade qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'caviarQty', label: 'Caviar service qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'hours', label: 'Shift hours', inputMode: 'decimal' },
];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  busser: 'Default (number of bussers + 1)% of net sales. You can edit the percentage.',
  runner: '3% of $30 ($0.90) per standard and upgraded tea item and caviar, and an adjustable percentage of cocktail food sales.',
  bartender: 'Adjustable percentage of liquor sales after excluded cocktails.',
  host: 'Adjustable percentage of net sales. Split equally unless Divide by hours is enabled.',
};

export const ADD_ROLE_LABELS: Record<Role, string> = {
  busser: 'busser',
  runner: 'food runner',
  bartender: 'bartender',
  host: 'host',
};
 },
  { group: 'totals', key: 'reportedTips', label: 'Card tips', inputMode: 'decimal', placeholder: '0.00', adornment: '
  { group: 'totals', key: 'cocktailFoodSales', label: 'Cocktail food', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { group: 'totals', key: 'liquorSales', label: 'Liquor sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { group: 'tea', key: 'signatureQty', label: 'Signature tea qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'signatureUpgradeQty', label: 'Signature upgrade qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'caviarQty', label: 'Caviar service qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'hours', label: 'Shift hours', inputMode: 'decimal' },
];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  busser: 'Default (number of bussers + 1)% of net sales. You can edit the percentage.',
  runner: '3% of $30 ($0.90) per standard and upgraded tea item and caviar, and an adjustable percentage of cocktail food sales.',
  bartender: 'Adjustable percentage of liquor sales after excluded cocktails.',
  host: 'Adjustable percentage of net sales. Split equally unless Divide by hours is enabled.',
};

export const ADD_ROLE_LABELS: Record<Role, string> = {
  busser: 'busser',
  runner: 'food runner',
  bartender: 'bartender',
  host: 'host',
};
 },
  { group: 'totals', key: 'cocktailFoodSales', label: 'Cocktail food', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { group: 'totals', key: 'liquorSales', label: 'Liquor sales', inputMode: 'decimal', placeholder: '0.00', adornment: '$' },
  { group: 'tea', key: 'signatureQty', label: 'Signature tea qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'signatureUpgradeQty', label: 'Signature upgrade qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'caviarQty', label: 'Caviar service qty', inputMode: 'numeric', placeholder: '0' },
  { group: 'tea', key: 'hours', label: 'Shift hours', inputMode: 'decimal' },
];

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  busser: 'Default (number of bussers + 1)% of net sales. You can edit the percentage.',
  runner: '3% of $30 ($0.90) per standard and upgraded tea item and caviar, and an adjustable percentage of cocktail food sales.',
  bartender: 'Adjustable percentage of liquor sales after excluded cocktails.',
  host: 'Adjustable percentage of net sales. Split equally unless Divide by hours is enabled.',
};

export const ADD_ROLE_LABELS: Record<Role, string> = {
  busser: 'busser',
  runner: 'food runner',
  bartender: 'bartender',
  host: 'host',
};
