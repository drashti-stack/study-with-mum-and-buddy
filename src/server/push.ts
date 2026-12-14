import "server-only";
import webpush from "web-push";
import { prisma } from "./db";

export type PushPayload = { title: string; body: string; url: string };

/** Phone notifications are on only when the VAPID keys are set on the server. */
export function pushPublicKey() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null;
}

export function pushEnabled() {
  return Boolean(pushPublicKey() && process.env.VAPID_PRIVATE_KEY);
}

let configured = false;

function configure() {
  if (configured) return;
  const site = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const subject = process.env.VAPID_SUBJECT || (site ? `https://${site}` : "mailto:reminders@example.com");
  webpush.setVapidDetails(subject, pushPublicKey()!, process.env.VAPID_PRIVATE_KEY!);
  configured = true;
}

/**
 * Sends a phone notification to every device the given users turned reminders on for.
 * Never throws: a failed notification must not break saving a task.
 */
export async function pushTo(userIds: string[], payload: PushPayload) {
  if (!pushEnabled() || userIds.length === 0) return;
  try {
    configure();
    const devices = await prisma.pushSubscription.findMany({ where: { userId: { in: userIds } } });
    await Promise.all(
      devices.map(async (device) => {
        try {
          await webpush.sendNotification(
            { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
            JSON.stringify(payload),
            { TTL: 60 * 60 * 12 },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          // The phone turned notifications off or the subscription expired.
          if (status === 404 || status === 410) {
            await prisma.pushSubscription.delete({ where: { id: device.id } }).catch(() => undefined);
          }
        }
      }),
    );
  } catch (error) {
    console.error("Push notification failed", error);
  }
}
