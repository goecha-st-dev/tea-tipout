/**
 * Assign support first, spending the tip surplus above each server's target.
 * Split only when one server cannot cover a payout; never use >2 payers.
 * A final server-to-server transfer settles any remaining deficit.
 *
 * All amounts are integer cents. This function does not move money.
 */
export function allocateSupportPaydown(
  servers: ReadonlyArray<Pick<ServerSettlement, 'id' | 'name'> & { tips: number }>,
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
  const surplus = (index: number): number => servers[index]!.tips - targets[index]! - paid[index]!;

  const assign = (index: number, recipient: CalculatedEmployee, amount: number): void => {
    if (amount <= 0) return;
    paid[index]! += amount;
    assignments.push({
      employeeId: recipient.id,
      employeeName: recipient.name,
      role: recipient.role,
      serverId: servers[index]!.id,
      serverName: servers[index]!.name,
      cents: amount,
    });
  };

  const ordered = [...recipients].sort((a, b) =>
    b.actualCents - a.actualCents || a.name.localeCompare(b.name) || a.id.localeCompare(b.id)
  );

  for (const recipient of ordered) {
    const amount = recipient.actualCents;
    if (!amount || !servers.length) continue;
    const ranked = servers.map((_, index) => index).sort((a, b) =>
      surplus(b) - surplus(a) || a - b
    );
    const first = ranked[0]!;
    const second = ranked[1];

    // Keep an employee's payout whole whenever any server can cover it
    // without being paid below their eventual target.
    if (surplus(first) >= amount) {
      assign(first, recipient, amount);
      continue;
    }

    // Spend down the largest positive surplus before using a second payer.
    // If two surpluses cannot cover the payout, the balance is funded by
    // an incoming server transfer at settlement, without adding a third payer.
    if (surplus(first) > 0 && second !== undefined && surplus(second) > 0) {
      const firstAmount = Math.min(amount, surplus(first));
      assign(first, recipient, firstAmount);
      assign(second, recipient, amount - firstAmount);
      continue;
    }

    // No second positive surplus: keep one named payer and settle the
    // remaining difference with ordinary server-to-server transfers.
    assign(first, recipient, amount);
  }
  return { paid, assignments };
}
