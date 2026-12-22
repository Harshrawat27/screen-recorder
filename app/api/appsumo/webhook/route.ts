import { NextResponse } from "next/server";
import { applyEvent, type SumoEvent, verifyWebhook } from "@/lib/appsumo-licensing";

export const dynamic = "force-dynamic";

// AppSumo Licensing webhooks (purchase, activate, upgrade, downgrade, deactivate, ...). Every
// request is signed; anything unsigned gets 401. AppSumo needs 2xx with {"success": true}, sent
// only after the change is saved, or it retries.
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWebhook(raw, request.headers.get("x-appsumo-timestamp"), request.headers.get("x-appsumo-signature"))) {
    return NextResponse.json({ success: false }, { status: 401 });
  }
  let event: SumoEvent;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ success: false }, { status: 400 });
  }
  // Test events (test: true) are saved like real ones, so AppSumo's checks see the right state,
  // but never give anyone access (lib/appsumo-licensing.ts).
  if (!event.license_key || !event.event || typeof event.created_at !== "number") {
    return NextResponse.json({ success: false }, { status: 400 });
  }
  try {
    await applyEvent(event);
    return NextResponse.json({ success: true, event: event.event });
  } catch (err) {
    console.error("AppSumo webhook failed", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
