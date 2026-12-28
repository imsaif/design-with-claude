// Emails Imran when someone requests a team pack. Uses Resend's HTTP API
// directly (no SDK). Does nothing unless RESEND_API_KEY, TEAM_ALERT_EMAIL and
// TEAM_ALERT_FROM are all set, and never throws: the request is already saved.
export type TeamRequest = { email: string; team: string; rules: string };

export async function sendTeamAlert(req: TeamRequest): Promise<"sent" | "skipped" | "failed"> {
  const key = process.env.RESEND_API_KEY?.trim();
  const to = process.env.TEAM_ALERT_EMAIL?.trim();
  const from = process.env.TEAM_ALERT_FROM?.trim();
  if (!key || !to || !from) return "skipped";

  const who = (req.team || req.email).replace(/[\r\n]+/g, " ").slice(0, 80);
  const text = [
    `New team pack request on designwithclaude.com`,
    ``,
    `Email: ${req.email}`,
    `Team: ${req.team || "(not given)"}`,
    ``,
    `What should Claude follow:`,
    req.rules,
    ``,
    `Reply to this email to answer them directly. All requests: Supabase, table team_requests.`,
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `Design With Claude <${from}>`,
        to: [to],
        reply_to: req.email,
        subject: `Team pack request: ${who}`,
        text,
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      console.error("[team-alert] Resend refused:", res.status);
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.error("[team-alert] send failed:", err instanceof Error ? err.message : err);
    return "failed";
  }
}
