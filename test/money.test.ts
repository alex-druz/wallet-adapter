import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { toMinor, fromMinor } from '../src/money.ts';

describe('toMinor', () => {
  test('converts whole and decimal amounts to cents', () => {
    assert.equal(toMinor(100), 10000);
    assert.equal(toMinor(2.5), 250);
    assert.equal(toMinor(0), 0);
  });

  test('is not fooled by floating point (19.99 * 100 = 1998.9999999999998)', () => {
    assert.equal(toMinor(19.99), 1999);
    assert.equal(toMinor(0.29), 29);
  });

  test('rejects more than 2 decimal places', () => {
    assert.throws(() => toMinor(1.005), RangeError);
    assert.throws(() => toMinor(1.006), RangeError);
  });

  test('rejects negative amounts', () => {
    assert.throws(() => toMinor(-1), RangeError);
  });

  test('rejects NaN and Infinity', () => {
    assert.throws(() => toMinor(Number.NaN), RangeError);
    assert.throws(() => toMinor(Number.POSITIVE_INFINITY), RangeError);
  });
});

describe('fromMinor', () => {
  test('converts cents back to a decimal amount', () => {
    assert.equal(fromMinor(1999), 19.99);
    assert.equal(fromMinor(10000), 100);
    assert.equal(fromMinor(250), 2.5);
  });

  test('rejects fractions of a cent and negative values', () => {
    assert.throws(() => fromMinor(1.5), RangeError);
    assert.throws(() => fromMinor(-100), RangeError);
  });

  test('round trip keeps the value', () => {
    for (const amount of [0, 0.01, 0.29, 2.5, 19.99, 100, 12345.67]) {
      assert.equal(fromMinor(toMinor(amount)), amount);
    }
  });
});
