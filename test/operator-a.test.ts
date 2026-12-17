import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mapOperatorAError, readOperatorAResponse, signOperatorARequest } from '../src/connectors/operator-a.ts';

describe('mapOperatorAError', () => {
  test('maps each documented code to our error code', () => {
    assert.equal(mapOperatorAError(1), 'INSUFFICIENT_FUNDS');
    assert.equal(mapOperatorAError(2), 'PLAYER_NOT_FOUND');
    assert.equal(mapOperatorAError(3), 'INVALID_SESSION');
    assert.equal(mapOperatorAError(4), 'BAD_REQUEST');
    assert.equal(mapOperatorAError(5), 'TRANSACTION_NOT_FOUND');
    assert.equal(mapOperatorAError(6), 'TRANSACTION_CANCELLED');
  });

  test('an unknown code becomes UNKNOWN_ERROR instead of a crash', () => {
    assert.equal(mapOperatorAError(99), 'UNKNOWN_ERROR');
    assert.equal(mapOperatorAError(-1), 'UNKNOWN_ERROR');
  });
});

describe('readOperatorAResponse', () => {
  test('error 0 is a success, with the balance in cents', () => {
    assert.deepEqual(readOperatorAResponse({ error: 0, balance: 19.99 }), { ok: true, balance: 1999 });
  });

  test('a balance of 0 is still a success', () => {
    assert.deepEqual(readOperatorAResponse({ error: 0, balance: 0 }), { ok: true, balance: 0 });
  });

  test('any other error is a failure with our error code', () => {
    assert.deepEqual(readOperatorAResponse({ error: 2 }), { ok: false, error: 'PLAYER_NOT_FOUND' });
    assert.deepEqual(readOperatorAResponse({ error: 99 }), { ok: false, error: 'UNKNOWN_ERROR' });
  });

  test('insufficient funds is a failure even though operator A sends a balance with it', () => {
    assert.deepEqual(readOperatorAResponse({ error: 1, balance: 3 }), { ok: false, error: 'INSUFFICIENT_FUNDS' });
  });

  test('a success without a balance becomes UNKNOWN_ERROR: we never invent a balance', () => {
    assert.deepEqual(readOperatorAResponse({ error: 0 }), { ok: false, error: 'UNKNOWN_ERROR' });
  });
});

describe('signOperatorARequest', () => {
  const body = '{"token": "token-1001"}';

  // The same example as in igaming-wallet-mock/docs/api.md; the wallet computes the same signature.
  test('signs "<timestamp>.<body>" like operator A expects', () => {
    assert.deepEqual(signOperatorARequest(body, 'test-secret', 1764064800), {
      'X-Timestamp': '1764064800',
      'X-Signature': '62a520ba2ddd6c02bf1aeba05ed58e54a545270b198d4f2b7f847be63513cade',
    });
  });

  test('another time gives another signature, so an old request cannot be sent again', () => {
    const now = signOperatorARequest(body, 'test-secret', 1764064800);
    const later = signOperatorARequest(body, 'test-secret', 1764068400);
    assert.notEqual(now['X-Signature'], later['X-Signature']);
  });
});
