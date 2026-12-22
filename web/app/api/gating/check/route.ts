import { NextRequest } from "next/server";
import {
  accountExists,
  ensureAccount,
} from "@/lib/dwic/store";
import { isTokenShapeValid } from "@/lib/dwic/tokens";
import type { GatingCheckResponse } from "@/lib/dwic/types";

export const runtime = "nodejs";

/**
 * Per-designer gate. Free during alpha: only invalid tokens and cancelled profiles are refused. The project slug
 * is accepted but not used in the gating math — it's logged for traceability
 * via /api/gating/consume's RPC call, not here.
 */
export async function POST(request: NextRequest) {
  let body: { token?: string; toolName?: string; project?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { allowed: false, reason: "invalid_json" } satisfies GatingCheckResponse,
      { status: 400 },
    );
  }

  const token = body?.token?.trim();
  const toolName = body?.toolName?.trim();

  if (!isTokenShapeValid(token) || !toolName) {
    return Response.json(
      {
        allowed: false,
        reason: "invalid_token",
        message: "Invalid or missing dwic token — rerun `npx dwic-audit setup`.",
      } satisfies GatingCheckResponse,
      { status: 200 },
    );
  }

  if (!(await accountExists(token!))) {
    return Response.json({
      allowed: false,
      reason: "invalid_token",
      message: "Invalid or missing dwic token — rerun `npx dwic-audit setup`.",
    } satisfies GatingCheckResponse);
  }
  const account = await ensureAccount(token!);

  if (account.status === "cancelled") {
    return Response.json({
      allowed: false,
      reason: "subscription_cancelled",
      message:
        "Your profile is frozen. Contact support to resume.",
    } satisfies GatingCheckResponse);
  }

  if (account.status === "paid") {
    return Response.json({ allowed: true } satisfies GatingCheckResponse);
  }

  // Free during alpha: no command limit. The site promises it, and the old
  // 10-command block ended in a dead-end message with no next step.
  // Commands are still counted by /api/gating/consume.
  return Response.json({ allowed: true } satisfies GatingCheckResponse);
}
