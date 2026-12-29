import { z } from 'zod';

// Only the delivery services of the browsers; the site must not send requests anywhere else
const HOSTS = ['fcm.googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com'];

export function isPushAddress(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const { protocol, hostname, port, username, password } = new URL(value);
  if (protocol !== 'https:' || port || username || password) return false;
  return HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

export const PushAddressSchema = z.string().max(2000).refine(isPushAddress);

export const PushDeviceSchema = z.object({
  endpoint: PushAddressSchema,
  keys: z.object({
    p256dh: z.string().regex(/^[\w-]{87}=?$/),
    auth: z.string().regex(/^[\w-]{22}(==)?$/),
  }),
});
export type PushDevice = z.infer<typeof PushDeviceSchema>;
