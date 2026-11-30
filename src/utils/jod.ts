const formatter = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

export function formatJod(amount: number | string) {
  return formatter.format(Number(amount));
}

export function jodFils(amount: number | string) {
  return Math.round((Number(amount) + Number.EPSILON) * 1000);
}
