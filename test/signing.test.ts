import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { sign } from '../src/signing.ts';

describe('sign', () => {
  test('signs a short text', () => {
    assert.equal(sign('hello', 'test-secret'), 'bcc889a40667cab715e1dc22ad280692cf4bf1c3a280eeeca60d8dbcd8e4b993');
  });

  test('signs a request to operator A: "<timestamp>.<body>"', () => {
    assert.equal(
      sign('1764064800.{"token": "token-1001"}', 'test-secret'),
      '62a520ba2ddd6c02bf1aeba05ed58e54a545270b198d4f2b7f847be63513cade',
    );
  });

  test('another secret gives another signature', () => {
    assert.equal(sign('hello', 'other-secret'), 'c20d7dfebb625fdded237c3622ab84815b2e592185e3f1dbd015ad8cc9fb0f35');
  });
});
