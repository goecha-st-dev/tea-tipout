import { newServiceState, newServer, newSupport } from '../src/lib/defaults.ts';
import { syntheticDirectory } from './synthetic-directory.mjs';

// Fixed identifiers, quantities and synthetic names keep measurements comparable.
export function baselineFixture() {
  const state = newServiceState('2026-12-01');
  return {
    ...state,
    employeeDirectory: syntheticDirectory,
    absentRoles: [],
    servers: ['QA Server A', 'QA Server B'].map((name, index) => ({
      ...newServer(name, 'qa-server-' + index),
      netSales: '1000.00', reportedTips: '300.00', cocktailFoodSales: '100.00',
      liquorSales: '100.00', signatureQty: '10', signatureUpgradeQty: '2', caviarQty: '1',
    })),
    support: [
      { ...newSupport('busser', 'QA Busser'), id: 'qa-busser', eligibleHours: '8' },
      { ...newSupport('host', 'QA Host'), id: 'qa-host', eligibleHours: '8' },
      { ...newSupport('bartender', 'QA Bartender', 'Churchill'), id: 'qa-bar', eligibleHours: '8' },
      { ...newSupport('runner', 'QA Runner'), id: 'qa-runner', eligibleHours: '8',
        runnerTeaEligible: true, runnerFoodEligible: true, runnerTeaHours: '8', runnerFoodHours: '8' },
    ],
  };
}

export function distribution(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    count: sorted.length,
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * .95) - 1],
    max: sorted.at(-1),
  };
}
