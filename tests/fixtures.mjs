import { initialState, newServer } from '../src/lib/defaults.ts';

/** Test-only POS fixtures: never included in production defaults. */
export const demoState = () => {
  const state = initialState('2026-11-30');
  // Fixture-only unit prices; real services require their own rates.
  state.signaturePrice = '20.00';
  state.signatureUpgradePrice = '30.00';
  state.servers = [
    { ...newServer('Server A'), netSales: '480.00', reportedTips: '120.00', foodSales: '350.00', cocktailFoodSales: '60.00', liquorSales: '90.00', signatureQty: '15', signatureSales: '290.00', hours: '12', excludedSales: { kir: '13.00' } },
    { ...newServer('Server B'), netSales: '720.00', reportedTips: '180.00', foodSales: '520.00', cocktailFoodSales: '80.00', liquorSales: '150.00', signatureQty: '22', signatureSales: '440.00', hours: '10', excludedSales: { kir: '25.00', espresso: '9.00' } },
    { ...newServer('Server C'), netSales: '600.00', reportedTips: '150.00', foodSales: '410.00', cocktailFoodSales: '60.00', liquorSales: '120.00', signatureQty: '17', signatureSales: '350.00', hours: '8', excludedSales: { kir: '18.00' } },
  ];
  state.support = state.support.map(employee => ({
    ...employee,
    eligibleHours: employee.role === 'bartender'
      ? employee.outlet === 'Ship Tavern' ? '5' : '7'
      : '8',
  }));
  return state;
};
