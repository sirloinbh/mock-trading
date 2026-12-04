import assert from 'node:assert/strict';
import { test } from 'node:test';

import { noteLimit, quantityProblem, startingAmountProblem } from '../src/contract.js';
import { accountBody } from '../src/mock/accounts.js';
import { noteBody, previewQuery } from '../src/mock/orders.js';

// #32: the screens check with the functions in shared/contract.ts; these tests show the server's schemas answer the
// same way, with the same message, on each side of every limit.
const message = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? null : (result.error?.issues[0]?.message ?? null);

test('the starting amount limits agree between the schema and the shared check', () => {
  for (const amount of [9_999, 10_000, 10_000_000_000, 10_000_000_001]) {
    assert.equal(
      message(accountBody.safeParse({ initialCashKrw: amount })),
      startingAmountProblem(amount),
      String(amount),
    );
  }
  assert.equal(startingAmountProblem(9_999)?.includes('at least'), true);
  assert.equal(startingAmountProblem(10_000_000_001)?.includes('billion'), true);
});

test('the quantity limits agree between the schema and the shared check', () => {
  const order = (quantity: string) =>
    previewQuery.safeParse({ securityId: '1', side: 'buy', quantity });
  for (const quantity of ['0', '01', '1', '1000000', '1000001', '9999999', '12345678', '1.5', '']) {
    assert.equal(message(order(quantity)), quantityProblem(quantity), quantity);
  }
});

test('a note at the shared limit is accepted and one more character is refused', () => {
  assert.equal(noteBody.safeParse({ note: 'a'.repeat(noteLimit) }).success, true);
  assert.equal(noteBody.safeParse({ note: 'a'.repeat(noteLimit + 1) }).success, false);
});
