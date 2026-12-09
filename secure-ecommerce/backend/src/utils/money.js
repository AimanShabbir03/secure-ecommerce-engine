// All money maths is done in integer cents to avoid floating point errors.
export const toCents = (amount) => Math.round(Number(amount) * 100);
export const fromCents = (cents) => cents / 100;
