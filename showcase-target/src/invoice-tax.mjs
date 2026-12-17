/**
 * Real deterministic product bug: applies tax BEFORE discount,
 * violating the invoice spec (discount first, then tax).
 */
export function calculateInvoiceTotal({ subtotalCents, discountPct = 0, taxPct = 0 }) {
  const withTax = subtotalCents * (1 + taxPct / 100);
  const afterDiscount = withTax - subtotalCents * (discountPct / 100);
  return Math.round(afterDiscount);
}
