import * as webpush from 'web-push';
import { SITE_CONFIG } from '../../config/site';
import { query } from '../members/db';
import { isOverLimit } from '../members/members';
import { getOwnerKey } from '../panel/auth';
import type { PushDevice } from './rules';

// Notifications to the owner's own phones. What is sent is encrypted for the phone;
// the phone maker's delivery service cannot read it.

const MAX_DEVICES = 10;
const DAY_SECONDS = 86_400;

export interface OwnerNews {
  readonly title: string;
  readonly body: string;
  /** Screen of the panel to open, e.g. "#/yorumlar" */
  readonly hash: string;
  /** News with the same tag replace each other on the phone */
  readonly tag: string;
}

interface Keys {
  readonly publicKey: string;
  readonly privateKey: string;
}

/** The site's own pair of keys, made once. */
async function getKeys(): Promise<Keys> {
  const read = () => query<{ public_key: string; private_key: string }>('SELECT public_key, private_key FROM push_keys');
  let [row] = await read();
  if (!row) {
    const made = webpush.generateVAPIDKeys();
    await query('INSERT INTO push_keys (public_key, private_key) VALUES ($1, $2) ON CONFLICT DO NOTHING', [made.publicKey, made.privateKey]);
    // Another server may have been faster
    [row] = await read();
  }
  if (!row) throw new Error('No push keys');
  return { publicKey: row.public_key, privateKey: row.private_key };
}

export async function getPushKey(): Promise<string> {
  return (await getKeys()).publicKey;
}

export async function saveDevice({ endpoint, keys }: PushDevice): Promise<void> {
  await query(
    `INSERT INTO push_devices (endpoint, p256dh, auth, owner_key) VALUES ($1, $2, $3, $4)
     ON CONFLICT (endpoint) DO UPDATE SET p256dh = $2, auth = $3, owner_key = $4, created_at = now()`,
    [endpoint, keys.p256dh, keys.auth, getOwnerKey()]
  );
  await query(
    'DELETE FROM push_devices WHERE endpoint NOT IN (SELECT endpoint FROM push_devices ORDER BY created_at DESC LIMIT $1)',
    [MAX_DEVICES]
  );
}

export async function deleteDevice(endpoint: string): Promise<void> {
  await query('DELETE FROM push_devices WHERE endpoint = $1', [endpoint]);
}

async function countNew(): Promise<number> {
  const [row] = await query<{ count: number }>(
    `SELECT ((SELECT count(*) FROM comments WHERE NOT seen AND member_id IS NOT NULL)
           + (SELECT count(*) FROM likes WHERE NOT seen)
           + (SELECT count(*) FROM members WHERE status = 'pending'))::int AS count`
  );
  return row?.count ?? 0;
}

/** Returns to how many phones it was delivered. With an endpoint, only that phone is tried. */
export async function sendNews(news: OwnerNews, endpoint: string | null = null): Promise<number> {
  // Devices signed in with an older password get nothing any more
  const devices = await query<{ endpoint: string; p256dh: string; auth: string }>(
    'SELECT endpoint, p256dh, auth FROM push_devices WHERE owner_key = $1 AND ($2::text IS NULL OR endpoint = $2)',
    [getOwnerKey(), endpoint]
  );
  if (devices.length === 0) return 0;

  const payload = JSON.stringify({ ...news, count: await countNew() });
  const vapidDetails = { subject: SITE_CONFIG.url, ...(await getKeys()) };
  const results = await Promise.all(
    devices.map(async ({ endpoint: address, p256dh, auth }) => {
      try {
        await webpush.sendNotification({ endpoint: address, keys: { p256dh, auth } }, payload, {
          vapidDetails,
          TTL: DAY_SECONDS,
          urgency: 'high',
          timeout: 10_000,
        });
        return true;
      } catch (error) {
        const status = error instanceof webpush.WebPushError ? error.statusCode : 0;
        // The phone removed the app or turned notifications off
        if (status === 404 || status === 410) await deleteDevice(address);
        else console.error('Push:', status || error);
        return false;
      }
    })
  );
  return results.filter(Boolean).length;
}

const HOURLY = { yorum: 60, begeni: 60, istek: 20 } as const;

/** Tells the owner. Never fails: the visitor's own work is already done. */
export async function notifyOwner(kind: keyof typeof HOURLY, news: OwnerNews): Promise<void> {
  try {
    // Nobody can keep the phone ringing
    if (await isOverLimit(`push:${kind}`, HOURLY[kind], 60)) return;
    await sendNews(news);
  } catch (error) {
    console.error('Push:', error);
  }
}
