type Role = 'busser' | 'runner' | 'bartender' | 'host';
type PayoutRole = Role | 'misc';
type MiscTipoutMode = 'percentage' | 'fixed' | 'quantity';
interface MiscTipout { id: string; name: string; description?: string; roleLabel?: string; splitGroupId?: string; mode: MiscTipoutMode; percentage: string; amount: string; quantity: string; unitAmount: string }
type SplitMode = 'equal' | 'hours';
type SupportCashMode = 'whole' | 'exact';
interface SettlementOnlyServer { id: string; name: string; hours: string }

interface DrinkPreset { id: string; name: string; price: string }
interface ServerReport {
  id: string;
  name: string;
  netSales: string;
  reportedTips: string;
  /** MICROS Order Type #GSTS, not a tea-only count; absent in historical reports. */
  reportedGuestCount?: string;
  /** Original POS food total, retained for historical import compatibility. */
  foodSales: string;
  cocktailFoodSales: string;
  liquorSales: string;
  signatureQty: string;
  /** Upgraded item count, a subset of signatureQty, not an additional count. */
  signatureUpgradeQty: string;
  /** Caviar service count; optional for historical v6 reports and backups. */
  caviarQty?: string;
  signatureSales: string;
  hours: string;
  /** Older entered dollar exclusions, preserved during migration. */
  excludedSales: Record<string, string>;
  excludedQuantities: Record<string, string>;
}
interface SupportEmployee {
  id: string;
  role: Role;
  name: string;
  outlet: string;
  eligibleHours: string;
  /** Food runners may receive the signature-item pool only. */
  runnerTeaOnly?: boolean;
  runnerTeaEligible?: boolean;
  runnerFoodEligible?: boolean;
  runnerTeaHours?: string;
  runnerFoodHours?: string;
  /** Blank means calculated payout; a value including 0 means manual override. */
  override: string;
}
type DirectoryRole = 'server' | Role;
interface DirectoryEntry { role: DirectoryRole; name: string }

interface ServiceState {
  /** Device-local saved names, independent of today's roster. */
  employeeDirectory?: DirectoryEntry[];
  /** One-time built-in roster refresh marker, independent of service attendance. */
  employeeDirectoryPresetVersion?: 1;
  /** Version 7 prevents older builds from silently dropping settlement-only payouts. */
  version: 6 | 7 | 8;
  /** Version 8 explicitly requires whole-dollar payout policy. Older services remain exact. */
  supportCashMode?: 'whole';
  /** Default: original reconciled waterfall. Version 2 retained only to reproduce previously optimized services. */
  tipoutAllocationVersion?: 2;
  /** Prefer practical support splits for newly created services; historical records stay unchanged. */
  supportSplitPreferenceVersion?: 1;
  /** Version 1 preserves the historical reserve; version 2 allocates only to real recipients. */
  supportRoundingVersion?: 1 | 2;
  /** Stable per-service seed for server target remainder ties in version 2. */
  serverRoundingSeed?: string;
  date: string;
  handoffTime: string;
  serverSplit: SplitMode;
  /** Archived manually entered signature sales from prior versions, never used for current calculations. */
  signatureTotalSales: string;
  /** Legacy pricing fields retained when loading historical reports. */
  signaturePrice?: string;
  signatureUpgradePrice?: string;
  supportSplitByHours: Record<Role, boolean>;
  /** Separate tea distribution; absent in old services means use the legacy runner split. */
  runnerTeaSplitByHours?: boolean;
  /** Explicit new policy: independent pools, including separately reported caviar. */
  runnerPoolsV2?: boolean;
  /** Per-role option: synchronize manual support payouts, never a new rate. */
  supportKeepEqual?: Partial<Record<Role, boolean>>;
  /** Reserved equal-share cents retained across manual payout adjustments. */
  supportManualRemainderCents?: Partial<Record<Role, number>>;
  /** Missing or blank override uses the standard formula. */
  supportRateOverrides: Partial<Record<Role, string>>;
  /** Device-local catalog carried into new services; optional for old backups. */
  bartenderOutlets?: string[];
  /** Explicit active catalog, including an intentionally empty list; legacy backups omit this. */
  bartenderOutletsManaged?: boolean;
  drinks: DrinkPreset[];
  servers: ServerReport[];
  /** Payout recipients with no POS report or attendance entry. */
  settlementOnlyServers?: SettlementOnlyServer[];
  support: SupportEmployee[];
  /** Explicitly absent support roles; omitted in legacy services. */
  absentRoles?: Role[];
  miscTipouts?: MiscTipout[];
}
interface CalculatedEmployee extends Omit<SupportEmployee, 'role'> {
  role: PayoutRole;
  runnerTeaCents?: number;
  runnerFoodCents?: number;
  suggestedCents: number;
  actualCents: number;
  /** Actual payout minus the cent-precise entitlement; absent in exact mode. */
  cashRoundingCents?: number;
}
interface SupportAssignment {
  employeeId: string;
  employeeName: string;
  role: PayoutRole;
  serverId: string;
  serverName: string;
  cents: number;
}
interface Transfer {
  fromId: string;
  toId: string;
  cents: number;
}
interface ServerSettlement {
  id: string;
  name: string;
  salesCents: number;
  reportedCents: number;
  hours: number;
  supportPaidCents: number;
  transferInCents: number;
  transferOutCents: number;
  takeHomeCents: number;
  targetCents: number;
}
interface ValidationLocation { tab: 'reports' | 'staff'; label: string; fieldId: string; serverId?: string; role?: PayoutRole; catalog?: boolean }
interface ValidationIssue { message: string; location?: ValidationLocation }
interface Settlement {
  errors: string[];
  issues: ValidationIssue[];
  totals: {
    salesCents: number;
    tipsCents: number;
    foodCents: number;
    liquorCents: number;
    signatureQty: number;
    signatureUpgradeQty: number;
    caviarQty: number;
    signatureStandardQty: number;
    excludedQty: number;
    excludedCents: number;
    eligibleLiquorCents: number;
    busserPoolCents: number;
    runnerPoolCents: number;
    runnerTeaQty: number;
    runnerTeaPoolCents: number;
    runnerFoodPoolCents: number;
    bartenderPoolCents: number;
    hostPoolCents: number;
    supportCents: number;
    serverPoolCents: number;
  };
  employees: CalculatedEmployee[];
  assignments: SupportAssignment[];
  transfers: Transfer[];
  servers: ServerSettlement[];
}

type WorkflowTab = 'reports' | 'staff' | 'settlement' | 'history';

interface SavedSettlement {
  id: string;
  at: string;
  state: ServiceState;
}

type ServerFieldKey = Exclude<keyof ServerReport, 'id' | 'excludedSales' | 'excludedQuantities'>;
