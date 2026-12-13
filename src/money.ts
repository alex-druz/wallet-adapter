// Money inside the adapter is always an integer number of minor units (cents).
// Why: 0.1 + 0.2 === 0.30000000000000004 in JavaScript, so decimals drift when you add them up.
// Operators send decimals like 19.99, so we convert at the edge and only count cents inside.

export function toMinor(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new RangeError('amount must be a finite number');
  }
  if (amount < 0) {
    throw new RangeError('amount must not be negative');
  }
  const raw = amount * 100;
  const cents = Math.round(raw);
  if (Math.abs(raw-cents) > 0.000001) {
    throw new RangeError('amount must have at most 2 decimal places');
  }
  return cents;
}

export function fromMinor(minor: number): number {
  if (!Number.isInteger(minor)) {
    throw new RangeError('minor must be a whole number');
  }
  if (minor < 0) {
    throw new RangeError('minor must not be negative');
  }
  return minor / 100;
}
