import test from "node:test";
import assert from "node:assert/strict";
import { calculateInvoiceTotal } from "../src/invoice-tax.mjs";

test("calculateInvoiceTotal applies discount before sales tax", () => {
  // Deterministic product bug (0/20 pass): $100 - 20% discount = $80; + 10% tax = $88 (8800 cents).
  const total = calculateInvoiceTotal({ subtotalCents: 10000, discountPct: 20, taxPct: 10 });
  assert.equal(total, 8800);
});
