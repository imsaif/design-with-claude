import { getSupabase } from "@/lib/dwic/supabase";
import { sendTeamAlert } from "@/lib/dwic/team-alert";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITS = { email: 254, team: 120, rules: 4000 };

function clean(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

// Saves one request for a hand-made team pack, then emails Imran an alert
// (skipped when the Resend settings are missing). The requester gets no email.
export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // Honeypot: real people never see or fill this field. Pretend it worked.
  if (clean(body.website, 200)) return Response.json({ ok: true });

  const email = clean(body.email, LIMITS.email);
  const team = clean(body.team, LIMITS.team);
  const rules = clean(body.rules, LIMITS.rules);

  const fields: Record<string, string> = {};
  if (!EMAIL.test(email)) fields.email = "invalid";
  if (!rules) fields.rules = "required";
  if (Object.keys(fields).length) {
    return Response.json({ ok: false, error: "invalid", fields }, { status: 422 });
  }

  const supabase = getSupabase();
  if (!supabase) {
    return Response.json({ ok: false, error: "unavailable" }, { status: 503 });
  }

  const { error } = await supabase
    .from("team_requests")
    .insert({ email, team: team || null, rules });
  if (error) {
    console.error("[team-requests] insert failed:", error.message);
    return Response.json({ ok: false, error: "unavailable" }, { status: 503 });
  }
  await sendTeamAlert({ email, team, rules });
  return Response.json({ ok: true });
}
