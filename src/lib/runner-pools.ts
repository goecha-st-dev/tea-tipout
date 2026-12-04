import { allocate, equalSupportShares, hourUnits } from './money.ts';
import { signatureRunnerTipoutCents } from './support-rates.ts';

export const runnerEligibility = (person: SupportEmployee, pool: 'tea' | 'food'): boolean =>
  pool === 'tea' ? person.runnerTeaEligible ?? true : person.runnerFoodEligible ?? !person.runnerTeaOnly;
export const runnerHours = (person: SupportEmployee, pool: 'tea' | 'food'): string =>
  (pool === 'tea' ? person.runnerTeaHours : person.runnerFoodHours) ?? person.eligibleHours;
export const runnerTeaQuantity = (signature: number, caviar: number): number =>
  signature + caviar;
export const runnerTeaPool = (signature: number, caviar: number): number =>
  signatureRunnerTipoutCents(runnerTeaQuantity(signature,caviar));

export function independentRunnerShares(
  staff: SupportEmployee[], teaCents: number, foodCents: number, teaByHours: boolean, foodByHours: boolean,
  issue: (message: string, person?: SupportEmployee, field?: string) => void,
  strictEqual = false,
) {
  for (const person of staff) if (!runnerEligibility(person,'tea') && !runnerEligibility(person,'food'))
    issue('Select Tea, Cocktail food, or both.', person, 'eligibility');
  const divide = (pool: 'tea' | 'food', total: number, byHours: boolean) => {
    const label = pool === 'tea' ? 'Tea' : 'Cocktail food';
    const eligible = staff.map(person => runnerEligibility(person,pool));
    const equal = eligible.map(value => value ? 1 : 0);
    if (!total) return equal.map(() => 0);
    if (!eligible.some(Boolean)) { issue('Add an eligible ' + label.toLowerCase() + ' runner or review the pool.'); return equal; }
    if (!byHours) return strictEqual ? equalSupportShares(total,eligible) : allocate(total,equal);
    let invalid = false;
    const weights = staff.map((person,index) => {
      if (!eligible[index]) return 0;
      const hours = runnerHours(person,pool);
      try {
        if (!hours.trim()) throw new Error('Enter eligible hours for ' + (pool === 'tea' ? 'signature tea' : 'cocktail food') + ' (0 if none).');
        return hourUnits(hours,label + ' hours');
      } catch(error) { invalid=true; issue((error as Error).message,person,pool+'Hours'); return 0; }
    });
    if (!invalid && !weights.some(Boolean)) {
      issue('Enter positive ' + label.toLowerCase() + ' hours or choose Equal.',staff[eligible.indexOf(true)],pool+'Hours');
      invalid=true;
    }
    return invalid && strictEqual ? equalSupportShares(total,eligible) : allocate(total,invalid ? equal : weights);
  };
  return {tea:divide('tea',teaCents,teaByHours), food:divide('food',foodCents,foodByHours)};
}
