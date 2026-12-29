import { describe, expect, it } from 'vitest';
import { PushDeviceSchema, isPushAddress } from '../push/rules';

describe('push addresses', () => {
  it('accepts the delivery services of the browsers', () => {
    expect(isPushAddress('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
    expect(isPushAddress('https://web.push.apple.com/abc')).toBe(true);
    expect(isPushAddress('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
  });

  it('refuses everything else', () => {
    for (const address of [
      'http://fcm.googleapis.com/x',
      'https://localhost/x',
      'https://169.254.169.254/latest',
      'https://fcm.googleapis.com.kotu.example/x',
      'https://kotufcm.googleapis.com.example/x',
      'https://xpush.apple.com/x',
      'https://fcm.googleapis.com:8080/x',
      'https://a:b@fcm.googleapis.com/x',
      'yok',
    ]) {
      expect(isPushAddress(address), address).toBe(false);
    }
  });

  it('checks the keys of the phone', () => {
    const endpoint = 'https://web.push.apple.com/abc';
    expect(PushDeviceSchema.safeParse({ endpoint, keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) } }).success).toBe(true);
    expect(PushDeviceSchema.safeParse({ endpoint, keys: { p256dh: 'B', auth: '' } }).success).toBe(false);
  });
});
