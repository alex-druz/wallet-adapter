import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mapOperatorAError } from '../src/connectors/operator-a.ts';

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
