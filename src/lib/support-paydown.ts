/**
 * Ordered support waterfall:
 * - Start at the first server in report order.
 * - Pay support recipients in their configured order.
 * - Carry a partially funded payout forward to the next available server.
 * - Never assign more than two payers to a recipient; any shortfall on
 *   the second payer is reconciled through subsequent server transfers.
 *
 * No payments are executed here. All values are integer cents.
 */
export function allocateSupportPaydown(
  servers: ReadonlyArray<{ id: string; name: string; tips: number }>,
  targets: readonly number[],
  recipients: ReadonlyArray<CalculatedEmployee>,
): { paid: number[]; assignments: SupportAssignment[] } {
  if (servers.length !== targets.length) throw new Error('Server targets must match reports.');
  if (servers.some(server => !Number.isSafeInteger(server.tips) || server.tips < 0) ||
      targets.some(target => !Number.isSafeInteger(target) || target < 0) ||
      recipients.some(person => !Number.isSafeInteger(person.actualCents) || person.actualCents < 0)) {
    throw new Error('Invalid support allocation amounts.');
  }

  const paid = servers.map(() => 0);
  const assignments: SupportAssignment[] = [];
  const capacity = (i: number): number => servers[i]!.tips - targets[i]! - paid[i]!;
  const assign = (i: number, employee: CalculatedEmployee, amount: number) => {
    if (amount <= 0) return;
    paid[i]! += amount;
    assignments.push({
      employeeId: employee.id,
      employeeName: employee.name,
      role: employee.role,
      serverId: servers[i]!.id,
      serverName: servers[i]!.name,
      cents: amount,
    });
  };

  let index = 0;
  const nextAvailable = (from: number): number => {
    for (let i = from; i < servers.length; i++) {
      if (capacity(i) > 0) return i;
    }
    return -1;
  };

  for (const employee of recipients) {
    const amount = employee.actualCents;
    if (amount === 0) continue;
    if (!servers.length) break;

    const first = nextAvailable(index);
    if (first < 0) {
      // Overrides or pathological inputs may require borrowing via a
      // server-to-server transfer. Keep the instruction with the final server.
      assign(servers.length - 1, employee, amount);
      continue;
    }
    index = first;

    if (capacity(first) >= amount) {
      assign(first, employee, amount);
      continue;
    }

    const firstAmount = capacity(first);
    assign(first, employee, firstAmount);

    const second = nextAvailable(first + 1);
    if (second < 0) {
      // No later server has surplus. Incoming transfers will fund this
      // remainder, rather than splitting a payout across three servers.
      assign(first, employee, amount - firstAmount);
      continue;
    }

    assign(second, employee, amount - firstAmount);
    index = second;
  }

  return { paid, assignments };
}
