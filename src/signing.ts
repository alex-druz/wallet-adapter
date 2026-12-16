import { createHmac } from 'node:crypto';

// HMAC-SHA256 of the text, as a hex string.
export function sign(text: string, secret: string): string {
  return createHmac('sha256',secret).update(text).digest('hex');
}
