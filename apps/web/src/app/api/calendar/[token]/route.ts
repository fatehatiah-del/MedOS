import { readCalendarFeed, storageConfigFromEnv } from "@medos/storage";

import { CALENDAR_FEED_TOKEN } from "@/server/auth/routes";

/**
 * The student's calendar feed (confirmed classes, assessments and deadlines),
 * for Apple Calendar / Google Calendar subscriptions. A calendar app cannot
 * sign in, so the unguessable token in the address is the credential. It only
 * reads one file from the cal/ folder of the private bucket and nothing else.
 */
export const dynamic = "force-dynamic";

const notFound = () =>
  new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token: raw } = await params;
  const token = raw.replace(/\.ics$/, "");
  if (!CALENDAR_FEED_TOKEN.test(token)) return notFound();

  let config;
  try {
    config = storageConfigFromEnv(process.env);
  } catch {
    return notFound();
  }
  if (config.provider !== "s3") return notFound();

  let bytes: Uint8Array | null;
  try {
    bytes = await readCalendarFeed(config, token);
  } catch {
    return new Response("Calendar feed unavailable", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (!bytes) return notFound();

  return new Response(new TextDecoder().decode(bytes), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="euc-confirmed.ics"',
      "Cache-Control": "no-cache, max-age=300",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
