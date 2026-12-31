/** Prices are typed in dollars and stored in cents. */
export const moneyPattern = /^\d{1,6}(\.\d{1,2})?$/;
export const toCents = (value: string) => Math.round(Number(value) * 100);
export const fromCents = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
